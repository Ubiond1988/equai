const ALLOWED_ORIGINS = new Set([
  "https://ubiond1988.github.io"
]);

const MAX_BODY_BYTES = 256_000;
const MAX_MESSAGES = 30;
const MAX_MESSAGE_CHARS = 8_000;
const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 12;

// Only models currently listed in Groq's Free Plan rate-limit table are
// eligible for automatic chat routing. This allowlist must be reviewed when
// Groq changes its model catalogue or plan terms.
const FREE_CHAT_MODELS = new Set([
  "openai/gpt-oss-20b",
  "openai/gpt-oss-120b"
]);
const DEFAULT_CHAT_MODEL = "openai/gpt-oss-20b";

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

function getChatModel(env) {
  const configured = typeof env.GROQ_MODEL === "string" ? env.GROQ_MODEL.trim() : "";
  const configuredAllowed = configured && FREE_CHAT_MODELS.has(configured);
  return {
    model: configuredAllowed ? configured : DEFAULT_CHAT_MODEL,
    allowed: true,
    source: configuredAllowed ? "worker-variable" :
      configured ? "safe-default-fallback" : "safe-default",
    configuredModelIgnored: Boolean(configured && !configuredAllowed)
  };
}

async function getFreeGroqModels(env) {
  if (!env.GROQ_API_KEY) {
    return { ok: false, reason: "missing_api_key", models: [] };
  }
  try {
    const upstream = await fetch("https://api.groq.com/openai/v1/models", {
      method: "GET",
      headers: { "authorization": "Bearer " + env.GROQ_API_KEY }
    });
    if (!upstream.ok) {
      return { ok: false, reason: "provider_http_" + upstream.status, models: [] };
    }
    const payload = await upstream.json();
    if (!payload || !Array.isArray(payload.data)) {
      return { ok: false, reason: "invalid_provider_response", models: [] };
    }
    const models = payload.data.filter((model) =>
      model && typeof model.id === "string" &&
      FREE_CHAT_MODELS.has(model.id) && model.active !== false
    );
    return { ok: true, reason: null, models };
  } catch {
    return { ok: false, reason: "provider_unreachable", models: [] };
  }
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
      const catalog = await getFreeGroqModels(env);
      const selection = getChatModel(env);
      const defaultAvailable = catalog.models.some((model) => model.id === selection.model);
      const result = {
        object: "list",
        data: catalog.models,
        equai: {
          provider: "groq",
          ready: catalog.ok && selection.allowed && defaultAvailable,
          default_model: selection.allowed ? selection.model : null,
          default_model_source: selection.source,
          default_model_available: defaultAvailable,
          configured_model_ignored: selection.configuredModelIgnored,
          allowed_chat_models: [...FREE_CHAT_MODELS],
          pricing_note: "Modelli idonei al piano Free Groq; la gratuità vale solo se l'organizzazione resta sul piano Free e nei limiti previsti."
        }
      };
      if (!catalog.ok) {
        result.error = {
          message: catalog.reason === "missing_api_key"
            ? "Manca il secret GROQ_API_KEY nel Worker Cloudflare."
            : "Non è stato possibile leggere il catalogo modelli Groq.",
          code: catalog.reason
        };
        return json(result, catalog.reason === "missing_api_key" ? 503 : 502, origin);
      }
      if (!defaultAvailable) {
        result.error = {
          message: "Il modello predefinito non risulta disponibile per questa chiave Groq.",
          code: "default_model_unavailable"
        };
      }
      return json(result, 200, origin);
    }

    if (request.method === "GET" && url.pathname === "/v1/providers") {
      const catalog = await getFreeGroqModels(env);
      const selection = getChatModel(env);
      const modelAvailable = catalog.models.some((model) => model.id === selection.model);
      const ready = catalog.ok && selection.allowed && modelAvailable;
      return json({
        selection: "automatic",
        providers: ready ? [{
          provider: "groq",
          model: selection.model,
          pricing_class: "free-plan-eligible",
          model_source: selection.source
        }] : [],
        ready,
        configured_model_ignored: selection.configuredModelIgnored,
        reason: !catalog.ok ? catalog.reason :
          !modelAvailable ? "default_model_unavailable" : null
      }, ready ? 200 : (catalog.reason === "missing_api_key" ? 503 : 200), origin);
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

    if (!env.GROQ_API_KEY) {
      return json({ error: { message: "Manca il secret GROQ_API_KEY nel Worker Cloudflare." } }, 503, origin);
    }

    const selection = getChatModel(env);
    if (!selection.allowed) {
      return json({
        error: {
          message: "Configurazione modello non valida. Il Gateway usa il modello predefinito Free-first.",
          code: "model_not_allowlisted"
        }
      }, 503, origin);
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
          model: selection.model,
          messages: payload.messages,
          stream: wantsStream,
          max_tokens: 1200
        })
      });
      if (!upstream.ok) {
        if (upstream.status === 429) {
          return json({ error: { message: "Limite di richieste o token Groq raggiunto. Riprova dopo il ripristino della quota.", code: "provider_rate_limited" } }, 429, origin);
        }
        if (upstream.status === 401 || upstream.status === 403) {
          return json({ error: { message: "Groq ha rifiutato la chiave o l'accesso al modello selezionato. Verifica la chiave e il piano dell'account.", code: "provider_auth_or_model_denied" } }, 502, origin);
        }
        return json({ error: { message: "Il provider Groq non è disponibile o non ha accettato la richiesta.", code: "provider_request_failed" } }, 502, origin);
      }

      if (wantsStream) {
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
        model: selection.model,
        pricing_class: "free-plan-eligible",
        model_source: selection.source
      };
      return json(data, 200, origin);
    } catch {
      return json({ error: { message: "Connessione al provider non riuscita" } }, 502, origin);
    }
  }
};
