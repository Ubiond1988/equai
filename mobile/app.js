import { EquaAICore, parseInlineMarkdown } from "./core.mjs";

(() => {
  "use strict";

  const assistantCore = new EquaAICore();
  window.EquaAICore = assistantCore;

  const DEFAULT_GATEWAY_URL = "https://equai-mobile-gateway.ubiond1988.workers.dev";
  const MAX_MESSAGE_CHARS = 8000;
  const REQUEST_TIMEOUT_MS = 60000;
  const CONSENT_KEY = "equai.cloudConsent";
  const GATEWAY_KEY = "equai.gatewayUrl";
  const RETIRED_GATEWAY_URL = "https://equai.ubiond1988.workers.dev";

  const braille = {
    a:"⠁",b:"⠃",c:"⠉",d:"⠙",e:"⠑",f:"⠋",g:"⠛",h:"⠓",i:"⠊",j:"⠚",
    k:"⠅",l:"⠇",m:"⠍",n:"⠝",o:"⠕",p:"⠏",q:"⠟",r:"⠗",s:"⠎",t:"⠞",
    u:"⠥",v:"⠧",w:"⠺",x:"⠭",y:"⠽",z:"⠵",
    ",":"⠂",";":"⠆",":":"⠒",".":"⠲","?":"⠦","!":"⠖","-":"⠤","'":"⠄"
  };
  const digit = { "1":"⠁","2":"⠃","3":"⠉","4":"⠙","5":"⠑","6":"⠋","7":"⠛","8":"⠓","9":"⠊","0":"⠚" };

  const $ = (id) => document.getElementById(id);
  const input = $("brailleInput");
  const output = $("brailleOutput");
  const note = $("brailleNote");
  const hapticStatus = $("hapticStatus");
  const chatInput = $("chatInput");
  const chatMessages = $("chatMessages");
  const chatStatus = $("chatStatus");
  const sendButton = $("sendChat");
  const gatewayInput = $("gatewayUrl");
  const cloudConsent = $("cloudConsent");
  const consentPrompt = $("cloudConsentPrompt");
  const enableCloudButton = $("enableCloud");
  const conversation = [];

  function storageGet(key) {
    try { return window.localStorage.getItem(key) || ""; }
    catch (_) { return ""; }
  }

  function storageSet(key, value) {
    try { window.localStorage.setItem(key, value); return true; }
    catch (_) { return false; }
  }

  function safeGatewayUrl(value) {
    try {
      const url = new URL(value);
      if (url.protocol !== "https:" || !url.hostname || url.username || url.password || url.search || url.hash) return "";
      return url.href.replace(/\/+$/, "");
    } catch (_) {
      return "";
    }
  }

  function setStatus(message) {
    if (chatStatus) chatStatus.textContent = message;
  }

  function hasCloudConsent() {
    return !!(consentGranted && cloudConsent && cloudConsent.checked);
  }

  let consentGranted = !!(cloudConsent && cloudConsent.checked);

  function syncConsentPrompt() {
    if (consentPrompt) consentPrompt.hidden = hasCloudConsent();
  }

  if (gatewayInput) {
    const savedGateway = safeGatewayUrl(storageGet(GATEWAY_KEY));
    if (savedGateway === RETIRED_GATEWAY_URL) {
      gatewayInput.value = DEFAULT_GATEWAY_URL;
      storageSet(GATEWAY_KEY, DEFAULT_GATEWAY_URL);
    } else {
      gatewayInput.value = savedGateway || safeGatewayUrl(gatewayInput.value) || DEFAULT_GATEWAY_URL;
    }
  }

  if (cloudConsent) cloudConsent.checked = storageGet(CONSENT_KEY) === "yes";
  consentGranted = !!(cloudConsent && cloudConsent.checked);
  syncConsentPrompt();

  function toBraille(value) {
    let result = "";
    const unsupported = [];
    for (const char of value) {
      const lower = char.toLowerCase();
      if (char === " ") result += " ";
      else if (digit[char]) result += "⠼" + digit[char];
      else if (braille[lower]) result += (char !== lower ? "⠠" : "") + braille[lower];
      else { result += "�"; unsupported.push(char); }
    }
    note.textContent = unsupported.length
      ? "Caratteri non supportati segnalati con �: " + [...new Set(unsupported)].join(" ") + ". Demo base, non trascrizione italiana certificata."
      : "Anteprima dimostrativa: alfabeto latino base, non trascrizione italiana certificata. Per uso reale serve un motore Braille italiano validato.";
    return result;
  }

  $("convert")?.addEventListener("click", () => {
    if (output && input && note) output.textContent = toBraille(input.value);
  });

  $("textSize")?.addEventListener("click", (event) => {
    const current = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const next = current >= 22 ? 16 : current + 2;
    document.documentElement.style.fontSize = next + "px";
    event.currentTarget.setAttribute("aria-label", next >= 22 ? "Ripristina dimensione del testo" : "Aumenta dimensione del testo");
  });

  $("newConversation")?.addEventListener("click", () => {
    if (sendButton?.disabled) {
      setStatus("Attendi che la risposta corrente sia terminata prima di iniziare una nuova conversazione.");
      return;
    }
    conversation.length = 0;
    chatMessages?.replaceChildren();
    const greeting = document.createElement("p");
    greeting.className = "chat-system";
    greeting.textContent = "Nuova conversazione. Ciao! Sono EquaAI: cosa vuoi sapere?";
    chatMessages?.append(greeting);
    if (chatInput) chatInput.value = "";
    window.dispatchEvent(new CustomEvent("equai:stop-voice"));
    setStatus("Nuova conversazione pronta.");
    chatInput?.focus();
  });

  function trimConversation() {
    while (conversation.length > 30) {
      conversation.shift();
      if (conversation[0]?.role === "assistant") conversation.shift();
    }
  }

  function appendFormattedMessage(target, text) {
    for (const token of parseInlineMarkdown(text)) {
      if (token.type === "text") {
        target.append(document.createTextNode(token.text));
        continue;
      }
      // The parser returns only fixed, safe element names. Never interpret
      // model output as HTML or assign it to innerHTML.
      const element = document.createElement(token.type);
      element.textContent = token.text;
      target.append(element);
    }
    target.style.whiteSpace = "pre-wrap";
  }

  function addMessage(role, text, meta = "", sources = [], searchQuery = "") {
    const item = document.createElement("article");
    item.className = "chat-message " + role;
    const heading = document.createElement("strong");
    heading.textContent = role === "user" ? "Tu" : "EquaAI";
    const body = document.createElement("p");
    appendFormattedMessage(body, text);
    item.append(heading, body);
    if (meta) {
      const detail = document.createElement("small");
      detail.textContent = meta;
      item.append(detail);
    }
    if (role === "assistant") addWebSources(item, sources, searchQuery);
    chatMessages.append(item);
    item.scrollIntoView({ block: "nearest" });
    return item;
  }


  function safeExternalUrl(value) {
    try {
      const url = new URL(value);
      return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url.href : "";
    } catch (_) {
      return "";
    }
  }

  function addWebSources(item, sources, searchQuery) {
    if (!sources.length && !searchQuery) return;
    const section = document.createElement("section");
    section.className = "web-sources";
    section.setAttribute("aria-label", "Fonti della ricerca web");

    if (sources.length) {
      const title = document.createElement("strong");
      title.className = "web-sources-title";
      title.textContent = "Fonti web consultate";
      section.append(title);

      const list = document.createElement("ol");
      sources.slice(0, 6).forEach((source, index) => {
        const url = safeExternalUrl(source.url);
        if (!url || !source.title) return;
        const row = document.createElement("li");
        const link = document.createElement("a");
        link.href = url;
        link.target = "_self";
        link.rel = "noopener noreferrer";
        link.textContent = "[" + (index + 1) + "] " + source.title;
        row.append(link);
        const description = document.createElement("small");
        const fetchedAt = source.fetched_at ? new Date(source.fetched_at) : null;
        const freshness = source.page_read
          ? (fetchedAt && Number.isFinite(fetchedAt.getTime())
              ? "Letta il " + fetchedAt.toLocaleString("it-IT")
              : "Pagina letta")
          : "Testo della pagina non verificato";
        description.textContent = [source.domain || new URL(url).hostname, freshness, source.snippet || ""].filter(Boolean).join(" · ");
        row.append(description);
        list.append(row);
      });
      section.append(list);
    }

    if (searchQuery) {
      const quickLinks = document.createElement("div");
      quickLinks.className = "search-engine-links";
      const label = document.createElement("span");
      label.textContent = "Apri la ricerca anche con:";
      quickLinks.append(label);
      const encoded = encodeURIComponent(searchQuery);
      const engines = [
        ["Google", "https://www.google.com/search?q=" + encoded],
        ["Bing", "https://www.bing.com/search?q=" + encoded],
        ["DuckDuckGo", "https://duckduckgo.com/?q=" + encoded],
        ["Brave", "https://search.brave.com/search?q=" + encoded]
      ];
      engines.forEach(([name, href]) => {
        const link = document.createElement("a");
        link.href = href;
        link.target = "_self";
        link.rel = "noopener noreferrer";
        link.textContent = name;
        quickLinks.append(link);
      });
      section.append(quickLinks);
    }
    item.append(section);
  }

  function responseError(status, data) {
    if (status === 429) return "La demo è momentaneamente occupata. Attendi circa un minuto e riprova.";
    if (status === 403) return "Il Gateway ha rifiutato la richiesta. Verifica che la pagina EquaAI provenga dal dominio GitHub Pages autorizzato.";
    if (status === 401) return "Autenticazione inattesa: il Gateway demo pubblico EquaAI non richiede un token personale. Verifica che l’indirizzo punti al Gateway demo ufficiale o controlla la configurazione del servizio.";
    if (status === 503) return "Gateway raggiungibile, ma l'IA non è pronta o la quota gratuita è esaurita. Riprova più tardi.";
    if (status === 502) return "Il Gateway è online ma il modello IA non ha completato la risposta. Riprova tra poco.";
    return data?.error?.message || ("Errore HTTP " + status);
  }

  async function checkGateway() {
    const base = safeGatewayUrl(gatewayInput?.value.trim() || "");
    if (!base) {
      setStatus("Indirizzo Gateway non valido. Apri Configurazioni e controlla l'indirizzo HTTPS.");
      return false;
    }

    setStatus("Verifico il Gateway e la disponibilità dell'IA…");
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 9000);
    try {
      const response = await fetch(base + "/v1/models", {
        method: "GET",
        cache: "no-store",
        credentials: "omit",
        signal: controller.signal
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data?.equai?.ready !== true) {
        setStatus(response.status === 503
          ? "Gateway raggiungibile, ma Workers AI non è pronta. Verifica il binding AI o la quota Cloudflare."
          : "Gateway raggiungibile, ma non riesco a confermare la disponibilità del modello IA.");
        return false;
      }
      setStatus(hasCloudConsent()
        ? "Gateway online · IA disponibile · demo senza token pronta."
        : "Gateway online · IA disponibile. Attiva una sola volta la connessione cloud per iniziare a parlare.");
      return true;
    } catch (error) {
      setStatus(error?.name === "AbortError"
        ? "Verifica Gateway scaduta. Controlla la rete e riprova."
        : "Non riesco a raggiungere il Gateway. Controlla la connessione o apri EquaAI Doctor.");
      return false;
    } finally {
      window.clearTimeout(timeoutId);
    }
  }

  enableCloudButton?.addEventListener("click", () => {
    if (!safeGatewayUrl(gatewayInput?.value.trim() || "")) {
      setStatus("Indirizzo Gateway non valido. Apri Configurazioni e controllalo prima di attivare la connessione.");
      return;
    }
    consentGranted = true;
    if (cloudConsent) cloudConsent.checked = true;
    storageSet(CONSENT_KEY, "yes");
    storageSet(GATEWAY_KEY, safeGatewayUrl(gatewayInput.value.trim()));
    syncConsentPrompt();
    setStatus("Connessione cloud attivata su questo dispositivo. Puoi iniziare a scrivere a EquaAI.");
    chatInput?.focus();
  });

  $("saveSettings")?.addEventListener("click", () => {
    window.setTimeout(() => {
      consentGranted = !!(cloudConsent && cloudConsent.checked);
      syncConsentPrompt();
      void checkGateway();
    }, 0);
  });

  $("sendChat")?.addEventListener("click", async () => {
    const text = chatInput?.value.trim() || "";
    const base = safeGatewayUrl(gatewayInput?.value.trim() || "");

    if (!text || sendButton.disabled) return;

    // Explicit app commands run locally and do not require cloud consent or an AI request.
    const localAction = assistantCore.executeLocalCommand(text);
    if (localAction) {
      const isZeroNeuronReply = localAction.handled && localAction.action.startsWith("local");
      window.EquaAIMetrics?.capture("local_command");
      addMessage("user", text);
      addMessage("assistant", localAction.message, localAction.handled
        ? (isZeroNeuronReply
            ? "Comando locale · 0 Neurons IA · " + localAction.action
            : "Comando locale · " + localAction.action)
        : "Funzione non disponibile");
      chatInput.value = "";
      setStatus(localAction.handled
        ? (isZeroNeuronReply
            ? "Risposta completata sul dispositivo. Nessuna richiesta al Gateway; 0 Neurons IA."
            : "Comando eseguito sul dispositivo.")
        : localAction.message);
      if (localAction.handled) window.dispatchEvent(new CustomEvent("equai:assistant-response", { detail: { text: localAction.message } }));
      return;
    }

    if (text.length > MAX_MESSAGE_CHARS) {
      setStatus("Messaggio troppo lungo: massimo 8.000 caratteri. Dividilo in più messaggi.");
      return;
    }
    if (!base) {
      setStatus("Indirizzo Gateway non valido. Apri Configurazioni e controlla l'indirizzo HTTPS.");
      return;
    }
    if (!hasCloudConsent()) {
      if (consentPrompt) consentPrompt.hidden = false;
      setStatus("Prima di inviare messaggi al servizio cloud, attiva una sola volta la connessione qui sopra.");
      enableCloudButton?.focus();
      return;
    }

    window.EquaAIMetrics?.capture("chat_sent");
    const userMessage = addMessage("user", text);
    conversation.push({ role: "user", content: text });
    trimConversation();
    chatInput.value = "";
    sendButton.disabled = true;
    setStatus("Invio al Gateway demo pubblico senza token personale…");

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const headers = { "Content-Type": "application/json" };
      setStatus("Invio la domanda al Gateway. La ricerca web e la lettura delle pagine accessibili sono gestite dal servizio…");
      const task = assistantCore.classify(text);
      const webInstructions = assistantCore.buildSystemPrompt({ task, webResults: [] });
      // Keep the full transcript on-device, but send only the latest five turns to reduce prompt tokens.
      const chatHistory = conversation.slice(-10);
      if (chatHistory[0]?.role === "assistant") chatHistory.shift();
      const requestMessages = [{ role: "system", content: webInstructions }, ...chatHistory];
      let webResults = [];
      let webProvider = "";
      const response = await fetch(base + "/v1/chat/completions", {
        method: "POST",
        headers,
        credentials: "omit",
        cache: "no-store",
        signal: controller.signal,
        body: JSON.stringify({
          model: "auto",
          messages: requestMessages,
          stream: false,
          allow_remote: true
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(responseError(response.status, data));
      const answer = data?.choices?.[0]?.message?.content;
      const webInfo = data?.equai_web || {};
      webResults = Array.isArray(webInfo.sources) ? webInfo.sources : [];
      webProvider = Array.isArray(webInfo.providers) ? webInfo.providers.join(" + ") : "";
      if (typeof answer !== "string" || !answer.trim()) {
        throw new Error("Il Gateway ha restituito una risposta vuota. Riprova.");
      }

      conversation.push({ role: "assistant", content: answer });
      trimConversation();
      const route = data.equai_routing || {};
      const metaParts = [];
      if (route.provider) metaParts.push("IA: " + route.provider + " · " + (route.model || "modello"));
      const actualNeurons = Number(data.usage?.neurons);
      if (Number.isFinite(actualNeurons) && actualNeurons >= 0) {
        metaParts.push("Consumo AI: " + actualNeurons.toFixed(2) + " Neurons");
      }
      const tokenUsage = data.usage || {};
      if (Number.isFinite(Number(tokenUsage.prompt_tokens)) && Number.isFinite(Number(tokenUsage.completion_tokens))) {
        metaParts.push("Token input/output: " + Number(tokenUsage.prompt_tokens) + "/" + Number(tokenUsage.completion_tokens));
      }
      const access = data.equai_access || {};
      if (access.mode === "public-demo" && access.personal_token_required === false) {
        metaParts.push("Demo pubblica · nessun token personale necessario");
      }
      const efficiency = data.equai_efficiency || {};
      if (efficiency.profile && Number.isFinite(Number(efficiency.max_output_tokens))) {
        metaParts.push("Budget " + efficiency.profile + ": " + efficiency.max_output_tokens + " token");
      }
      metaParts.push(webInfo.page_read
        ? "Pagine web lette: " + webResults.filter((source) => source.page_read).length + " · " + (webProvider || "fonti verificate")
        : webInfo.browsing_attempted
          ? "Ricerca web tentata · nessuna pagina completa letta"
          : webInfo.skipped === "privacy_guard"
            ? "Navigazione web esclusa dai controlli privacy"
            : webInfo.skipped === "sensitive_input"
              ? "Ricerca web sospesa per non inviare dati personali a motori esterni"
              : "Navigazione web non necessaria per questo messaggio");
      addMessage("assistant", answer, metaParts.join(" · "), webResults, webInfo.query || "");
      window.EquaAIMetrics?.capture("chat_response");
      window.dispatchEvent(new CustomEvent("equai:assistant-response", { detail: { text: answer } }));
      setStatus(webInfo.page_read
        ? "Risposta pronta · EquaAI ha letto " + webResults.filter((source) => source.page_read).length + " pagine web. Apri le fonti qui sotto."
        : webInfo.browsing_attempted
          ? "Risposta pronta · ricerca eseguita, ma nessuna pagina completa è stata letta."
          : webInfo.skipped === "privacy_guard"
            ? "Risposta pronta · ricerca web esclusa dai controlli privacy."
            : webInfo.skipped === "sensitive_input"
              ? "Risposta pronta · ricerca web sospesa per proteggere i dati personali."
              : "Risposta pronta.");
    } catch (error) {
      window.EquaAIMetrics?.capture("chat_error");
      conversation.pop();
      userMessage.remove();
      if (!chatInput.value.trim()) chatInput.value = text;
      setStatus(error?.name === "AbortError"
        ? "La richiesta ha impiegato troppo tempo. Il testo è rimasto nella casella: puoi riprovare."
        : "Invio non riuscito: " + (error?.message || "connessione non riuscita") + " Il testo è rimasto nella casella.");
    } finally {
      window.clearTimeout(timeoutId);
      sendButton.disabled = false;
      chatInput?.focus();
    }
  });

  chatInput?.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendButton?.click();
    }
  });

  function vibrate(pattern) {
    if (!("vibrate" in navigator)) {
      if (hapticStatus) hapticStatus.textContent = "Questo browser o dispositivo non espone la funzione di vibrazione. Nessun segnale è stato inviato.";
      return;
    }
    const ok = navigator.vibrate(pattern);
    if (hapticStatus) {
      hapticStatus.textContent = ok
        ? "Richiesta di vibrazione inviata. La risposta effettiva dipende dal dispositivo e dalle impostazioni."
        : "Il dispositivo non ha accettato la richiesta di vibrazione.";
    }
  }

  $("shortVibe")?.addEventListener("click", () => vibrate(100));
  $("rhythmVibe")?.addEventListener("click", () => vibrate([100,80,100,80,250]));
  $("stopVibe")?.addEventListener("click", () => {
    if ("vibrate" in navigator) navigator.vibrate(0);
    if (hapticStatus) hapticStatus.textContent = "Richiesta di arresto inviata.";
  });

  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }

  void checkGateway();
  window.addEventListener("online", () => { void checkGateway(); });
})();