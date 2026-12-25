(() => {
  "use strict";
  const catalogUrl = "../integrations/catalog.json";
  const list = document.getElementById("ccCatalog");
  const search = document.getElementById("ccSearch");
  const category = document.getElementById("ccCategory");
  const count = document.getElementById("ccIntegrationCount");
  const verified = document.getElementById("ccVerifiedCount");
  const message = document.getElementById("ccMessage");
  const diagnosticButton = document.getElementById("ccRunDiagnostics");
  const diagnosticStatus = document.getElementById("ccDiagnosticStatus");
  const diagnosticResults = document.getElementById("ccDiagnosticResults");
  if (!list || !search || !category) return;
  let entries = [];
  let pageErrorCount = 0;

  // Conteggio locale: non memorizza messaggi, stack, URL o contenuti delle eccezioni.
  window.addEventListener("error", () => { pageErrorCount += 1; });
  window.addEventListener("unhandledrejection", () => { pageErrorCount += 1; });

  function render() {
    const term = search.value.trim().toLowerCase();
    const selected = category.value;
    const filtered = entries.filter(item => {
      const haystack = [item.name, item.id, item.category, ...(item.capabilities || []), item.notes].join(" ").toLowerCase();
      return (!term || haystack.includes(term)) && (!selected || item.category === selected);
    });
    list.replaceChildren();
    if (!filtered.length) {
      const empty = document.createElement("p");
      empty.className = "note";
      empty.textContent = "Nessuna tecnologia corrisponde alla ricerca.";
      list.append(empty);
      return;
    }
    for (const item of filtered) {
      const card = document.createElement("article");
      card.className = "cc-card";
      const head = document.createElement("div");
      head.className = "cc-card-head";
      const title = document.createElement("h3");
      title.textContent = item.name || item.id;
      const badge = document.createElement("span");
      badge.className = "cc-badge";
      badge.textContent = item.stage === "approved" ? "Approvata" : "Da valutare";
      head.append(title, badge);
      const detail = document.createElement("p");
      detail.textContent = (item.category || "Altro").replaceAll("-", " ") + " · " + (item.license_status || "licenza da verificare");
      const capabilities = document.createElement("p");
      capabilities.className = "cc-capabilities";
      capabilities.textContent = (item.capabilities || []).join(" · ");
      const note = document.createElement("p");
      note.className = "note";
      note.textContent = item.notes || "Valutazione tecnica e legale necessaria.";
      const link = document.createElement("a");
      link.href = item.upstream;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "Repository ufficiale ↗";
      card.append(head, detail, capabilities, note, link);
      list.append(card);
    }
    message.textContent = "Visualizzate " + filtered.length + " tecnologie candidate. Nessuna installazione o attivazione automatica.";
  }

  async function load() {
    list.textContent = "Caricamento catalogo…";
    message.textContent = "Lettura del catalogo pubblico…";
    try {
      const response = await fetch(catalogUrl, { cache: "no-store", headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error("HTTP " + response.status);
      const data = await response.json();
      if (!data || !Array.isArray(data.integrations)) throw new Error("Formato catalogo non valido");
      entries = data.integrations.filter(item => item && typeof item.name === "string" && typeof item.upstream === "string");
      count.textContent = String(entries.length);
      verified.textContent = String(entries.filter(item => item.stage === "approved").length);
      const categories = [...new Set(entries.map(item => item.category).filter(Boolean))].sort();
      category.replaceChildren(new Option("Tutte le categorie", ""));
      for (const value of categories) category.add(new Option(value.replaceAll("-", " "), value));
      render();
    } catch (error) {
      list.textContent = "Catalogo non disponibile: " + (error && error.message ? error.message : "errore di rete");
      count.textContent = "—";
      message.textContent = "Controlla che il catalogo sia pubblicato insieme alla preview. Nessuna funzione è stata attivata.";
    }
  }

  function resultRow(label, value, state) {
    const row = document.createElement("div");
    const term = document.createElement("dt");
    const detail = document.createElement("dd");
    term.textContent = label;
    detail.textContent = value;
    if (state) detail.dataset.state = state;
    row.append(term, detail);
    return row;
  }

  async function runDiagnostics() {
    if (!diagnosticButton || !diagnosticResults || !diagnosticStatus) return;
    diagnosticButton.disabled = true;
    diagnosticButton.textContent = "Controllo in corso…";
    diagnosticStatus.textContent = "Verifica delle funzioni disponibili nel browser…";
    const rows = [];
    const ua = navigator.userAgent || "";
    const browser = /Edg\//.test(ua) ? "Microsoft Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome o browser Chromium" : /Safari\//.test(ua) ? "Safari" : "Browser non identificato";
    const platform = navigator.userAgentData?.platform || navigator.platform || "non rilevata";
    const viewport = window.screen ? window.screen.width + "×" + window.screen.height : "dimensioni non rilevate";
    const secure = window.isSecureContext ? "contesto sicuro" : "contesto non sicuro";
    rows.push(resultRow("Dispositivo e browser", browser + " · " + platform + " · " + (navigator.language || "lingua non rilevata") + " · schermo " + viewport + " · " + secure, window.isSecureContext ? "ok" : "warn"));
    const online = navigator.onLine;
    rows.push(resultRow("Connessione", online ? "Browser segnala online" : "Browser segnala offline", online ? "ok" : "warn"));
    let swText = "Non supportato";
    let swState = "warn";
    if ("serviceWorker" in navigator) {
      try {
        const registrations = await navigator.serviceWorker.getRegistrations();
        swText = registrations.length ? registrations.length + " registrazione/i trovata/e" : "Nessuna registrazione attiva";
        swState = registrations.length ? "ok" : "warn";
      } catch (_) {
        swText = "Stato non leggibile (permessi o browser)";
      }
    }
    rows.push(resultRow("Servizio offline", swText, swState));
    let catalogText = "Non verificato";
    let catalogState = "warn";
    try {
      const response = await fetch(catalogUrl, { cache: "no-store", headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error("HTTP " + response.status);
      const data = await response.json();
      if (!data || !Array.isArray(data.integrations)) throw new Error("Formato non valido");
      catalogText = "Disponibile · " + data.integrations.length + " voci";
      catalogState = "ok";
    } catch (_) {
      catalogText = "Non raggiungibile o formato non valido";
    }
    rows.push(resultRow("Catalogo integrazioni", catalogText, catalogState));
    rows.push(resultRow("Errori della pagina", String(pageErrorCount) + " evento/i rilevati da quando la pagina è aperta", pageErrorCount ? "warn" : "ok"));
    rows.push(resultRow("Ultimo controllo", new Date().toLocaleString(), "ok"));
    diagnosticResults.replaceChildren(...rows);
    const warnings = rows.filter(row => row.querySelector("dd")?.dataset.state === "warn").length;
    diagnosticStatus.textContent = warnings ? "Controllo terminato: " + warnings + " elemento/i da verificare. Leggi i dettagli qui sopra." : "Controllo terminato: nessun problema rilevato nei test locali eseguiti.";
    diagnosticButton.disabled = false;
    diagnosticButton.textContent = "Esegui di nuovo";
  }

  search.addEventListener("input", render);
  category.addEventListener("change", render);
  document.getElementById("ccReload")?.addEventListener("click", load);
  diagnosticButton?.addEventListener("click", runDiagnostics);
  window.addEventListener("equai:control-center-open", () => { if (!entries.length) load(); });
  load();
})();