import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker.js";

const freeModelsResponse = {
  object: "list",
  data: [
    { id: "openai/gpt-oss-20b", object: "model", created: 1, owned_by: "OpenAI", active: true },
    { id: "openai/gpt-oss-120b", object: "model", created: 2, owned_by: "OpenAI", active: true },
    { id: "llama-3.1-8b-instant", object: "model", created: 3, owned_by: "Meta", active: true },
    { id: "openai/gpt-oss-safeguard-20b", object: "model", created: 4, owned_by: "OpenAI", active: false }
  ]
};

async function withMockedFetch(mock, action) {
  const original = globalThis.fetch;
  globalThis.fetch = mock;
  try {
    return await action();
  } finally {
    globalThis.fetch = original;
  }
}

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

test("rejects the retired EquaAI frontend Worker origin", async () => {
  const response = await worker.fetch(new Request("https://gateway.example/health", {
    headers: { Origin: "https://equai.ubiond1988.workers.dev" }
  }), {});
  assert.equal(response.status, 403);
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
  }), { EQUAAI_GATEWAY_TOKEN: "private-token", GROQ_API_KEY: "test" });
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
    GROQ_API_KEY: "test"
  });
  assert.equal(response.status, 413);
});

test("models endpoint discovers only active Free-plan chat models from Groq", async () => {
  await withMockedFetch(async (url, init) => {
    assert.equal(String(url), "https://api.groq.com/openai/v1/models");
    assert.equal(init.headers.authorization, "Bearer test-key");
    return new Response(JSON.stringify(freeModelsResponse), { status: 200 });
  }, async () => {
    const response = await worker.fetch(new Request("https://gateway.example/v1/models"), {
      GROQ_API_KEY: "test-key"
    });
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.deepEqual(result.data.map((model) => model.id), [
      "openai/gpt-oss-20b",
      "openai/gpt-oss-120b"
    ]);
    assert.equal(result.equai.default_model, "openai/gpt-oss-20b");
    assert.equal(result.equai.default_model_available, true);
    assert.equal(result.equai.ready, true);
  });
});

test("models endpoint explains when the Groq API key is missing", async () => {
  const response = await worker.fetch(new Request("https://gateway.example/v1/models"), {});
  assert.equal(response.status, 503);
  const result = await response.json();
  assert.deepEqual(result.data, []);
  assert.equal(result.error.code, "missing_api_key");
});

test("models endpoint reports an unavailable configured model without silently switching", async () => {
  await withMockedFetch(async () => new Response(JSON.stringify({
    object: "list",
    data: [{ id: "openai/gpt-oss-20b", active: true }]
  }), { status: 200 }), async () => {
    const response = await worker.fetch(new Request("https://gateway.example/v1/models"), {
      GROQ_API_KEY: "test-key",
      GROQ_MODEL: "openai/gpt-oss-120b"
    });
    const result = await response.json();
    assert.equal(result.equai.default_model_available, false);
    assert.equal(result.error.code, "default_model_unavailable");
  });
});

test("chat uses the safe default Free-plan model when no model variable is set", async () => {
  let sentPayload;
  await withMockedFetch(async (url, init) => {
    assert.equal(String(url), "https://api.groq.com/openai/v1/chat/completions");
    sentPayload = JSON.parse(init.body);
    return new Response(JSON.stringify({
      choices: [{ message: { content: "Ciao da EquaAI!" } }]
    }), { status: 200 });
  }, async () => {
    const response = await worker.fetch(new Request("https://gateway.example/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer private-token",
        "CF-Connecting-IP": "198.51.100.43"
      },
      body: JSON.stringify({ messages: [{ role: "user", content: "Ciao" }] })
    }), {
      EQUAAI_GATEWAY_TOKEN: "private-token",
      GROQ_API_KEY: "test-key"
    });
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.choices[0].message.content, "Ciao da EquaAI!");
    assert.equal(sentPayload.model, "openai/gpt-oss-20b");
    assert.equal(result.equai_routing.model, "openai/gpt-oss-20b");
  });
});

test("chat falls back to the safe default when a stale or non-allowlisted model is configured", async () => {
  let sentPayload;
  await withMockedFetch(async (_url, init) => {
    sentPayload = JSON.parse(init.body);
    return new Response(JSON.stringify({
      choices: [{ message: { content: "Risposta di fallback" } }]
    }), { status: 200 });
  }, async () => {
    const response = await worker.fetch(new Request("https://gateway.example/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer private-token",
        "CF-Connecting-IP": "198.51.100.44"
      },
      body: JSON.stringify({ messages: [{ role: "user", content: "Ciao" }] })
    }), {
      EQUAAI_GATEWAY_TOKEN: "private-token",
      GROQ_API_KEY: "test-key",
      GROQ_MODEL: "some/paid-model"
    });
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(sentPayload.model, "openai/gpt-oss-20b");
    assert.equal(result.equai_routing.model_source, "safe-default-fallback");
  });
});
