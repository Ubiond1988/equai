import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker.js";

const origin = "https://ubiond1988.github.io";
const messages = [{ role: "user", content: "Ciao" }];

function aiBinding(result = { response: "Ciao da Workers AI!" }) {
  return {
    run: async (model, payload) => {
      assert.equal(model, "@cf/openai/gpt-oss-20b");
      assert.deepEqual(payload.messages, messages);
      return result;
    }
  };
}

function chatRequest(body = { messages }, ip = "198.51.100.10") {
  return new Request("https://gateway.example/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "CF-Connecting-IP": ip
    },
    body: JSON.stringify(body)
  });
}

test("health endpoint returns safe status", async () => {
  const response = await worker.fetch(new Request("https://gateway.example/health"), {});
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    ok: true, service: "EquaAI Gateway", mode: "public-demo", authentication: "disabled"
  });
});

test("allows the GitHub Pages app origin", async () => {
  const response = await worker.fetch(new Request("https://gateway.example/health", {
    headers: { Origin: origin }
  }), {});
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("access-control-allow-origin"), origin);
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

test("chat endpoint accepts requests without authorization in public demo mode", async () => {
  const response = await worker.fetch(new Request("https://gateway.example/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages })
  }), { AI: aiBinding() });
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.choices[0].message.content, "Ciao da Workers AI!");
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
      "CF-Connecting-IP": "198.51.100.42"
    },
    body,
    duplex: "half"
  }), {});
  assert.equal(response.status, 413);
});

test("models endpoint advertises the fixed Workers AI model and readiness", async () => {
  const response = await worker.fetch(new Request("https://gateway.example/v1/models"), {
    AI: aiBinding()
  });
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.deepEqual(result.data.map((model) => model.id), ["@cf/openai/gpt-oss-20b"]);
  assert.equal(result.equai.provider, "cloudflare-workers-ai");
  assert.equal(result.equai.default_model_available, true);
  assert.equal(result.equai.ready, true);
});

test("models endpoint explains that the AI binding is missing", async () => {
  const response = await worker.fetch(new Request("https://gateway.example/v1/models"), {});
  assert.equal(response.status, 503);
  const result = await response.json();
  assert.deepEqual(result.data.map((model) => model.id), ["@cf/openai/gpt-oss-20b"]);
  assert.equal(result.error.code, "missing_ai_binding");
  assert.equal(result.equai.ready, false);
});

test("providers endpoint reports Workers AI as the automatic provider", async () => {
  const response = await worker.fetch(new Request("https://gateway.example/v1/providers"), {
    AI: aiBinding()
  });
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.selection, "automatic");
  assert.equal(result.providers[0].provider, "cloudflare-workers-ai");
  assert.equal(result.ready, true);
});

test("chat uses Workers AI without a third-party API key", async () => {
  let called = false;
  const AI = {
    run: async (model, payload) => {
      called = true;
      assert.equal(model, "@cf/openai/gpt-oss-20b");
      assert.deepEqual(payload.messages, messages);
      assert.equal(payload.max_tokens, 1200);
      return { response: "Ciao da Workers AI!" };
    }
  };
  const response = await worker.fetch(chatRequest(), {
    AI
  });
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(called, true);
  assert.equal(result.choices[0].message.content, "Ciao da Workers AI!");
  assert.equal(result.equai_routing.provider, "cloudflare-workers-ai");
  assert.equal(result.equai_routing.model, "@cf/openai/gpt-oss-20b");
});

test("chat reports a missing AI binding clearly", async () => {
  const response = await worker.fetch(chatRequest(), {});
  assert.equal(response.status, 503);
  const result = await response.json();
  assert.equal(result.error.code, "missing_ai_binding");
});

test("chat returns a controlled error when Workers AI fails", async () => {
  const AI = { run: async () => { throw new Error("provider unavailable"); } };
  const response = await worker.fetch(chatRequest(), {
    AI
  });
  assert.equal(response.status, 502);
  const result = await response.json();
  assert.equal(result.error.code, "workers_ai_request_failed");
});

test("chat rejects invalid message payloads", async () => {
  const response = await worker.fetch(chatRequest({ messages: [] }), {
    AI: aiBinding()
  });
  assert.equal(response.status, 400);
});


function searchRequest(body, ip = "198.51.100.90") {
  return new Request("https://gateway.example/v1/search", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "CF-Connecting-IP": ip,
      Origin: origin
    },
    body: JSON.stringify(body)
  });
}

test("web search returns safe clickable DuckDuckGo result records", async () => {
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const url = new URL(String(input));
    assert.equal(url.hostname, "html.duckduckgo.com");
    assert.equal(url.searchParams.get("q"), "EquaAI accessibile");
    return new Response(
      '<div class="result"><a class="result__a" href="https://example.org/risorsa?a=1&amp;b=2">Risorsa &amp; guida</a><a class="result__snippet">Estratto utile dalla pagina.</a></div>',
      { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
    );
  };
  try {
    const response = await worker.fetch(searchRequest({ query: "EquaAI accessibile", limit: 6 }), {});
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("access-control-allow-origin"), origin);
    const result = await response.json();
    assert.equal(result.provider, "DuckDuckGo");
    assert.equal(result.count, 1);
    assert.equal(result.results[0].title, "Risorsa & guida");
    assert.equal(result.results[0].url, "https://example.org/risorsa?a=1&b=2");
    assert.equal(result.results[0].snippet, "Estratto utile dalla pagina.");
    assert.equal(result.results[0].domain, "example.org");
  } finally {
    globalThis.fetch = previousFetch;
  }
});

test("web search rejects empty or overly long queries", async () => {
  const empty = await worker.fetch(searchRequest({ query: " " }, "198.51.100.91"), {});
  assert.equal(empty.status, 400);
  const long = await worker.fetch(searchRequest({ query: "x".repeat(401) }, "198.51.100.92"), {});
  assert.equal(long.status, 400);
});

test("web search rate-limits repeated requests per IP", async () => {
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("", { status: 200 });
  try {
    const ip = "198.51.100.93";
    for (let i = 0; i < 8; i++) {
      const response = await worker.fetch(searchRequest({ query: "test" }, ip), {});
      assert.equal(response.status, 200);
    }
    const limited = await worker.fetch(searchRequest({ query: "test" }, ip), {});
    assert.equal(limited.status, 429);
  } finally {
    globalThis.fetch = previousFetch;
  }
});


test("Project Manager draft PR endpoint fails closed until GitHub App secrets are configured", async () => {
  const response = await worker.fetch(new Request("https://gateway.example/v1/project-manager/draft-pr", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin },
    body: JSON.stringify({ title: "Test change", body: "Test", changes: [{ path: "docs/test.md", content: "test" }] })
  }), {});
  assert.equal(response.status, 503);
  assert.equal(response.headers.get("access-control-allow-origin"), origin);
  const result = await response.json();
  assert.equal(result.error.code, "project_manager_not_configured");
});

test("Project Manager draft PR endpoint rejects missing or invalid authorization", async () => {
  const env = {
    EQUAAI_PM_TOKEN: "x".repeat(40),
    GITHUB_APP_ID: "123",
    GITHUB_APP_INSTALLATION_ID: "456",
    GITHUB_APP_PRIVATE_KEY: "private-key-placeholder"
  };
  const response = await worker.fetch(new Request("https://gateway.example/v1/project-manager/draft-pr", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin },
    body: JSON.stringify({ title: "Test change", body: "Test", changes: [{ path: "docs/test.md", content: "test" }] })
  }), env);
  assert.equal(response.status, 401);
  assert.equal((await response.json()).error.code, "unauthorized");
});

test("Project Manager draft PR endpoint validates file paths and payload before GitHub access", async () => {
  const env = {
    EQUAAI_PM_TOKEN: "x".repeat(40),
    GITHUB_APP_ID: "123",
    GITHUB_APP_INSTALLATION_ID: "456",
    GITHUB_APP_PRIVATE_KEY: "private-key-placeholder"
  };
  const response = await worker.fetch(new Request("https://gateway.example/v1/project-manager/draft-pr", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + env.EQUAAI_PM_TOKEN,
      Origin: origin
    },
    body: JSON.stringify({ title: "Test change", body: "Test", changes: [{ path: "../README.md", content: "test" }] })
  }), env);
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error.code, "invalid_file_change");
});

test("Project Manager draft PR endpoint does not accept GET", async () => {
  const response = await worker.fetch(new Request("https://gateway.example/v1/project-manager/draft-pr", {
    headers: { Origin: origin }
  }), {});
  assert.equal(response.status, 405);
});
