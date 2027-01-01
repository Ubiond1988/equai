export const DEFAULT_LOCAL_API_URL = "http://127.0.0.1:8080/v1";

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"]);

export function normalizeLocalApiUrl(value) {
  try {
    const url = new URL(String(value || "").trim());
    if (!["http:", "https:"].includes(url.protocol)) return "";
    if (!LOOPBACK_HOSTS.has(url.hostname.toLowerCase())) return "";
    if (url.username || url.password || url.search || url.hash) return "";
    if (!["/v1", "/v1/"].includes(url.pathname)) return "";
    return url.origin + "/v1";
  } catch {
    return "";
  }
}

export function getLocalModelId(payload) {
  if (!payload || !Array.isArray(payload.data)) return "";
  const model = payload.data.find((item) => item && typeof item.id === "string" && item.id.trim());
  return model ? model.id.trim() : "";
}

export function getLocalModelLabel(modelId) {
  const value = String(modelId || "").trim();
  if (!value) return "modello locale";
  const parts = value.split(/[\\/]/);
  return parts[parts.length - 1] || value;
}

export const LOCAL_STATUS_CACHE_MS = 15_000;
export const LOCAL_FAILURE_CACHE_MS = 2_500;

export function shouldReuseLocalProviderCheck(state, now = Date.now()) {
  if (!state || !Number.isFinite(state.checkedAt) || state.checkedAt <= 0 || !Number.isFinite(now)) {
    return false;
  }
  const age = now - state.checkedAt;
  if (age < 0) return false;
  const ttl = state.available === true ? LOCAL_STATUS_CACHE_MS : LOCAL_FAILURE_CACHE_MS;
  return age < ttl;
}
