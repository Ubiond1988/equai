import pytest
from equai_gateway.config import Settings
from equai_gateway.router import FreeFirstRouter, classify_task
from equai_gateway.providers import ProviderError


class FakeLocal:
    def __init__(self, ready=True): self.ready = ready; self.calls = 0
    async def available(self): return self.ready
    async def chat(self, messages, model=None): self.calls += 1; return "local answer"


class FakeRemote:
    def __init__(self): self.calls = 0
    async def chat(self, messages): self.calls += 1; return "remote answer"


@pytest.mark.asyncio
async def test_auto_prefers_local_even_when_remote_enabled():
    settings = Settings(allow_remote=True, remote_base_url="https://example.test/v1", remote_model="free-model", remote_api_key="secret", remote_access_class="free")
    local, remote = FakeLocal(), FakeRemote()
    result = await FreeFirstRouter(settings, local, remote).route([{"role": "user", "content": "hello"}])
    assert result.provider == "ollama-local"
    assert remote.calls == 0


@pytest.mark.asyncio
async def test_auto_remote_fallback_requires_per_request_consent():
    settings = Settings(allow_remote=True, remote_base_url="https://example.test/v1", remote_model="free-model", remote_api_key="secret", remote_access_class="free")
    remote = FakeRemote()
    router = FreeFirstRouter(settings, FakeLocal(ready=False), remote)
    with pytest.raises(ProviderError):
        await router.route([{"role": "user", "content": "hello"}], "auto")
    assert remote.calls == 0
    result = await router.route([{"role": "user", "content": "hello"}], "auto", allow_remote_for_request=True)
    assert result.provider == "configured-free-remote"
    assert remote.calls == 1


@pytest.mark.asyncio
async def test_explicit_remote_requires_per_request_consent():
    settings = Settings(allow_remote=True, remote_base_url="https://example.test/v1",
                        remote_model="free-model", remote_api_key="secret",
                        remote_access_class="free")
    remote = FakeRemote()
    router = FreeFirstRouter(settings, FakeLocal(ready=True), remote)
    with pytest.raises(ProviderError, match="explicit consent"):
        await router.route([{"role": "user", "content": "hello"}], "remote",
                           allow_remote_for_request=False)
    assert remote.calls == 0

    result = await router.route([{"role": "user", "content": "hello"}], "remote",
                                allow_remote_for_request=True)
    assert result.provider == "configured-free-remote"
    assert remote.calls == 1


@pytest.mark.asyncio
async def test_remote_is_blocked_by_default():
    settings = Settings()
    router = FreeFirstRouter(settings, FakeLocal(ready=False), FakeRemote())
    with pytest.raises(ProviderError):
        await router.route([{"role": "user", "content": "hello"}], "auto")


@pytest.mark.asyncio
async def test_paid_remote_is_never_used():
    settings = Settings(allow_remote=True, remote_base_url="https://example.test/v1", remote_model="model", remote_api_key="secret", remote_access_class="paid")
    remote = FakeRemote()
    router = FreeFirstRouter(settings, FakeLocal(ready=False), remote)
    with pytest.raises(ProviderError):
        await router.route([{"role": "user", "content": "hello"}], "remote")
    assert remote.calls == 0


def test_task_classification_is_transparent_and_basic():
    assert classify_task([{"role": "user", "content": "Scrivi codice Python"}]) == "coding"
    assert classify_task([{"role": "user", "content": "Traduci questa frase"}]) == "translation"
    assert classify_task([{"role": "user", "content": "Ciao"}]) == "general"
