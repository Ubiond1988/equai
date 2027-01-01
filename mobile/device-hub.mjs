export function isSafeExternalUrl(value) {
  try {
    const url = new URL(String(value || ""));
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function detectDeviceApis(nav = {}, win = {}) {
  const connection = nav.connection || nav.mozConnection || nav.webkitConnection;
  return {
    location: typeof nav.geolocation?.getCurrentPosition === "function",
    camera: typeof nav.mediaDevices?.getUserMedia === "function",
    microphone: typeof nav.mediaDevices?.getUserMedia === "function",
    bluetooth: typeof nav.bluetooth?.requestDevice === "function",
    nfc: typeof win.NDEFReader === "function",
    motion: typeof win.DeviceMotionEvent !== "undefined" || typeof win.DeviceOrientationEvent !== "undefined",
    accelerometer: typeof win.Accelerometer === "function" || typeof win.DeviceMotionEvent !== "undefined",
    gyroscope: typeof win.Gyroscope === "function" || typeof win.DeviceMotionEvent !== "undefined" || typeof win.DeviceOrientationEvent !== "undefined",
    magnetometer: typeof win.Magnetometer === "function",
    ambientLight: typeof win.AmbientLightSensor === "function",
    pressure: typeof win.PressureSensor === "function",
    proximity: typeof win.ProximitySensor === "function",
    depth: !!nav.xr,
    biometricPrompt: typeof win.PublicKeyCredential !== "undefined",
    notifications: typeof win.Notification !== "undefined",
    screen: typeof nav.mediaDevices?.getDisplayMedia === "function",
    usb: typeof nav.usb?.requestDevice === "function",
    serial: typeof nav.serial?.requestPort === "function",
    hid: typeof nav.hid?.requestDevice === "function",
    midi: typeof nav.requestMIDIAccess === "function",
    battery: typeof nav.getBattery === "function",
    vibration: typeof nav.vibrate === "function",
    share: typeof nav.share === "function",
    clipboard: !!nav.clipboard,
    networkInfo: !!connection || typeof nav.onLine === "boolean",
    speechOutput: !!win.speechSynthesis,
    speechInput: !!(win.SpeechRecognition || win.webkitSpeechRecognition),
    touch: Number(nav.maxTouchPoints || 0) > 0,
    hardwareConcurrency: Number(nav.hardwareConcurrency) > 0,
    deviceMemory: Number(nav.deviceMemory) > 0,
    storage: typeof nav.storage?.estimate === "function",
    screen: Number(win.screen?.width) > 0 && Number(win.screen?.height) > 0
  };
}

export function getMediaTools() {
  return [
    { category: "Immagini e grafica", name: "Gemini · Nano Banana", description: "Generazione e modifica di immagini con Gemini. Disponibilità e quote dipendono da paese e account.", url: "https://gemini.google.com/app", access: "Web · accesso/account Google" },
    { category: "Immagini e grafica", name: "Adobe Firefly", description: "Generazione e modifica di immagini e contenuti creativi.", url: "https://firefly.adobe.com/", access: "Web · funzionalità e crediti variabili" },
    { category: "Immagini e grafica", name: "Leonardo AI", description: "Generazione e modifica di immagini, video e risorse creative.", url: "https://app.leonardo.ai/", access: "Web · limiti secondo piano/account" },
    { category: "Immagini e grafica", name: "Canva", description: "Grafica, presentazioni, video ed editor con funzioni AI.", url: "https://www.canva.com/", access: "Web/app · funzioni gratuite e premium" },
    { category: "Video", name: "Google Flow · Veo", description: "Area creativa Google per generazione e montaggio video con modelli Veo.", url: "https://labs.google/fx/tools/flow", access: "Web · disponibilità per paese/account" },
    { category: "Audio e voce", name: "ElevenLabs", description: "Sintesi vocale, trascrizione, doppiaggio e strumenti audio.", url: "https://elevenlabs.io/", access: "Web/API · quote e piani variabili" },
    { category: "Audio e voce · locale", name: "OpenAI Whisper", description: "Riconoscimento vocale open source da eseguire localmente; richiede installazione e risorse di calcolo.", url: "https://github.com/openai/whisper", access: "Open source · installazione locale" },
    { category: "Audio e voce · locale", name: "whisper.cpp", description: "Implementazione C/C++ ottimizzata per eseguire Whisper anche su dispositivi con risorse limitate.", url: "https://github.com/ggml-org/whisper.cpp", access: "Open source · installazione locale" },
    { category: "Documenti e ricerca", name: "NotebookLM", description: "Ricerca e sintesi basate sulle fonti che aggiungi. I documenti vengono trattati dal servizio Google: verifica le impostazioni privacy prima di caricare contenuti.", url: "https://notebooklm.google.com/", access: "Web · servizio cloud" },
    { category: "Video e contenuti", name: "YouTube", description: "Apri video, canali e contenuti; i link multimediali compatibili possono essere visualizzati nel browser.", url: "https://www.youtube.com/", access: "Web · servizio esterno" }
  ];
}

const SENSOR_CATALOG = [
  { id: "cpu", group: "Hardware", name: "CPU / SoC", description: "Il browser può mostrare i thread logici dichiarati, non il modello esatto del SoC.", api: "hardwareConcurrency", action: null },
  { id: "gpu", group: "Hardware", name: "GPU", description: "Il browser non espone in modo affidabile il modello o l'uso dettagliato della GPU.", api: null },
  { id: "npu", group: "Hardware", name: "NPU / acceleratore AI", description: "Il modello, la memoria e i carichi NPU sono gestiti da Android/driver e non sono leggibili dalla PWA.", api: null },
  { id: "memory", group: "Hardware", name: "RAM", description: "Il valore browser è una stima arrotondata, non la memoria fisica completa.", api: "deviceMemory", action: null },
  { id: "storage", group: "Hardware", name: "Memoria e archivio", description: "Il browser può stimare lo spazio usato e la quota disponibile per il sito, non leggere i file privati.", api: "storage", action: null },
  { id: "battery", group: "Energia", name: "Batteria e ricarica", description: "Livello e stato di ricarica solo se il browser espone Battery Status API.", api: "battery", action: null },
  { id: "thermal", group: "Energia", name: "Temperatura SoC e raffreddamento", description: "Temperatura interna, camera di vapore e fogli di grafite non sono esposti alla PWA; evita stress test termici prolungati.", api: null },
  { id: "screen", group: "Input e output", name: "Schermo e touchscreen", description: "Dimensioni, densità pixel e numero di punti touch esposti dal browser.", api: "screen", action: null },
  { id: "camera", group: "Input e output", name: "Fotocamera", description: "Anteprima temporanea; l'accesso viene richiesto soltanto quando premi il pulsante.", api: "camera", action: "requestCamera" },
  { id: "flash", group: "Input e output", name: "Flash LED / torcia", description: "Controllo torcia indipendente non esposto in modo standard alla PWA; il flash può essere disponibile solo tramite una traccia camera compatibile.", api: null },
  { id: "physicalKeys", group: "Input e output", name: "Tasti fisici e porte audio", description: "Tasto accensione, volume e jack cuffie sono gestiti dal sistema operativo; il browser non può intercettarli liberamente.", api: null },
  { id: "microphone", group: "Input e output", name: "Microfono", description: "Test di autorizzazione: apre il microfono per un istante e chiude subito il flusso. Non registra né salva audio.", api: "microphone", action: "microphoneTest" },
  { id: "speaker", group: "Input e output", name: "Altoparlanti e audio", description: "Riproduce una breve frase di prova tramite la sintesi vocale locale del browser.", api: "speechOutput", action: "speakerTest" },
  { id: "vibration", group: "Input e output", name: "Motore aptico / vibrazione", description: "Test breve e volontario; alcuni browser o modalità silenziose possono bloccarlo.", api: "vibration", action: "vibration" },
  { id: "gps", group: "Posizione e movimento", name: "GPS / GNSS / posizione", description: "Richiede una singola posizione con il permesso del browser; non avvia il tracciamento continuo.", api: "location", action: "requestLocation" },
  { id: "accelerometer", group: "Posizione e movimento", name: "Accelerometro", description: "Lettura breve dell'accelerazione tramite API movimento. Non viene salvata o trasmessa.", api: "accelerometer", action: "requestMotion" },
  { id: "gyroscope", group: "Posizione e movimento", name: "Giroscopio / orientamento", description: "Test breve dei dati angolari tramite Gyroscope o DeviceOrientation, se il browser li espone.", api: "gyroscope", action: "gyroscopeTest" },
  { id: "magnetometer", group: "Posizione e movimento", name: "Magnetometro / bussola", description: "Test disponibile solo se il browser espone Generic Sensor Magnetometer.", api: "magnetometer", sensorType: "Magnetometer" },
  { id: "ambientLight", group: "Sensori ambientali", name: "Luce ambientale", description: "Lettura in lux solo se AmbientLightSensor è implementato e autorizzato.", api: "ambientLight", sensorType: "AmbientLightSensor" },
  { id: "pressure", group: "Sensori ambientali", name: "Barometro / pressione", description: "Lettura pressione solo se PressureSensor è esposto dal browser.", api: "pressure", sensorType: "PressureSensor" },
  { id: "proximity", group: "Sensori ambientali", name: "Prossimità", description: "Android usa questo sensore per le chiamate, ma le PWA normalmente non ricevono il dato grezzo.", api: "proximity" },
  { id: "hall", group: "Sensori ambientali", name: "Effetto Hall / cover magnetica", description: "Non esiste un accesso web standard al dato grezzo del sensore Hall.", api: null },
  { id: "depth", group: "Sensori ambientali", name: "Profondità ToF / LiDAR", description: "La disponibilità di WebXR non garantisce un sensore di profondità; la scansione richiede app e hardware compatibili.", api: "depth" },
  { id: "biometricPrompt", group: "Sicurezza", name: "Impronta e riconoscimento volto", description: "Android gestisce la verifica biometrica. EquaAI non può leggere impronte, immagini del volto o dati biometrici grezzi.", api: "biometricPrompt" },
  { id: "bluetooth", group: "Connettività", name: "Bluetooth / Bluetooth LE", description: "Scegli un dispositivo compatibile. La PWA non attiva Bluetooth né esegue scansioni in background.", api: "bluetooth", action: "requestBluetooth" },
  { id: "nfc", group: "Connettività", name: "NFC", description: "Lettura di tag NDEF solo su browser/dispositivi compatibili e dopo consenso esplicito.", api: "nfc", action: "requestNfc" },
  { id: "wifi", group: "Connettività", name: "Wi-Fi e rete mobile", description: "Il browser mostra solo informazioni limitate sulla rete; non può leggere SSID, password, SIM, bande radio o scansionare reti.", api: "networkInfo", action: "inspectWifi" },
  { id: "cellular", group: "Connettività", name: "Modem cellulare, SIM, 4G/5G", description: "Stato modem, operatore, SIM/eSIM, bande e potenza radio non sono esposti alla PWA.", api: null },
  { id: "uwb", group: "Connettività", name: "Ultra-Wideband (UWB)", description: "Richiede API native e dispositivi compatibili; nessuna API web generale per scansione UWB.", api: null },
  { id: "infrared", group: "Connettività", name: "Infrarossi / telecomando", description: "Il trasmettitore IR e il relativo controllo non sono esposti dalle API web standard.", api: null },
  { id: "satellite", group: "Connettività", name: "SOS satellitare", description: "Funzione di sistema/operatore: EquaAI non può avviarla né verificarla dalla PWA.", api: null },
  { id: "notifications", group: "Sistema e accessori", name: "Notifiche", description: "Richiede l'autorizzazione; il test non invia notifiche.", api: "notifications", action: "requestNotifications" },
  { id: "screenCapture", group: "Sistema e accessori", name: "Condivisione schermo", description: "Selezioni tu schermo o finestra; puoi interrompere in qualsiasi momento.", api: "screen", action: "requestScreen" },
  { id: "usb", group: "Sistema e accessori", name: "USB-C / OTG", description: "Selezione periferica solo su browser compatibili; OTG e porte di sistema richiedono supporto Android.", api: "usb", action: "requestUsb" },
  { id: "serial", group: "Sistema e accessori", name: "Porta seriale", description: "Selezione manuale della porta su browser compatibili.", api: "serial", action: "requestSerial" },
  { id: "hid", group: "Sistema e accessori", name: "Tastiere, controller e HID", description: "Selezione periferica; non viene letto alcun input senza un'ulteriore azione.", api: "hid", action: "requestHid" },
  { id: "midi", group: "Sistema e accessori", name: "Dispositivi MIDI", description: "Richiede il permesso Web MIDI sui browser compatibili.", api: "midi", action: "requestMidi" }
];

export function getSensorCatalog() {
  return SENSOR_CATALOG.map((item) => ({ ...item }));
}

export function getDeviceProfile(nav = {}, win = {}, screenLike = {}) {
  const connection = nav.connection || nav.mozConnection || nav.webkitConnection;
  const cores = Number(nav.hardwareConcurrency);
  const memory = Number(nav.deviceMemory);
  const width = Number(screenLike.width);
  const height = Number(screenLike.height);
  const dpr = Number(win.devicePixelRatio || 1);
  return [
    { label: "CPU", value: Number.isFinite(cores) && cores > 0 ? cores + " thread logici dichiarati" : "Non esposta" },
    { label: "RAM", value: Number.isFinite(memory) && memory > 0 ? "Circa " + memory + " GiB (stima browser)" : "Stima non esposta" },
    { label: "Schermo", value: width > 0 && height > 0 ? width + " × " + height + " · DPR " + dpr : "Non disponibile" },
    { label: "Rete", value: connection ? String(connection.effectiveType || connection.type || "connessa") : (nav.onLine === false ? "Offline" : "Online · dettagli limitati") },
    { label: "Touch", value: Number(nav.maxTouchPoints || 0) + " punti touch dichiarati" }
  ];
}

function renderCards(root, items, render) {
  if (!root) return;
  root.replaceChildren();
  for (const item of items) root.append(render(item));
}

function makeSensorCard(item, support, feedback) {
  const article = document.createElement("article");
  article.className = "hub-card";
  const heading = document.createElement("h3");
  heading.textContent = item.name;
  const description = document.createElement("p");
  description.textContent = item.description;
  const available = !!item.api && !!support[item.api];
  const status = document.createElement("span");
  status.className = "hub-status " + (available ? "is-available" : "is-limited");
  status.textContent = item.id === "depth" && available
    ? "WebXR presente · sensore di profondità non confermato"
    : item.id === "biometricPrompt" && available
      ? "API di autenticazione · biometria gestita da Android"
      : available ? "API rilevata nel browser" : "Non esposto / limitato nel browser";
  article.append(heading, description, status);
  if (item.sensorType || item.action) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "secondary hub-action";
    button.textContent = item.sensorType ? "Prova sensore" : item.id === "gyroscope" ? "Prova giroscopio" : item.id === "accelerometer" ? "Prova accelerometro" : "Apri controllo";
    button.disabled = !available;
    if (item.id === "accelerometer" && available) {
      button.addEventListener("click", () => {
        if (typeof window.Accelerometer === "function") runGenericSensor("Accelerometer", feedback);
        else document.getElementById("requestMotion")?.click();
      });
    } else if (item.id === "gyroscope" && available) {
      button.addEventListener("click", () => runGyroscopeTest(feedback));
    } else if (item.sensorType && available) {
      button.addEventListener("click", () => runGenericSensor(item.sensorType, feedback));
    } else if (item.action && available) {
      button.addEventListener("click", async () => {
        if (item.action === "vibration") {
          const ok = navigator.vibrate([80, 60, 80]);
          feedback.textContent = ok ? "Test aptico inviato al dispositivo." : "Vibrazione non disponibile o bloccata dal sistema.";
          return;
        }
        if (item.action === "microphoneTest") {
          try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            stream.getTracks().forEach((track) => track.stop());
            feedback.textContent = "Microfono autorizzato e subito disattivato. Nessun audio è stato registrato o conservato.";
          } catch (error) {
            feedback.textContent = "Microfono non disponibile o permesso negato: " + String(error?.message || error);
          }
          return;
        }
        if (item.action === "speakerTest") {
          try {
            window.speechSynthesis.cancel();
            const utterance = new SpeechSynthesisUtterance("Prova audio EquaAI.");
            utterance.lang = "it-IT";
            window.speechSynthesis.speak(utterance);
            feedback.textContent = "Riprodotta la frase di prova tramite l'uscita audio predefinita.";
          } catch (error) {
            feedback.textContent = "Test audio non riuscito: " + String(error?.message || error);
          }
          return;
        }
        const target = document.getElementById(item.action);
        if (target && !target.disabled) target.click();
        else feedback.textContent = "Controllo non disponibile in questa sessione.";
      });
    }
    article.append(button);
  }
  return article;
}

function runGyroscopeTest(feedback) {
  if (typeof window.Gyroscope === "function") {
    runGenericSensor("Gyroscope", feedback);
    return;
  }
  const orientation = window.DeviceOrientationEvent;
  const motion = window.DeviceMotionEvent;
  const PermissionApi = typeof orientation?.requestPermission === "function"
    ? orientation
    : typeof motion?.requestPermission === "function" ? motion : null;
  let permissionPromise;
  try {
    permissionPromise = PermissionApi ? PermissionApi.requestPermission() : Promise.resolve("granted");
  } catch (error) {
    feedback.textContent = "Permesso orientamento non disponibile: " + String(error?.message || error);
    return;
  }
  Promise.resolve(permissionPromise).then((result) => {
    if (result !== "granted") {
      feedback.textContent = "Permesso orientamento non concesso; nessun dato letto.";
      return;
    }
    const eventName = typeof orientation !== "undefined" ? "deviceorientation" : "devicemotion";
    let received = false;
    let timeout;
    const handler = (event) => {
      const values = eventName === "deviceorientation"
        ? [event.alpha, event.beta, event.gamma]
        : [event.rotationRate?.alpha, event.rotationRate?.beta, event.rotationRate?.gamma];
      if (!values.some((value) => Number.isFinite(value))) return;
      received = true;
      window.removeEventListener(eventName, handler);
      window.clearTimeout(timeout);
      feedback.textContent = "Giroscopio/orientamento · α/β/γ: " + values.map((value) => Number.isFinite(value) ? value.toFixed(1) : "n/d").join(" / ") + "°. Test terminato; dati non memorizzati.";
    };
    timeout = window.setTimeout(() => {
      window.removeEventListener(eventName, handler);
      if (!received) feedback.textContent = "Nessuna lettura angolare ricevuta entro 5 secondi. Test fermato.";
    }, 5000);
    window.addEventListener(eventName, handler);
    feedback.textContent = "Orientamento attivo per una lettura singola. Ruota delicatamente il telefono.";
  }).catch((error) => {
    feedback.textContent = "Permesso orientamento non disponibile: " + String(error?.message || error);
  });
}

function runGenericSensor(type, feedback) {
  const Constructor = window[type];
  if (typeof Constructor !== "function") {
    feedback.textContent = "Questo sensore non è esposto dal browser.";
    return;
  }
  let sensor;
  let timeout;
  const finish = (message) => {
    if (timeout) window.clearTimeout(timeout);
    try { sensor?.stop(); } catch {}
    feedback.textContent = message;
  };
  try {
    sensor = new Constructor({ frequency: 2 });
    sensor.addEventListener("reading", () => {
      const values = ["x", "y", "z", "illuminance", "pressure"]
        .filter((key) => Number.isFinite(sensor[key]))
        .map((key) => key + ": " + sensor[key].toFixed(2));
      finish(type + " · " + (values.join(" · ") || "lettura ricevuta") + ". Test terminato, nessun dato memorizzato.");
    }, { once: true });
    sensor.addEventListener("error", (event) => finish("Test " + type + " non riuscito: " + String(event.error?.message || event.error?.name || "permesso o sensore non disponibile") + "."));
    sensor.start();
    feedback.textContent = type + " attivo per una lettura singola; muovi il telefono se necessario.";
    timeout = window.setTimeout(() => finish("Nessuna lettura ricevuta da " + type + " entro 5 secondi. Il test è stato fermato."), 5000);
  } catch (error) {
    finish("Impossibile avviare " + type + ": " + String(error?.message || error) + ".");
  }
}

function renderProfile(root, items) {
  if (!root) return;
  root.replaceChildren();
  for (const item of items) {
    const card = document.createElement("article");
    card.className = "profile-card";
    const label = document.createElement("span");
    label.textContent = item.label;
    const value = document.createElement("strong");
    value.textContent = item.value;
    card.append(label, value);
    root.append(card);
  }
}

function initHub() {
  const drawer = document.getElementById("deviceHubDrawer");
  if (!drawer) return;
  const support = detectDeviceApis(navigator, window);
  const feedback = document.getElementById("deviceHubFeedback");
  const capabilityFeedback = document.getElementById("capabilityFeedback");
  const settingsDrawer = document.getElementById("settingsDrawer");
  const videoPreview = document.getElementById("capabilityVideoPreview");
  const previewSlot = document.getElementById("deviceHubPreviewSlot");
  const stopMediaButton = document.getElementById("stopCapabilityMedia");
  const stopNfcButton = document.getElementById("stopNfc");
  const stopMotionButton = document.getElementById("stopMotion");
  const originalVideoParent = videoPreview?.parentNode || null;
  const originalVideoNextSibling = videoPreview?.nextSibling || null;

  // Capability controls are shared with Settings. Mirror their status while
  // the Hub is open so a result is never written only into a hidden drawer.
  if (capabilityFeedback && feedback && typeof MutationObserver !== "undefined") {
    const feedbackObserver = new MutationObserver(() => {
      feedback.textContent = capabilityFeedback.textContent || feedback.textContent;
    });
    feedbackObserver.observe(capabilityFeedback, {
      childList: true,
      characterData: true,
      subtree: true
    });
  }

  // Reuse the single camera/screen stream element instead of creating a
  // second stream. Move it into the visible drawer and restore it to Settings
  // when the user changes drawers. Close active captures when both drawers
  // are closed.
  const restoreVideoPreview = () => {
    if (!videoPreview || !originalVideoParent) return;
    const before = originalVideoNextSibling?.parentNode === originalVideoParent
      ? originalVideoNextSibling
      : null;
    if (videoPreview.parentNode !== originalVideoParent) {
      originalVideoParent.insertBefore(videoPreview, before);
    }
  };
  const syncPreviewLocation = () => {
    const hubOpen = drawer.classList.contains("open");
    const settingsOpen = !!settingsDrawer?.classList.contains("open");
    if (hubOpen && previewSlot && videoPreview && videoPreview.parentNode !== previewSlot) {
      previewSlot.append(videoPreview);
      return;
    }
    if (!hubOpen) {
      if (!settingsOpen) {
        if (videoPreview?.srcObject) stopMediaButton?.click();
        const nfcStatus = document.getElementById("requestNfcStatus")?.textContent || "";
        if (/scansione attiva/i.test(nfcStatus)) stopNfcButton?.click();
      }
      restoreVideoPreview();
    }
  };
  if (typeof MutationObserver !== "undefined") {
    const drawerObserver = new MutationObserver(syncPreviewLocation);
    drawerObserver.observe(drawer, { attributes: true, attributeFilter: ["class"] });
    if (settingsDrawer) drawerObserver.observe(settingsDrawer, { attributes: true, attributeFilter: ["class"] });
  }

  document.getElementById("deviceHubStopMedia")?.addEventListener("click", () => {
    if (stopMediaButton && !stopMediaButton.disabled) stopMediaButton.click();
    else feedback.textContent = "Nessuna fotocamera o condivisione schermo è attiva.";
  });
  document.getElementById("deviceHubStopNfc")?.addEventListener("click", () => {
    if (stopNfcButton) stopNfcButton.click();
    else feedback.textContent = "Controllo NFC non disponibile.";
  });
  document.getElementById("deviceHubStopMotion")?.addEventListener("click", () => {
    if (stopMotionButton) stopMotionButton.click();
    else feedback.textContent = "Controllo dei sensori di movimento non disponibile.";
  });

  renderCards(document.getElementById("deviceSensorCards"), SENSOR_CATALOG, (item) => makeSensorCard(item, support, feedback));
  renderCards(document.getElementById("mediaToolGrid"), getMediaTools(), (item) => {
    const article = document.createElement("article");
    article.className = "hub-card media-tool-card";
    const category = document.createElement("span");
    category.className = "hub-kicker";
    category.textContent = item.category;
    const title = document.createElement("h3");
    title.textContent = item.name;
    const description = document.createElement("p");
    description.textContent = item.description;
    const access = document.createElement("small");
    access.textContent = item.access;
    const link = document.createElement("a");
    link.className = "hub-link";
    link.href = item.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "Apri servizio ↗";
    if (!isSafeExternalUrl(item.url)) link.removeAttribute("href");
    article.append(category, title, description, access, link);
    return article;
  });

  async function refreshProfile() {
    const items = getDeviceProfile(navigator, window, window.screen);
    try {
      if (typeof navigator.getBattery === "function") {
        const battery = await navigator.getBattery();
        items.push({ label: "Batteria", value: Math.round(battery.level * 100) + "% · " + (battery.charging ? "in carica" : "non in carica") });
      } else {
        items.push({ label: "Batteria", value: "API non esposta dal browser" });
      }
    } catch {
      items.push({ label: "Batteria", value: "Non disponibile / permesso negato" });
    }
    try {
      const estimate = await navigator.storage?.estimate?.();
      if (estimate && Number.isFinite(estimate.quota)) {
        const toMB = (n) => Math.round(n / 1048576);
        items.push({ label: "Spazio sito", value: toMB(estimate.usage || 0) + " MB usati · quota " + toMB(estimate.quota) + " MB" });
      } else {
        items.push({ label: "Spazio sito", value: "Stima non esposta" });
      }
    } catch {
      items.push({ label: "Spazio sito", value: "Non disponibile" });
    }
    renderProfile(document.getElementById("deviceProfileCards"), items);
  }

  document.getElementById("refreshDeviceProfile")?.addEventListener("click", refreshProfile);
  refreshProfile();

  const tabs = [...drawer.querySelectorAll("[data-hub-tab]")];
  const panels = {
    sensors: document.getElementById("deviceHubSensors"),
    media: document.getElementById("deviceHubMedia")
  };
  tabs.forEach((tab) => tab.addEventListener("click", () => {
    const selected = tab.dataset.hubTab;
    tabs.forEach((item) => item.setAttribute("aria-pressed", String(item === tab)));
    Object.entries(panels).forEach(([key, panel]) => {
      if (panel) panel.hidden = key !== selected;
    });
  }));

  const pdfPicker = document.getElementById("deviceHubPdfPicker");
  const pdfOpen = document.getElementById("deviceHubOpenPdf");
  const pdfStatus = document.getElementById("deviceHubPdfStatus");
  let pdfUrl = "";
  pdfOpen?.addEventListener("click", () => pdfPicker?.click());
  pdfPicker?.addEventListener("change", () => {
    const file = pdfPicker.files?.[0];
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      pdfStatus.textContent = "Seleziona un file PDF.";
      pdfPicker.value = "";
      return;
    }
    if (file.size > 100 * 1024 * 1024) {
      pdfStatus.textContent = "Il PDF supera il limite di anteprima locale di 100 MB.";
      pdfPicker.value = "";
      return;
    }
    if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    pdfUrl = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = pdfUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "Apri " + file.name;
    link.className = "hub-link";
    pdfStatus.replaceChildren();
    pdfStatus.append("PDF selezionato localmente · nessun caricamento. ", link);
    link.click();
    pdfPicker.value = "";
  });
  window.addEventListener("pagehide", () => {
    if (pdfUrl) URL.revokeObjectURL(pdfUrl);
  }, { once: true });
}

if (typeof document !== "undefined") {
  initHub();
}
