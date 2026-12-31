"""Local SQLite audit log with a verifiable hash chain and no prompt storage."""
from __future__ import annotations

import hashlib
import json
import math
import sqlite3
import time
from pathlib import Path
from typing import Any


class AuditStorageError(RuntimeError):
    """Raised when the audit database cannot be read or written safely."""


class AuditLog:
    """Append-only audit records for metadata, never raw action payloads.

    SQLite triggers guard against ordinary UPDATE/DELETE statements. The hash
    chain makes accidental or unsophisticated tampering detectable, but this
    is not WORM storage and does not defend against an administrator who can
    replace the database or its schema.
    """

    _GENESIS = "0" * 64
    _EVENT_TYPES = frozenset({
        "run.proposed", "run.validated", "run.waiting_approval", "run.approved",
        "run.denied", "run.started", "run.succeeded", "run.failed", "run.cancelled",
    })

    def __init__(self, db_path: str | Path, *, clock=time.time) -> None:
        if not isinstance(db_path, (str, Path)) or not str(db_path) or "\x00" in str(db_path):
            raise ValueError("db_path must be a valid filesystem path")
        self.db_path = Path(db_path).expanduser()
        self._clock = clock
        self._initialize()

    def append(
        self,
        *,
        event_type: str,
        actor_id: str,
        workspace_id: str,
        run_id: str,
        outcome: str,
        payload_digest: str | None = None,
    ) -> dict[str, Any]:
        if event_type not in self._EVENT_TYPES:
            raise ValueError("event_type is not in the audit allowlist")
        for name, value in (("actor_id", actor_id), ("workspace_id", workspace_id), ("run_id", run_id), ("outcome", outcome)):
            if not isinstance(value, str) or not value or len(value) > 128:
                raise ValueError(f"{name} must be a non-empty string of at most 128 characters")
        if payload_digest is not None and (
            not isinstance(payload_digest, str) or len(payload_digest) != 64
            or any(ch not in "0123456789abcdef" for ch in payload_digest)
        ):
            raise ValueError("payload_digest must be a lowercase SHA-256 digest")

        event = {
            "occurred_at": self._clock(),
            "event_type": event_type,
            "actor_id": actor_id,
            "workspace_id": workspace_id,
            "run_id": run_id,
            "outcome": outcome,
            "payload_digest": payload_digest,
        }
        if not math.isfinite(event["occurred_at"]):
            raise ValueError("audit clock must return a finite timestamp")
        encoded = json.dumps(event, sort_keys=True, separators=(",", ":"), allow_nan=False)
        try:
            with sqlite3.connect(self.db_path, timeout=5) as connection:
                connection.execute("BEGIN IMMEDIATE")
                previous = connection.execute(
                    "SELECT event_hash FROM audit_events ORDER BY sequence DESC LIMIT 1"
                ).fetchone()
                previous_hash = previous[0] if previous else self._GENESIS
                event_hash = self._hash(previous_hash, encoded)
                cursor = connection.execute(
                    "INSERT INTO audit_events (event_json, previous_hash, event_hash) VALUES (?, ?, ?)",
                    (encoded, previous_hash, event_hash),
                )
                return {"sequence": cursor.lastrowid, **event, "previous_hash": previous_hash, "event_hash": event_hash}
        except (OSError, sqlite3.Error) as exc:
            raise AuditStorageError("Unable to append the local audit record") from exc

    def list_events(self) -> list[dict[str, Any]]:
        try:
            with sqlite3.connect(f"file:{self.db_path.resolve()}?mode=ro", uri=True, timeout=5) as connection:
                rows = connection.execute(
                    "SELECT sequence, event_json, previous_hash, event_hash FROM audit_events ORDER BY sequence"
                ).fetchall()
        except (OSError, sqlite3.Error) as exc:
            raise AuditStorageError("Unable to read the local audit log") from exc
        try:
            return [
                {"sequence": seq, **json.loads(raw), "previous_hash": previous, "event_hash": digest}
                for seq, raw, previous, digest in rows
            ]
        except (json.JSONDecodeError, TypeError) as exc:
            raise AuditStorageError("The local audit log contains malformed event data") from exc

    def verify(self) -> bool:
        previous = self._GENESIS
        try:
            records = self.list_events()
        except AuditStorageError:
            return False
        for record in records:
            try:
                raw = {key: record[key] for key in (
                    "occurred_at", "event_type", "actor_id", "workspace_id", "run_id", "outcome", "payload_digest"
                )}
                encoded = json.dumps(raw, sort_keys=True, separators=(",", ":"), allow_nan=False)
                if record["previous_hash"] != previous:
                    return False
                expected = self._hash(previous, encoded)
                if record["event_hash"] != expected:
                    return False
                previous = expected
            except (KeyError, TypeError, ValueError):
                return False
        return True

    @staticmethod
    def _hash(previous_hash: str, encoded_event: str) -> str:
        return hashlib.sha256((previous_hash + encoded_event).encode("utf-8")).hexdigest()

    def _initialize(self) -> None:
        try:
            self.db_path.parent.mkdir(parents=True, exist_ok=True)
            with sqlite3.connect(self.db_path, timeout=5) as connection:
                connection.execute(
                    "CREATE TABLE IF NOT EXISTS audit_events ("
                    "sequence INTEGER PRIMARY KEY AUTOINCREMENT, "
                    "event_json TEXT NOT NULL, previous_hash TEXT NOT NULL, event_hash TEXT NOT NULL UNIQUE)"
                )
                connection.execute(
                    "CREATE TRIGGER IF NOT EXISTS audit_events_no_update "
                    "BEFORE UPDATE ON audit_events BEGIN SELECT RAISE(ABORT, 'audit log is append-only'); END"
                )
                connection.execute(
                    "CREATE TRIGGER IF NOT EXISTS audit_events_no_delete "
                    "BEFORE DELETE ON audit_events BEGIN SELECT RAISE(ABORT, 'audit log is append-only'); END"
                )
        except (OSError, sqlite3.Error) as exc:
            raise AuditStorageError("Unable to initialize the local audit database") from exc
