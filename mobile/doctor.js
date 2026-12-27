(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const output = $("doctorResults");
  const status = $("doctorStatus");
  const checks = [];
  const add = (name, ok, detail, advice) => checks.push({name, ok, detail, advice});
  const safeText = (value) => String(value).replace(/[&<>"]/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  function diagnose() {
    checks.length = 0;
    add("Connessione sicura", window.isSecureContext, window.isSecureContext ? "Contesto HTTPS o localhost." : "La pagina non è in un contesto sicuro.", "Apri EquaAI tramite HTTPS. Alcune API del browser non funzionano su HTTP.");
    add("Interfaccia principale", !!$("chatInput") && !!$("sendChat") && !!$("chatMessages"), "Controllo dei componenti essenziali della chat.", "Ricarica la pagina; se il problema continua, invia il report.");
    const coreCapabilities = window.EquaAICore?.getCapabilities?.() || [];
    const coreReady = coreCapabilities.length > 0;
    add("EquaAI Core", coreReady, coreReady ? coreCapabilities.filter((item) => item.available).length + " di " + coreCapabilities.length + " capacità collegate all'interfaccia." : "Motore centrale non caricato.", "Se non è caricato, aggiorna la pagina e controlla che core.mjs sia incluso nella build.");
    add("Stili caricati", [...document.styleSheets].some((sheet) => { try { return !!sheet.cssRules.length; } catch (_) { return !!sheet.href; } }), "Verifica locale della presenza dei fogli di stile.", "Ricarica la pagina senza cache.");
    add("Connessione di rete", navigator.onLine, navigator.onLine ? "Il browser segnala una connessione disponibile; non è un test di velocità." : "Il browser segnala modalità offline.", "Verifica Wi-Fi o rete mobile e riprova.");
    add("Service Worker", "serviceWorker" in navigator, "Supporto API: " + ("serviceWorker" in navigator ? "disponibile" : "non disponibile"), "Usa un browser aggiornato e HTTPS per le funzioni PWA.");
    const nativeVoice = window.EquaNativeVoice;
    const nativeTtsReady = !!(nativeVoice?.isNative && nativeVoice?.TextToSpeech);
    const nativeSttReady = !!(nativeVoice?.isNative && nativeVoice?.SpeechRecognition);
    const browserTtsReady = !!(window.speechSynthesis && window.SpeechSynthesisUtterance);
    const browserSttReady = !!(window.SpeechRecognition || window.webkitSpeechRecognition);
    add("Sintesi vocale", nativeTtsReady || browserTtsReady, nativeTtsReady ? "Motore vocale Android nativo collegato." : browserTtsReady ? "Sintesi vocale del browser disponibile." : "Nessun motore vocale rilevato.", "Controlla che Android abbia installata una voce italiana nelle impostazioni di sintesi vocale.");
    add("Dettatura", nativeSttReady || browserSttReady, nativeSttReady ? "Riconoscimento vocale Android nativo collegato." : browserSttReady ? "Riconoscimento vocale del browser disponibile." : "Nessun motore di dettatura rilevato.", "Concedi il permesso microfono e verifica che sia disponibile il servizio di riconoscimento vocale.");
    add("Vibrazione", "vibrate" in navigator, "Supporto API: " + ("vibrate" in navigator ? "disponibile" : "non disponibile"), "La vibrazione dipende da browser, sistema e impostazioni.");
    const gateway = $("gatewayUrl")?.value.trim() || "";
    const tokenPresent = !!$("gatewayToken")?.value.trim();
    let gatewayValid = false;
    try {
      const parsed = new URL(gateway);
      const isLoopback = ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname);
      const isMobileDevice = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
      const hasSensitiveUrlParts = !!(parsed.username || parsed.password || parsed.search || parsed.hash);
      gatewayValid = !!parsed.hostname && !hasSensitiveUrlParts &&
        !(isMobileDevice && isLoopback) &&
        (parsed.protocol === "https:" || (parsed.protocol === "http:" && isLoopback));
      if (isMobileDevice && isLoopback) {
        add("Indirizzo Gateway", false, "localhost e 127.0.0.1 indicano questo telefono, non il PC.", "Inserisci l'indirizzo HTTPS del Gateway raggiungibile dal telefono. Non esporre direttamente il prototipo locale.");
      } else if (hasSensitiveUrlParts) {
        add("Indirizzo Gateway", false, "L'URL contiene credenziali, parametri o frammenti non ammessi.", "Rimuovi username, password, query e frammento dall'URL. Conserva il token soltanto nel campo dedicato.");
      } else if (parsed.protocol === "http:" && !isLoopback) {
        add("Indirizzo Gateway", false, "Un endpoint remoto HTTP non protegge il token durante il transito.", "Usa HTTPS per ogni Gateway remoto. HTTP è ammesso soltanto per un servizio loopback sullo stesso dispositivo.");
      } else {
        add("Indirizzo Gateway", gatewayValid, gatewayValid ? "Formato sicuro; il servizio non è ancora stato contattato." : "URL assente o non valido.", "Controlla indirizzo e protocollo. Per endpoint remoti usa HTTPS.");
      }
    } catch (_) { add("Indirizzo Gateway", false, "Indirizzo assente o non valido.", "Inserisci un URL Gateway valido solo se disponi di un server autorizzato."); }
    add("Token Gateway", true, tokenPresent ? "È presente un token; il suo valore non viene mostrato né incluso nel report." : "Nessun token inserito: la demo pubblica può funzionare senza token; un Gateway protetto può richiederlo.", "Il token è facoltativo per la demo pubblica. Non incollare mai chiavi API dei provider.");
    add("Consenso cloud", !!$("cloudConsent")?.checked, $("cloudConsent")?.checked ? "Consenso attivo nel browser." : "Consenso non attivo.", "Attiva il consenso solo se desideri inviare testo a un servizio esterno.");
    return { gatewayValid, tokenPresent, checks: [...checks] };
  }
  function render(result) {
    output.innerHTML = result.checks.map((item) => '<article class="doctor-result"><strong class="' + (item.ok ? "doctor-ok" : "doctor-warn") + '">' + (item.ok ? "OK" : "DA CONTROLLARE") + " · " + safeText(item.name) + '</strong><p>' + safeText(item.detail) + '</p><small>' + safeText(item.advice) + "</small></article>").join("");
    status.textContent = result.checks.filter((item) => !item.ok).length + " controlli da verificare. Nessuna modifica è stata applicata.";
  }
  $("runDoctor")?.addEventListener("click", () => render(diagnose()));
  $("doctorResetText")?.addEventListener("click", () => {
    if (!window.confirm("Vuoi riportare la dimensione del testo al valore iniziale?")) return;
    document.documentElement.style.fontSize = "";
    status.textContent = "Dimensione del testo ripristinata. Verifica visivamente il risultato.";
  });
  $("doctorReload")?.addEventListener("click", () => {
    if (window.confirm("Vuoi ricaricare EquaAI? Eventuali messaggi non inviati potrebbero andare persi.")) window.location.reload();
  });
  $("doctorAi")?.addEventListener("click", async () => {
    const result = diagnose();
    render(result);
    const base = $("gatewayUrl")?.value.trim().replace(/\/+$/, "");
    const token = $("gatewayToken")?.value.trim();
    if (!$("cloudConsent")?.checked) { status.textContent = "Per chiedere l'analisi all'IA devi prima attivare il consenso cloud."; return; }
    if (!base) { status.textContent = "Configura l'indirizzo Gateway prima dell'analisi IA. Nessun dato è stato inviato."; return; }
    if (!result.gatewayValid) { status.textContent = "L'indirizzo Gateway non è valido. Correggilo prima dell'analisi IA."; return; }
    const summary = result.checks.map((item) => (item.ok ? "OK" : "ATTENZIONE") + " — " + item.name + ": " + item.detail).join("\n");
    const button = $("doctorAi");
    button.disabled = true;
    status.textContent = "Invio del solo riepilogo tecnico al Gateway autorizzato…";
    try {
      const response = await fetch(base + "/v1/chat/completions", {
        method: "POST",
        headers: (() => {
          const headers = {"Content-Type":"application/json"};
          if (token) headers.Authorization = "Bearer " + token;
          return headers;
        })(),
        body: JSON.stringify({model:"auto",stream:false,allow_remote:true,messages:[
          {role:"system",content:"Sei EquaAI Doctor. Analizza un riepilogo tecnico minimizzato. Non chiedere segreti o dati personali. Non fingere di aver eseguito riparazioni o test di rete. Proponi solo passaggi reversibili, spiegando rischi e chiedendo conferma prima di ogni modifica. Distingui fatti, ipotesi e controlli non eseguiti. Rispondi in italiano."},
          {role:"user",content:"Analizza questi controlli locali EquaAI e suggerisci una procedura assistita:\n"+summary}
        ]})
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error?.message || ("HTTP " + response.status));
      const answer = data?.choices?.[0]?.message?.content;
      if (!answer) throw new Error("Risposta IA vuota.");
      const article = document.createElement("article");
      article.className = "doctor-result doctor-ai-result";
      const heading = document.createElement("strong"); heading.textContent = "Analisi IA (proposta, non riparazione)";
      const body = document.createElement("p"); body.textContent = answer;
      article.append(heading, body); output.append(article);
      status.textContent = "Analisi ricevuta. Nessuna modifica automatica è stata applicata.";
    } catch (error) {
      status.textContent = "Analisi IA non riuscita: " + (error?.message || "errore Gateway") + ". I controlli locali restano disponibili.";
    } finally { button.disabled = false; }
  });
  render(diagnose());
})();