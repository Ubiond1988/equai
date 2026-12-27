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

  function trimConversation() {
    // Keep at most 30 messages and discard complete oldest turns only.
    while (conversation.length > 30) {
      conversation.shift();
      if (conversation[0]?.role === "assistant") conversation.shift();
    }
  }

  function safeGatewayUrl(value) {
    try {
      const url = new URL(value);
      if (url.protocol !== "https:" || !url.hostname ||
          url.username || url.password || url.search || url.hash) return "";
      return url.href.replace(/\/+$/, "");
    } catch (_) {
      return "";
    }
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
    const base = safeGatewayUrl(document.getElementById("gatewayUrl").value.trim());
    const token = document.getElementById("gatewayToken").value.trim();
    const consent = document.getElementById("cloudConsent").checked;
    if (!text || sendButton.disabled) return;
    if (text.length > 8000) {
      chatStatus.textContent = "Messaggio troppo lungo: massimo 8.000 caratteri. Dividilo in più messaggi.";
      return;
    }
    if (!base) {
      chatStatus.textContent = "Inserisci un Gateway HTTPS valido, senza credenziali o parametri nell'URL.";
      return;
    }
    // Token is optional for the temporary public demo; protected gateways may still require it.
    if (!consent) {
      chatStatus.textContent = "Per inviare al cloud devi prima prestare il consenso esplicito.";
      return;
    }
    conversation.push({ role: "user", content: text });
    trimConversation();
    addMessage("user", text);
    chatInput.value = "";
    sendButton.disabled = true;
    chatStatus.textContent = token ? "Connessione al Gateway protetto..." : "Connessione al Gateway demo senza token...";
    try {
      const response = await fetch(base + "/v1/chat/completions", {
        method: "POST",
        headers: (() => {
          const headers = { "Content-Type": "application/json" };
          if (token) headers.Authorization = "Bearer " + token;
          return headers;
        })(),
        body: JSON.stringify({ model: "auto", messages: conversation, stream: false, allow_remote: true })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error?.message || ("Errore HTTP " + response.status));
      const answer = data?.choices?.[0]?.message?.content;
      if (typeof answer !== "string" || !answer) throw new Error("Il Gateway ha restituito una risposta vuota.");
      conversation.push({ role: "assistant", content: answer });
      const route = data.equai_routing || {};
      const meta = route.provider
        ? "Instradata automaticamente: " + route.provider + " · " + (route.model || "modello") + " · " + (route.pricing_class || "classe non indicata")
        : "Risposta ricevuta dal Gateway.";
      addMessage("assistant", answer, meta);
      chatStatus.textContent = "Risposta ricevuta.";
    } catch (error) {
      conversation.pop();
      chatStatus.textContent = "Errore Gateway: " + (error?.message || "connessione non riuscita");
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
