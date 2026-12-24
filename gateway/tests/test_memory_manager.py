"""Offline tests for the explicit, local-only SQLite memory prototype."""
from __future__ import annotations

import json
import sqlite3
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from gateway.memory_manager import (
    MemoryDisabledError,
    MemoryManager,
    MemoryStorageError,
    MemoryValidationError,
)


class MemoryManagerTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.db_path = Path(self.temp_dir.name) / "memory.sqlite"

    def tearDown(self):
        self.temp_dir.cleanup()

    def test_write_is_disabled_without_explicit_opt_in(self):
        memory = MemoryManager(self.db_path)
        with self.assertRaises(MemoryDisabledError):
            memory.add("profile", {"theme": "dark"})
        self.assertFalse(self.db_path.exists())
        with self.assertRaises(MemoryDisabledError):
            memory.delete("profile")

    def test_explicit_opt_in_adds_lists_exports_and_deletes(self):
        memory = MemoryManager(self.db_path, opt_in=True)
        memory.add("theme", {"name": "dark"})

        records = memory.list()
        self.assertEqual(len(records), 1)
        self.assertEqual(records[0]["key"], "theme")
        self.assertEqual(records[0]["value"], {"name": "dark"})

        exported = json.loads(memory.export_json())
        self.assertEqual(exported, records)
        self.assertTrue(memory.delete("theme"))
        self.assertFalse(memory.delete("theme"))
        self.assertEqual(memory.list(), [])

    def test_databases_are_isolated_by_configured_path(self):
        first_path = Path(self.temp_dir.name) / "first.sqlite"
        second_path = Path(self.temp_dir.name) / "second.sqlite"
        first = MemoryManager(first_path, opt_in=True)
        second = MemoryManager(second_path, opt_in=True)

        first.add("shared-key", "first")
        second.add("shared-key", "second")

        self.assertEqual(first.list()[0]["value"], "first")
        self.assertEqual(second.list()[0]["value"], "second")
        self.assertTrue(first_path.exists())
        self.assertTrue(second_path.exists())

    def test_ttl_expiration_removes_item_from_default_listing(self):
        memory = MemoryManager(self.db_path, opt_in=True)
        memory.add("short-lived", "value", ttl_seconds=1)

        with patch("gateway.memory_manager.time.time", return_value=1_900_000_000):
            memory.add("long-lived", "value", ttl_seconds=3600)
            with patch("gateway.memory_manager.time.time", return_value=1_900_001_000):
                active = memory.list()

        self.assertEqual([record["key"] for record in active], ["long-lived"])

    def test_expired_item_can_be_requested_explicitly(self):
        memory = MemoryManager(self.db_path, opt_in=True)
        with patch("gateway.memory_manager.time.time", return_value=10_000_000):
            memory.add("old", "value", ttl_seconds=1)
            memory.add("active", "value", ttl_seconds=3600)

        with patch("gateway.memory_manager.time.time", return_value=10_000_002):
            records = memory.list(include_expired=True)
            active = memory.list(include_expired=False)

        self.assertEqual([record["key"] for record in records], ["active", "old"])
        self.assertEqual([record["key"] for record in active], ["active"])


    def test_list_and_export_do_not_delete_expired_records(self):
        memory = MemoryManager(self.db_path, opt_in=True)
        with patch("gateway.memory_manager.time.time", return_value=10_000_000):
            memory.add("expired", {"keep": "me"}, ttl_seconds=1)

        before = self.db_path.read_bytes()
        with patch("gateway.memory_manager.time.time", return_value=10_000_002):
            self.assertEqual(memory.list(), [])
            self.assertEqual(json.loads(memory.export_json()), [])
            self.assertEqual(
                [record["key"] for record in memory.list(include_expired=True)],
                ["expired"],
            )
        self.assertEqual(self.db_path.read_bytes(), before)

    def test_reading_existing_empty_database_does_not_initialize_schema(self):
        with sqlite3.connect(self.db_path):
            pass
        before = self.db_path.read_bytes()

        memory = MemoryManager(self.db_path)
        self.assertEqual(memory.list(), [])
        self.assertEqual(json.loads(memory.export_json()), [])
        self.assertEqual(self.db_path.read_bytes(), before)

    def test_invalid_inputs_are_rejected(self):
        memory = MemoryManager(self.db_path, opt_in=True)
        with self.assertRaises(MemoryValidationError):
            memory.add("", "value")
        with self.assertRaises(MemoryValidationError):
            memory.add("bad key", "value")
        with self.assertRaises(MemoryValidationError):
            memory.add("bad-value", object())
        with self.assertRaises(MemoryValidationError):
            memory.add("tuple-value", ("not", "a", "json", "array"))
        with self.assertRaises(MemoryValidationError):
            memory.add("bad-object-key", {1: "value"})
        with self.assertRaises(MemoryValidationError):
            memory.add("bad-unicode", "\ud800")
        cyclic = []
        cyclic.append(cyclic)
        with self.assertRaises(MemoryValidationError):
            memory.add("cyclic", cyclic)
        with self.assertRaises(MemoryValidationError):
            memory.add("non-finite", float("nan"))
        with self.assertRaises(MemoryValidationError):
            memory.add("infinite", float("inf"))
        for ttl in (0, -1, True, float("inf"), "60", 10 ** 400):
            with self.subTest(ttl=ttl):
                with self.assertRaises(MemoryValidationError):
                    memory.add("ttl", "value", ttl_seconds=ttl)

    def test_missing_database_is_empty_and_export_is_valid_json(self):
        memory = MemoryManager(self.db_path, opt_in=True)
        self.assertEqual(memory.list(), [])
        self.assertEqual(json.loads(memory.export_json()), [])
        self.assertFalse(memory.delete("missing"))

    def test_unsupported_schema_is_rejected_without_mutation(self):
        with sqlite3.connect(self.db_path) as connection:
            connection.execute(
                "CREATE TABLE memory_metadata (name TEXT PRIMARY KEY, value TEXT NOT NULL)"
            )
            connection.execute(
                "INSERT INTO memory_metadata (name, value) VALUES ('schema_version', '999')"
            )
        before = self.db_path.read_bytes()

        memory = MemoryManager(self.db_path, opt_in=True)
        with self.assertRaises(MemoryStorageError):
            memory.list()

        self.assertEqual(self.db_path.read_bytes(), before)

    def test_corrupted_non_standard_json_is_rejected_on_read(self):
        memory = MemoryManager(self.db_path, opt_in=True)
        memory.add("corrupt", "valid")
        with sqlite3.connect(self.db_path) as connection:
            connection.execute(
                "UPDATE memory_items SET value_json = 'NaN' WHERE key = 'corrupt'"
            )
        with self.assertRaises(MemoryStorageError):
            memory.export_json()

    def test_extreme_ttl_cannot_produce_infinite_expiration(self):
        memory = MemoryManager(self.db_path, opt_in=True)
        with patch("gateway.memory_manager.time.time", return_value=1e308):
            with self.assertRaises(MemoryValidationError):
                memory.add("extreme", "value", ttl_seconds=1e308)

    def test_unavailable_database_location_fails_closed(self):
        blocked_parent = Path(self.temp_dir.name) / "not-a-directory"
        blocked_parent.write_text("blocking file", encoding="utf-8")
        memory = MemoryManager(blocked_parent / "memory.sqlite", opt_in=True)
        with self.assertRaises(MemoryStorageError):
            memory.add("key", "value")

    def test_opt_in_can_be_changed_explicitly(self):
        memory = MemoryManager(self.db_path)
        memory.set_opt_in(True)
        memory.add("enabled", "yes")
        memory.set_opt_in(False)
        with self.assertRaises(MemoryDisabledError):
            memory.add("disabled", "no")


if __name__ == "__main__":
    unittest.main()
