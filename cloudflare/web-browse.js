// Safe, bounded public-web page reader for Cloudflare Workers.
// Only public HTTP(S) hostnames are accepted; redirects are revalidated.
const MAX_PAGE_BYTES = 4 * 1024 * 1024;
const MAX_PAGE_TEXT_CHARS = 12_000;
const MAX_REDIRECTS = 3;

function isPublicHostname(hostname) {
  const host = String(hostname || "").toLowerCase().replace(/^\[|\]$/g, "");
  if (!host || host === "localhost" || host.endsWith(".localhost") ||
      host.endsWith(".local") || host.endsWith(".internal") ||
      host.endsWith(".test") || host.endsWith(".invalid")) return false;
  // Reject IP literals entirely. This prevents direct access to loopback,
  // private, link-local, and cloud metadata addresses.
  if (/^[0-9.]+$/.test(host) || host.includes(":")) return false;
  if (!/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(host)) return false;
  return true;
}

export function validatePublicWebUrl(raw) {
  let url;
  try { url = new URL(String(raw || "")); }
  catch (_) { throw Object.assign(new Error("URL non valido."), { status: 400, code: "invalid_url" }); }
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password ||
      !isPublicHostname(url.hostname)) {
    throw Object.assign(new Error("Sono consentiti solo URL HTTP(S) pubblici, senza credenziali o indirizzi locali."), {
      status: 400, code: "url_not_allowed"
    });
  }
  url.hash = "";
  return url;
}

export function extractUrlCandidate(text) {
  const match = String(text || "").match(/https?:\/\/[^\s<>"'\])}]+/i);
  if (!match) return "";
  const candidate = match[0].replace(/[.,!?;:]+$/g, "");
  try { return new URL(candidate).href; }
  catch (_) { return ""; }
}

export function extractFirstUrl(text) {
  const candidate = extractUrlCandidate(text);
  if (!candidate) return "";
  try { return validatePublicWebUrl(candidate).href; }
  catch (_) { return ""; }
}

function decodeEntities(value) {
  return String(value || "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(0x10ffff, Number(n) || 0)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(Math.min(0x10ffff, parseInt(n, 16) || 0)));
}

export function extractPageText(html) {
  const source = String(html || "");
  const titleMatch = source.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const title = decodeEntities((titleMatch?.[1] || "").replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ").trim().slice(0, 300);
  // Prefer the semantic main/article region when present; this avoids spending
  // the text budget on navigation, sidebars and other page chrome.
  const primaryMatch = source.match(/<(main|article)\b[^>]*>([\s\S]*?)<\/\1>/i);
  const contentSource = primaryMatch ? primaryMatch[2] : source;
  const text = decodeEntities(contentSource
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg|canvas|iframe|form|nav|footer|header|aside|menu|template|dialog)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<(script|style|noscript|svg|canvas|iframe|form)\b[^>]*\/?\s*>/gi, " ")
    .replace(/<br\s*\/?>|<\/(p|div|article|section|li|h[1-6]|tr)>/gi, "\n")
    .replace(/<[^>]*>/g, " "))
    .replace(/[\t\r ]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .replace(/\n/g, " ").replace(/\s+/g, " ").trim()
    .slice(0, MAX_PAGE_TEXT_CHARS);
  return { title, text };
}

async function readBounded(response) {
  const length = Number(response.headers.get("content-length") || 0);
  if (length > MAX_PAGE_BYTES) {
    throw Object.assign(new Error("La pagina supera il limite massimo di 4 MiB."), { status: 413, code: "page_too_large" });
  }
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_PAGE_BYTES) {
        await reader.cancel();
        throw Object.assign(new Error("La pagina supera il limite massimo di 4 MiB."), { status: 413, code: "page_too_large" });
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
}

export async function fetchWebPage(rawUrl) {
  let current = validatePublicWebUrl(rawUrl);
  let response;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    response = await fetch(current.href, {
      method: "GET",
      redirect: "manual",
      headers: {
        "Accept": "text/html,application/xhtml+xml,text/plain;q=0.9",
        "Accept-Language": "it-IT,it;q=0.9,en;q=0.7",
        "User-Agent": "Mozilla/5.0 (compatible; EquaAI-WebReader/1.0; +https://ubiond1988.github.io/)",
        "Cache-Control": "no-cache, no-store, max-age=0",
        "Pragma": "no-cache"
      },
      signal: AbortSignal.timeout(9000)
    });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");
      if (!location || hop === MAX_REDIRECTS) {
        throw Object.assign(new Error("Troppi reindirizzamenti o destinazione mancante."), { status: 502, code: "redirect_limit" });
      }
      current = validatePublicWebUrl(new URL(location, current).href);
      continue;
    }
    break;
  }
  if (!response?.ok) {
    throw Object.assign(new Error("Il sito ha risposto con HTTP " + (response?.status || 502) + "."), {
      status: 502, code: "upstream_http_error"
    });
  }
  const contentType = (response.headers.get("content-type") || "").toLowerCase();
  if (!/(text\/html|application\/xhtml\+xml|text\/plain)/.test(contentType)) {
    throw Object.assign(new Error("Formato non supportato: EquaAI legge pagine HTML e testo semplice."), {
      status: 415, code: "unsupported_content_type"
    });
  }
  const body = await readBounded(response);
  const parsed = contentType.includes("text/plain")
    ? { title: current.hostname, text: body.replace(/\s+/g, " ").trim().slice(0, MAX_PAGE_TEXT_CHARS) }
    : extractPageText(body);
  if (!parsed.text) {
    throw Object.assign(new Error("La pagina non contiene testo leggibile."), { status: 422, code: "empty_page" });
  }
  return {
    title: parsed.title || current.hostname,
    url: current.href,
    content_type: contentType.split(";")[0],
    fetched_at: new Date().toISOString(),
    text: parsed.text
  };
}
