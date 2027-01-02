import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_LOCAL_API_URL,
  normalizeLocalApiUrl,
  getLocalModelId,
  getLocalModelLabel,
  LOCAL_STATUS_CACHE_MS,
  LOCAL_FAILURE_CACHE_MS,
  shouldReuseLocalProviderCheck
} from "./local-provider.mjs";

test("local API defaults to the Android loopback llama.cpp endpoint", () => {
  assert.equal(DEFAULT_LOCAL_API_URL, "http://127.0.0.1:8080/v1");
  assert.equal(normalizeLocalApiUrl(DEFAULT_LOCAL_API_URL), DEFAULT_LOCAL_API_URL);
});

test("local API accepts only loopback HTTP(S) v1 endpoints", () => {
  assert.equal(normalizeLocalApiUrl("http://localhost:8080/v1/"), "http://localhost:8080/v1");
  assert.equal(normalizeLocalApiUrl("http://[::1]:8080/v1"), "http://[::1]:8080/v1");
  assert.equal(normalizeLocalApiUrl("https://127.0.0.1:8080/v1"), "https://127.0.0.1:8080/v1");
  assert.equal(normalizeLocalApiUrl("https://example.com/v1"), "");
  assert.equal(normalizeLocalApiUrl("http://192.168.1.5:8080/v1"), "");
  assert.equal(normalizeLocalApiUrl("http://127.0.0.1:8080/"), "");
  assert.equal(normalizeLocalApiUrl("http://user:pass@127.0.0.1:8080/v1"), "");
  assert.equal(normalizeLocalApiUrl("http://127.0.0.1:8080/v1?token=x"), "");
});

test("model discovery reads the llama.cpp OpenAI-compatible models list", () => {
  assert.equal(getLocalModelId({ data: [{ id: "/data/models/qwen2.5-instruct.gguf" }] }), "/data/models/qwen2.5-instruct.gguf");
  assert.equal(getLocalModelId({ data: [{ object: "model" }] }), "");
  assert.equal(getLocalModelId({ models: [{ id: "qwen" }] }), "");
  assert.equal(getLocalModelLabel("/data/models/qwen2.5-instruct.gguf"), "qwen2.5-instruct.gguf");
});


test("successful local discovery is cached briefly and expires deterministically", () => {
  const state = { available: true, checkedAt: 1000 };
  assert.equal(shouldReuseLocalProviderCheck(state, 1000 + LOCAL_STATUS_CACHE_MS - 1), true);
  assert.equal(shouldReuseLocalProviderCheck(state, 1000 + LOCAL_STATUS_CACHE_MS), false);
  assert.equal(shouldReuseLocalProviderCheck(state, 999), false);
});

test("failed local discovery uses a shorter retry cache", () => {
  const state = { available: false, checkedAt: 1000 };
  assert.equal(shouldReuseLocalProviderCheck(state, 1000 + LOCAL_FAILURE_CACHE_MS - 1), true);
  assert.equal(shouldReuseLocalProviderCheck(state, 1000 + LOCAL_FAILURE_CACHE_MS), false);
});

test("unknown or malformed discovery state is never trusted as cached", () => {
  for (const state of [null, {}, { available: true, checkedAt: 0 }, { available: true, checkedAt: NaN }]) {
    assert.equal(shouldReuseLocalProviderCheck(state, 2000), false);
  }
});
