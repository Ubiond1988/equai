(async () => {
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

  // A Capacitor APK runs in Android WebView; load native bridges in the background
  // so all visible controls become responsive immediately.
  const nativeRuntime = Boolean(
    window.Capacitor?.isNativePlatform?.() ||
    /^capacitor:|^ionic:/i.test(location.protocol) ||
    /;\s*wv\)/i.test(navigator.userAgent)
  );
  let nativeVoice = null;
  const nativeVoicePromise = nativeRuntime
    ? import("./native-voice.js").then((module) => {
        nativeVoice = module;
        window.EquaNativeVoice = module;
        return module;
      }).catch((error) => {
        console.error("EquaAI native voice initialization failed", error);
        return null;
      })
    : Promise.resolve(null);

  const browserTTS = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
  const BrowserRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  let speechQueue = [];
  let speechGeneration = 0;
  let nativeListening = false;
  let nativeDictationStarting = false;
  let cancelNativeDictation = false;
  let browserRecognition = null;
  let cancelBrowserDictation = false;

  function setAvatarState(message) {
    state.textContent = message;
  }

  function storageGet(key) {
    try { return window.localStorage.getItem(key); }
    catch (_) { return null; }
  }

  function storageSet(key, value) {
    try { window.localStorage.setItem(key, value); }
    catch (_) { setAvatarState("Impostazione valida solo per questa sessione."); }
  }

  const canSpeak = nativeRuntime || browserTTS;
  if (autoSpeakToggle) {
    const savedPreference = storageGet(AUTO_SPEAK_KEY);
    autoSpeakToggle.checked = savedPreference === null ? true : savedPreference === "yes";
    if (!canSpeak) {
      autoSpeakToggle.checked = false;
      autoSpeakToggle.disabled = true;
      setAvatarState("Sintesi vocale non disponibile. Controlla il motore vocale Android.");
    }
    autoSpeakToggle.addEventListener("change", () => {
      storageSet(AUTO_SPEAK_KEY, autoSpeakToggle.checked ? "yes" : "no");
      setAvatarState(autoSpeakToggle.checked
        ? "Voce automatica attivata: leggerò le nuove risposte."
        : "Voce automatica disattivata. Il pulsante Ascolta resta disponibile.");
    });
  }

  modeButton.addEventListener("click", () => {
    const hidden = panel.classList.toggle("is-hidden");
    modeButton.textContent = hidden ? "Mostra volto" : "Nascondi volto";
    modeButton.setAttribute("aria-pressed", String(!hidden));
    modeButton.setAttribute("aria-label", hidden ? "Mostra avatar" : "Nascondi avatar");
    setAvatarState(hidden
      ? "Avatar nascosto. Tutte le funzioni restano disponibili."
      : "Avatar visibile. Puoi continuare a parlare con EquaAI.");
  });

  function latestAnswer() {
    const answers = messages.querySelectorAll(".chat-message.assistant p");
    return answers.length ? answers[answers.length - 1].textContent.trim() : "";
  }

  function splitForSpeech(value) {
    const cleaned = String(value || "")
      .replace(/https?:\/\/\S+/gi, " ")
      .replace(/[`]{3}[\s\S]*?[`]{3}/g, " blocco di codice omesso. ")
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
      if (current && current.length + part.length + 1 > 240) {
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

  async function stopVoice(updateState = true) {
    speechGeneration += 1;
    speechQueue = [];
    const module = await nativeVoicePromise;
    if (module?.isNative) {
      try { await module.TextToSpeech.stop(); } catch (_) {}
      if (nativeListening) {
        cancelNativeDictation = true;
        try { await module.SpeechRecognition.stop(); } catch (_) {}
      }
    }
    if (browserTTS) window.speechSynthesis.cancel();
    if (browserRecognition) {
      cancelBrowserDictation = true;
      try { browserRecognition.stop(); } catch (_) {}
    }
    panel.classList.remove("is-speaking", "is-listening");
    if (updateState) setAvatarState("Voce o ascolto interrotti.");
  }

  async function speakNative(generation, tts) {
    try {
      let lang = "it-IT";
      const supported = await tts.isLanguageSupported({ lang });
      if (!supported?.supported) {
        const shortLanguage = await tts.isLanguageSupported({ lang: "it" });
        if (shortLanguage?.supported) lang = "it";
        else throw new Error("La voce italiana non è installata sul dispositivo.");
      }
      while (speechQueue.length && generation === speechGeneration) {
        const phrase = speechQueue.shift();
        panel.classList.add("is-speaking");
        setAvatarState("EquaAI sta parlando in italiano…");
        await tts.speak({
          text: phrase,
          lang,
          rate: 1.0,
          pitch: 1.0,
          volume: 1.0,
          queueStrategy: 0
        });
      }
      if (generation === speechGeneration) {
        panel.classList.remove("is-speaking");
        setAvatarState("Lettura terminata.");
      }
    } catch (error) {
      if (generation !== speechGeneration) return;
      speechQueue = [];
      panel.classList.remove("is-speaking");
      setAvatarState(error?.message || "Sintesi vocale Android non riuscita. Controlla che sia installata una voce italiana.");
    }
  }

  function speakBrowser(generation) {
    if (generation !== speechGeneration) return;
    const phrase = speechQueue.shift();
    if (!phrase) {
      panel.classList.remove("is-speaking");
      setAvatarState("Lettura terminata.");
      return;
    }
    const utterance = new SpeechSynthesisUtterance(phrase);
    utterance.lang = "it-IT";
    utterance.rate = 1;
    utterance.pitch = 1;
    const italianVoice = window.speechSynthesis.getVoices().find((voice) => /^it(-|_)/i.test(voice.lang || ""));
    if (italianVoice) utterance.voice = italianVoice;
    utterance.onstart = () => {
      if (generation !== speechGeneration) return;
      panel.classList.add("is-speaking");
      setAvatarState("EquaAI sta leggendo la risposta.");
    };
    utterance.onend = () => speakBrowser(generation);
    utterance.onerror = (event) => {
      if (generation !== speechGeneration) return;
      speechQueue = [];
      panel.classList.remove("is-speaking");
      setAvatarState(event.error === "not-allowed"
        ? "Il browser ha bloccato la voce automatica. Premi Ascolta."
        : "Sintesi vocale non riuscita. Puoi usare la lettura schermo.");
    };
    window.speechSynthesis.speak(utterance);
  }

  async function speakText(value, automatic = false) {
    if (!canSpeak) {
      setAvatarState("Sintesi vocale non disponibile. Controlla le voci installate sul dispositivo.");
      return;
    }
    const chunks = splitForSpeech(value);
    if (!chunks.length) {
      setAvatarState("Non c'è testo da leggere.");
      return;
    }
    speechQueue = chunks;
    speechGeneration += 1;
    const generation = speechGeneration;
    setAvatarState(automatic ? "Risposta ricevuta: avvio della voce automatica…" : "Avvio della lettura…");

    const module = await nativeVoicePromise;
    if (generation !== speechGeneration) return;
    if (module?.isNative) {
      try { await module.TextToSpeech.stop(); } catch (_) {}
      if (generation === speechGeneration) await speakNative(generation, module.TextToSpeech);
    } else if (browserTTS) {
      window.speechSynthesis.cancel();
      speakBrowser(generation);
    } else {
      setAvatarState("Sintesi vocale non supportata da questo browser o dispositivo.");
    }
  }

  readButton.addEventListener("click", () => {
    const answer = latestAnswer();
    if (!answer) {
      setAvatarState("Non c'è ancora una risposta da leggere.");
      return;
    }
    void speakText(answer, false);
  });

  stopButton.addEventListener("click", () => { void stopVoice(true); });
  window.addEventListener("equai:stop-voice", () => { void stopVoice(false); });
  window.addEventListener("equai:assistant-response", (event) => {
    const answer = event?.detail?.text;
    if (autoSpeakToggle?.checked && typeof answer === "string" && answer.trim()) {
      void speakText(answer, true);
    }
  });

  async function startNativeDictation(module) {
    const speech = module.SpeechRecognition;
    if (nativeListening || nativeDictationStarting) {
      cancelNativeDictation = true;
      setAvatarState("Interrompo l'ascolto…");
      try { await speech.stop(); } catch (_) {}
      return;
    }

    nativeDictationStarting = true;
    cancelNativeDictation = false;
    dictateButton.textContent = "…";
    dictateButton.setAttribute("aria-pressed", "true");
    panel.classList.add("is-listening");
    setAvatarState("Controllo il permesso del microfono…");
    let listener = null;

    try {
      let permission = await speech.checkPermissions();
      if (permission?.speechRecognition !== "granted") {
        permission = await speech.requestPermissions();
      }
      if (permission?.speechRecognition !== "granted") {
        throw new Error("Permesso microfono non concesso. Abilitalo nelle impostazioni Android per EquaAI.");
      }

      const availability = await speech.available();
      if (!availability?.available) {
        throw new Error("Riconoscimento vocale Android non disponibile. Verifica il servizio vocale installato.");
      }

      if (cancelNativeDictation) return;
      listener = await speech.addListener("listeningState", (event) => {
        if (event?.status === "started") {
          nativeListening = true;
          dictateButton.textContent = "■";
          setAvatarState("Ti ascolto. Parla ora in italiano…");
        }
        if (event?.status === "stopped") setAvatarState("Sto elaborando quello che hai detto…");
      });
      setAvatarState("Microfono attivo. Parla ora in italiano…");
      const result = await speech.start({
        language: "it-IT",
        maxResults: 1,
        partialResults: false,
        popup: false
      });
      const transcript = Array.isArray(result?.matches)
        ? result.matches.find((item) => typeof item === "string" && item.trim())
        : "";
      if (transcript && !cancelNativeDictation) {
        input.value = transcript.trim();
        setAvatarState("Ho capito: " + transcript.trim() + ". Invio la domanda…");
        window.setTimeout(() => {
          if (!cancelNativeDictation && input.value.trim() === transcript.trim()) {
            document.getElementById("sendChat")?.click();
          }
        }, 180);
      } else if (!cancelNativeDictation) {
        setAvatarState("Non ho riconosciuto la voce. Premi il microfono e riprova.");
      }
    } catch (error) {
      if (!cancelNativeDictation) {
        setAvatarState(error?.message || "Microfono non disponibile. Controlla i permessi Android.");
      }
    } finally {
      if (listener) {
        try { await listener.remove(); } catch (_) {}
      }
      nativeListening = false;
      nativeDictationStarting = false;
      panel.classList.remove("is-listening");
      dictateButton.textContent = "🎙";
      dictateButton.setAttribute("aria-pressed", "false");
      if (cancelNativeDictation) {
        cancelNativeDictation = false;
        setAvatarState("Ascolto interrotto.");
      }
    }
  }

  function startBrowserDictation() {
    if (browserRecognition) {
      cancelBrowserDictation = true;
      browserRecognition.stop();
      return;
    }
    if (!BrowserRecognition) {
      dictateButton.disabled = true;
      dictateButton.title = "Dettatura non supportata da questo browser";
      setAvatarState("Dettatura non supportata qui. Puoi scrivere normalmente.");
      return;
    }

    cancelBrowserDictation = false;
    let finalTranscript = "";
    browserRecognition = new BrowserRecognition();
    browserRecognition.lang = "it-IT";
    browserRecognition.interimResults = true;
    browserRecognition.continuous = false;
    browserRecognition.onstart = () => {
      panel.classList.add("is-listening");
      dictateButton.textContent = "■";
      dictateButton.setAttribute("aria-pressed", "true");
      setAvatarState("Ti ascolto. Parla ora…");
    };
    browserRecognition.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const phrase = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalTranscript += phrase;
        else interim += phrase;
      }
      input.value = (finalTranscript + " " + interim).trim();
    };
    browserRecognition.onerror = (event) => {
      setAvatarState("Dettatura non disponibile: " + event.error + ". Puoi scrivere normalmente.");
    };
    browserRecognition.onend = () => {
      panel.classList.remove("is-listening");
      browserRecognition = null;
      dictateButton.textContent = "🎙";
      dictateButton.setAttribute("aria-pressed", "false");
      if (!cancelBrowserDictation && finalTranscript.trim()) {
        input.value = finalTranscript.trim();
        setAvatarState("Ho capito: " + finalTranscript.trim() + ". Invio la domanda…");
        window.setTimeout(() => document.getElementById("sendChat")?.click(), 180);
      } else if (!cancelBrowserDictation) {
        setAvatarState("Dettatura terminata. Non ho ricevuto testo; puoi riprovare.");
      }
      cancelBrowserDictation = false;
    };
    try {
      browserRecognition.start();
    } catch (_) {
      browserRecognition = null;
      setAvatarState("Impossibile avviare il microfono. Puoi scrivere normalmente.");
    }
  }

  dictateButton.addEventListener("click", async () => {
    if (nativeRuntime) {
      const module = await nativeVoicePromise;
      if (module?.isNative) {
        await startNativeDictation(module);
        return;
      }
    }
    startBrowserDictation();
  });

  if (!nativeRuntime && !BrowserRecognition) {
    dictateButton.title = "Dettatura non disponibile in questo browser";
    setAvatarState("Scrivi un messaggio oppure usa il riconoscimento vocale del dispositivo.");
  }
})();