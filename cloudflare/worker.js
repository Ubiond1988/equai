const ALLOWED_ORIGINS = new Set([
  "https://ubiond1988.github.io",
  "https://equai.ubiond1988.workers.dev"
]);

const MAX_BODY_BYTES = 256_000;
const MAX_MESSAGES = 30;
const MAX_MESSAGE_CHARS = 8_000;
const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 12;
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
      // Deliberately do not grant CORS access to an untrusted origin.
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
      const models = env.GROQ_API_KEY && env.GROQ_MODEL
        ? [{
            id: env.GROQ_MODEL,
            object: "model",
            created: 0,
            owned_by: "groq"
          }]
        : [];
      return json({ object: "list", data: models }, 200, origin);
    }
    if (request.method === "GET" && url.pathname === "/v1/providers") {
      const ready = Boolean(env.GROQ_API_KEY && env.GROQ_MODEL);
      return json({
        selection: "automatic",
        providers: ready ? [{ provider: "groq", model: env.GROQ_MODEL, pricing_class: "free-tier-configured" }] : [],
        ready
      }, 200, origin);
    }
    if (request.method !== "POST" || url.pathname !== "/v1/chat/completions") {
      return json({ error: { message: "Not found" } }, 404, origin);
    }

    // Apply the IP limit before checking credentials so failed token guesses are limited too.
    const clientIp = request.headers.get("CF-Connecting-IP") || "unknown";
    if (rateLimited(clientIp)) {
      return json({ error: { message: "Temporary rate limit reached. Retry in one minute." } }, 429, origin);
    }

    const expected = env.EQUAAI_GATEWAY_TOKEN;
    const authorization = request.headers.get("Authorization") || "";
    if (!expected || authorization !== "Bearer " + expected) {
      return json({ error: { message: "Gateway token missing or invalid" } }, 401, origin);
    }
    if (!env.GROQ_API_KEY || !env.GROQ_MODEL) {
      return json({ error: { message: "No AI provider is configured yet." } }, 503, origin);
    }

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

    const wantsStream = payload.stream === true;
    try {
      const upstream = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "authorization": "Bearer " + env.GROQ_API_KEY
        },
        body: JSON.stringify({
          model: env.GROQ_MODEL,
          messages: payload.messages,
          stream: wantsStream,
          max_tokens: 1200
        })
      });
      if (!upstream.ok) {
        return json({ error: { message: "Il provider AI non è disponibile o ha raggiunto il limite gratuito." } }, 502, origin);
      }

      if (wantsStream) {
        // Forward the provider's SSE stream without buffering it into JSON.
        const headers = corsHeaders(origin);
        headers["content-type"] = upstream.headers.get("content-type") || "text/event-stream; charset=utf-8";
        headers["cache-control"] = "no-cache, no-transform";
        headers["x-accel-buffering"] = "no";
        return new Response(upstream.body, { status: upstream.status, headers });
      }

      const data = await upstream.json();
      if (!data || !Array.isArray(data.choices) || !data.choices[0]?.message?.content) {
        return json({ error: { message: "Risposta del provider non valida" } }, 502, origin);
      }
      data.equai_routing = {
        selection: "automatic",
        provider: "groq",
        model: env.GROQ_MODEL,
        pricing_class: "free-tier-configured"
      };
      return json(data, 200, origin);
    } catch {
      return json({ error: { message: "Connessione al provider non riuscita" } }, 502, origin);
    }
  }
};
