import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker.js";

test("health endpoint returns safe status", async () => {
  const response = await worker.fetch(new Request("https://gateway.example/health"), {});
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    ok: true, service: "EquaAI Gateway", mode: "private-preview"
  });
});

test("allows the GitHub Pages app origin", async () => {
  const response = await worker.fetch(new Request("https://gateway.example/health", {
    headers: { Origin: "https://ubiond1988.github.io" }
  }), {});
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("access-control-allow-origin"), "https://ubiond1988.github.io");
});

test("allows the EquaAI Cloudflare frontend origin", async () => {
  const response = await worker.fetch(new Request("https://gateway.example/health", {
    headers: { Origin: "https://equai.ubiond1988.workers.dev" }
  }), {});
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("access-control-allow-origin"), "https://equai.ubiond1988.workers.dev");
});

test("rejects unapproved browser origins", async () => {
  const response = await worker.fetch(new Request("https://gateway.example/health", {
    headers: { Origin: "https://example.org" }
  }), {});
  assert.equal(response.status, 403);
});

test("chat endpoint requires gateway token", async () => {
  const response = await worker.fetch(new Request("https://gateway.example/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages: [{ role: "user", content: "Ciao" }] })
  }), { EQUAAI_GATEWAY_TOKEN: "private-token", GROQ_API_KEY: "test", GROQ_MODEL: "test-model" });
  assert.equal(response.status, 401);
});

test("rejects oversized streamed body when Content-Length is absent", async () => {
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(256_001));
      controller.close();
    }
  });
  const response = await worker.fetch(new Request("https://gateway.example/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": "Bearer private-token",
      "CF-Connecting-IP": "198.51.100.42"
    },
    body,
    duplex: "half"
  }), {
    EQUAAI_GATEWAY_TOKEN: "private-token",
    GROQ_API_KEY: "test",
    GROQ_MODEL: "test-model"
  });
  assert.equal(response.status, 413);
});

test("models endpoint lists the configured provider model", async () => {
  const response = await worker.fetch(new Request("https://gateway.example/v1/models"), {
    GROQ_API_KEY: "test-key",
    GROQ_MODEL: "test-model"
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    object: "list",
    data: [{ id: "test-model", object: "model", created: 0, owned_by: "groq" }]
  });
});

test("models endpoint returns an empty list when no provider is configured", async () => {
  const response = await worker.fetch(new Request("https://gateway.example/v1/models"), {});
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { object: "list", data: [] });
});
