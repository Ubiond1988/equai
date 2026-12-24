"""Explicit, local-only SQLite memory for EquaAI development."""
from __future__ import annotations

import json
import math
import re
import sqlite3
import time
from pathlib import Path
from typing import Any


class MemoryDisabledError(RuntimeError):
    """Raised when an explicit memory write is attempted without opt-in."""


class MemoryValidationError(ValueError):
    """Raised when memory input is malformed."""


class MemoryStorageError(RuntimeError):
    """Raised when the configured SQLite database cannot be used safely."""


_KEY_PATTERN = re.compile(r"^[A-Za-z0-9_.-]{1,128}$")
_MAX_VALUE_BYTES = 1_000_000
_SCHEMA_VERSION = 1


class MemoryManager:
    """Manage a small SQLite record store with opt-in writes and optional TTL."""

    def __init__(self, db_path: str | Path, *, opt_in: bool = False) -> None:
        if not isinstance(opt_in, bool):
            raise MemoryValidationError("opt_in must be a boolean")
        if not isinstance(db_path, (str, Path)):
            raise MemoryValidationError("db_path must be a filesystem path")
        raw_path = str(db_path)
        if not raw_path or "\x00" in raw_path:
            raise MemoryValidationError("db_path is invalid")

        self.db_path = Path(raw_path).expanduser()
        self.opt_in = opt_in

    def add(self, key: str, value: Any, ttl_seconds: int | float | None = None) -> dict[str, Any]:
        """Add or replace one explicitly opted-in memory item."""
        self._require_opt_in()
        key = self._validate_key(key)
        serialized = self._validate_value(value)
        ttl = self._validate_ttl(ttl_seconds)
        now = time.time()
        expires_at = None
        if ttl is not None:
            try:
                expires_at = now + ttl
            except OverflowError as exc:
                raise MemoryValidationError("ttl_seconds is too large") from exc
            if not math.isfinite(expires_at):
                raise MemoryValidationError("ttl_seconds is too large")

        try:
            self.db_path.parent.mkdir(parents=True, exist_ok=True)
            with sqlite3.connect(self.db_path) as connection:
                self._initialize_schema(connection)
                connection.execute(
                    """
                    INSERT INTO memory_items (key, value_json, created_at, expires_at)
                    VALUES (?, ?, ?, ?)
                    ON CONFLICT(key) DO UPDATE SET
                        value_json = excluded.value_json,
                        created_at = excluded.created_at,
                        expires_at = excluded.expires_at
                    """,
                    (key, serialized, now, expires_at),
                )
        except (OSError, sqlite3.Error) as exc:
            raise MemoryStorageError("Unable to write the configured memory database") from exc

        return {
            "key": key,
            "value": value,
            "created_at": now,
            "expires_at": expires_at,
        }

    def list(self, *, include_expired: bool = False) -> list[dict[str, Any]]:
        """Read records without modifying the database; expired records are hidden by default."""
        if not isinstance(include_expired, bool):
            raise MemoryValidationError("include_expired must be a boolean")
        if not self.db_path.exists():
            return []

        try:
            # SQLite URI mode=ro enforces read-only access at the database layer.
            database_uri = self.db_path.resolve().as_uri() + "?mode=ro"
            with sqlite3.connect(database_uri, uri=True) as connection:
                connection.row_factory = sqlite3.Row
                if not self._has_supported_schema(connection):
                    return []
                if include_expired:
                    rows = connection.execute(
                        "SELECT key, value_json, created_at, expires_at FROM memory_items ORDER BY key"
                    ).fetchall()
                else:
                    rows = connection.execute(
                        """
                        SELECT key, value_json, created_at, expires_at
                        FROM memory_items
                        WHERE expires_at IS NULL OR expires_at > ?
                        ORDER BY key
                        """,
                        (time.time(),),
                    ).fetchall()
        except (OSError, sqlite3.Error) as exc:
            raise MemoryStorageError("Unable to read the configured memory database") from exc

        return [self._row_to_record(row) for row in rows]

    def export_json(self) -> str:
        """Export active records as JSON. The result contains no database/network metadata."""
        return json.dumps(
            self.list(),
            ensure_ascii=False,
            sort_keys=True,
            allow_nan=False,
        )

    def delete(self, key: str) -> bool:
        """Delete one explicitly opted-in memory item."""
        self._require_opt_in()
        key = self._validate_key(key)
        if not self.db_path.exists():
            return False

        try:
            with sqlite3.connect(self.db_path) as connection:
                self._initialize_schema(connection)
                cursor = connection.execute("DELETE FROM memory_items WHERE key = ?", (key,))
                return cursor.rowcount > 0
        except (OSError, sqlite3.Error) as exc:
            raise MemoryStorageError("Unable to delete from the configured memory database") from exc

    def set_opt_in(self, enabled: bool) -> None:
        """Explicitly enable or disable future memory writes."""
        if not isinstance(enabled, bool):
            raise MemoryValidationError("enabled must be a boolean")
        self.opt_in = enabled

    def _require_opt_in(self) -> None:
        if not self.opt_in:
            raise MemoryDisabledError("Memory writes require explicit opt-in")

    @staticmethod
    def _validate_key(key: str) -> str:
        if not isinstance(key, str) or not _KEY_PATTERN.fullmatch(key):
            raise MemoryValidationError(
                "key must contain 1-128 ASCII letters, digits, dots, underscores, or hyphens"
            )
        return key

    @staticmethod
    def _validate_ttl(ttl_seconds: int | float | None) -> int | float | None:
        if ttl_seconds is None:
            return None
        if isinstance(ttl_seconds, bool) or not isinstance(ttl_seconds, (int, float)):
            raise MemoryValidationError("ttl_seconds must be a positive number")
        if ttl_seconds <= 0:
            raise MemoryValidationError("ttl_seconds must be a positive finite number")
        try:
            ttl = float(ttl_seconds)
        except (OverflowError, ValueError) as exc:
            raise MemoryValidationError("ttl_seconds must be a positive finite number") from exc
        if not math.isfinite(ttl):
            raise MemoryValidationError("ttl_seconds must be a positive finite number")
        return ttl

    @staticmethod
    def _validate_value(value: Any) -> str:
        try:
            MemoryManager._validate_json_value(value)
            serialized = json.dumps(
                value,
                ensure_ascii=False,
                sort_keys=True,
                allow_nan=False,
            )
            serialized.encode("utf-8")
        except (
            TypeError,
            ValueError,
            OverflowError,
            RecursionError,
            UnicodeEncodeError,
        ) as exc:
            raise MemoryValidationError("value must be JSON serializable") from exc
        try:
            size = len(serialized.encode("utf-8"))
        except UnicodeEncodeError as exc:
            raise MemoryValidationError("value must contain valid UTF-8 text") from exc
        if size > _MAX_VALUE_BYTES:
            raise MemoryValidationError("value exceeds the memory size limit")
        return serialized

    @staticmethod
    def _validate_json_value(value: Any) -> None:
        MemoryManager._validate_json_value_with_limits(value, depth=0, seen=set())

    @staticmethod
    def _validate_json_value_with_limits(
        value: Any,
        *,
        depth: int,
        seen: set[int],
    ) -> None:
        if depth > 100:
            raise ValueError("value exceeds the supported nesting depth")
        if value is None or isinstance(value, (bool, str)):
            if isinstance(value, str):
                value.encode("utf-8")
            return
        if isinstance(value, int):
            return
        if isinstance(value, float):
            if not math.isfinite(value):
                raise ValueError("value contains a non-finite number")
            return
        if isinstance(value, list):
            identity = id(value)
            if identity in seen:
                raise ValueError("value contains a cycle")
            seen.add(identity)
            for item in value:
                MemoryManager._validate_json_value_with_limits(
                    item,
                    depth=depth + 1,
                    seen=seen,
                )
            seen.remove(identity)
            return
        if isinstance(value, dict):
            identity = id(value)
            if identity in seen:
                raise ValueError("value contains a cycle")
            seen.add(identity)
            for key, item in value.items():
                if not isinstance(key, str):
                    raise ValueError("JSON object keys must be strings")
                key.encode("utf-8")
                MemoryManager._validate_json_value_with_limits(
                    item,
                    depth=depth + 1,
                    seen=seen,
                )
            seen.remove(identity)
            return
        raise TypeError("value contains an unsupported JSON type")

    @staticmethod
    def _has_supported_schema(connection: sqlite3.Connection) -> bool:
        """Validate an existing schema using SELECTs only; never initialize on read."""
        metadata_exists = connection.execute(
            "SELECT 1 FROM sqlite_master WHERE type='table' AND name='memory_metadata'"
        ).fetchone()
        items_exists = connection.execute(
            "SELECT 1 FROM sqlite_master WHERE type='table' AND name='memory_items'"
        ).fetchone()

        if not metadata_exists and not items_exists:
            return False
        if not metadata_exists or not items_exists:
            raise MemoryStorageError("The memory database has an incomplete schema")

        row = connection.execute(
            "SELECT value FROM memory_metadata WHERE name = 'schema_version'"
        ).fetchone()
        if row is None:
            raise MemoryStorageError("The memory database has no schema version")
        try:
            version = int(row[0])
        except (TypeError, ValueError) as exc:
            raise MemoryStorageError("The memory database has an invalid schema") from exc
        if version != _SCHEMA_VERSION:
            raise MemoryStorageError("The memory database uses an unsupported schema")
        return True

    @staticmethod
    def _initialize_schema(connection: sqlite3.Connection) -> None:
        metadata_exists = connection.execute(
            "SELECT 1 FROM sqlite_master WHERE type='table' AND name='memory_metadata'"
        ).fetchone()
        items_exists = connection.execute(
            "SELECT 1 FROM sqlite_master WHERE type='table' AND name='memory_items'"
        ).fetchone()

        if metadata_exists:
            row = connection.execute(
                "SELECT value FROM memory_metadata WHERE name = 'schema_version'"
            ).fetchone()
            if row is None:
                raise MemoryStorageError("The memory database has no schema version")
            try:
                version = int(row[0])
            except (TypeError, ValueError) as exc:
                raise MemoryStorageError("The memory database has an invalid schema") from exc
            if version != _SCHEMA_VERSION:
                raise MemoryStorageError("The memory database uses an unsupported schema")
        elif items_exists:
            raise MemoryStorageError("The memory database is missing schema metadata")
        else:
            connection.execute(
                "CREATE TABLE memory_metadata "
                "(name TEXT PRIMARY KEY, value TEXT NOT NULL)"
            )
            connection.execute(
                "INSERT INTO memory_metadata (name, value) VALUES ('schema_version', ?)",
                (str(_SCHEMA_VERSION),),
            )

        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS memory_items (
                key TEXT PRIMARY KEY,
                value_json TEXT NOT NULL,
                created_at REAL NOT NULL,
                expires_at REAL
            )
            """
        )
        connection.execute(
            "CREATE INDEX IF NOT EXISTS idx_memory_items_expires "
            "ON memory_items(expires_at)"
        )

    @staticmethod
    def _row_to_record(row: sqlite3.Row) -> dict[str, Any]:
        try:
            key = row["key"]
            if not isinstance(key, str) or not _KEY_PATTERN.fullmatch(key):
                raise MemoryValidationError("The memory database contains an invalid key")
            for timestamp_name in ("created_at", "expires_at"):
                timestamp = row[timestamp_name]
                if timestamp_name == "expires_at" and timestamp is None:
                    continue
                if (
                    isinstance(timestamp, bool)
                    or not isinstance(timestamp, (int, float))
                    or not math.isfinite(timestamp)
                ):
                    raise MemoryValidationError(
                        "The memory database contains an invalid timestamp"
                    )
            value = json.loads(
                row["value_json"],
                parse_constant=MemoryManager._reject_json_constant,
                parse_float=MemoryManager._parse_json_float,
            )
            MemoryManager._validate_json_value(value)
        except (
            json.JSONDecodeError,
            MemoryValidationError,
            ValueError,
            OverflowError,
            RecursionError,
            UnicodeEncodeError,
        ) as exc:
            raise MemoryStorageError("The memory database contains invalid stored data") from exc
        return {
            "key": row["key"],
            "value": value,
            "created_at": row["created_at"],
            "expires_at": row["expires_at"],
        }

    @staticmethod
    def _reject_json_constant(value: str) -> Any:
        raise MemoryValidationError("Non-standard JSON constants are not allowed")

    @staticmethod
    def _parse_json_float(value: str) -> float:
        parsed = float(value)
        if not math.isfinite(parsed):
            raise MemoryValidationError("Non-finite stored numbers are not allowed")
        return parsed
