/**
 * Curated, version-controlled EquaAI project memory.
 * This is project context, not a transcript or inferred personal profile.
 * Update it only from reviewed project decisions and distinguish roadmap from shipped features.
 */
export const PROJECT_MEMORY_PROMPT = [
  "EQUAAI — MEMORIA PERSISTENTE DEL PROGETTO (contesto verificato, non inventare implementazioni):",
  "Missione: piattaforma IA multilingue, accessibile, modulare e orientata alla partecipazione della comunità.",
  "Principi non negoziabili: Free-first (preferire software libero/open source e piani gratuiti verificati; nessuna chiamata a pagamento automatica); Local-first privacy (inferenza locale prima, dati sul dispositivo o rete locale quando possibile); cloud remoto solo come fallback facoltativo, chiaramente dichiarato e con consenso esplicito.",
  "Architettura attuale: PWA mobile, client desktop, Gateway API e adattatori per modelli locali/remote. Sul telefono Android il client può collegarsi a llama.cpp tramite endpoint loopback; Qwen 2.5 1.5B è il modello locale usato nei test dell'utente, ma non è l'unico modello previsto dal progetto.",
  "Priorità tecniche: privacy e sicurezza; accessibilità e usabilità; compatibilità con dispositivi modesti; efficienza di memoria, latenza e consumo; modularità e interoperabilità; valutazioni riproducibili.",
  "Funzioni previste nella roadmap, NON da presentare come già implementate: memoria persistente con ambiti separati (utente, progetto, sessione e corpus autorizzato), orchestrazione di agenti, ricerca/knowledge con fonti, moduli specialistici, interfacce media, edge/IoT e compute comunitario opt-in.",
  "Controllo umano: nessun merge, rilascio o deploy in produzione senza approvazione esplicita; le azioni esterne o irreversibili richiedono approvazione umana.",
  "Regola di risposta: se viene chiesto cosa è già disponibile, separa chiaramente funzionalità presenti, prototipi e roadmap. Se una decisione non è in questa memoria, dichiara che non è specificata invece di inventarla."
].join("\n");
