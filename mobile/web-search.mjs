const WEB_SEARCH_TERMS = /\b(?:cerca|ricerca|notizie|news|ultime|fonti|su internet|sul web|online|aggiornamenti)\b/i;
const NEWS_SEARCH_TERMS = /\b(?:notizi[ae]|news|novit[àa]|ultim[ei]|recent[ei]|oggi|attual[ei])\b/i;

export function isLocalWebSearchRequest(value) {
  return WEB_SEARCH_TERMS.test(String(value || ""));
}

export function getLocalWebSearchType(value) {
  const text = String(value || "");
  return isLocalWebSearchRequest(text) && NEWS_SEARCH_TERMS.test(text) ? "news" : "web";
}

export function extractLocalWebSearchQuery(value) {
  const clauses = String(value || "")
    .replace(/[\r\n]+/g, " ")
    .trim()
    .split(/(?<=[.!?;])\s+/);

  const candidates = [];
  for (const rawClause of clauses) {
    let clause = rawClause.trim();
    if (!clause) continue;

    // These are execution/privacy instructions, not search topics.
    if (/^(?:prima\s+)?(?:verifica|controlla|conferma)\s+(?:(?:la|il)\s+)?(?:ricerca|connessione|disponibilit[aà]|funzione)\s+(?:web|internet)|^non\s+(?:attivare|abilitare|usare)\s+(?:il\s+)?(?:cloud|cloud\s+ai|ia\s+cloud)|^(?:riassumi|sintetizza|leggi|apri|visita|consulta|esamina|indica|specifica|elenca|descrivi|confronta|ordina|cita|non\s+inventare)\b/i.test(clause)) {
      continue;
    }

    clause = clause
      .replace(/^(?:per favore\s+)?(?:puoi\s+)?(?:dimmi|mostrami|dammi|cerca|ricerca|trova|verifica|indicami|elenca|riassumi)\s+/i, "")
      .replace(/^(?:(?:le|gli)\s+)?(?:ultim[ei]\s+)?(?:(?:due|tre|quattro|cinque|\d+)\s+)?(?:notizi[ae]|news|novit[àa]|articoli)\s+(?:sull['’]|sulla|sulle|sullo|sugli|sui|su)\s*/i, "")
      .replace(/^(?:informazioni|aggiornamenti|articoli)\s+(?:sull['’]|sulla|sulle|sullo|sugli|sui|su)\s*/i, "")
      .replace(/^(?:sul\s+web|su\s+internet|online)\s+/i, "")
      .replace(/\b(?:pubblicat[oaie]|uscit[oaie])\s+(?:oggi|ieri|recentemente)\b/gi, "")
      .replace(/\s+/g, " ")
      .replace(/^[\s,;:!?-]+|[\s,;:!?-]+$/g, "")
      .replace(/[.!?]+$/g, "")
      .trim();

    if (clause.length >= 2 && !/^(?:web|internet|ricerca|notizie|news|ultime|fonti|cloud|cloud\s+ai)$/i.test(clause)) {
      candidates.push(clause);
    }
  }

  return (candidates[0] || "").slice(0, 400);
}
