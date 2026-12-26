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
    add("Stili caricati", [...document.styleSheets].some((sheet) => { try { return !!sheet.cssRules.length; } catch (_) { return !!sheet.href; } }), "Verifica locale della presenza dei fogli di stile.", "Ricarica la pagina senza cache.");
    add("Connessione di rete", navigator.onLine, navigator.onLine ? "Il browser segnala una connessione disponibile; non è un test di velocità." : "Il browser segnala modalità offline.", "Verifica Wi-Fi o rete mobile e riprova.");
    add("Service Worker", "serviceWorker" in navigator, "Supporto API: " + ("serviceWorker" in navigator ? "disponibile" : "non disponibile"), "Usa un browser aggiornato e HTTPS per le funzioni PWA.");
    add("Sintesi vocale", !!(window.speechSynthesis && window.SpeechSynthesisUtterance), "Supporto API: " + (window.speechSynthesis ? "disponibile" : "non disponibile"), "Usa la lettura schermo del dispositivo se la sintesi non è disponibile.");
    add("Dettatura", !!(window.SpeechRecognition || window.webkitSpeechRecognition), "Supporto API: " + ((window.SpeechRecognition || window.webkitSpeechRecognition) ? "disponibile" : "non disponibile"), "La dettatura è facoltativa; puoi sempre scrivere il messaggio.");
    add("Vibrazione", "vibrate" in navigator, "Supporto API: " + ("vibrate" in navigator ? "disponibile" : "non disponibile"), "La vibrazione dipende da browser, sistema e impostazioni.");
    const isMobileDevice = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || "");
    const validateEndpoint = (value) => {
      if (!value) return { valid: false, reason: "not-configured", loopback: false };
      try {
        const parsed = new URL(value);
        const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname.toLowerCase());
        const sensitive = !!(parsed.username || parsed.password || parsed.search || parsed.hash);
        const protocolSafe = parsed.protocol === "https:" ||
          (parsed.protocol === "http:" && loopback && !isMobileDevice);
        return {
          valid: !!parsed.hostname && !sensitive && protocolSafe && !(isMobileDevice && loopback),
          reason: sensitive ? "sensitive-url" : (isMobileDevice && loopback ? "mobile-loopback" :
            (parsed.protocol === "http:" && !loopback ? "remote-http" : "invalid")),
          loopback
        };
      } catch (_) {
        return { valid: false, reason: "invalid", loopback: false };
      }
    };
    const gateway = $("gatewayUrl")?.value.trim() || "";
    const tokenPresent = !!$("gatewayToken")?.value.trim();
    const gatewayCheck = validateEndpoint(gateway);
    const gatewayValid = gatewayCheck.valid;
    if (gatewayCheck.reason === "not-configured") {
      add("Indirizzo Gateway", false, "Gateway non configurato.", "Inserisci l'indirizzo HTTPS del Gateway soltanto quando è disponibile e protetto.");
    } else if (gatewayCheck.reason === "mobile-loopback") {
      add("Indirizzo Gateway", false, "localhost e 127.0.0.1 indicano questo telefono, non il PC.", "Su POCO usa l'indirizzo HTTPS privato del Gateway raggiungibile dal telefono.");
    } else if (gatewayCheck.reason === "sensitive-url") {
      add("Indirizzo Gateway", false, "L'URL contiene credenziali, parametri o frammenti non ammessi.", "Rimuovi username, password, query e frammento. Il token va inserito soltanto nel campo dedicato.");
    } else if (gatewayCheck.reason === "remote-http") {
      add("Indirizzo Gateway", false, "Un Gateway remoto HTTP non protegge il token durante il transito.", "Usa HTTPS per ogni endpoint remoto.");
    } else {
      add("Indirizzo Gateway", gatewayValid, gatewayValid ? "Formato HTTPS valido; il servizio non è ancora stato contattato." : "Indirizzo assente o non valido.", "Usa HTTPS per i servizi remoti. HTTP loopback è ammesso soltanto sul PC.");
    }
    const ollama = $("ollamaUrl")?.value.trim() || "";
    const ollamaCheck = ollama ? validateEndpoint(ollama) : null;
    if (!ollama) {
      add("Ollama locale", true, "Endpoint locale non configurato; il controllo non è applicabile.", "Configura Ollama soltanto quando il servizio è raggiungibile in modo sicuro.");
    } else {
      add("Ollama locale", ollamaCheck.valid,
        ollamaCheck.valid ? "Formato endpoint sicuro; il modello non è ancora stato contattato." :
          "Endpoint non sicuro o non raggiungibile da questo dispositivo.",
        isMobileDevice ? "Su POCO, localhost indica il telefono. Per un PC usa un endpoint HTTPS privato; non esporre la porta 11434." :
          "Usa HTTP soltanto su localhost del PC oppure HTTPS su una rete privata.");
    }
    add("Token Gateway", tokenPresent, tokenPresent ? "È presente un token; il suo valore non viene mostrato né incluso nel report." : "Token non configurato.", "Non incollare mai chiavi API dei provider nell'app. Usa solo il token Gateway.");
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
    if (!base || !token) { status.textContent = "Configura Gateway e token prima dell'analisi IA. Nessun dato è stato inviato."; return; }
    if (!result.gatewayValid) { status.textContent = "L'indirizzo Gateway non è valido. Correggilo prima dell'analisi IA."; return; }
    const summary = result.checks.map((item) => (item.ok ? "OK" : "ATTENZIONE") + " — " + item.name + ": " + item.detail).join("\n");
    const button = $("doctorAi");
    button.disabled = true;
    status.textContent = "Invio del solo riepilogo tecnico al Gateway autorizzato…";
    try {
      const response = await fetch(base + "/v1/chat/completions", {
        method: "POST",
        headers: {"Content-Type":"application/json","Authorization":"Bearer " + token},
        body: JSON.stringify({model:"auto",stream:false,messages:[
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