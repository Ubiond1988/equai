(() => {
  const catalogUrl = "../integrations/catalog.json";
  const list = document.getElementById("ccCatalog");
  const search = document.getElementById("ccSearch");
  const category = document.getElementById("ccCategory");
  const count = document.getElementById("ccIntegrationCount");
  const verified = document.getElementById("ccVerifiedCount");
  const message = document.getElementById("ccMessage");
  if (!list || !search || !category) return;
  let entries = [];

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

  search.addEventListener("input", render);
  category.addEventListener("change", render);
  document.getElementById("ccReload")?.addEventListener("click", load);
  window.addEventListener("equai:control-center-open", () => { if (!entries.length) load(); });
  load();
})();