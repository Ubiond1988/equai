const MAX_RESULTS = 5;

function cleanNames(values) {
  if (!Array.isArray(values)) return [];
  return [...new Set(values
    .filter(value => typeof value === "string")
    .map(value => value.trim().slice(0, 80))
    .filter(Boolean))].slice(0, 5);
}

function usableResult(item) {
  if (!item || typeof item !== "object" || Array.isArray(item)) return false;
  if (typeof item.title !== "string" || !item.title.trim()) return false;
  if (typeof item.url !== "string" || !item.url.trim()) return false;
  try {
    const url = new URL(item.url);
    return ["https:", "http:"].includes(url.protocol) &&
      !!url.hostname && !url.username && !url.password;
  } catch (_) {
    return false;
  }
}

/**
 * Converts the search endpoint response into one trustworthy UI/model state.
 * Counts are derived from usable result records, never from server-supplied counts.
 */
export function describeLocalWebSearchOutcome(payload = {}, httpStatus = 200) {
  const data = payload && typeof payload === "object" && !Array.isArray(payload) ? payload : {};
  const code = String(data?.error?.code || data?.error_code || "");
  const declared = String(data.search_status || "");
  let status = "results-found";

  if (httpStatus < 200 || httpStatus >= 300) {
    status = code === "sensitive_search_query" || declared === "blocked" ? "blocked" : "unavailable";
  } else if (declared === "blocked" || code === "sensitive_search_query") {
    status = "blocked";
  } else if (declared === "unavailable" || data.provider_status === "unavailable") {
    status = "unavailable";
  }

  const results = [];
  const seen = new Set();
  if (status === "results-found" && Array.isArray(data.results)) {
    for (const item of data.results) {
      if (!usableResult(item)) continue;
      const canonicalUrl = new URL(item.url).href;
      if (seen.has(canonicalUrl)) continue;
      seen.add(canonicalUrl);
      results.push(item);
      if (results.length >= MAX_RESULTS) break;
    }
  }

  if (status === "results-found" && results.length === 0) status = "no-results";
  const pagesRead = results.filter(item => item.page_read === true).length;
  const providers = cleanNames(data.providers);
  const providersTried = cleanNames(data.providers_tried);
  const legacyProvider = typeof data.provider === "string" ? data.provider.trim().slice(0, 120) : "";
  const usefulLegacyProvider = legacyProvider && !/nessun risultato|motori disponibili/i.test(legacyProvider)
    ? legacyProvider
    : "";
  const providerLabel = (results.length ? providers : providersTried).join(" + ") ||
    usefulLegacyProvider || providersTried.join(" + ");

  if (status === "results-found" && pagesRead === 0) status = "results-unread";
  else if (status === "results-found" && pagesRead < results.length) status = "partial-pages-read";
  else if (status === "results-found" && pagesRead === results.length) status = "pages-read";

  return Object.freeze({
    status,
    results,
    resultCount: results.length,
    pagesRead,
    providers,
    providersTried,
    providerLabel: providerLabel || "non indicati"
  });
}

export function buildLocalWebSearchInstructions(type, outcome) {
  const kind = type === "news" ? "notizie" : "pagine web";
  if (outcome?.status === "blocked") {
    return "La ricerca web è stata bloccata dai controlli privacy prima dell'inoltro ai motori esterni. Non hai ricevuto risultati o fonti. Dillo chiaramente, non citare fonti e non presentare informazioni attuali come verificate.";
  }
  if (outcome?.status === "unavailable") {
    return "La ricerca web è stata autorizzata ma il servizio di ricerca non ha completato la richiesta. Non hai ricevuto risultati o fonti. Dillo chiaramente, non inventare provider o risultati e non presentare informazioni attuali come verificate.";
  }
  if (outcome?.status === "no-results") {
    return "I motori di ricerca hanno risposto ma non hanno restituito risultati utilizzabili per la query. Non dire che hai letto pagine, non inventare o citare fonti e non presentare informazioni attuali come verificate. Dichiara che non sono stati trovati risultati. Puoi aggiungere conoscenze generali solo distinguendole chiaramente dalla ricerca.";
  }
  return "La ricerca esterna ha restituito " + outcome.resultCount + " risultati relativi a " + kind + ". Usa esclusivamente i dati forniti qui sotto. Distingui sempre le pagine effettivamente lette dai soli titoli/estratti; non descrivere il contenuto di pagine con page_read=false. Non inventare date o dettagli assenti. Cita le fonti con numero, titolo e data disponibile.";
}

export function formatLocalWebSearchMetadata(type, outcome) {
  const mode = type === "news" ? "Modalità notizie recenti · " : "";
  if (outcome.status === "blocked") return mode + "Ricerca web autorizzata ma bloccata dai controlli privacy · query non inoltrata";
  if (outcome.status === "unavailable") return mode + "Ricerca web autorizzata · servizio di ricerca non disponibile · nessuna fonte recuperata";
  if (outcome.status === "no-results") {
    return mode + "Ricerca web autorizzata · nessun risultato · motori interrogati: " + outcome.providerLabel;
  }
  return mode + "Ricerca web autorizzata · " + outcome.resultCount + " risultati · " +
    outcome.pagesRead + "/" + outcome.resultCount + " pagine complete lette · motori: " + outcome.providerLabel;
}

export function formatLocalWebSearchStatus(type, outcome) {
  const noCloud = " Qwen ha elaborato la richiesta sul telefono; nessuna richiesta Cloud AI è stata inviata.";
  if (outcome.status === "blocked") {
    return "Risposta pronta · ricerca web bloccata dai controlli privacy: la query non è stata inoltrata ai motori esterni." + noCloud;
  }
  if (outcome.status === "unavailable") {
    return "Risposta pronta · ricerca web autorizzata ma non completata: nessuna fonte esterna disponibile." + noCloud;
  }
  if (outcome.status === "no-results") {
    return "Risposta pronta · ricerca autorizzata ma nessun risultato trovato. Non sono state lette pagine web." + noCloud;
  }
  if (outcome.status === "results-unread") {
    return "Risposta pronta · ricerca autorizzata: " + outcome.resultCount + " risultati, nessuna pagina completa letta; sono disponibili solo titoli/estratti." + noCloud;
  }
  if (outcome.status === "partial-pages-read") {
    return "Risposta pronta · ricerca autorizzata: " + outcome.resultCount + " risultati e " + outcome.pagesRead + " pagine lette; le altre pagine non sono state lette." + noCloud;
  }
  return "Risposta pronta · ricerca autorizzata: " + outcome.resultCount + " risultati e " + outcome.pagesRead + " pagine lette. Qwen ha elaborato le fonti sul telefono; nessuna richiesta Cloud AI è stata inviata.";
}
