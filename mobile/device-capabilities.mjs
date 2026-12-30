export function getMediaKind(value) {
  const explicitType = typeof value === "object" && value ? String(value.type || "").toLowerCase() : "";
  if (explicitType.startsWith("image/")) return "image";
  if (explicitType.startsWith("video/")) return "video";

  const raw = typeof value === "string" ? value : String(value?.name || value?.url || "");
  let pathname = raw;
  try {
    pathname = new URL(raw, "https://equai.invalid/").pathname;
  } catch (_) {
    pathname = raw.split(/[?#]/, 1)[0];
  }
  const extension = pathname.toLowerCase().split(".").pop();
  if (["jpg", "jpeg", "png", "gif", "webp", "avif", "bmp", "svg"].includes(extension)) return "image";
  if (["mp4", "webm", "ogv", "ogg", "mov", "m4v"].includes(extension)) return "video";
  return "";
}

export function safeMediaUrl(value) {
  try {
    const url = new URL(String(value || ""));
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return "";
    return url.href;
  } catch (_) {
    return "";
  }
}

export function detectDeviceCapabilities(nav = {}, win = {}) {
  return {
    location: typeof nav.geolocation?.getCurrentPosition === "function",
    camera: typeof nav.mediaDevices?.getUserMedia === "function",
    bluetooth: typeof nav.bluetooth?.requestDevice === "function",
    nfc: typeof win.NDEFReader === "function",
    motion: typeof win.DeviceMotionEvent !== "undefined" || typeof win.DeviceOrientationEvent !== "undefined",
    notifications: typeof win.Notification !== "undefined",
    screen: typeof nav.mediaDevices?.getDisplayMedia === "function",
    usb: typeof nav.usb?.requestDevice === "function",
    serial: typeof nav.serial?.requestPort === "function",
    hid: typeof nav.hid?.requestDevice === "function",
    midi: typeof nav.requestMIDIAccess === "function"
  };
}

function byId(id) {
  return document.getElementById(id);
}

function setText(id, value) {
  const element = byId(id);
  if (element) element.textContent = value;
}

function setAvailability(id, supported, description) {
  const button = byId(id);
  if (button) button.disabled = !supported;
  setText(id + "Status", description);
}

function setFeedback(message) {
  setText("capabilityFeedback", message);
}

function stopStream(video, stream) {
  if (stream) stream.getTracks().forEach((track) => track.stop());
  if (video) {
    video.pause?.();
    video.srcObject = null;
    video.hidden = true;
  }
}

function initMediaViewer() {
  const picker = byId("mediaPicker");
  const opener = byId("openMedia");
  const previewList = byId("mediaPreviewList");
  const viewer = byId("mediaViewer");
  const viewerContent = byId("mediaViewerContent");
  const viewerTitle = byId("mediaViewerTitle");
  const closeButton = byId("closeMediaViewer");
  const objectUrls = new Set();
  const maxFiles = 8;
  const maxFileBytes = 80 * 1024 * 1024;

  if (!picker || !opener || !previewList || !viewer || !viewerContent) return;

  function mediaNotice(message) {
    setText("mediaPreviewStatus", message);
    const status = byId("mediaPreviewStatus");
    if (status) status.hidden = false;
    setFeedback(message);
  }

  function openViewer(source, kind, title, isRemote) {
    viewerContent.replaceChildren();
    if (viewerTitle) viewerTitle.textContent = title || (kind === "image" ? "Immagine" : "Video");
    const media = document.createElement(kind === "image" ? "img" : "video");
    media.className = "media-viewer-content";
    media.src = source;
    media.referrerPolicy = "no-referrer";
    if (kind === "image") {
      media.alt = title || "Immagine selezionata";
    } else {
      media.controls = true;
      media.playsInline = true;
      media.preload = "metadata";
    }
    viewerContent.append(media);
    setText("mediaViewerStatus", isRemote
      ? "Contenuto remoto aperto su tua richiesta. Il sito potrebbe richiedere accesso o non consentire la riproduzione."
      : "Anteprima locale: il file resta su questo dispositivo e non viene inviato alla chat.");
    if (typeof viewer.showModal === "function") {
      if (!viewer.open) viewer.showModal();
    } else {
      viewer.setAttribute("open", "");
    }
  }

  opener.addEventListener("click", () => picker.click());

  picker.addEventListener("change", () => {
    const files = Array.from(picker.files || []);
    if (!files.length) return;
    if (previewList.children.length + files.length > maxFiles) {
      mediaNotice("Puoi tenere aperti al massimo " + maxFiles + " file alla volta. Rimuovine qualcuno prima di aggiungerne altri.");
      picker.value = "";
      return;
    }

    let added = 0;
    for (const file of files) {
      const kind = getMediaKind(file);
      if (!kind) {
        setFeedback("Formato non riconosciuto: " + file.name + ". Seleziona un'immagine o un video.");
        continue;
      }
      if (file.size > maxFileBytes) {
        setFeedback("File troppo grande per l'anteprima: " + file.name + " (limite 80 MB).");
        continue;
      }
      const url = URL.createObjectURL(file);
      objectUrls.add(url);
      const card = document.createElement("article");
      card.className = "media-preview-card";
      const thumbnail = document.createElement(kind === "image" ? "img" : "video");
      thumbnail.className = "media-preview-thumb";
      thumbnail.src = url;
      if (kind === "image") {
        thumbnail.alt = "Anteprima di " + file.name;
        thumbnail.loading = "lazy";
      } else {
        thumbnail.controls = true;
        thumbnail.muted = true;
        thumbnail.playsInline = true;
        thumbnail.preload = "metadata";
      }

      const details = document.createElement("div");
      details.className = "media-preview-details";
      const name = document.createElement("span");
      name.textContent = file.name;
      const open = document.createElement("button");
      open.type = "button";
      open.className = "quiet";
      open.textContent = "Apri";
      open.addEventListener("click", () => openViewer(url, kind, file.name, false));
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "quiet";
      remove.textContent = "Rimuovi";
      remove.addEventListener("click", () => {
        card.remove();
        URL.revokeObjectURL(url);
        objectUrls.delete(url);
        if (!previewList.children.length) {
          previewList.hidden = true;
          const status = byId("mediaPreviewStatus");
          if (status) status.hidden = true;
        }
      });
      details.append(name, open, remove);
      card.append(thumbnail, details);
      previewList.append(card);
      added += 1;
    }
    previewList.hidden = previewList.children.length === 0;
    mediaNotice(added
      ? added + " file pronti per l'anteprima locale. Nessun file è stato caricato o inviato a EquaAI."
      : "Nessun file compatibile aggiunto.");
    picker.value = "";
  });

  closeButton?.addEventListener("click", () => {
    if (typeof viewer.close === "function") viewer.close();
    else viewer.removeAttribute("open");
  });
  viewer.addEventListener("click", (event) => {
    if (event.target === viewer && typeof viewer.close === "function") viewer.close();
  });
  viewer.addEventListener("close", () => viewerContent.replaceChildren());

  document.addEventListener("click", (event) => {
    const link = event.target?.closest?.("a[href]");
    if (!link || link.hasAttribute("download")) return;
    const url = safeMediaUrl(link.href);
    const kind = url ? getMediaKind(url) : "";
    if (!kind) return;
    event.preventDefault();
    openViewer(url, kind, link.textContent.trim() || undefined, true);
  });

  window.addEventListener("beforeunload", () => {
    objectUrls.forEach((url) => URL.revokeObjectURL(url));
  });
}

function initCapabilities() {
  const nav = navigator;
  const win = window;
  const support = detectDeviceCapabilities(nav, win);
  const video = byId("capabilityVideoPreview");
  let cameraStream = null;
  let screenStream = null;
  let nfcAbort = null;
  let motionHandler = null;
  let motionTimer = null;

  setAvailability("requestLocation", support.location, support.location ? "Disponibile · richiesta singola" : "Non disponibile in questo browser");
  setAvailability("requestCamera", support.camera, support.camera ? "Disponibile · solo dopo aver premuto il pulsante" : "Fotocamera non esposta dal browser");
  setAvailability("requestBluetooth", support.bluetooth, support.bluetooth ? "Disponibile · scegli tu il dispositivo" : "Web Bluetooth non supportato qui");
  setAvailability("requestNfc", support.nfc, support.nfc ? "Disponibile · limitato a tag NFC NDEF compatibili" : "Web NFC non supportato qui");
  setAvailability("requestMotion", support.motion, support.motion ? "Disponibile · lettura di prova per pochi secondi" : "Sensori di movimento non esposti");
  setAvailability("requestNotifications", support.notifications, support.notifications ? "Disponibile · nessuna notifica verrà inviata ora" : "Notifiche non supportate");
  setAvailability("requestScreen", support.screen, support.screen ? "Disponibile · scegli una finestra o uno schermo" : "Condivisione schermo non supportata");
  setAvailability("requestUsb", support.usb, support.usb ? "Disponibile · selezione USB su browser compatibili" : "WebUSB non supportato qui");
  setAvailability("requestSerial", support.serial, support.serial ? "Disponibile · selezione porta seriale" : "Web Serial non supportato qui");
  setAvailability("requestHid", support.hid, support.hid ? "Disponibile · selezione periferica HID" : "WebHID non supportato qui");
  setAvailability("requestMidi", support.midi, support.midi ? "Disponibile · accesso alle porte MIDI" : "Web MIDI non supportato qui");

  const network = nav.connection || nav.mozConnection || nav.webkitConnection;
  const networkLabel = network
    ? "Stato esposto dal browser: " + String(network.type || network.effectiveType || "rete connessa") + ". SSID e scansione delle reti Wi-Fi non sono accessibili dalla PWA."
    : "Il browser non espone il tipo di rete. La PWA non può leggere SSID o scansionare reti Wi-Fi.";
  setText("wifiStatus", networkLabel);
  byId("inspectWifi")?.addEventListener("click", () => {
    const current = nav.connection || nav.mozConnection || nav.webkitConnection;
    setFeedback(current
      ? "Connessione rilevata: " + String(current.type || current.effectiveType || "attiva") + ". Nome rete e password non sono esposti."
      : "Stato Wi-Fi non esposto dal browser. Nessun accesso alla rete è stato richiesto.");
  });

  byId("requestLocation")?.addEventListener("click", () => {
    if (!support.location) return;
    setFeedback("Richiesta la posizione una sola volta. Il dato resta sul dispositivo.");
    nav.geolocation.getCurrentPosition(
      (position) => {
        const accuracy = Math.round(position.coords.accuracy || 0);
        setFeedback("Posizione ottenuta · accuratezza circa " + accuracy + " m. Le coordinate non sono state inviate al Gateway e non viene avviato alcun tracciamento.");
        setText("requestLocationStatus", "Autorizzazione utilizzata per una lettura singola");
      },
      (error) => {
        const reason = error.code === 1 ? "permesso negato" : error.code === 2 ? "posizione non disponibile" : "tempo scaduto";
        setFeedback("GPS non disponibile: " + reason + ". Puoi modificare il permesso dalle impostazioni del sito o dell'app.");
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 }
    );
  });

  byId("requestCamera")?.addEventListener("click", async () => {
    if (!support.camera || !video) return;
    try {
      stopStream(video, cameraStream);
      stopStream(video, screenStream);
      cameraStream = null;
      screenStream = null;
      cameraStream = await nav.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      video.srcObject = cameraStream;
      video.hidden = false;
      await video.play().catch(() => {});
      setFeedback("Fotocamera attiva solo per l'anteprima. Nessuna foto o registrazione è stata salvata o inviata.");
      setText("requestCameraStatus", "Autorizzazione concessa · anteprima attiva");
    } catch (error) {
      setFeedback("Accesso fotocamera non concesso o non disponibile: " + String(error?.message || error));
    }
  });

  byId("stopCapabilityMedia")?.addEventListener("click", () => {
    stopStream(video, cameraStream);
    stopStream(video, screenStream);
    cameraStream = null;
    screenStream = null;
    setFeedback("Fotocamera/condivisione schermo fermata. Tutte le tracce sono state chiuse.");
  });

  byId("requestBluetooth")?.addEventListener("click", async () => {
    if (!support.bluetooth) return;
    try {
      const device = await nav.bluetooth.requestDevice({ acceptAllDevices: true });
      const name = device.name || "Dispositivo senza nome";
      setFeedback("Hai selezionato: " + name + ". Nessuna connessione o trasmissione è stata avviata.");
      setText("requestBluetoothStatus", "Dispositivo scelto · connessione non avviata");
    } catch (error) {
      setFeedback(error?.name === "NotFoundError" ? "Nessun dispositivo Bluetooth selezionato." : "Bluetooth non autorizzato: " + String(error?.message || error));
    }
  });

  byId("requestNfc")?.addEventListener("click", async () => {
    if (!support.nfc) return;
    try {
      nfcAbort?.abort();
      const reader = new win.NDEFReader();
      nfcAbort = new AbortController();
      reader.addEventListener("reading", (event) => {
        const details = [];
        for (const record of event.message.records || []) {
          let value = "record " + record.recordType;
          if (record.recordType === "text" && record.data) {
            try { value += ": " + new TextDecoder(record.encoding || "utf-8").decode(record.data).slice(0, 500); } catch (_) {}
          } else if (record.recordType === "url" && record.data) {
            try { value += ": " + new TextDecoder().decode(record.data).slice(0, 500); } catch (_) {}
          }
          details.push(value);
        }
        setFeedback("Tag NFC letto. " + (details.join(" · ") || "Nessun dato NDEF leggibile") + ". I link non vengono aperti automaticamente.");
      });
      reader.addEventListener("readingerror", () => setFeedback("Tag rilevato ma non leggibile. Avvicinalo e riprova."));
      await reader.scan({ signal: nfcAbort.signal });
      setText("requestNfcStatus", "Scansione attiva · premi Ferma NFC per interrompere");
      setFeedback("NFC attivo. Avvicina un tag compatibile; i dati saranno mostrati qui e non inviati alla rete.");
    } catch (error) {
      nfcAbort = null;
      setFeedback("NFC non attivato: " + String(error?.message || error) + ". Verifica NFC attivo, browser compatibile e permessi.");
    }
  });

  byId("stopNfc")?.addEventListener("click", () => {
    nfcAbort?.abort();
    nfcAbort = null;
    setText("requestNfcStatus", "Scansione interrotta");
    setFeedback("Scansione NFC fermata.");
  });

  byId("requestMotion")?.addEventListener("click", async () => {
    if (!support.motion) return;
    const Motion = win.DeviceMotionEvent;
    if (typeof Motion?.requestPermission === "function") {
      try {
        const permission = await Motion.requestPermission();
        if (permission !== "granted") {
          setFeedback("Permesso sensori negato. Non vengono letti dati di movimento.");
          return;
        }
      } catch (error) {
        setFeedback("Permesso sensori non disponibile: " + String(error?.message || error));
        return;
      }
    }
    if (motionHandler) win.removeEventListener("devicemotion", motionHandler);
    if (motionTimer) win.clearTimeout(motionTimer);
    let received = false;
    motionHandler = (event) => {
      if (received) return;
      received = true;
      const acceleration = event.accelerationIncludingGravity || event.acceleration || {};
      const values = [acceleration.x, acceleration.y, acceleration.z]
        .map((value) => Number.isFinite(value) ? value.toFixed(1) : "n/d");
      setFeedback("Sensori attivi per una lettura di prova · accelerazione X/Y/Z: " + values.join(" / ") + ". Lettura terminata.");
      win.removeEventListener("devicemotion", motionHandler);
      motionHandler = null;
      if (motionTimer) win.clearTimeout(motionTimer);
      motionTimer = null;
    };
    win.addEventListener("devicemotion", motionHandler, { once: true });
    motionTimer = win.setTimeout(() => {
      if (motionHandler) win.removeEventListener("devicemotion", motionHandler);
      motionHandler = null;
      motionTimer = null;
      if (!received) setFeedback("Permesso ottenuto, ma il browser non ha fornito dati dai sensori.");
    }, 5000);
    setFeedback("Permesso sensori attivo. Muovi delicatamente il telefono per una lettura di prova; i dati non vengono memorizzati.");
  });

  byId("requestNotifications")?.addEventListener("click", async () => {
    if (!support.notifications) return;
    try {
      const permission = await win.Notification.requestPermission();
      setFeedback(permission === "granted"
        ? "Permesso notifiche concesso. EquaAI non ha inviato notifiche."
        : "Permesso notifiche: " + permission + ". Nessuna notifica inviata.");
      setText("requestNotificationsStatus", "Stato: " + permission);
    } catch (error) {
      setFeedback("Richiesta notifiche non riuscita: " + String(error?.message || error));
    }
  });

  byId("requestScreen")?.addEventListener("click", async () => {
    if (!support.screen || !video) return;
    try {
      stopStream(video, cameraStream);
      stopStream(video, screenStream);
      cameraStream = null;
      screenStream = null;
      screenStream = await nav.mediaDevices.getDisplayMedia({ video: true, audio: false });
      video.srcObject = screenStream;
      video.hidden = false;
      await video.play().catch(() => {});
      screenStream.getVideoTracks()[0]?.addEventListener("ended", () => {
        stopStream(video, screenStream);
        screenStream = null;
        setFeedback("Condivisione schermo terminata.");
      }, { once: true });
      setFeedback("Condivisione schermo attiva in anteprima. Ferma quando hai finito; nessun contenuto è stato inviato.");
    } catch (error) {
      setFeedback("Condivisione schermo non avviata: " + String(error?.message || error));
    }
  });

  byId("requestUsb")?.addEventListener("click", async () => {
    if (!support.usb) return;
    try {
      const device = await nav.usb.requestDevice({ filters: [] });
      setFeedback("Dispositivo USB selezionato: " + (device.productName || device.manufacturerName || "USB") + ". Nessuna interfaccia è stata aperta.");
    } catch (error) {
      setFeedback("USB non autorizzato o nessun dispositivo selezionato: " + String(error?.message || error));
    }
  });

  byId("requestSerial")?.addEventListener("click", async () => {
    if (!support.serial) return;
    try {
      await nav.serial.requestPort();
      setFeedback("Porta seriale selezionata. EquaAI non ha letto né scritto dati.");
    } catch (error) {
      setFeedback("Porta seriale non selezionata: " + String(error?.message || error));
    }
  });

  byId("requestHid")?.addEventListener("click", async () => {
    if (!support.hid) return;
    try {
      const devices = await nav.hid.requestDevice({ filters: [] });
      setFeedback(devices.length
        ? "Periferica HID selezionata: " + devices.map((device) => device.productName || "HID").join(", ") + ". Nessun input è stato letto."
        : "Nessuna periferica HID selezionata.");
    } catch (error) {
      setFeedback("Periferica HID non selezionata: " + String(error?.message || error));
    }
  });

  byId("requestMidi")?.addEventListener("click", async () => {
    if (!support.midi) return;
    try {
      const access = await nav.requestMIDIAccess();
      setFeedback("Accesso MIDI disponibile · ingressi: " + access.inputs.size + " · uscite: " + access.outputs.size + ". Nessun messaggio MIDI inviato.");
    } catch (error) {
      setFeedback("Accesso MIDI non concesso: " + String(error?.message || error));
    }
  });

  byId("stopMotion")?.addEventListener("click", () => {
    if (motionHandler) win.removeEventListener("devicemotion", motionHandler);
    if (motionTimer) win.clearTimeout(motionTimer);
    motionHandler = null;
    motionTimer = null;
    setFeedback("Lettura dei sensori interrotta.");
  });

  window.addEventListener("pagehide", () => {
    stopStream(video, cameraStream);
    stopStream(video, screenStream);
    nfcAbort?.abort();
    if (motionHandler) win.removeEventListener("devicemotion", motionHandler);
    if (motionTimer) win.clearTimeout(motionTimer);
  }, { once: true });
}

if (typeof document !== "undefined") {
  initMediaViewer();
  initCapabilities();
}
