"""Typed, dependency-free contracts for EquaAI's bounded agent foundation.

This package is deliberately not wired to an execution endpoint. Callers must
supply an authenticated principal and enforce the returned policy decision at
both the gateway and the eventual tool boundary.
"""
from __future__ import annotations

import hashlib
import json
import math
import re
from dataclasses import dataclass, field
from enum import Enum
from typing import Any, Mapping
from types import MappingProxyType

_IDENTIFIER = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$")
_MAX_ACTION_BYTES = 64 * 1024


class ActionRisk(str, Enum):
    READ_ONLY = "read_only"
    WRITE = "write"
    EXTERNAL = "external"
    FINANCIAL = "financial"
    PHYSICAL = "physical"
    DESTRUCTIVE = "destructive"


class DataClassification(str, Enum):
    PUBLIC = "public"
    INTERNAL = "internal"
    PERSONAL = "personal"
    SECRET = "secret"


class RunState(str, Enum):
    PROPOSED = "proposed"
    VALIDATED = "validated"
    WAITING_APPROVAL = "waiting_for_approval"
    READY = "ready"
    APPROVED = "approved"
    RUNNING = "running"
    SUCCEEDED = "succeeded"
    FAILED = "failed"
    DENIED = "denied"
    CANCELLED = "cancelled"


@dataclass(frozen=True, slots=True)
class Principal:
    """A principal asserted by an upstream authentication boundary.

    This value object is not authentication. Never construct it from
    unverified client input or expose its capabilities directly to a model.
    """

    subject_id: str
    workspace_id: str
    capabilities: frozenset[str] = frozenset()
    active: bool = False

    def __post_init__(self) -> None:
        _validate_identifier(self.subject_id, "subject_id")
        _validate_identifier(self.workspace_id, "workspace_id")
        if not isinstance(self.active, bool):
            raise ValueError("active must be a boolean")
        if not isinstance(self.capabilities, (set, frozenset)):
            raise ValueError("capabilities must be a set of exact capability strings")
        for capability in self.capabilities:
            if not isinstance(capability, str) or not _IDENTIFIER.fullmatch(capability):
                raise ValueError("capabilities must contain valid exact identifiers")
        object.__setattr__(self, "capabilities", frozenset(self.capabilities))


def capability_for(tool_id: str, operation: str) -> str:
    _validate_identifier(tool_id, "tool_id")
    _validate_identifier(operation, "operation")
    return f"{tool_id}:{operation}"


@dataclass(frozen=True, slots=True)
class ActionRequest:
    """A bounded action description; payload content is never written to audit."""

    workspace_id: str
    tool_id: str
    operation: str
    resource: str
    risk: ActionRisk
    data_classification: DataClassification
    payload: Mapping[str, Any]
    requires_remote_consent: bool = False
    consent_reference: str | None = None
    paid: bool = False
    _payload_json: str = field(init=False, repr=False, compare=False)

    def __post_init__(self) -> None:
        _validate_identifier(self.workspace_id, "workspace_id")
        _validate_identifier(self.tool_id, "tool_id")
        _validate_identifier(self.operation, "operation")
        _validate_identifier(self.resource, "resource")
        if not isinstance(self.risk, ActionRisk):
            raise ValueError("risk must be an ActionRisk")
        if not isinstance(self.data_classification, DataClassification):
            raise ValueError("data_classification must be a DataClassification")
        if not isinstance(self.payload, Mapping):
            raise ValueError("payload must be a JSON object")
        if not isinstance(self.requires_remote_consent, bool) or not isinstance(self.paid, bool):
            raise ValueError("consent and paid flags must be booleans")
        if self.consent_reference is not None:
            _validate_identifier(self.consent_reference, "consent_reference")
        normalized = dict(self.payload)
        _validate_json_value(normalized)
        encoded = json.dumps(
            normalized, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False
        ).encode("utf-8")
        if len(encoded) > _MAX_ACTION_BYTES:
            raise ValueError("action payload exceeds the 64 KiB limit")
        object.__setattr__(self, "_payload_json", encoded.decode("utf-8"))
        object.__setattr__(self, "payload", _freeze_json_value(normalized))

    @property
    def required_capability(self) -> str:
        return capability_for(self.tool_id, self.operation)

    @property
    def digest(self) -> str:
        """Stable SHA-256 binding for approvals; raw payload is not returned."""
        value = {
            "workspace_id": self.workspace_id,
            "tool_id": self.tool_id,
            "operation": self.operation,
            "resource": self.resource,
            "risk": self.risk.value,
            "data_classification": self.data_classification.value,
            "payload": json.loads(self._payload_json),
            "requires_remote_consent": self.requires_remote_consent,
            "consent_reference": self.consent_reference,
            "paid": self.paid,
        }
        encoded = json.dumps(
            value, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False
        ).encode("utf-8")
        return hashlib.sha256(encoded).hexdigest()


def _freeze_json_value(value: Any) -> Any:
    if isinstance(value, dict):
        return MappingProxyType({key: _freeze_json_value(item) for key, item in value.items()})
    if isinstance(value, list):
        return tuple(_freeze_json_value(item) for item in value)
    return value


def _validate_identifier(value: str, name: str) -> None:
    if not isinstance(value, str) or not _IDENTIFIER.fullmatch(value):
        raise ValueError(f"{name} must be a 1-128 character identifier")


def _validate_json_value(value: Any, *, depth: int = 0, seen: set[int] | None = None) -> None:
    if depth > 64:
        raise ValueError("payload exceeds the supported nesting depth")
    if seen is None:
        seen = set()
    if value is None or isinstance(value, (bool, str)):
        if isinstance(value, str):
            value.encode("utf-8")
        return
    if isinstance(value, int):
        return
    if isinstance(value, float):
        if not math.isfinite(value):
            raise ValueError("payload numbers must be finite")
        return
    if isinstance(value, list):
        identity = id(value)
        if identity in seen:
            raise ValueError("payload cannot contain circular references")
        seen.add(identity)
        for item in value:
            _validate_json_value(item, depth=depth + 1, seen=seen)
        seen.remove(identity)
        return
    if isinstance(value, dict):
        identity = id(value)
        if identity in seen:
            raise ValueError("payload cannot contain circular references")
        seen.add(identity)
        for key, item in value.items():
            if not isinstance(key, str):
                raise ValueError("payload object keys must be strings")
            key.encode("utf-8")
            _validate_json_value(item, depth=depth + 1, seen=seen)
        seen.remove(identity)
        return
    raise ValueError("payload values must use JSON-compatible types")
