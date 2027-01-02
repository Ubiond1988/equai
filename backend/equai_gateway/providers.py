from typing import Any
import httpx
from .config import Settings


class ProviderError(RuntimeError):
    pass


class OllamaProvider:
    def __init__(self, settings: Settings):
        self.settings = settings

    async def available(self) -> bool:
        try:
            async with httpx.AsyncClient(timeout=3) as client:
                response = await client.get(f"{self.settings.ollama_url}/api/tags")
                response.raise_for_status()
                return True
        except (httpx.HTTPError, ValueError):
            return False

    async def chat(self, messages: list[dict[str, str]], model: str | None = None) -> str:
        payload = {"model": model or self.settings.ollama_model, "messages": messages, "stream": False}
        try:
            async with httpx.AsyncClient(timeout=self.settings.timeout_seconds) as client:
                response = await client.post(f"{self.settings.ollama_url}/api/chat", json=payload)
                response.raise_for_status()
                data: dict[str, Any] = response.json()
                return str(data.get("message", {}).get("content", ""))
        except (httpx.HTTPError, ValueError, TypeError) as exc:
            raise ProviderError(f"Local Ollama request failed: {exc}") from exc


class OpenAICompatibleProvider:
    """Optional remote adapter. Enabled only by explicit opt-in and free-tier config."""
    def __init__(self, settings: Settings):
        self.settings = settings

    async def chat(self, messages: list[dict[str, str]]) -> str:
        headers = {"Authorization": f"Bearer {self.settings.remote_api_key}"}
        payload = {"model": self.settings.remote_model, "messages": messages, "stream": False}
        try:
            async with httpx.AsyncClient(timeout=self.settings.timeout_seconds) as client:
                response = await client.post(
                    f"{self.settings.remote_base_url}/chat/completions",
                    headers=headers,
                    json=payload,
                )
                response.raise_for_status()
                data: dict[str, Any] = response.json()
                return str(data["choices"][0]["message"]["content"])
        except (httpx.HTTPError, ValueError, KeyError, IndexError, TypeError) as exc:
            raise ProviderError(f"Configured remote provider failed: {exc}") from exc
