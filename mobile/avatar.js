(() => {
  const panel = document.querySelector(".avatar-panel");
  const modeButton = document.getElementById("avatarMode");
  const readButton = document.getElementById("readReply");
  const stopButton = document.getElementById("stopSpeech");
  const dictateButton = document.getElementById("dictate");
  const state = document.getElementById("avatarState");
  const input = document.getElementById("chatInput");
  const messages = document.getElementById("chatMessages");
  if (!panel || !modeButton || !readButton || !stopButton || !dictateButton || !state || !input || !messages) return;

  modeButton.addEventListener("click", () => {
    const hidden = panel.classList.toggle("is-hidden");
    modeButton.textContent = "◉";
    modeButton.setAttribute("aria-label", hidden ? "Mostra volto" : "Nascondi volto");
    modeButton.title = hidden ? "Mostra volto" : "Nascondi volto";
    modeButton.setAttribute("aria-pressed", String(!hidden));
    state.textContent = hidden
      ? "Volto nascosto. Tutte le funzioni restano disponibili in modalità testo."
      : "Volto visibile. Puoi continuare a usare testo e tecnologie assistive.";
  });

  function latestAnswer() {
    const answers = messages.querySelectorAll(".chat-message.assistant p");
    return answers.length ? answers[answers.length - 1].textContent.trim() : "";
  }

  readButton.addEventListener("click", () => {
    const text = latestAnswer();
    if (!text) {
      state.textContent = "Non c'è ancora una risposta da leggere.";
      return;
    }
    if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
      state.textContent = "La sintesi vocale non è supportata da questo browser. Puoi usare la lettura schermo del dispositivo.";
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = document.documentElement.lang || "it-IT";
    utterance.onstart = () => {
      panel.classList.add("is-speaking");
      state.textContent = "EquaAI sta leggendo la risposta.";
    };
    utterance.onend = () => {
      panel.classList.remove("is-speaking");
      state.textContent = "Lettura terminata.";
    };
    utterance.onerror = () => {
      panel.classList.remove("is-speaking");
      state.textContent = "La sintesi vocale non è riuscita. Puoi leggere il testo o usare la lettura schermo.";
    };
    window.speechSynthesis.speak(utterance);
  });

  stopButton.addEventListener("click", () => {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    panel.classList.remove("is-speaking");
    state.textContent = "Voce interrotta.";
  });

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    dictateButton.disabled = true;
    dictateButton.title = "Dettatura non supportata da questo browser";
    dictateButton.setAttribute("aria-label", "Dettatura non supportata");
    dictateButton.textContent = "🎙";
  } else {
    let recognition = null;
    let recognitionError = "";
    let transcriptionPrefix = "";
    dictateButton.addEventListener("click", () => {
      if (recognition) {
        recognition.stop();
        return;
      }
      recognition = new SpeechRecognition();
      recognition.lang = document.documentElement.lang || "it-IT";
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.onstart = () => {
        recognitionError = "";
        transcriptionPrefix = input.value.trim();
        panel.classList.add("is-listening");
        dictateButton.textContent = "■";
        dictateButton.setAttribute("aria-label", "Interrompi dettatura");
        dictateButton.title = "Interrompi dettatura";
        state.textContent = "Microfono attivo: parla ora. Puoi interrompere in qualsiasi momento.";
      };
      recognition.onresult = (event) => {
        // SpeechRecognition may deliver several incremental result events.
        // Rebuild from every result so earlier words are not discarded.
        let transcript = "";
        for (let i = 0; i < event.results.length; i++) transcript += event.results[i][0].transcript;
        input.value = [transcriptionPrefix, transcript.trim()].filter(Boolean).join(" ");
      };
      recognition.onerror = (event) => {
        recognitionError = event.error || "errore sconosciuto";
      };
      recognition.onend = () => {
        panel.classList.remove("is-listening");
        dictateButton.textContent = "🎙";
        dictateButton.setAttribute("aria-label", "Attiva dettatura");
        dictateButton.title = "Parla";
        recognition = null;
        input.focus();
        state.textContent = recognitionError
          ? "Dettatura non disponibile: " + recognitionError + ". Puoi scrivere normalmente."
          : "Dettatura terminata. Controlla il testo prima di inviarlo.";
      };
      try { recognition.start(); }
      catch (_) { recognition = null; state.textContent = "Impossibile avviare il microfono. Puoi scrivere normalmente."; }
    });
  }
})();