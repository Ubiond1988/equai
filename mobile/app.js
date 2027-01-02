import { calculateArithmeticChatPrompt } from "./math-engine.mjs";

(() => {
  const braille = {
    a:"⠁",b:"⠃",c:"⠉",d:"⠙",e:"⠑",f:"⠋",g:"⠛",h:"⠓",i:"⠊",j:"⠚",
    k:"⠅",l:"⠇",m:"⠍",n:"⠝",o:"⠕",p:"⠏",q:"⠟",r:"⠗",s:"⠎",t:"⠞",
    u:"⠥",v:"⠧",w:"⠺",x:"⠭",y:"⠽",z:"⠵",
    ",":"⠂",";":"⠆",":":"⠒",".":"⠲","?":"⠦","!":"⠖","-":"⠤","'":"⠄"
  };
  const digit = { "1":"⠁","2":"⠃","3":"⠉","4":"⠙","5":"⠑","6":"⠋","7":"⠛","8":"⠓","9":"⠊","0":"⠚" };
  const input = document.getElementById("brailleInput");
  const output = document.getElementById("brailleOutput");
  const note = document.getElementById("brailleNote");
  const status = document.getElementById("hapticStatus");

  function toBraille(value) {
    let result = "", unsupported = [];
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

  document.getElementById("convert").addEventListener("click", () => {
    output.textContent = toBraille(input.value);
  });

  document.getElementById("textSize").addEventListener("click", (event) => {
    const current = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const next = current >= 22 ? 16 : current + 2;
    document.documentElement.style.fontSize = next + "px";
    event.currentTarget.setAttribute("aria-label", next >= 22 ? "Ripristina dimensione del testo" : "Aumenta dimensione del testo");
  });

  const chatInput = document.getElementById("chatInput");
  const chatMessages = document.getElementById("chatMessages");
  const chatStatus = document.getElementById("chatStatus");
  const sendButton = document.getElementById("sendChat");
  const conversation = [];
  const requestTimeoutMs = 30000;

  function normalizeEndpoint(value, label) {
    if (!value) return "";
    let url;
    try { url = new URL(value); } catch { throw new Error(label + ": indirizzo non valido."); }
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
      throw new Error(label + ": usa un URL HTTP(S) senza credenziali, query o frammenti.");
    }
    const host = url.hostname.toLowerCase();
    const loopback = host === "localhost" || host === "127.0.0.1" || host === "[::1]";
    if (url.protocol === "http:" && !loopback) {
      throw new Error(label + ": HTTP è consentito solo su localhost; per indirizzi remoti usa HTTPS.");
    }
    return url.origin + url.pathname.replace(/\/+$/, "");
  }

  function addMessage(role, text, meta = "") {
    const item = document.createElement("article");
    item.className = "chat-message " + role;
    const heading = document.createElement("strong");
    heading.textContent = role === "user" ? "Tu" : "EquaAI";
    const body = document.createElement("p");
    body.textContent = text;
    item.append(heading, body);
    if (meta) {
      const detail = document.createElement("small");
      detail.textContent = meta;
      item.append(detail);
    }
    chatMessages.append(item);
    item.scrollIntoView({ block: "nearest" });
  }

  sendButton.addEventListener("click", async () => {
    const text = chatInput.value.trim();
    if (!text || sendButton.disabled) return;
    if (text.length > 8000) {
      chatStatus.textContent = "Messaggio troppo lungo: massimo 8.000 caratteri. Dividilo in più messaggi.";
      return;
    }

    // Exact arithmetic must run before provider selection. It works even when providers are not configured.
    // Ollama/Gateway are unconfigured and never sends the expression to a model.
    const arithmetic = calculateArithmeticChatPrompt(text);
    if (arithmetic) {
      if (arithmetic.error) {
        const answer = "Non posso garantire un risultato esatto: l'espressione supera i limiti del calcolo locale oppure contiene una sintassi non supportata. Per evitare un risultato inventato o approssimato, non l'ho inviata a Qwen né al cloud. Riduci il numero di cifre o usa un'espressione supportata.";
        conversation.push({ role: "user", content: text });
        conversation.push({ role: "assistant", content: answer });
        if (conversation.length > 30) conversation.splice(0, conversation.length - 30);
        addMessage("user", text);
        addMessage("assistant", answer,
          "Calcolo esatto non eseguito · 0 Neurons Cloudflare · Qwen non chiamato.");
        chatInput.value = "";
        chatStatus.textContent = "Calcolo esatto non eseguito per limiti o sintassi. Nessun messaggio inviato a Qwen o al cloud.";
        return;
      }

      const digitCount = (arithmetic.result.match(/\d/g) || []).length;
      const answer = [
        "Risultato esatto: " + arithmetic.result,
        "Numero di cifre: " + digitCount,
        "Metodo: parser aritmetico locale e aritmetica esatta BigInt, senza virgola mobile.",
        "Motore: deterministico locale; Qwen e gli altri modelli linguistici non sono stati utilizzati."
      ].join("\n");
      conversation.push({ role: "user", content: text });
      conversation.push({ role: "assistant", content: answer });
      if (conversation.length > 30) conversation.splice(0, conversation.length - 30);
      addMessage("user", text);
      addMessage("assistant", answer,
        "Calcolo esatto locale · motore BigInt · " + digitCount +
        " cifre · 0 Neurons Cloudflare · Qwen non chiamato.");
      chatInput.value = "";
      chatStatus.textContent = "Calcolo completato sul dispositivo. Nessuna richiesta a Qwen o al cloud.";
      return;
    }

    let localBase = "", base = "";
    try {
      localBase = normalizeEndpoint((document.getElementById("ollamaUrl")?.value || "").trim(), "Ollama");
      base = normalizeEndpoint(document.getElementById("gatewayUrl").value.trim(), "Gateway");
    } catch (error) {
      chatStatus.textContent = error.message;
      return;
    }
    const token = document.getElementById("gatewayToken").value.trim();
    const cloudConsent = document.getElementById("cloudConsent").checked;
    const localFirst = document.getElementById("localFirst")?.checked !== false;
    const localModel = (document.getElementById("ollamaModel")?.value || "qwen2.5:1.5b").trim();
    if (!text || sendButton.disabled) return;
    if (text.length > 8000) {
      chatStatus.textContent = "Messaggio troppo lungo: massimo 8.000 caratteri. Dividilo in più messaggi.";
      return;
    }
    if (!localBase && !base) {
      chatStatus.textContent = "Configura Ollama locale oppure il Gateway cloud.";
      return;
    }
    if (!localBase && !cloudConsent) {
      chatStatus.textContent = "Per usare il cloud devi configurare il Gateway e prestare il consenso esplicito.";
      return;
    }
    if (!localBase && cloudConsent && !token) {
      chatStatus.textContent = "Inserisci il token del Gateway cloud.";
      return;
    }
    conversation.push({ role: "user", content: text });
    if (conversation.length > 30) conversation.splice(0, conversation.length - 30);
    addMessage("user", text);
    chatInput.value = "";
    sendButton.disabled = true;
    const targets = [];
    const localTarget = localBase && {
      kind: "Ollama locale",
      url: localBase + "/v1/chat/completions",
      model: localModel,
      headers: { "Content-Type": "application/json" }
    };
    const cloudTarget = base && cloudConsent && token && {
      kind: "Gateway cloud",
      url: base + "/v1/chat/completions",
      model: "auto",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token }
    };
    if (!localFirst && cloudTarget) targets.push(cloudTarget);
    if (localTarget) targets.push(localTarget);
    if (localFirst && cloudTarget) targets.push(cloudTarget);
    try {
      if (!targets.length) throw new Error("Nessun percorso autorizzato.");
      let completed = false;
      let failedTarget = "";
      for (const target of targets) {
        chatStatus.textContent = "Connessione a " + target.kind + "...";
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), requestTimeoutMs);
        try {
          const response = await fetch(target.url, {
            method: "POST",
            headers: target.headers,
            signal: controller.signal,
            body: JSON.stringify({ model: target.model, messages: conversation, stream: false })
          });
          const data = await response.json();
          if (!response.ok) throw new Error("HTTP " + response.status);
          const answer = data?.choices?.[0]?.message?.content;
          if (typeof answer !== "string" || !answer.trim()) throw new Error("Risposta vuota o non compatibile.");
          conversation.push({ role: "assistant", content: answer });
          const route = data.equai_routing || data.equai || {};
          const meta = target.kind + (route.model ? " · " + route.model : "") +
            (route.pricing_class ? " · " + route.pricing_class : "");
          addMessage("assistant", answer, meta);
          chatStatus.textContent = "Risposta ricevuta tramite " + target.kind + ".";
          completed = true;
          break;
        } catch {
          failedTarget = target.kind;
        } finally {
          clearTimeout(timeout);
        }
      }
      if (!completed) {
        if (failedTarget === "Ollama locale" && !cloudConsent) {
          throw new Error("Nessun fallback cloud eseguito: manca il consenso esplicito.");
        }
        if (failedTarget === "Ollama locale" && cloudConsent && base && !token) {
          throw new Error("Fallback cloud non eseguito: inserisci il token del Gateway.");
        }
        throw new Error("Connessione non riuscita tramite " + (failedTarget || "i motori configurati") + ".");
      }
    } catch (error) {
      conversation.pop();
      chatStatus.textContent = error?.message === "Nessun percorso autorizzato."
        ? "Nessun percorso autorizzato: verifica URL, token e consenso cloud."
        : error?.message || "Connessione non riuscita.";
    } finally {
      sendButton.disabled = false;
      chatInput.focus();
    }
  });

  chatInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendButton.click();
    }
  });

  function vibrate(pattern) {
    if (!("vibrate" in navigator)) {
      status.textContent = "Questo browser o dispositivo non espone la funzione di vibrazione. Nessun segnale è stato inviato.";
      return;
    }
    const ok = navigator.vibrate(pattern);
    status.textContent = ok
      ? "Richiesta di vibrazione inviata. La risposta effettiva dipende dal dispositivo e dalle impostazioni."
      : "Il dispositivo non ha accettato la richiesta di vibrazione.";
  }
  document.getElementById("shortVibe").addEventListener("click", () => vibrate(100));
  document.getElementById("rhythmVibe").addEventListener("click", () => vibrate([100,80,100,80,250]));
  document.getElementById("stopVibe").addEventListener("click", () => {
    if ("vibrate" in navigator) navigator.vibrate(0);
    status.textContent = "Richiesta di arresto inviata.";
  });

  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
  }
})();
