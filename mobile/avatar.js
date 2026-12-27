(() => {
  "use strict";

  const panel = document.querySelector(".avatar-panel");
  const modeButton = document.getElementById("avatarMode");
  const readButton = document.getElementById("readReply");
  const stopButton = document.getElementById("stopSpeech");
  const dictateButton = document.getElementById("dictate");
  const state = document.getElementById("avatarState");
  const input = document.getElementById("chatInput");
  const messages = document.getElementById("chatMessages");
  const autoSpeakToggle = document.getElementById("autoSpeak");
  const AUTO_SPEAK_KEY = "equai.autoSpeak";
  if (!panel || !modeButton || !readButton || !stopButton || !dictateButton || !state || !input || !messages) return;

  const speechSupported = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
  let speechQueue = [];
  let speechGeneration = 0;

  function storageGet(key) {
    try { return window.localStorage.getItem(key); }
    catch (_) { return null; }
  }

  function storageSet(key, value) {
    try { window.localStorage.setItem(key, value); }
    catch (_) { state.textContent = "Impostazione vocale valida solo per questa sessione del browser."; }
  }

  if (autoSpeakToggle) {
    const savedPreference = storageGet(AUTO_SPEAK_KEY);
    autoSpeakToggle.checked = savedPreference === null ? true : savedPreference === "yes";
    if (!speechSupported) {
      autoSpeakToggle.checked = false;
      autoSpeakToggle.disabled = true;
      state.textContent = "La sintesi vocale non è supportata da questo browser. Puoi usare la lettura schermo.";
    }
    autoSpeakToggle.addEventListener("change", () => {
      storageSet(AUTO_SPEAK_KEY, autoSpeakToggle.checked ? "yes" : "no");
      state.textContent = autoSpeakToggle.checked
        ? "Voce automatica attivata: proverò a leggere ogni nuova risposta."
        : "Voce automatica disattivata. Puoi comunque usare il pulsante Ascolta.";
    });
  }

  modeButton.addEventListener("click", () => {
    const hidden = panel.classList.toggle("is-hidden");
    modeButton.textContent = hidden ? "Mostra volto" : "Nascondi volto";
    modeButton.setAttribute("aria-pressed", String(!hidden));
    state.textContent = hidden
      ? "Volto nascosto. Tutte le funzioni restano disponibili in modalità testo."
      : "Volto visibile. Puoi continuare a usare testo e tecnologie assistive.";
  });

  function latestAnswer() {
    const answers = messages.querySelectorAll(".chat-message.assistant p");
    return answers.length ? answers[answers.length - 1].textContent.trim() : "";
  }

  function splitForSpeech(value) {
    const cleaned = String(value || "")
      .replace(/https?:\/\/\S+/gi, " ")
      .replace(/[\x60]{3}[\s\S]*?[\x60]{3}/g, " blocco di codice omesso. ")
      .replace(/[*_#>]/g, "")
      .replace(/\[(\d+)\]/g, " fonte $1 ")
      .replace(/\s+/g, " ")
      .trim();
    if (!cleaned) return [];
    const sentences = cleaned.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [cleaned];
    const chunks = [];
    let current = "";
    for (const sentence of sentences) {
      const part = sentence.trim();
      if (!part) continue;
      if (current && (current.length + part.length + 1 > 240)) {
        chunks.push(current);
        current = "";
      }
      if (part.length > 240) {
        if (current) chunks.push(current);
        current = "";
        let remaining = part;
        while (remaining.length > 240) {
          let cut = remaining.lastIndexOf(" ", 240);
          if (cut < 120) cut = 240;
          chunks.push(remaining.slice(0, cut).trim());
          remaining = remaining.slice(cut).trim();
        }
        current = remaining;
      } else {
        current = current ? current + " " + part : part;
      }
    }
    if (current) chunks.push(current);
    return chunks;
  }

  function stopReading(updateState = true) {
    speechGeneration += 1;
    speechQueue = [];
    if (speechSupported) window.speechSynthesis.cancel();
    panel.classList.remove("is-speaking");
    if (updateState) state.textContent = "Voce interrotta.";
  }

  function speakNext(generation) {
    if (generation !== speechGeneration) return;
    const phrase = speechQueue.shift();
    if (!phrase) {
      panel.classList.remove("is-speaking");
      state.textContent = "Lettura terminata.";
      return;
    }
    const utterance = new SpeechSynthesisUtterance(phrase);
    utterance.lang = "it-IT";
    utterance.rate = 1;
    utterance.pitch = 1;
    const italianVoice = window.speechSynthesis.getVoices().find((voice) =>
      /^it(-|_)/i.test(voice.lang || "")
    );
    if (italianVoice) utterance.voice = italianVoice;
    utterance.onstart = () => {
      if (generation !== speechGeneration) return;
      panel.classList.add("is-speaking");
      state.textContent = "EquaAI sta parlando in italiano…";
    };
    utterance.onend = () => speakNext(generation);
    utterance.onerror = (event) => {
      if (generation !== speechGeneration) return;
      speechQueue = [];
      panel.classList.remove("is-speaking");
      const message = event.error === "not-allowed"
        ? "Il browser ha bloccato l'avvio automatico. Premi Ascolta una volta per autorizzarlo."
        : event.error === "voice-unavailable"
          ? "La voce italiana non è disponibile sul dispositivo. Verifica le voci di sintesi vocale Android."
          : "La sintesi vocale non è riuscita. Puoi leggere il testo o usare la lettura schermo.";
      state.textContent = message;
    };
    window.speechSynthesis.speak(utterance);
  }

  function speakText(value, automatic = false) {
    if (!speechSupported) {
      state.textContent = "La sintesi vocale non è supportata da questo browser. Puoi usare la lettura schermo.";
      return;
    }
    const chunks = splitForSpeech(value);
    if (!chunks.length) {
      state.textContent = "Non c'è testo da leggere.";
      return;
    }
    window.speechSynthesis.cancel();
    speechQueue = chunks;
    speechGeneration += 1;
    const generation = speechGeneration;
    state.textContent = automatic ? "Risposta ricevuta: avvio della voce automatica…" : "Avvio della lettura…";
    speakNext(generation);
  }

  readButton.addEventListener("click", () => {
    const text = latestAnswer();
    if (!text) {
      state.textContent = "Non c'è ancora una risposta da leggere.";
      return;
    }
    speakText(text, false);
  });

  stopButton.addEventListener("click", () => stopReading(true));

  window.addEventListener("equai:assistant-response", (event) => {
    const text = event?.detail?.text;
    if (autoSpeakToggle?.checked && typeof text === "string" && text.trim()) {
      speakText(text, true);
    }
  });

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    dictateButton.disabled = true;
    dictateButton.title = "Dettatura non supportata da questo browser";
    dictateButton.textContent = "Dettatura non supportata";
  } else {
    let recognition = null;
    dictateButton.addEventListener("click", () => {
      if (recognition) {
        recognition.stop();
        return;
      }
      recognition = new SpeechRecognition();
      recognition.lang = "it-IT";
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.onstart = () => {
        panel.classList.add("is-listening");
        dictateButton.textContent = "Interrompi dettatura";
        state.textContent = "Microfono attivo: parla ora. Puoi interrompere in qualsiasi momento.";
      };
      recognition.onresult = (event) => {
        let transcript = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        input.value = transcript;
      };
      recognition.onerror = (event) => {
        state.textContent = "Dettatura non disponibile: " + event.error + ". Puoi scrivere normalmente.";
      };
      recognition.onend = () => {
        panel.classList.remove("is-listening");
        dictateButton.textContent = "Detta messaggio";
        recognition = null;
        input.focus();
        state.textContent = "Dettatura terminata. Controlla il testo prima di inviarlo.";
      };
      try { recognition.start(); }
      catch (_) {
        recognition = null;
        state.textContent = "Impossibile avviare il microfono. Puoi scrivere normalmente.";
      }
    });
  }
})();