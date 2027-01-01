const NEWS_SEARCH_TERMS = /\b(?:notizi[ae]|news|novit[àa]|ultim[ei]|recent[ei]|oggi|attual[ei])\b/i;
const SEARCH_SCOPE_TERMS = /\b(?:web|internet|online|notizi[ae]|news|fonti|aggiornamenti)\b/i;

// Mentioning the web is not a request to search it. Explicit opt-outs always win,
// including evaluation prompts that discuss or prohibit web research.
const EXPLICIT_WEB_SEARCH_OPTOUT = /\b(?:nessuna|nessun[ao]?|senza|non|mai)\s+(?:(?:effettuare|eseguire|avviare|fare|usare|attivare|abilitare|lanciare|interrogare|consultare)\s+)?(?:ricerc[ae]|ricercare|cercare|ricerche?\s+esterne)(?:\s+(?:sul\s+)?(?:web|internet|online|motori\s+esterni))?\b|\b(?:non\s+(?:effettuare|eseguire|avviare|fare|usare|attivare|abilitare|lanciare|interrogare|consultare)\s+(?:alcuna\s+)?(?:ricerca|ricerche)\s+(?:sul\s+)?(?:web|internet|online|motori\s+esterni))\b|\b(?:ricerca|ricerche)\s+(?:web|internet)\s+(?:non\s+attiva|disattivata|non\s+richiesta|vietata)\b|\b(?:no|disable|do\s+not|don't|never|without)\s+(?:web\s+)?search(?:ing)?\b/i;
const AFFIRMATIVE_SEARCH_REQUEST = /(?:^|[.!?]\s*)(?:(?:per\s+favore|per\s+piacere|puoi|potresti|mi\s+puoi|mi\s+potresti)\s+)*(?:cerca(?:mi|re)?|ricerca(?:mi|re)?|trova(?:mi|re)?|consulta(?:mi|re)?|verifica(?:re)?|controlla(?:re)?|dimmi|dammi|mostrami|fornisci)\b/i;

export function isLocalWebSearchRequest(value) {
  const text = String(value || "").trim();
  if (!text || EXPLICIT_WEB_SEARCH_OPTOUT.test(text)) return false;
  if (/\b(?:ricerca|ricerche)\s+(?:web|internet)\s+(?:non\s+(?:sia\s+)?(?:attiva|attivo|disponibile)|disattivata|non\s+richiesta|vietata)\b/i.test(text)) return false;
  if (/\bnon\s+(?:ho|abbiamo)\s+(?:effettuato|effettuata|effettuate|fatto|fatta|fatte|usato|usata|usate|consultato|consultata|consultate)\b[^.!?]{0,80}\b(?:ricerc[ae]|web|internet|fonti)\b/i.test(text)) return false;
  return (
    (AFFIRMATIVE_SEARCH_REQUEST.test(text) && SEARCH_SCOPE_TERMS.test(text)) ||
    /(?:^|[.!?]\s*)(?:(?:per\s+favore|puoi|potresti|dimmi|dammi|mostrami)\s+)*(?:le\s+)?(?:ultime|ultim[ei]|recenti)\s+(?:notizi[ae]|news|aggiornamenti)\b/i.test(text)
  );
}

export function getLocalWebSearchType(value) {
  const text = String(value || "");
  return isLocalWebSearchRequest(text) && NEWS_SEARCH_TERMS.test(text) ? "news" : "web";
}

export function extractLocalWebSearchQuery(value) {
  if (!isLocalWebSearchRequest(value)) return "";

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
