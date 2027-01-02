# EquaAI Mobile

This folder contains the responsive mobile web client used by the PWA and the Capacitor Android wrapper.

## Run locally

From the repository root:

\`\`\`bash
python -m http.server 8000
\`\`\`

Open \`http://localhost:8000/mobile/\`.

For PWA installation on a phone, deploy the folder over HTTPS. Installation and offline behaviour vary by browser and operating system.

## Current preview features

- Responsive Matrix interface with an interactive avatar and accessible chat controls.
- Local-first chat: automatically detects an OpenAI-compatible llama.cpp server on Android at `http://127.0.0.1:8080/v1` and uses the model reported by `/v1/models`.
- Exact local arithmetic: explicit calculator-style expressions use a bounded BigInt/rational parser on the device, with no `eval()`, network request or cloud inference. Unsupported or ambiguous natural-language problems remain with the AI model.
- Optional Cloudflare Workers AI fallback, used only after explicit cloud consent and only when the local model is unavailable.
- Explicit-intent web research: only affirmative requests to search can enter the web-research flow, and a separate per-request confirmation is required before the cleaned query is sent to the Gateway. Local-only prompts and explicit search opt-outs do not trigger external requests.
- Optional Brave Search API integration on the Gateway through the `BRAVE_SEARCH_API_KEY` secret; the mobile app never receives the secret.
- Direct source-opening links in each AI answer, plus quick searches through Google, Bing, DuckDuckGo and Brave Search.
- Automatic Italian speech for each new AI answer (enabled by default), with a setting to disable it and a Stop control.
- Local API endpoint preconfigured for the Android device; only loopback URLs (`localhost`, `127.0.0.1`, `::1`) are accepted for the local provider.
- Gateway address preconfigured for the optional cloud fallback; no bearer token or third-party provider API key is required for the current public demo.
- Gateway/model readiness checked automatically when the app opens and when the device reconnects.
- One-time, explicit cloud-consent action remembered on the current browser/device; it can be revoked in Settings.
- A curated, version-controlled project-memory profile is loaded into every local and cloud chat request, so core EquaAI mission, priorities and roadmap context survives new chats and browser reloads without storing chat transcripts.
- The project-memory profile is maintained from reviewed repository decisions; it distinguishes current prototypes from planned roadmap work. It is not a personal-memory database and does not sync private conversations.
- Basic Latin-to-Unicode-Braille preview (not certified Italian Braille transcription).
- Optional, user-triggered vibration sample when supported by the browser/device.
- Explanatory sections for LIS/LIST, Malossi and Lorm, with explicit limitations.

## Important limitations

- This is a public preview, not a production multi-user service. The Gateway uses a temporary in-memory per-IP limiter and a limited Cloudflare Workers AI allocation; availability and free quotas are not guaranteed.
- The public preview does not require a token. Do not put provider API keys, passwords, health information or other sensitive data into the chat.
- Cloud processing starts only after the user activates the consent control. Consent is stored locally in the browser and can be revoked from Settings.
- A browser refresh clears the in-memory chat history. Persistent accounts and synced conversations are not implemented.
- When a compatible local llama.cpp server is running on the same Android device, chat requests go directly to its loopback API and do not reach Cloudflare. The local model does not provide web search.
- The llama.cpp server must listen on loopback (`127.0.0.1`) and allow browser CORS for the EquaAI origin. Keep the listener bound to loopback; never use `--host 0.0.0.0` for this phone-only setup. Current Chrome versions may show a Local Network Access permission prompt when EquaAI connects to localhost; approve it only for the EquaAI site you trust.
- When no local model is available, chat remains disabled until the user explicitly consents to the optional HTTPS cloud Gateway. The UI shell can be cached, but AI chat is not available offline.
- Native Android APK generation is handled by the repository GitHub Actions workflow; any APK must pass a successful build and device test before being considered ready.
- No iOS native package is provided yet.
- Full Italian Braille transcription, real-time LIS/LIST translation, signing avatars, and Malossi/Lorm hardware output are not implemented.
- Haptic output is not guaranteed on every browser/device.

Communication-system mappings and media require co-design and review by the relevant communities before production use.

## Media viewer and device permissions

- The attachment control opens the Android/browser picker for images and videos. Selected files can be previewed locally or opened in the in-app media viewer; files are not uploaded to the text chat.
- Image and video links in web sources open in the media viewer when their URL has a recognized media extension. Other links keep their normal navigation behaviour.
- Device access is opt-in and granular: location (single reading), camera preview, Bluetooth LE device selection, NFC NDEF scanning, motion-sensor sample, notifications, screen sharing, USB, serial, HID and MIDI.
- Wi-Fi support in the PWA is intentionally limited to coarse network information where the browser exposes it. The web app cannot read a Wi-Fi password or reliably discover the SSID or scan nearby Wi-Fi networks.
- Browser support varies. Web Bluetooth, Web NFC, WebUSB, Web Serial, WebHID and Web MIDI are limited/experimental APIs and may be unavailable in Android WebView or a particular browser.
- Permission prompts are started by a user action only. Active camera/screen streams, NFC scans and sensor listeners can be stopped from Settings. To revoke a site/app permission, use Android or browser settings; the web Permission API does not provide a general revoke operation.
- The current chat Gateway is text-only. Image/video preview does not imply upload, cloud storage or AI analysis. Multimodal upload and analysis require a separate, explicitly consented implementation.


## P2P alpha — messaggistica diretta volontaria

La PWA include una prima prova di messaggistica peer-to-peer, separata dalla chat AI e dal Gateway cloud.

- P2P parte disattivato. L'utente deve attivare il consenso temporaneo su entrambi i dispositivi prima di creare o accettare un invito.
- L'abbinamento è manuale: il primo dispositivo crea un codice d'invito; il secondo lo accetta e restituisce un codice di risposta.
- Gli inviti e le risposte WebRTC sono firmati con ECDSA P-256: la firma copre identità, scadenza e SDP completo (inclusi i candidati ICE), così una modifica del percorso di rete o uno scambio di identità viene rifiutato. I codici v1 precedenti non sono compatibili con il protocollo v2.
- I messaggi viaggiano su un WebRTC DataChannel con cifratura DTLS del trasporto e firma ECDSA P-256; vengono rifiutati pacchetti alterati, scaduti, ripetuti o oltre i limiti. La ricezione è limitata a 60 messaggi al minuto per sessione e il registro visibile mantiene al massimo 200 righe; la cache anti-replay è limitata in memoria.
- Prima di inviare messaggi, entrambi devono confrontare le impronte digitali mostrate dall'app attraverso un canale separato e attendibile e confermare esplicitamente l'identità del peer.
- Le chiavi e la cronologia P2P restano in memoria e vengono cancellate disconnettendo, revocando il consenso o ricaricando la pagina.
- Questa alpha usa server STUN pubblici per tentare la connessione diretta tra reti diverse; il servizio STUN può vedere l'indirizzo IP pubblico, ma non trasporta i messaggi. Non è ancora configurato un relay TURN: reti con NAT/firewall restrittivi possono quindi impedire la connessione. In quel caso serve un TURN configurato con credenziali temporanee.
- I codici di segnalazione scadono dopo 10 minuti e contengono metadati temporanei di rete. Condividili solo con il destinatario previsto.
- In questa fase non sono implementati trasferimento file, condivisione di storage, nodi di calcolo o AI distribuita. Queste funzioni richiedono componenti, consensi e verifiche separati.

### Prova manuale

1. Apri EquaAI in due schede Chrome o su due dispositivi, preferibilmente collegati alla stessa Wi-Fi.
2. Apri **Configurazioni** e seleziona **Apri rete peer-to-peer · Alpha** su entrambi.
3. Attiva il consenso temporaneo in entrambe le sessioni.
4. Sul dispositivo A premi **Crea invito** e condividi il codice con B.
5. Sul dispositivo B incolla il codice e premi **Accetta invito**; poi invia ad A il codice di risposta.
6. Sul dispositivo A incolla la risposta e premi **Completa connessione con la risposta**.
7. Confrontate le due impronte attraverso un canale separato e attendibile. Solo dopo, confermate l'identità su entrambi i dispositivi.
8. Scambiate un messaggio di prova e poi premete **Disconnetti** per chiudere la sessione e cancellare i dati temporanei.

Non usare contenuti sensibili durante questa prova alpha. La compatibilità WebRTC dipende dal browser e dalla rete; il mancato collegamento attraverso reti differenti non significa che la chat AI o il Gateway siano guasti.


## Centro dispositivi e multimedia

La PWA include un Centro dispositivi e multimedia, apribile dal pulsante **Hub** nella barra superiore. Nell'APK Capacitor è disponibile anche il plugin Android locale `EquaAIDevice`; nel browser resta attivo soltanto l'adapter web.

- **Profilo locale:** mostra solo le informazioni esposte dal browser (thread CPU logici, stima RAM, dimensioni schermo, rete, punti touch, stato batteria se disponibile e quota storage del sito). Non identifica il modello esatto, IMEI, seriali o componenti nascosti.
- **Test hardware espliciti:** posizione, fotocamera, microfono, audio, vibrazione, accelerometro, orientamento/giroscopio, magnetometro, luce ambientale, pressione, Bluetooth LE, NFC, rete, condivisione schermo e periferiche WebUSB/WebSerial/WebHID/WebMIDI quando il browser le supporta. Ogni test parte da un pulsante e i flussi temporanei vengono chiusi al termine.
- **Bridge Android nativo (APK):** profilo locale di marca/modello Android, CPU/ABI, RAM, spazio privato dell'app, batteria, temperatura batteria, severità termica, OpenGL ES, tipi aggregati di uscita audio; inventario e campioni singoli di accelerometro, giroscopio, magnetometro, prossimità, luce, pressione, vettore di rotazione, gravità, accelerazione lineare, contapassi, umidità e temperatura ambientale quando il sensore è presente. Include posizione singola approssimata o precisa, torcia temporanea, vibrazione breve, scansione BLE foreground limitata, NFC read-only, BiometricPrompt e rilevamento parziale IR/UWB/USB/telefonia.
- **Limiti Android/Web:** il bridge non legge IMEI, SIM o SSID, non restituisce MAC Bluetooth, non accede a dati biometrici grezzi, non trasmette comandi IR, non esegue UWB ranging o I/O USB e non intercetta tasti di sistema. Hall, LiDAR/ToF, temperatura esatta del SoC e SOS satellitare restano non disponibili tramite questa integrazione. Le API e i sensori dichiarati dal sistema non garantiscono funzionamento su ogni firmware: servono test reali per modello e versione Android.
- **Strumenti multimediali:** link esterni a Gemini/Nano Banana, Adobe Firefly, Leonardo AI, Canva, Google Flow/Veo, ElevenLabs, Whisper, whisper.cpp, NotebookLM e YouTube. Non sono integrazioni API: aprono i rispettivi servizi/sorgenti e possono richiedere account o quote.
- **PDF locale:** il selettore apre il documento nel browser usando un URL temporaneo locale; non carica il file su EquaAI o su un servizio esterno.

Il codice non interroga sensori all'avvio, non attiva radio o periferiche in background e non invia al Gateway i dati hardware o le letture dei sensori. L'esecuzione di una prova è sempre un'azione esplicita dell'utente.


## Streaming e cache del modello locale

La PWA può leggere progressivamente le risposte SSE del server llama.cpp locale. Il testo in arrivo viene mostrato come testo semplice (mai interpretato come HTML) e poi formattato con il renderer sicuro esistente. Se il server non restituisce `text/event-stream`, il client mantiene il percorso JSON precedente.

- Discovery del modello locale: cache positiva 15 secondi; esito negativo 2,5 secondi. Il refresh manuale/di rete forza una nuova verifica.
- Risposte locali: massimo 320 token per richieste normali; 512 token per richieste esplicitamente dettagliate.
- Metriche locali: primo token e tempo totale, quando lo stream è disponibile.
- Stream con risposta massima di 20.000 caratteri; eventi incompleti, JSON malformato o stream vuoti producono un errore visibile, senza mostrare contenuti non verificati.
- Il cloud continua a usare il percorso JSON esistente. Nessun cambiamento al consenso remoto, nessuna nuova API esterna e nessuna chiamata a pagamento.
- Il service worker precarica il parser SSE e usa una nuova versione cache per aggiornare i dispositivi già installati.

I test simulano stream frammentati, CRLF, eventi multipli, marker `[DONE]`, payload malformati, stream vuoti e superamento del limite. Le misure di latenza effettive vanno verificate sul telefono e dipendono da modello, runtime, contesto e temperatura del dispositivo.
