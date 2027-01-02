from dataclasses import dataclass
from .config import Settings
from .providers import OllamaProvider, OpenAICompatibleProvider, ProviderError


@dataclass
class RouteResult:
    content: str
    provider: str
    model: str
    privacy: str


def classify_task(messages: list[dict[str, str]]) -> str:
    """Small transparent heuristic; replaceable by a local classifier later."""
    text = " ".join(item.get("content", "") for item in messages if item.get("role") == "user").lower()
    if any(word in text for word in ("python", "javascript", "typescript", "programma", "codice", "debug", "sql")):
        return "coding"
    if any(word in text for word in ("traduci", "translate", "traduzione", "translation")):
        return "translation"
    if any(word in text for word in ("matematica", "dimostra", "dimostrazione", "calcola", "equazione", "prove")):
        return "reasoning"
    return "general"


class FreeFirstRouter:
    def __init__(self, settings: Settings | None = None, local=None, remote=None):
        self.settings = settings or Settings()
        self.local = local or OllamaProvider(self.settings)
        self.remote = remote or OpenAICompatibleProvider(self.settings)

    async def route(
        self,
        messages: list[dict[str, str]],
        requested_provider: str = "auto",
        allow_remote_for_request: bool = False,
    ) -> RouteResult:
        if requested_provider not in {"auto", "local", "remote"}:
            raise ValueError("provider must be auto, local, or remote")
        # Consent is per request, including an explicit remote-provider choice.
        # Global provider eligibility alone must never authorize data egress.
        if requested_provider == "remote" and not allow_remote_for_request:
            raise ProviderError("Remote processing requires explicit consent for this request.")
        if requested_provider in {"auto", "local"}:
            if await self.local.available():
                model = self.settings.ollama_model
                answer = await self.local.chat(messages, model=model)
                return RouteResult(answer, "ollama-local", model, "local")
            if requested_provider == "local":
                raise ProviderError("Local model is unavailable. Start Ollama and download a model.")
        if requested_provider == "auto" and not allow_remote_for_request:
            raise ProviderError("Local model unavailable. Enable remote processing for this request to use a remote provider.")
        if not self.settings.remote_is_eligible:
            raise ProviderError("Remote access is disabled or not configured as free. No paid request was sent.")
        answer = await self.remote.chat(messages)
        return RouteResult(answer, "configured-free-remote", self.settings.remote_model, "remote")
