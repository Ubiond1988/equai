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
  const hasWebGL = typeof win.WebGLRenderingContext === "function" ||
    typeof win.WebGL2RenderingContext === "function";
  const mediaDevices = nav.mediaDevices || {};
  const screenOrientation = win.screen?.orientation;
  return {
    location: typeof nav.geolocation?.getCurrentPosition === "function",
    camera: typeof mediaDevices.getUserMedia === "function",
    microphone: typeof mediaDevices.getUserMedia === "function",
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
    screenCapture: typeof mediaDevices.getDisplayMedia === "function",
    screenInfo: Number(win.screen?.width) > 0 && Number(win.screen?.height) > 0,
    usb: typeof nav.usb?.requestDevice === "function",
    serial: typeof nav.serial?.requestPort === "function",
    hid: typeof nav.hid?.requestDevice === "function",
    midi: typeof nav.requestMIDIAccess === "function",
    battery: typeof nav.getBattery === "function",
    vibration: typeof nav.vibrate === "function",
    share: typeof nav.share === "function",
    clipboard: typeof nav.clipboard?.writeText === "function" || typeof nav.clipboard?.readText === "function",
    networkInfo: !!connection || typeof nav.onLine === "boolean",
    speechOutput: !!win.speechSynthesis && typeof win.SpeechSynthesisUtterance === "function",
    speechInput: !!(win.SpeechRecognition || win.webkitSpeechRecognition),
    audioOutput: !!win.speechSynthesis && typeof win.SpeechSynthesisUtterance === "function",
    audioOutputSelection: typeof mediaDevices.selectAudioOutput === "function" ||
      typeof win.HTMLMediaElement?.prototype?.setSinkId === "function",
    touch: Number(nav.maxTouchPoints || 0) > 0,
    hardwareConcurrency: Number(nav.hardwareConcurrency) > 0,
    deviceMemory: Number(nav.deviceMemory) > 0,
    storage: typeof nav.storage?.estimate === "function",
    gpu: hasWebGL || !!nav.gpu,
    webgpu: !!nav.gpu,
    webnn: !!nav.ml,
    barcode: typeof win.BarcodeDetector === "function",
    wakeLock: typeof nav.wakeLock?.request === "function",
    orientation: !!screenOrientation && typeof screenOrientation.type === "string",
    torchApi: typeof win.MediaStreamTrack?.prototype?.getCapabilities === "function" &&
      typeof win.MediaStreamTrack?.prototype?.applyConstraints === "function",
    permissions: typeof nav.permissions?.query === "function"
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
  { id: "gpu", group: "Hardware", name: "GPU", description: "API grafiche WebGL/WebGPU rilevate quando disponibili; il browser non rivela in modo affidabile modello, memoria o carico della GPU.", api: "gpu" },
  { id: "npu", group: "Hardware", name: "NPU / acceleratore AI", description: "WebNN può esporre un runtime di inferenza, ma non conferma che il calcolo usi una NPU fisica né ne mostra modello o carico.", api: "webnn" },
  { id: "memory", group: "Hardware", name: "RAM", description: "Il valore browser è una stima arrotondata, non la memoria fisica completa.", api: "deviceMemory", action: null },
  { id: "storage", group: "Hardware", name: "Memoria e archivio", description: "Il browser può stimare lo spazio usato e la quota disponibile per il sito, non leggere i file privati.", api: "storage", action: null },
  { id: "battery", group: "Energia", name: "Batteria e ricarica", description: "Livello e stato di ricarica solo se il browser espone Battery Status API.", api: "battery", action: null },
  { id: "thermal", group: "Energia", name: "Temperatura SoC e raffreddamento", description: "Temperatura interna, camera di vapore e fogli di grafite non sono esposti alla PWA; evita stress test termici prolungati.", api: null },
  { id: "screen", group: "Input e output", name: "Schermo e touchscreen", description: "Dimensioni, densità pixel e numero di punti touch esposti dal browser.", api: "screenInfo", action: null },
  { id: "camera", group: "Input e output", name: "Fotocamera", description: "Anteprima temporanea; l'accesso viene richiesto soltanto quando premi il pulsante.", api: "camera", action: "requestCamera" },
  { id: "flash", group: "Input e output", name: "Flash LED / torcia", description: "La torcia può essere provata tramite i controlli video della fotocamera, se il browser e il sensore la supportano. Richiede un tuo clic e il permesso fotocamera.", api: null, action: "torchTest" },
  { id: "physicalKeys", group: "Input e output", name: "Tasti fisici e porte audio", description: "Tasto accensione, volume e jack cuffie sono gestiti dal sistema operativo; il browser non può intercettarli liberamente.", api: null },
  { id: "microphone", group: "Input e output", name: "Microfono", description: "Test di autorizzazione: apre il microfono per un istante e chiude subito il flusso. Non registra né salva audio.", api: "microphone", action: "microphoneTest" },
  { id: "speaker", group: "Input e output", name: "Altoparlanti e audio", description: "Riproduce una breve frase di prova tramite la sintesi vocale locale. La selezione di una specifica uscita audio dipende dal browser.", api: "audioOutput", action: "speakerTest" },
  { id: "vibration", group: "Input e output", name: "Motore aptico / vibrazione", description: "Test breve e volontario; alcuni browser o modalità silenziose possono bloccarlo.", api: "vibration", action: "vibration" },
  { id: "orientation", group: "Input e output", name: "Orientamento schermo", description: "Legge l'orientamento attuale. EquaAI non forza la rotazione dello schermo.", api: "orientation", action: "orientationTest" },
  { id: "audioOutputSelection", group: "Input e output", name: "Selezione uscita audio", description: "Rileva se il browser permette di selezionare un'uscita audio. Non elenca i dispositivi né cambia l'uscita automaticamente.", api: "audioOutputSelection" },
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
  { id: "screenCapture", group: "Sistema e accessori", name: "Condivisione schermo", description: "Selezioni tu schermo o finestra; puoi interrompere in qualsiasi momento.", api: "screenCapture", action: "requestScreen" },
  { id: "usb", group: "Sistema e accessori", name: "USB-C / OTG", description: "Selezione periferica solo su browser compatibili; OTG e porte di sistema richiedono supporto Android.", api: "usb", action: "requestUsb" },
  { id: "serial", group: "Sistema e accessori", name: "Porta seriale", description: "Selezione manuale della porta su browser compatibili.", api: "serial", action: "requestSerial" },
  { id: "hid", group: "Sistema e accessori", name: "Tastiere, controller e HID", description: "Selezione periferica; non viene letto alcun input senza un'ulteriore azione.", api: "hid", action: "requestHid" },
  { id: "midi", group: "Sistema e accessori", name: "Dispositivi MIDI", description: "Richiede il permesso Web MIDI sui browser compatibili.", api: "midi", action: "requestMidi" },
  { id: "wakeLock", group: "Sistema e accessori", name: "Blocco temporaneo schermo", description: "Mantiene lo schermo acceso per pochi secondi durante una prova e rilascia subito il blocco.", api: "wakeLock", action: "wakeLockTest" },
  { id: "clipboard", group: "Sistema e accessori", name: "Appunti / clipboard", description: "API disponibile; EquaAI non legge né sovrascrive gli appunti durante il rilevamento per proteggere i dati copiati.", api: "clipboard" },
  { id: "share", group: "Sistema e accessori", name: "Condivisione del sistema", description: "Rileva il foglio di condivisione Android. Nessun contenuto viene condiviso senza una tua azione esplicita.", api: "share" },
  { id: "barcode", group: "Sistema e accessori", name: "Lettura QR e codici a barre", description: "Rileva Barcode Detection API, quando disponibile. Non avvia la fotocamera automaticamente.", api: "barcode", action: "barcodeFormats" }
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
  const available = item.id === "flash" ? !!support.camera : !!item.api && !!support[item.api];
  const status = document.createElement("span");
  status.className = "hub-status " + (available ? "is-available" : "is-limited");
  status.textContent = item.id === "depth" && available
    ? "WebXR presente · sensore di profondità non confermato"
    : item.id === "biometricPrompt" && available
      ? "WebAuthn disponibile · biometria gestita dal sistema"
      : item.id === "gpu" && available
        ? "API grafica rilevata · modello GPU non identificato"
        : item.id === "npu" && available
          ? "WebNN rilevata · NPU fisica non confermata"
          : item.id === "flash" && available
            ? "Verifica torcia possibile dopo consenso fotocamera"
            : item.id === "clipboard" && available
              ? "API rilevata · appunti non letti"
              : item.id === "share" && available
                ? "API rilevata · nessuna condivisione eseguita"
                : item.id === "audioOutputSelection" && available
                  ? "Selezione audio supportata · nessun dispositivo elencato"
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
        if (item.action === "torchTest") {
          let stream = null;
          let track = null;
          try {
            stream = await navigator.mediaDevices.getUserMedia({
              video: { facingMode: { ideal: "environment" } },
              audio: false
            });
            track = stream.getVideoTracks()[0];
            const capabilities = track?.getCapabilities?.() || {};
            const supported = capabilities.torch === true ||
              track?.getSupportedConstraints?.().torch === true;
            if (!supported || typeof track?.applyConstraints !== "function") {
              feedback.textContent = "La fotocamera è disponibile, ma questa combinazione di telefono e browser non espone il controllo torcia.";
              return;
            }
            await track.applyConstraints({ advanced: [{ torch: true }] });
            feedback.textContent = "Torcia attivata per una prova breve. Verrà disattivata automaticamente.";
            await new Promise((resolve) => window.setTimeout(resolve, 1200));
            await track.applyConstraints({ advanced: [{ torch: false }] }).catch(() => {});
            feedback.textContent = "Prova torcia terminata; fotocamera e torcia sono state disattivate.";
          } catch (error) {
            feedback.textContent = "Prova torcia non riuscita: " + String(error?.message || error) + ".";
          } finally {
            stream?.getTracks?.().forEach((mediaTrack) => mediaTrack.stop());
          }
          return;
        }
        if (item.action === "wakeLockTest") {
          try {
            const sentinel = await navigator.wakeLock.request("screen");
            feedback.textContent = "Schermo mantenuto attivo per 3 secondi. Il blocco sarà rilasciato automaticamente.";
            window.setTimeout(() => {
              sentinel.release().then(() => {
                feedback.textContent = "Blocco temporaneo rilasciato. Lo schermo torna alla gestione normale di Android.";
              }).catch(() => {});
            }, 3000);
          } catch (error) {
            feedback.textContent = "Blocco temporaneo non disponibile: " + String(error?.message || error) + ".";
          }
          return;
        }
        if (item.action === "orientationTest") {
          const orientation = window.screen?.orientation?.type || "orientamento non esposto";
          feedback.textContent = "Orientamento attuale: " + orientation + ". Nessuna rotazione o blocco è stato imposto.";
          return;
        }
        if (item.action === "barcodeFormats") {
          try {
            const formats = await window.BarcodeDetector.getSupportedFormats();
            feedback.textContent = formats.length
              ? "Formati QR/barcode supportati: " + formats.join(", ") + ". Nessuna fotocamera è stata avviata."
              : "API rilevata, ma nessun formato QR/barcode è disponibile.";
          } catch (error) {
            feedback.textContent = "Impossibile leggere i formati QR/barcode: " + String(error?.message || error) + ".";
          }
          return;
        }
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

  const nativeStatus = document.getElementById("nativeDeviceStatus");
  const nativeSummary = document.getElementById("nativeDeviceSummary");
  const nativeActions = document.getElementById("nativeDeviceActions");
  const nativeBridge = window.EquaAINativeDevice;
  let nativeSnapshot = null;
  let nativeNfcActive = false;
  let nativeListenersReady = false;

  function addNativeActionCard(titleText, descriptionText, buttonText, handler, disabled = false) {
    const card = document.createElement("article");
    card.className = "hub-card";
    const title = document.createElement("h3");
    title.textContent = titleText;
    const description = document.createElement("p");
    description.textContent = descriptionText;
    const status = document.createElement("span");
    status.className = "hub-status is-available";
    status.textContent = "Bridge Android nativo";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "secondary hub-action";
    button.textContent = buttonText;
    button.disabled = disabled;
    button.addEventListener("click", async () => {
      button.disabled = true;
      try {
        await handler(button, status);
      } catch (error) {
        feedback.textContent = String(error?.message || error || "Operazione nativa non riuscita.");
      } finally {
        button.disabled = false;
      }
    });
    card.append(title, description, status, button);
    nativeActions?.append(card);
    return { card, button, status };
  }

  async function installNativeListeners() {
    if (nativeListenersReady || !nativeBridge?.isAvailable()) return;
    nativeListenersReady = true;
    try {
      await nativeBridge.addListener("nfcTag", event => {
        const technologies = Array.isArray(event?.technologies) ? event.technologies.join(", ") : "tecnologia non identificata";
        feedback.textContent = "Tag NFC rilevato · " + technologies + ". Identificativo e contenuto del tag non sono stati letti.";
      });
      await nativeBridge.addListener("nfcStatus", event => {
        nativeNfcActive = event?.active === true;
        if (!nativeNfcActive) feedback.textContent = "Lettura NFC fermata perché l'app è passata in background o la scansione è stata interrotta.";
      });
    } catch (error) {
      feedback.textContent = "Eventi nativi non disponibili: " + String(error?.message || error);
    }
  }

  async function refreshNativeCapabilities() {
    if (!nativeStatus || !nativeActions || !nativeSummary) return null;
    if (!nativeBridge?.isAvailable()) {
      nativeSnapshot = null;
      nativeStatus.textContent = "Stai usando la PWA nel browser. I controlli Android nativi si attivano nell'APK EquaAI; la versione web continua a usare le API browser disponibili.";
      nativeSummary.replaceChildren();
      nativeActions.replaceChildren();
      return null;
    }

    try {
      const [capabilities, profile, biometric] = await Promise.all([
        nativeBridge.getCapabilities(),
        nativeBridge.getDeviceProfile(),
        nativeBridge.getBiometricStatus().catch(() => ({ supported: false, enrolled: false }))
      ]);
      nativeSnapshot = { capabilities, profile, biometric };
      const features = capabilities.features || {};
      nativeStatus.textContent = "Bridge Android attivo · API " + capabilities.sdkInt +
        " · " + (capabilities.sensorCount || 0) + " tipi di sensore rilevati. I dati restano sul dispositivo.";
      const permissionStatus = capabilities.permissions || {};
      const summaryItems = [
        { label: "Dispositivo", value: [profile.manufacturer, profile.model].filter(Boolean).join(" ") || "Modello non esposto" },
        { label: "Permesso fotocamera", value: permissionStatus.camera || "non richiesto" },
        { label: "Permesso Bluetooth LE", value: permissionStatus.bleScan || "non richiesto" },
        { label: "Permesso attività fisica", value: permissionStatus.activityRecognition || "non richiesto" },
        { label: "Posizione autorizzata", value: permissionStatus.locationPrecision || "non richiesta" },
        { label: "Sistema Android", value: (profile.androidRelease || "n/d") + " · API " + capabilities.sdkInt },
        { label: "Runtime nativo", value: "Capacitor Android" },
        { label: "CPU", value: String(profile.cpuCores || "n/d") + " core logici · ABI " + ((profile.supportedAbis || []).slice(0, 2).join(", ") || "non esposta") },
        { label: "RAM fisica", value: Number.isFinite(profile.totalRamBytes) ? (profile.totalRamBytes / 1073741824).toFixed(1) + " GiB" : "Non disponibile" },
        { label: "RAM disponibile", value: Number.isFinite(profile.availableRamBytes) ? (profile.availableRamBytes / 1073741824).toFixed(1) + " GiB" : "Non disponibile" },
        { label: "Batteria Android", value: Number.isFinite(profile.batteryPercent) ? profile.batteryPercent + "%" + (profile.charging ? " · in carica" : "") : "Non disponibile" },
        { label: "Temperatura batteria", value: Number.isFinite(profile.batteryTemperatureC) ? profile.batteryTemperatureC.toFixed(1) + " °C · batteria, non SoC" : "Non esposta" },
        { label: "Stato termico", value: profile.thermalStatus || "Non esposto su questa versione Android" },
        { label: "Grafica", value: profile.openGlesVersion ? "OpenGL ES " + profile.openGlesVersion + " · modello GPU non esposto" : "Versione OpenGL non disponibile" },
        { label: "Audio in uscita", value: (profile.audioOutputTypes || []).join(", ") || "Uscita audio predefinita" },
        { label: "Vibrazione", value: profile.hasVibrator ? "Motore aptico presente" : "Non rilevato" },
        { label: "Rete Android", value: (profile.connectivity?.transports || []).join(", ") || "Nessun trasporto rilevato" },
        { label: "Storage app", value: Number.isFinite(profile.appStorageAvailableBytes) ? Math.round(profile.appStorageAvailableBytes / 1048576) + " MB liberi nell'area EquaAI" : "Non disponibile" }
      ];
      renderProfile(nativeSummary, summaryItems);
      nativeActions.replaceChildren();
      await installNativeListeners();

      const permissionValues = Object.values(permissionStatus).map(value => String(value).toLowerCase());
      if (permissionValues.some(value => value === "denied" || value === "prompt" || value === "never_ask_again")) {
        addNativeActionCard(
          "Gestione permessi Android",
          "Apri la schermata di sistema di EquaAI per rivedere o ripristinare i permessi negati. EquaAI non può concederli al posto tuo.",
          "Apri impostazioni app",
          async () => {
            await nativeBridge.openAppSettings();
            feedback.textContent = "Aperte le impostazioni Android di EquaAI. Dopo aver modificato i permessi, torna qui e premi Aggiorna.";
          }
        );
      }

      const nativeSensors = Array.isArray(capabilities.sensors) ? capabilities.sensors : [];
      const sampleable = [
        ["accelerometer", "Accelerometro"],
        ["gyroscope", "Giroscopio"],
        ["magnetometer", "Magnetometro"],
        ["proximity", "Prossimità"],
        ["ambient-light", "Luce ambientale"],
        ["barometer", "Barometro"],
        ["rotation-vector", "Vettore di rotazione"],
        ["gravity", "Gravità"],
        ["linear-acceleration", "Accelerazione lineare"],
        ["step-counter", "Contapassi"],
        ["step-detector", "Rilevatore passi"],
        ["humidity", "Umidità relativa"],
        ["ambient-temperature", "Temperatura ambientale"]
      ];
      const typeToSample = {
        accelerometer: "accelerometer", gyroscope: "gyroscope",
        magnetometer: "magnetometer", proximity: "proximity",
        "ambient-light": "light", barometer: "pressure",
        "rotation-vector": "rotation", gravity: "gravity",
        "linear-acceleration": "linear-acceleration",
        "step-counter": "step-counter", "step-detector": "step-detector",
        humidity: "humidity", "ambient-temperature": "ambient-temperature"
      };
      for (const [sensorId, label] of sampleable) {
        if (!nativeSensors.some(item => item.name === sensorId)) continue;
        const sensorDescription = ["step-counter", "step-detector"].includes(sensorId)
          ? "Una lettura singola. Android 10+ può chiedere il permesso Attività fisica al primo utilizzo. Il campione resta locale."
          : "Una sola lettura nativa, limitata a questa prova. Il campione non viene salvato né inviato.";
        addNativeActionCard(
          label,
          sensorDescription,
          "Leggi un campione",
          async () => {
            const result = await nativeBridge.sampleSensor({ sensor: typeToSample[sensorId] });
            const values = Array.isArray(result.values) ? result.values.map(value =>
              Number.isFinite(value) ? Number(value).toFixed(3) : "n/d"
            ).join(" / ") : "lettura ricevuta";
            feedback.textContent = label + " · valori: " + values + ". Campione terminato.";
          }
        );
      }

      if (profile.hasVibrator) {
        addNativeActionCard(
          "Motore aptico Android",
          "Invia una singola vibrazione breve di 90 ms. Nessun servizio o vibrazione continua viene avviato.",
          "Prova vibrazione",
          async () => {
            const result = await nativeBridge.testVibration();
            feedback.textContent = result?.played
              ? "Test aptico completato · " + result.durationMs + " ms."
              : "Il dispositivo non ha restituito una vibrazione disponibile.";
          }
        );
      }

      if (features.cameraFlash) {
        addNativeActionCard(
          "Torcia LED nativa",
          "Richiede il permesso fotocamera soltanto ora; accende il flash per meno di 2 secondi e lo spegne automaticamente.",
          "Prova torcia",
          async () => {
            const result = await nativeBridge.testTorch();
            feedback.textContent = result?.torchOff
              ? "Prova torcia terminata: flash spento."
              : "Test torcia interrotto: " + String(result?.reason || "non completato") + ".";
          }
        );
      }

      if (features.locationGps || features.locationNetwork) {
        addNativeActionCard(
          "Posizione Android · lettura singola",
          "Richiede il permesso posizione solo adesso. Puoi concedere la posizione approssimativa; non viene attivato il tracciamento in background.",
          "Richiedi posizione una volta",
          async () => {
            const result = await nativeBridge.getCurrentLocation();
            feedback.textContent = "Posizione ottenuta · accuratezza circa " +
              (Number.isFinite(result.accuracyMeters) ? Math.round(result.accuracyMeters) + " m" : "non disponibile") +
              ". Coordinate mostrate solo localmente; nessun invio al Gateway.";
            const locationCard = nativeActions.querySelector("[data-native-location-result]");
            if (locationCard) locationCard.textContent = Number(result.latitude).toFixed(5) + ", " + Number(result.longitude).toFixed(5);
          }
        );
        const lastCard = nativeActions.lastElementChild;
        if (lastCard) {
          const result = document.createElement("small");
          result.dataset.nativeLocationResult = "true";
          result.textContent = "Nessuna posizione richiesta in questa sessione.";
          lastCard.append(result);
        }
      }

      if (features.bluetoothLe) {
        addNativeActionCard(
          "Bluetooth Low Energy",
          "Scansione visibile per circa 8 secondi. Chiede il permesso Android al primo utilizzo; non si connette e non conserva indirizzi MAC.",
          "Scansiona dispositivi",
          async button => {
            button.textContent = "Scansione in corso…";
            try {
              const result = await nativeBridge.scanBluetoothLe();
              feedback.textContent = "Scansione BLE terminata · " + result.uniqueDevicesSeen +
                " dispositivi distinti rilevati. Indirizzi temporanei eliminati.";
            } finally {
              button.textContent = "Scansiona dispositivi";
            }
          }
        );
      }

      if (features.nfc) {
        const nfcAction = addNativeActionCard(
          "NFC in primo piano",
          "Lettura passiva di tecnologie NDEF compatibili mentre EquaAI è aperta. Non legge ID o payload e non apre URL.",
          "Avvia lettura NFC",
          async button => {
            if (nativeNfcActive) {
              await nativeBridge.stopNfcScan();
              nativeNfcActive = false;
              button.textContent = "Avvia lettura NFC";
              feedback.textContent = "Lettura NFC interrotta.";
            } else {
              await nativeBridge.startNfcScan();
              nativeNfcActive = true;
              button.textContent = "Ferma lettura NFC";
              feedback.textContent = "Lettura NFC attiva. Avvicina un tag compatibile; i dati mostrati saranno solo le tecnologie supportate.";
            }
          }
        );
        if (nativeNfcActive) nfcAction.button.textContent = "Ferma lettura NFC";
      }

      if (biometric.supported) {
        addNativeActionCard(
          "Autenticazione biometrica Android",
          biometric.enrolled
            ? "Android segnala un autenticatore registrato. Il test mostra il prompt di sistema; EquaAI riceve soltanto l'esito."
            : "Prompt di sistema disponibile, ma non risulta un'autenticazione biometrica forte configurata. Verifica le opzioni di sicurezza Android.",
          "Prova autenticazione",
          async () => {
            const result = await nativeBridge.authenticateBiometric();
            feedback.textContent = result?.authenticated
              ? "Autenticazione confermata da Android. Nessun dato biometrico è stato ricevuto."
              : "Autenticazione non completata.";
          },
          !biometric.enrolled
        );
      }

      const irRanges = Array.isArray(capabilities.infraredCarrierRanges) ? capabilities.infraredCarrierRanges.length : 0;
      const usbCount = Number.isFinite(features.usbAttachedDeviceCount) ? features.usbAttachedDeviceCount : 0;
      const restricted = [
        ["Infrarossi", features.infrared
          ? "Emettitore IR rilevato · " + irRanges + " intervalli portanti disponibili. Nessun comando viene trasmesso automaticamente."
          : "Nessun emettitore IR dichiarato dal sistema."],
        ["UWB", features.uwb ? "Hardware UWB dichiarato. Il ranging richiede un peer compatibile e una sessione autorizzata." : "Hardware UWB non dichiarato."],
        ["USB host", features.usbHost
          ? "Host USB presente · periferiche attualmente collegate: " + usbCount + ". Nessun dispositivo è stato aperto o letto."
          : "USB host non dichiarato."],
        ["Telefonia", features.telephonyHardware ? "Hardware cellulare presente. La rete attiva è mostrata in forma aggregata; SIM, IMEI e dati radio riservati non vengono letti." : "Hardware telefonico non dichiarato."]
      ];
      for (const [label, detail] of restricted) {
        const card = document.createElement("article");
        card.className = "hub-card";
        const heading = document.createElement("h3");
        heading.textContent = label;
        const description = document.createElement("p");
        description.textContent = detail;
        const status = document.createElement("span");
        status.className = "hub-status " + (detail.includes("presente") || detail.includes("rilevato") || detail.includes("dichiarato") ? "is-available" : "is-limited");
        status.textContent = "Rilevamento nativo · accesso limitato";
        card.append(heading, description, status);
        nativeActions.append(card);
      }
      return nativeSnapshot;
    } catch (error) {
      nativeSnapshot = null;
      nativeStatus.textContent = "Bridge Android presente, ma il rilevamento non è riuscito: " + String(error?.message || error);
      nativeSummary.replaceChildren();
      nativeActions.replaceChildren();
      return null;
    }
  }

  async function refreshProfile() {
    const items = getDeviceProfile(navigator, window, window.screen);
    try {
      if (typeof navigator.getBattery === "function") {
        const battery = await navigator.getBattery();
        items.push({ label: "Batteria browser", value: Math.round(battery.level * 100) + "% · " + (battery.charging ? "in carica" : "non in carica") });
      } else {
        items.push({ label: "Batteria browser", value: "API non esposta" });
      }
    } catch {
      items.push({ label: "Batteria browser", value: "Non disponibile / permesso negato" });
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
    const native = await refreshNativeCapabilities();
    if (native?.profile) {
      items.push({ label: "Runtime nativo", value: "Android API " + native.capabilities.sdkInt });
      items.push({ label: "Sensori Android", value: String(native.capabilities.sensorCount || 0) + " tipi rilevati" });
      items.push({ label: "Stato termico Android", value: native.profile.thermalStatus || "Non esposto" });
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
