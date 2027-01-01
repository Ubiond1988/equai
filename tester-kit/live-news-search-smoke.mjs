const GATEWAY = "https://equai-mobile-gateway.ubiond1988.workers.dev";
const ORIGIN = "https://ubiond1988.github.io";
const QUERY = "intelligenza artificiale";

const controller = new AbortController();
const timeout = setTimeout(() => controller.abort(), 25_000);

try {
  const response = await fetch(GATEWAY + "/v1/search", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Origin": ORIGIN
    },
    body: JSON.stringify({
      query: QUERY,
      type: "news",
      limit: 3
    }),
    cache: "no-store",
    signal: controller.signal
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error("HTTP " + response.status + " · " +
      (payload?.error?.message || "risposta non valida"));
  }
  if (!payload || payload.type !== "news") {
    throw new Error("Il Worker live non conferma type=news. Possibile deploy non aggiornato.");
  }
  if (!Array.isArray(payload.providers_tried) ||
      !payload.providers_tried.includes("Google News")) {
    throw new Error("Il percorso news non include Google News tra i provider tentati.");
  }
  if (!Array.isArray(payload.results) || payload.results.length > 3) {
    throw new Error("Numero di risultati non valido: attesi da 0 a 3.");
  }

  const pagesRead = payload.results.filter(item => item.page_read === true).length;
  const sources = payload.results.map(item => ({
    title: String(item.title || "").slice(0, 120),
    publisher: String(item.source_name || item.source || "").slice(0, 80),
    published_at: item.published_at || null,
    domain: item.domain || null,
    page_read: item.page_read === true
  }));

  console.log(JSON.stringify({
    status: "PASS",
    http_status: response.status,
    query: QUERY,
    type: payload.type,
    providers_tried: payload.providers_tried,
    provider: payload.provider || null,
    result_count: payload.results.length,
    pages_read: pagesRead,
    cloudflare_ai_usage: "0 Neurons (search route; no chat inference)",
    sources
  }, null, 2));

  if (payload.results.length === 0) {
    console.warn("WARNING: provider live raggiunto, ma nessun risultato restituito.");
  } else if (pagesRead === 0) {
    console.warn("WARNING: risultati presenti, ma nessuna pagina completa è stata letta.");
  }
} catch (error) {
  console.error("FAIL: live news search smoke test:", error?.message || error);
  process.exitCode = 1;
} finally {
  clearTimeout(timeout);
}
