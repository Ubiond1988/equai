const ALLOWED_ORIGINS = new Set([
  "https://ubiond1988.github.io"
]);

const MAX_BODY_BYTES = 256_000;
const MAX_MESSAGES = 30;
const MAX_MESSAGE_CHARS = 8_000;
const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 12;

// Cloudflare Workers AI model: no third-party API key is required.
// Free allocation is limited by Cloudflare's daily Neurons quota.
const DEFAULT_CHAT_MODEL = "@cf/openai/gpt-oss-20b";

// Best-effort preview limiter only: isolate-local and not suitable for public multi-user launch.
const requests = new Map();

function corsHeaders(origin = "") {
  const headers = {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    "vary": "Origin"
  };
  if (ALLOWED_ORIGINS.has(origin)) {
    headers["access-control-allow-origin"] = origin;
    headers["access-control-allow-headers"] = "Authorization, Content-Type";
    headers["access-control-allow-methods"] = "GET, POST, OPTIONS";
  }
  return headers;
}

function json(data, status = 200, origin = "") {
  return new Response(JSON.stringify(data), { status, headers: corsHeaders(origin) });
}

function allowedOrigin(origin) {
  return !origin || ALLOWED_ORIGINS.has(origin);
}

function rateLimited(ip) {
  const now = Date.now();
  const recent = (requests.get(ip) || []).filter((time) => now - time < WINDOW_MS);
  if (recent.length >= MAX_REQUESTS_PER_WINDOW) {
    requests.set(ip, recent);
    return true;
  }
  recent.push(now);
  requests.set(ip, recent);
  if (requests.size > 2000) {
    for (const [key, values] of requests) {
      if (!values.length || now - values[values.length - 1] >= WINDOW_MS) requests.delete(key);
    }
  }
  return false;
}

function validMessages(messages) {
  return Array.isArray(messages) && messages.length > 0 && messages.length <= MAX_MESSAGES &&
    messages.every((item) => item && typeof item === "object" &&
      ["system", "user", "assistant"].includes(item.role) &&
      typeof item.content === "string" && item.content.length <= MAX_MESSAGE_CHARS);
}

function getChatModel() {
  return { model: DEFAULT_CHAT_MODEL, allowed: true, source: "cloudflare-workers-ai" };
}

function aiReady(env) {
  return Boolean(env.AI && typeof env.AI.run === "function");
}

// Enforce the body limit while reading, even if Content-Length is absent or false.
async function readJsonLimited(request) {
  if (!request.body) throw new Error("invalid_json");
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BODY_BYTES) {
        await reader.cancel();
        throw new Error("too_large");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    if (!allowedOrigin(origin)) {
      return json({ error: { message: "Origin not allowed" } }, 403);
    }

    if (request.method === "OPTIONS") {
      if (!origin) return new Response(null, { status: 204 });
      return new Response(null, { status: 204, headers: {
        ...corsHeaders(origin),
        "access-control-max-age": "600"
      }});
    }

    if (request.method === "GET" && url.pathname === "/health") {
      return json({ ok: true, service: "EquaAI Gateway", mode: "private-preview" }, 200, origin);
    }

    if (request.method === "GET" && url.pathname === "/v1/models") {
      const ready = aiReady(env);
      return json({
        object: "list",
        data: [{
          id: DEFAULT_CHAT_MODEL,
          object: "model",
          created: 0,
          owned_by: "cloudflare"
        }],
        equai: {
          provider: "cloudflare-workers-ai",
          ready,
          default_model: DEFAULT_CHAT_MODEL,
          default_model_source: "worker-binding",
          default_model_available: ready,
          configured_model_ignored: false,
          allowed_chat_models: [DEFAULT_CHAT_MODEL],
          pricing_note: "Workers AI include una quota gratuita giornaliera di 10.000 Neurons; oltre la quota le richieste vengono bloccate sul piano Free. Verificare sempre limiti e condizioni Cloudflare."
        },
        ...(!ready ? { error: { message: "Binding AI non configurato nel Worker Cloudflare.", code: "missing_ai_binding" } } : {})
      }, ready ? 200 : 503, origin);
    }

    if (request.method === "GET" && url.pathname === "/v1/providers") {
      const ready = aiReady(env);
      return json({
        selection: "automatic",
        providers: ready ? [{
          provider: "cloudflare-workers-ai",
          model: DEFAULT_CHAT_MODEL,
          pricing_class: "free-allocation",
          model_source: "worker-binding"
        }] : [],
        ready,
        reason: ready ? null : "missing_ai_binding"
      }, ready ? 200 : 503, origin);
    }

    if (request.method !== "POST" || url.pathname !== "/v1/chat/completions") {
      return json({ error: { message: "Not found" } }, 404, origin);
    }

    const clientIp = request.headers.get("CF-Connecting-IP") || "unknown";
    if (rateLimited(clientIp)) {
      return json({ error: { message: "Temporary rate limit reached. Retry in one minute." } }, 429, origin);
    }

    const expected = env.EQUAAI_GATEWAY_TOKEN;
    const authorization = request.headers.get("Authorization") || "";
    if (!expected || authorization !== "Bearer " + expected) {
      return json({ error: { message: "Gateway token missing or invalid" } }, 401, origin);
    }

    const selection = getChatModel();
    const lengthHeader = request.headers.get("Content-Length");
    if (lengthHeader !== null && Number(lengthHeader) > MAX_BODY_BYTES) {
      return json({ error: { message: "Request too large" } }, 413, origin);
    }
    let payload;
    try {
      payload = await readJsonLimited(request);
    } catch (error) {
      if (error?.message === "too_large") {
        return json({ error: { message: "Request too large" } }, 413, origin);
      }
      return json({ error: { message: "Invalid JSON" } }, 400, origin);
    }
    if (!validMessages(payload?.messages)) {
      return json({ error: { message: "Messages are missing or exceed the allowed limits" } }, 400, origin);
    }

    // Validate request size and shape before checking provider readiness so clients
    // receive deterministic 400/413 errors even when the optional AI binding is absent.
    if (!aiReady(env)) {
      return json({ error: { message: "Binding Workers AI (AI) non configurato nel Worker Cloudflare.", code: "missing_ai_binding" } }, 503, origin);
    }

    const wantsStream = payload.stream === true;
    try {
      const result = await env.AI.run(selection.model, {
        messages: payload.messages,
        max_tokens: 1200,
        stream: wantsStream
      });

      if (wantsStream) {
        return new Response(result, {
          status: 200,
          headers: {
            ...corsHeaders(origin),
            "content-type": "text/event-stream; charset=utf-8",
            "cache-control": "no-cache, no-transform",
            "x-accel-buffering": "no"
          }
        });
      }

      const content = result?.choices?.[0]?.message?.content ??
        result?.response ?? result?.output_text ?? null;
      if (typeof content !== "string" || !content.trim()) {
        return json({ error: { message: "Risposta Workers AI non valida", code: "invalid_ai_response" } }, 502, origin);
      }
      return json({
        id: result.id || "equai-workers-ai",
        object: "chat.completion",
        created: result.created || Math.floor(Date.now() / 1000),
        model: selection.model,
        choices: [{
          index: 0,
          message: { role: "assistant", content },
          finish_reason: "stop"
        }],
        usage: result.usage || undefined,
        equai_routing: {
          selection: "automatic",
          provider: "cloudflare-workers-ai",
          model: selection.model,
          pricing_class: "free-allocation",
          model_source: selection.source
        }
      }, 200, origin);
    } catch (error) {
      return json({
        error: {
          message: "Workers AI non ha completato la richiesta. Controlla quota giornaliera, disponibilità del modello e binding AI.",
          code: "workers_ai_request_failed"
        }
      }, 502, origin);
    }
  }
};
