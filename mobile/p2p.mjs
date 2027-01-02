const PROTOCOL = "equai-p2p-v2";
const SIGNAL_TTL_MS = 10 * 60 * 1000;
const MAX_SIGNAL_CHARS = 100000;
const MAX_CHAT_CHARS = 4000;
const MAX_PACKET_BYTES = 12000;
const MAX_INBOUND_MESSAGES_PER_MINUTE = 60;
const MAX_SEEN_MESSAGE_IDS = 1024;
// Public STUN is used only for ICE address discovery; media/data remain end-to-end encrypted.
// A TURN relay is still required for networks that block direct UDP paths.
const ICE_SERVERS = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun.cloudflare.com:3478" }
];
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function bytesToBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").split("+").join("-").split("/").join("_");
}

function base64UrlToBytes(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function stablePublicJwk(jwk) {
  if (!jwk || jwk.kty !== "EC" || jwk.crv !== "P-256" ||
      typeof jwk.x !== "string" || typeof jwk.y !== "string") {
    throw new TypeError("Chiave peer non valida.");
  }
  return { crv: jwk.crv, kty: jwk.kty, x: jwk.x, y: jwk.y };
}

export function recordInboundMessage(times, now = Date.now(), limit = MAX_INBOUND_MESSAGES_PER_MINUTE, windowMs = 60_000) {
  if (!Array.isArray(times) || !Number.isFinite(now) ||
      !Number.isInteger(limit) || limit < 1 ||
      !Number.isFinite(windowMs) || windowMs < 1) {
    throw new TypeError("Finestra di rate limit P2P non valida.");
  }
  while (times.length && now - times[0] >= windowMs) times.shift();
  if (times.length >= limit) return false;
  times.push(now);
  return true;
}

export function capRecentMessageIds(seenIds, maxSize = MAX_SEEN_MESSAGE_IDS) {
  if (!(seenIds instanceof Set) || !Number.isInteger(maxSize) || maxSize < 1) {
    throw new TypeError("Cache anti-replay P2P non valida.");
  }
  while (seenIds.size > maxSize) {
    seenIds.delete(seenIds.values().next().value);
  }
  return seenIds;
}

export function formatFingerprint(value) {
  return String(value || "").replace(/[^a-f0-9]/gi, "").toUpperCase().match(/.{1,4}/g)?.join(" ") || "";
}

export async function fingerprintPublicJwk(jwk, cryptoApi = globalThis.crypto) {
  if (!cryptoApi?.subtle) throw new Error("WebCrypto non è disponibile in questo browser.");
  const canonical = JSON.stringify(stablePublicJwk(jwk));
  const digest = new Uint8Array(await cryptoApi.subtle.digest("SHA-256", encoder.encode(canonical)));
  return [...digest].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function createPeerIdentity(cryptoApi = globalThis.crypto) {
  if (!cryptoApi?.subtle) throw new Error("WebCrypto non è disponibile in questo browser.");
  const pair = await cryptoApi.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign", "verify"]
  );
  const publicKey = stablePublicJwk(await cryptoApi.subtle.exportKey("jwk", pair.publicKey));
  return {
    privateKey: pair.privateKey,
    publicKey,
    fingerprint: await fingerprintPublicJwk(publicKey, cryptoApi)
  };
}

function assertSignalShape(signal, now = Date.now()) {
  if (!signal || signal.protocol !== PROTOCOL) throw new TypeError("Codice invito EquaAI non riconosciuto.");
  if (!["offer", "answer"].includes(signal.kind)) throw new TypeError("Tipo di invito non valido.");
  if (!signal.description || signal.description.type !== signal.kind ||
      typeof signal.description.sdp !== "string" ||
      signal.description.sdp.length < 20 ||
      signal.description.sdp.length > 80000 ||
      !/a=fingerprint:sha-256 /i.test(signal.description.sdp) ||
      !/a=ice-ufrag:/i.test(signal.description.sdp) ||
      !/(?:^|\r?\n)a=candidate:/im.test(signal.description.sdp)) {
    throw new TypeError("Descrizione WebRTC incompleta o senza candidati ICE. Attendi la raccolta completa.");
  }
  if (!Number.isFinite(signal.createdAt) || !Number.isFinite(signal.expiresAt) ||
      signal.expiresAt <= now || signal.expiresAt <= signal.createdAt ||
      signal.expiresAt - signal.createdAt > SIGNAL_TTL_MS ||
      signal.createdAt > now + 30000) {
    throw new TypeError("Codice invito scaduto o con data non valida. Creane uno nuovo.");
  }
  stablePublicJwk(signal.identity?.publicKey);
  if (typeof signal.identity?.fingerprint !== "string" ||
      !/^[a-f0-9]{64}$/i.test(signal.identity.fingerprint)) {
    throw new TypeError("Impronta di identità mancante o non valida.");
  }
  if (typeof signal.signature !== "string" || !/^[A-Za-z0-9_-]{80,100}$/.test(signal.signature)) {
    throw new TypeError("Firma della segnalazione mancante o non valida.");
  }
  return signal;
}

export function encodeSignalCode(signal) {
  assertSignalShape(signal);
  const encoded = bytesToBase64Url(encoder.encode(JSON.stringify(signal)));
  if (encoded.length > MAX_SIGNAL_CHARS) throw new RangeError("Codice invito troppo grande.");
  return encoded;
}

export function decodeSignalCode(code, now = Date.now()) {
  if (typeof code !== "string" || !code.trim() || code.length > MAX_SIGNAL_CHARS) {
    throw new TypeError("Incolla un codice invito valido.");
  }
  let signal;
  try {
    signal = JSON.parse(decoder.decode(base64UrlToBytes(code.trim())));
  } catch {
    throw new TypeError("Il codice non è leggibile. Copialo di nuovo per intero.");
  }
  return assertSignalShape(signal, now);
}

function signalSigningBytes(signal) {
  const canonical = {
    protocol: signal.protocol,
    kind: signal.kind,
    createdAt: signal.createdAt,
    expiresAt: signal.expiresAt,
    description: { type: signal.description.type, sdp: signal.description.sdp },
    identity: {
      publicKey: stablePublicJwk(signal.identity.publicKey),
      fingerprint: signal.identity.fingerprint.toLowerCase()
    }
  };
  return encoder.encode(JSON.stringify(canonical));
}

export async function signSignal(signal, identity, cryptoApi = globalThis.crypto) {
  if (!cryptoApi?.subtle) throw new Error("WebCrypto non è disponibile in questo browser.");
  const unsigned = {
    ...signal,
    identity: {
      publicKey: stablePublicJwk(identity.publicKey),
      fingerprint: identity.fingerprint.toLowerCase()
    }
  };
  const signature = await cryptoApi.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    identity.privateKey,
    signalSigningBytes(unsigned)
  );
  return { ...unsigned, signature: bytesToBase64Url(new Uint8Array(signature)) };
}

export async function verifySignalIdentity(signal, cryptoApi = globalThis.crypto) {
  const fingerprint = await fingerprintPublicJwk(signal.identity.publicKey, cryptoApi);
  if (fingerprint !== signal.identity.fingerprint.toLowerCase()) {
    throw new TypeError("L'impronta dell'identità non corrisponde alla chiave pubblica.");
  }
  const publicKey = await cryptoApi.subtle.importKey(
    "jwk",
    { ...signal.identity.publicKey, key_ops: ["verify"], ext: true },
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["verify"]
  );
  const valid = await cryptoApi.subtle.verify(
    { name: "ECDSA", hash: "SHA-256" },
    publicKey,
    base64UrlToBytes(signal.signature),
    signalSigningBytes(signal)
  );
  if (!valid) throw new TypeError("Firma della segnalazione non valida: invito o descrizione WebRTC alterati.");
  return { publicKey, fingerprint };
}

export async function signChatPayload(identity, text, cryptoApi = globalThis.crypto) {
  if (typeof text !== "string" || !text.trim() || text.length > MAX_CHAT_CHARS) {
    throw new TypeError("Il messaggio deve contenere testo e non superare 4.000 caratteri.");
  }
  const payload = {
    protocol: PROTOCOL,
    kind: "chat",
    id: cryptoApi.randomUUID(),
    sentAt: Date.now(),
    text: text.trim()
  };
  const signature = await cryptoApi.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    identity.privateKey,
    encoder.encode(JSON.stringify(payload))
  );
  const packet = JSON.stringify({ payload, signature: bytesToBase64Url(new Uint8Array(signature)) });
  if (encoder.encode(packet).byteLength > MAX_PACKET_BYTES) throw new RangeError("Messaggio troppo grande.");
  return packet;
}

export async function verifyChatPacket(packetText, remotePublicKey, seenIds = new Set(), cryptoApi = globalThis.crypto, now = Date.now()) {
  if (typeof packetText !== "string" || encoder.encode(packetText).byteLength > MAX_PACKET_BYTES) {
    throw new TypeError("Pacchetto P2P troppo grande.");
  }
  let packet;
  try { packet = JSON.parse(packetText); }
  catch { throw new TypeError("Pacchetto P2P non valido."); }
  const payload = packet?.payload;
  if (!payload || payload.protocol !== PROTOCOL || payload.kind !== "chat" ||
      typeof payload.id !== "string" || payload.id.length > 80 ||
      typeof payload.text !== "string" || !payload.text.trim() ||
      !/^[0-9a-f-]{36}$/i.test(payload.id) ||
      payload.text.length > MAX_CHAT_CHARS || !Number.isFinite(payload.sentAt) ||
      Math.abs(now - payload.sentAt) > 5 * 60 * 1000 ||
      typeof packet.signature !== "string" || !/^[A-Za-z0-9_-]{80,100}$/.test(packet.signature)) {
    throw new TypeError("Messaggio P2P non valido o scaduto.");
  }
  if (seenIds.has(payload.id)) throw new TypeError("Messaggio ripetuto rifiutato.");
  const signature = base64UrlToBytes(packet.signature);
  const valid = await cryptoApi.subtle.verify(
    { name: "ECDSA", hash: "SHA-256" },
    remotePublicKey,
    signature,
    encoder.encode(JSON.stringify(payload))
  );
  if (!valid) throw new TypeError("Firma del messaggio non valida.");
  seenIds.add(payload.id);
  return payload;
}

export function waitForIceGathering(peer, timeoutMs = 12000) {
  if (peer.iceGatheringState === "complete") return Promise.resolve(true);
  return new Promise((resolve, reject) => {
    let settled = false;
    let timer;
    const cleanup = () => {
      peer.removeEventListener("icegatheringstatechange", onState);
      clearTimeout(timer);
    };
    const finish = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(true);
    };
    const onState = () => {
      if (peer.iceGatheringState === "complete") finish();
    };
    peer.addEventListener("icegatheringstatechange", onState);
    timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error("Timeout durante la raccolta dei candidati ICE. Non condividere un codice incompleto; verifica la rete e riprova."));
    }, timeoutMs);
    onState();
  });
}

async function signalFromDescription(kind, peer, identity) {
  return signSignal({
    protocol: PROTOCOL,
    kind,
    createdAt: Date.now(),
    expiresAt: Date.now() + SIGNAL_TTL_MS,
    description: { type: kind, sdp: peer.localDescription?.sdp || "" },
    identity: { publicKey: identity.publicKey, fingerprint: identity.fingerprint }
  }, identity);
}

function formatError(error) {
  return error?.message || "Errore P2P non specificato.";
}

export function initEquaAIP2P(doc = globalThis.document) {
  if (!doc?.getElementById || doc.getElementById("p2pCreateOffer")?.dataset.initialized === "yes") return;
  const $ = (id) => doc.getElementById(id);
  const ids = [
    "p2pConsent", "p2pCreateOffer", "p2pAcceptOffer", "p2pApplyAnswer",
    "p2pCopyCode", "p2pLocalCode", "p2pRemoteCode", "p2pLocalFingerprint",
    "p2pRemoteFingerprint", "p2pTrustConfirm", "p2pStatus", "p2pChatPanel", "p2pChat",
    "p2pChatInput", "p2pSend", "p2pDisconnect"
  ];
  if (ids.some((id) => !$(id))) return;
  $("p2pCreateOffer").dataset.initialized = "yes";

  let peer = null;
  let channel = null;
  let identity = null;
  let remoteIdentity = null;
  let role = "";
  let trusted = false;
  const seenIds = new Set();
  const inboundMessageTimes = [];
  const status = (message) => { $("p2pStatus").textContent = message; };
  const addChatLine = (speaker, text) => {
    const line = doc.createElement("p");
    line.className = "p2p-chat-line";
    const label = doc.createElement("strong");
    label.textContent = speaker + ": ";
    const body = doc.createElement("span");
    body.textContent = text;
    line.append(label, body);
    $("p2pChat").append(line);
    // Keep the transient conversation bounded even if a trusted peer sends
    // many messages during a long-running session.
    while ($("p2pChat").childElementCount > 200) {
      $("p2pChat").firstElementChild?.remove();
    }
    $("p2pChat").scrollTop = $("p2pChat").scrollHeight;
  };
  const setCode = (value) => { $("p2pLocalCode").value = value; };
  const showFingerprint = (element, value) => {
    element.textContent = value ? formatFingerprint(value) : "Non disponibile";
  };
  const sync = () => {
    const enabled = $("p2pConsent").checked;
    $("p2pCreateOffer").disabled = !enabled || !!peer;
    $("p2pAcceptOffer").disabled = !enabled || !!peer;
    $("p2pApplyAnswer").disabled = !enabled || !peer || role !== "caller" || !!remoteIdentity;
    $("p2pChatPanel").hidden = !channel || channel.readyState !== "open";
    $("p2pTrustConfirm").disabled = !enabled || !remoteIdentity || channel?.readyState !== "open";
    $("p2pSend").disabled = !enabled || !trusted || channel?.readyState !== "open";
    $("p2pDisconnect").disabled = !peer;
    $("p2pChatInput").disabled = !enabled || !trusted || channel?.readyState !== "open";
    $("p2pCopyCode").disabled = !$("p2pLocalCode").value;
  };
  const reset = (message = "Sessione P2P terminata.") => {
    trusted = false;
    $("p2pTrustConfirm").checked = false;
    if (channel) {
      channel.onopen = null;
      channel.onmessage = null;
      try { channel.close(); } catch {}
    }
    if (peer) {
      peer.ondatachannel = null;
      peer.onconnectionstatechange = null;
      try { peer.close(); } catch {}
    }
    peer = null;
    channel = null;
    identity = null;
    remoteIdentity = null;
    role = "";
    seenIds.clear();
    inboundMessageTimes.length = 0;
    setCode("");
    $("p2pLocalCode").value = "";
    $("p2pRemoteCode").value = "";
    $("p2pLocalFingerprint").textContent = "Non disponibile";
    $("p2pRemoteFingerprint").textContent = "Non disponibile";
    $("p2pChat").replaceChildren();
    sync();
    status(message);
  };
  const bindChannel = (candidate) => {
    channel = candidate;
    channel.onopen = () => {
      status("Canale P2P cifrato aperto. Verifica l'impronta del peer prima di scrivere.");
      sync();
    };
    channel.onclose = () => {
      trusted = false;
      $("p2pTrustConfirm").checked = false;
      sync();
      status("Canale P2P chiuso.");
    };
    channel.onerror = () => status("Errore nel canale P2P. Puoi disconnettere e riprovare.");
    channel.onmessage = async (event) => {
      if (!trusted || !remoteIdentity) {
        status("Messaggio ignorato: identità peer non ancora confermata.");
        return;
      }
      if (!recordInboundMessage(inboundMessageTimes)) {
        status("Limite temporaneo raggiunto: il peer sta inviando troppi messaggi. Attendi prima di continuare.");
        return;
      }
      try {
        const payload = await verifyChatPacket(event.data, remoteIdentity.publicKey, seenIds);
        // The accepted timestamp skew and inbound rate limit keep this bounded
        // cache larger than the maximum number of still-valid packets.
        capRecentMessageIds(seenIds);
        addChatLine("Peer", payload.text);
      } catch (error) {
        status("Messaggio rifiutato: " + formatError(error));
      }
    };
    sync();
  };
  const ensurePeer = () => {
    if (!globalThis.RTCPeerConnection) throw new Error("WebRTC non è supportato da questo browser.");
    // STUN discovers reachable addresses. It does not relay traffic or guarantee
    // connectivity; TURN credentials are needed for restrictive NAT/firewall paths.
    peer = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    peer.onconnectionstatechange = () => {
      if (peer?.connectionState === "failed") {
        status("Connessione WebRTC non riuscita: la rete può bloccare UDP o richiedere un relay TURN. Prova prima entrambi i dispositivi sulla stessa Wi-Fi; se fallisce ancora, serve configurare TURN.");
        sync();
      }
    };
    return peer;
  };
  const loadRemoteIdentity = async (signal) => {
    const verifiedIdentity = await verifySignalIdentity(signal);
    remoteIdentity = { ...verifiedIdentity, publicKeyJwk: signal.identity.publicKey };
    showFingerprint($("p2pRemoteFingerprint"), verifiedIdentity.fingerprint);
  };
  const requireConsent = () => {
    if (!$("p2pConsent").checked) throw new Error("Attiva prima il consenso P2P temporaneo.");
  };

  $("p2pConsent").addEventListener("change", () => {
    if (!$("p2pConsent").checked) reset("Consenso revocato: tutte le connessioni sono state chiuse.");
    else status("Consenso temporaneo attivo. Non è stato contattato nessun peer.");
    sync();
  });

  $("p2pCreateOffer").addEventListener("click", async () => {
    try {
      requireConsent();
      reset("Preparazione invito P2P…");
      identity = await createPeerIdentity();
      showFingerprint($("p2pLocalFingerprint"), identity.fingerprint);
      role = "caller";
      const connection = ensurePeer();
      bindChannel(connection.createDataChannel("equai-chat", { ordered: true }));
      const offer = await connection.createOffer();
      await connection.setLocalDescription(offer);
      await waitForIceGathering(connection);
      const code = encodeSignalCode(await signalFromDescription("offer", connection, identity));
      setCode(code);
      status("Invito creato. Copialo sul dispositivo peer e attendi la risposta.");
      sync();
    } catch (error) {
      reset("Impossibile creare l'invito: " + formatError(error));
    }
  });

  $("p2pAcceptOffer").addEventListener("click", async () => {
    try {
      requireConsent();
      if (peer) throw new Error("Disconnetti la sessione corrente prima di accettare un invito.");
      const signal = decodeSignalCode($("p2pRemoteCode").value);
      if (signal.kind !== "offer") throw new Error("Serve un invito iniziale, non una risposta.");
      await loadRemoteIdentity(signal);
      identity = await createPeerIdentity();
      showFingerprint($("p2pLocalFingerprint"), identity.fingerprint);
      role = "answerer";
      const connection = ensurePeer();
      connection.ondatachannel = (event) => bindChannel(event.channel);
      await connection.setRemoteDescription(signal.description);
      const answer = await connection.createAnswer();
      await connection.setLocalDescription(answer);
      await waitForIceGathering(connection);
      setCode(encodeSignalCode(await signalFromDescription("answer", connection, identity)));
      status("Risposta creata. Copiala e inviala al peer che ha creato l'invito.");
      sync();
    } catch (error) {
      reset("Impossibile accettare l'invito: " + formatError(error));
    }
  });

  $("p2pApplyAnswer").addEventListener("click", async () => {
    try {
      requireConsent();
      if (!peer || role !== "caller" || remoteIdentity) throw new Error("Prima crea un invito e poi incolla la risposta.");
      const signal = decodeSignalCode($("p2pRemoteCode").value);
      if (signal.kind !== "answer") throw new Error("Serve la risposta al tuo invito.");
      await loadRemoteIdentity(signal);
      await peer.setRemoteDescription(signal.description);
      status("Risposta ricevuta. Attendo l'apertura del canale P2P…");
      sync();
    } catch (error) {
      status("Risposta non accettata: " + formatError(error));
    }
  });

  $("p2pTrustConfirm").addEventListener("change", () => {
    if (!$("p2pTrustConfirm").checked) {
      trusted = false;
      status("Identità non confermata: invio e ricezione messaggi sospesi.");
    } else if (remoteIdentity && channel?.readyState === "open") {
      trusted = true;
      status("Peer verificato manualmente. Puoi scambiare messaggi in questa sessione.");
    } else {
      $("p2pTrustConfirm").checked = false;
      status("Il canale non è pronto: attendi la connessione e verifica l'impronta.");
    }
    sync();
  });

  $("p2pSend").addEventListener("click", async () => {
    const text = $("p2pChatInput").value.trim();
    try {
      if (!trusted || channel?.readyState !== "open") throw new Error("Peer non connesso o non verificato.");
      const packet = await signChatPayload(identity, text);
      channel.send(packet);
      addChatLine("Tu", text);
      $("p2pChatInput").value = "";
      status("Messaggio inviato sul canale P2P.");
    } catch (error) {
      status("Messaggio non inviato: " + formatError(error));
    }
  });

  $("p2pChatInput").addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      $("p2pSend").click();
    }
  });

  $("p2pCopyCode").addEventListener("click", async () => {
    try {
      $("p2pLocalCode").select();
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText($("p2pLocalCode").value);
      status("Codice copiato. Condividilo solo con il peer previsto.");
    } catch {
      status("Codice selezionato: usa Copia dal menu del browser.");
    }
  });

  $("p2pDisconnect").addEventListener("click", () => reset("Disconnesso. Identità e cronologia temporanee eliminate."));
  sync();
  status("P2P disattivato. Nessun dispositivo viene cercato o contattato.");
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => initEquaAIP2P());
  } else {
    initEquaAIP2P();
  }
}
