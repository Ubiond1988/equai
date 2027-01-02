from dataclasses import dataclass
import os


def _bool(name: str, default: bool = False) -> bool:
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


@dataclass(frozen=True)
class Settings:
    ollama_url: str = os.getenv("EQUAAI_OLLAMA_URL", "http://127.0.0.1:11434").rstrip("/")
    ollama_model: str = os.getenv("EQUAAI_OLLAMA_MODEL", "qwen2.5:1.5b")
    allow_remote: bool = _bool("EQUAAI_ALLOW_REMOTE", False)
    remote_base_url: str = os.getenv("EQUAAI_REMOTE_BASE_URL", "").rstrip("/")
    remote_model: str = os.getenv("EQUAAI_REMOTE_MODEL", "")
    remote_api_key: str = os.getenv("EQUAAI_REMOTE_API_KEY", "")
    remote_access_class: str = os.getenv("EQUAAI_REMOTE_ACCESS_CLASS", "free").lower()
    timeout_seconds: float = float(os.getenv("EQUAAI_REQUEST_TIMEOUT_SECONDS", "90"))

    @property
    def remote_is_eligible(self) -> bool:
        return bool(
            self.allow_remote
            and self.remote_base_url
            and self.remote_model
            and self.remote_api_key
            and self.remote_access_class == "free"
        )
