const DEFAULT_GATEWAY_URL = "https://equai-mobile-gateway.ubiond1988.workers.dev";
const EXPECTED_MODEL = "@cf/openai/gpt-oss-20b";

async function request(fetchImpl, url, options = {}, timeoutMs = 10000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(url, {
      cache: "no-store",
      credentials: "omit",
      ...options,
      signal: controller.signal
    });
    const text = await response.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (_) { /* Non-JSON response. */ }
    return { response, text, data };
  } finally {
    clearTimeout(timeout);
  }
}

function failureDetail(error) {
  if (error?.name === "AbortError") return "Timeout: il servizio non ha risposto entro il limite previsto.";
  return String(error?.message || error || "Errore di rete").slice(0, 220);
}

/**
 * Read-only production smoke checks. They use GET requests only and never call
 * /v1/chat/completions, so they do not consume Workers AI Neurons.
 */
export async function runWebSmokeChecks({
  siteBaseUrl = "https://ubiond1988.github.io/equai/",
  gatewayUrl = DEFAULT_GATEWAY_URL,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
  checkRootEntrypoint = true,
  checkDeployedSite = true
} = {}) {
  const root = new URL("./", siteBaseUrl).href;
  const pageOrigin = new URL(root).origin;
  const previewBase = new URL("preview/mobile/", root).href;
  const portalUrl = new URL("portal.html", root).href;
  const isNode = typeof window === "undefined";
  const originHeaders = isNode ? { Origin: pageOrigin } : {};

  const checks = [];
  const execute = async (name, fn) => {
    try {
      const result = await fn();
      checks.push({ name, ok: Boolean(result.ok), detail: result.detail, url: result.url || "" });
    } catch (error) {
      checks.push({ name, ok: false, detail: failureDetail(error), url: "" });
    }
  };

  const deployedSiteChecks = checkDeployedSite ? [
    execute("App Web pubblica", async () => {
      const url = previewBase + "index.html";
      const { response, text } = await request(fetchImpl, url, {}, timeoutMs);
      const required = [
        "id=\"chatInput\"", "id=\"sendChat\"", "id=\"openSettings\"",
        "id=\"doctorDrawer\"", "id=\"runDoctor\"",
        "id=\"openDeviceHub\"", "id=\"deviceHubDrawer\"", "id=\"mediaToolGrid\""
      ];
      const found = required.filter((needle) => text.includes(needle)).length;
      return {
        ok: response.status === 200 && found === required.length,
        url,
        detail: "HTTP " + response.status + " · componenti principali " + found + "/" + required.length
      };
    }),
    ...(checkRootEntrypoint ? [execute("Ingresso principale EquaAI", async () => {
      const { response, text } = await request(fetchImpl, root, {}, timeoutMs);
      const hasMarker = text.includes('name="equai-entrypoint" content="mobile-preview"');
      const hasRedirect = text.includes('url=./preview/mobile/index.html');
      const hasFallback = text.includes('href="./preview/mobile/index.html"');
      const ok = response.status === 200 && hasMarker && hasRedirect && hasFallback;
      return {
        ok,
        url: root,
        detail: "HTTP " + response.status +
          " · instradamento verso /preview/mobile/ " + (ok ? "presente" : "non trovato")
      };
    })] : []),
    execute("Portale Tester", async () => {
      const { response, text } = await request(fetchImpl, portalUrl, {}, timeoutMs);
      const ok = response.status === 200 && text.includes("Portale EquaAI Tester") &&
        text.includes('id="run"') && text.includes('id="results"');
      return { ok, url: portalUrl, detail: "HTTP " + response.status + " · controlli automatici " + (ok ? "presenti" : "non trovati") };
    }),
    execute("File Web essenziali", async () => {
      const assets = [
        "app.js", "core.mjs", "styles.css", "doctor.js",
        "avatar-3d.js", "avatar.js", "native-voice.js",
        "project-manager.js", "project-manager.css", "device-hub.mjs", "sse.mjs", "sw.js", "manifest.webmanifest"
      ];
      const results = await Promise.all(assets.map(async (asset) => {
        const url = previewBase + asset;
        try {
          const { response, text } = await request(fetchImpl, url, {}, timeoutMs);
          return { asset, ok: response.status === 200 && text.length > 0, status: response.status };
        } catch (error) {
          return { asset, ok: false, status: failureDetail(error) };
        }
      }));
      const passed = results.filter((item) => item.ok).length;
      return {
        ok: passed === assets.length,
        url: previewBase,
        detail: "Asset caricati " + passed + "/" + assets.length +
          (passed === assets.length ? "" : " · problemi: " + results.filter((item) => !item.ok).map((item) => item.asset + " (" + item.status + ")").join(", "))
      };
    })
  ] : [];

  await Promise.all([
    execute("Gateway /health", async () => {
      const url = gatewayUrl.replace(/\/+$/, "") + "/health";
      const { response, data } = await request(fetchImpl, url, { headers: originHeaders }, timeoutMs);
      const cors = response.headers.get("access-control-allow-origin");
      const ok = response.status === 200 && data?.ok === true &&
        data?.service === "EquaAI Gateway" && cors === pageOrigin;
      return {
        ok, url,
        detail: "HTTP " + response.status +
          " · servizio " + String(data?.service || "non riconosciuto") +
          " · CORS " + (cors === pageOrigin ? "OK" : "non confermato") +
          " · demo " + String(data?.mode || "n/d")
      };
    }),
    execute("Gateway /v1/models", async () => {
      const url = gatewayUrl.replace(/\/+$/, "") + "/v1/models";
      const { response, data } = await request(fetchImpl, url, { headers: originHeaders }, timeoutMs);
      const modelFound = Array.isArray(data?.data) && data.data.some((item) => item?.id === EXPECTED_MODEL);
      const cors = response.headers.get("access-control-allow-origin");
      const ok = response.status === 200 && data?.equai?.ready === true &&
        data?.equai?.default_model_available === true && modelFound && cors === pageOrigin;
      return {
        ok, url,
        detail: "HTTP " + response.status +
          " · modello atteso " + (modelFound ? "presente" : "assente") +
          " · AI binding " + (data?.equai?.ready === true ? "ready" : "non pronto") +
          " · CORS " + (cors === pageOrigin ? "OK" : "non confermato")
      };
    }),
    execute("Gateway /v1/providers", async () => {
      const url = gatewayUrl.replace(/\/+$/, "") + "/v1/providers";
      const { response, data } = await request(fetchImpl, url, { headers: originHeaders }, timeoutMs);
      const providerFound = Array.isArray(data?.providers) &&
        data.providers.some((item) => item?.provider === "cloudflare-workers-ai");
      const cors = response.headers.get("access-control-allow-origin");
      const ok = response.status === 200 && data?.ready === true &&
        data?.selection === "automatic" && providerFound && cors === pageOrigin;
      return {
        ok, url,
        detail: "HTTP " + response.status +
          " · selezione " + String(data?.selection || "n/d") +
          " · Cloudflare Workers AI " + (providerFound ? "presente" : "assente") +
          " · CORS " + (cors === pageOrigin ? "OK" : "non confermato")
      };
    }),
    ...deployedSiteChecks
  ]);

  return checks;
}

/**
 * Optional single public search test. It sends a generic query to public search
 * providers through /v1/search; it does not call the AI model and uses 0 Neurons.
 */
export async function runOptionalSearchSmoke({
  gatewayUrl = DEFAULT_GATEWAY_URL,
  fetchImpl = globalThis.fetch,
  timeoutMs = 15000
} = {}) {
  const url = gatewayUrl.replace(/\/+$/, "") + "/v1/search";
  try {
    const { response, data } = await request(fetchImpl, url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query: "Cloudflare Workers AI GPT-OSS-20B official documentation",
        limit: 2
      })
    }, timeoutMs);
    const results = Array.isArray(data?.results) ? data.results : [];
    const ok = response.status === 200 && Array.isArray(data?.results);
    return {
      name: "Ricerca Web reale (0 Neurons)",
      ok,
      warning: ok && results.length === 0,
      url,
      detail: "HTTP " + response.status +
        " · risultati " + results.length +
        " · provider: " + String(data?.provider || (data?.providers_tried || []).join(", ") || "n/d") +
        (data?.error?.message ? " · " + data.error.message : "")
    };
  } catch (error) {
    return {
      name: "Ricerca Web reale (0 Neurons)",
      ok: false,
      warning: true,
      url,
      detail: failureDetail(error)
    };
  }
}
