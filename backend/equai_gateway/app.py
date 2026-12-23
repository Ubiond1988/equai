from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from .config import Settings
from .providers import ProviderError
from .router import FreeFirstRouter, classify_task

app = FastAPI(title="EquaAI Gateway", version="0.1.0", description="Local-first, free-first AI gateway. Remote calls require explicit opt-in.")
settings = Settings()
router = FreeFirstRouter(settings)


class Message(BaseModel):
    role: str = Field(pattern="^(system|user|assistant)$")
    content: str = Field(min_length=1, max_length=100_000)


class ChatRequest(BaseModel):
    messages: list[Message] = Field(min_length=1, max_length=100)
    provider: str = Field(default="auto", pattern="^(auto|local|remote)$")
    allow_remote: bool = False


@app.get("/health")
async def health():
    local_ready = await router.local.available()
    return {
        "status": "ok",
        "policy": {"routing": "free-first", "privacy": "local-first", "remote_opt_in": settings.allow_remote},
        "providers": {"ollama_local": local_ready, "remote_configured_free": settings.remote_is_eligible},
    }


@app.get("/v1/models")
async def models():
    local_ready = await router.local.available()
    result = []
    if local_ready:
        result.append({"id": settings.ollama_model, "provider": "ollama-local", "access": "local", "cost": "no_api_fee"})
    if settings.remote_is_eligible:
        result.append({"id": settings.remote_model, "provider": "configured-remote", "access": "free-tier-configured", "cost": "quota_limited"})
    return {"data": result, "note": "Only configured and currently eligible providers are listed; provider free-tier terms can change."}


@app.post("/v1/chat/completions")
async def chat_completions(request: ChatRequest):
    messages = [message.model_dump() for message in request.messages]
    try:
        result = await router.route(messages, request.provider, request.allow_remote)
    except (ProviderError, ValueError) as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    return {
        "id": "equai-chat",
        "object": "chat.completion",
        "model": result.model,
        "choices": [{"index": 0, "message": {"role": "assistant", "content": result.content}, "finish_reason": "stop"}],
        "equai": {"provider": result.provider, "privacy": result.privacy, "task": classify_task(messages)},
    }
