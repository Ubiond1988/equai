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
