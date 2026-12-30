# EquaAI — Audit tecnico complessivo e stato progetto

**Data:** 30 dicembre 2026  
**Base verificata:** `main` · `5a4c2b90dde6a6c73a651b0e1655bbc6de6cf02c`  
**Branch delle correzioni:** `fix/audit-remote-consent-gate`  
**Stato delle correzioni:** preparate su branch; revisione e CI del branch richieste prima dell'integrazione.

> Le percentuali sono stime qualitative per area, non misure automatiche del codice né certificazioni di qualità o sicurezza.

## Sintesi esecutiva

EquaAI è un prototipo multi-piattaforma con una PWA mobile utilizzabile, una demo pubblica Cloudflare Workers AI, un client desktop Python/Tkinter, due Gateway di sviluppo e una prima alpha P2P. Non è ancora un servizio di produzione multiutente né un comunicatore accessibile completo.

**Stima di implementazione del prototipo: 66–68%.**  
**Stima di preparazione alla produzione: circa 35%.**

La differenza è importante: molte funzioni di base esistono e i test CI principali sono verdi, ma mancano ancora test fisici su dispositivi, TURN, identità/quote multiutente, hardening operativo, audit di accessibilità e release native.

## Perimetro dell'audit

È stato esaminato l'albero del repository (136 percorsi al commit base), con lettura mirata dei componenti eseguibili e dei relativi test/workflow: PWA e service worker, client desktop, P2P e trasferimento file, Cloudflare Worker e lettore web, privacy guard, Project Manager, FastAPI Gateway, Gateway standard-library, workflow CI e documentazione di progetto/QA.

Questo è un audit statico e basato su test automatici; non equivale a una revisione riga per riga di ogni asset, a un penetration test indipendente o a una prova su tutte le piattaforme.

## Scorecard

| Area | Stima | Stato e principale lavoro residuo |
|---|---:|---|
| PWA mobile: chat, UI e fonti | **80%** | Chat pubblica, consenso cloud, fonti, comandi locali, service worker e layout responsive. Restano test su browser/dispositivi e verifica continua del deploy. |
| Cloudflare Gateway e web research | **72%** | API demo, Workers AI, ricerca, lettura web limitata, controlli input e smoke test live. Mancano identità, quote persistenti, difese distribuite e hardening pre-produzione. |
| Client desktop Windows | **58%** | Client Tkinter e routing locale/remoto. Corretto il problema di invii concorrenti; restano packaging, gestione errori/streaming e prove su Windows reale. |
| Gateway FastAPI local-first | **60%** | Ollama locale, adapter OpenAI-compatible e test router. Corretto il bypass di consenso per provider remoto esplicito; restano contratto API unificato, auth e limiti operativi. |
| P2P messaging alpha | **65%** | Protocollo v2, STUN, signaling firmato, controlli anti-replay, rate limit e log transitorio limitato. Mancano TURN e test reali su due Android/reti diverse. |
| Device capabilities e media | **45%** | Rilevamento capability e richieste di permesso granulari; anteprima media locale. Supporto browser variabile e nessuna analisi multimodale cloud. |
| Accessibilità comunicativa | **25%** | Anteprima Braille base, vibrazione e sezioni informative. LIS/LIST, Malossi e Lorm non sono traduttori/output hardware implementati; serve co-progettazione e validazione delle comunità interessate. |
| Android/iOS nativi | **20%** | Capacitor e workflow manuale per APK debug. Non c'è release Android firmata e verificata sul dispositivo né app iOS nativa. |
| Agentic Platform | **10%** | Architettura e piano di implementazione. Agent Core, memoria persistente, orchestrazione e workflow agentici non sono runtime consegnati. |
| Sicurezza e operatività di produzione | **35%** | Politiche e protezioni di base presenti; mancano autenticazione multiutente, rate limiting distribuito, osservabilità/incident response, gestione quote e verifica di sicurezza indipendente. |

## Difetti trovati e correzioni preparate

Le seguenti modifiche sono state fatte sul branch dedicato; non sono ancora da considerare integrate in `main`.

### 1. Consenso per il routing remoto esplicito — corretto

Nel FastAPI Gateway, `provider="remote"` poteva raggiungere l'adapter remoto quando il provider risultava globalmente eleggibile anche se `allow_remote_for_request` era falso. Il controllo precedente copriva il fallback automatico, ma non il ramo remoto esplicito.

**Correzione:** ogni richiesta esplicitamente remota ora richiede il consenso per quella specifica richiesta. Aggiunto un test che dimostra sia il rifiuto senza consenso sia l'invio con consenso.

### 2. Ricerca pubblica diretta e dati sensibili — corretto

La chat controllava email, telefoni, identificativi etichettati e credenziali prima di inoltrare una ricerca; l'endpoint pubblico diretto `POST /v1/search` non applicava lo stesso filtro.

**Correzione:** il percorso diretto rifiuta tali query prima di contattare DuckDuckGo, Bing o Brave. Aggiunti test che verificano l'assenza di chiamate esterne per email, telefono, identificativo e chiave API.

Il controllo è basato su pattern: non riconosce ogni possibile dato personale e non è una garanzia generale di anonimizzazione.

### 3. Invii concorrenti nel client desktop — corretto

Il client Tkinter poteva avviare più thread di richiesta contemporaneamente, con rischio di risposte fuori ordine e aggiornamenti concorrenti della cronologia. Un errore seguito da un nuovo invio poteva inoltre duplicare il turno fallito nel contesto.

**Correzione:** il compositore viene bloccato durante una richiesta; il risultato viene applicato sul thread UI e il turno fallito viene rimosso dal contesto prima di ripristinare il testo per un eventuale nuovo tentativo. Anche le eccezioni inattese del worker vengono ora catturate e la UI viene sbloccata, evitando che il compositore resti disabilitato dopo un errore non previsto.

### 4. Memoria transitoria della chat P2P — corretto

Il log della chat e il registro anti-replay potevano crescere senza limiti durante una sessione lunga o in caso di peer rumoroso.

**Correzione:** massimo 60 messaggi in ingresso al minuto per sessione, log visuale limitato a 200 righe e cache anti-replay limitata. Il rate window viene azzerato alla disconnessione.

### 5. Aggiornamento degli asset PWA — corretto

Le modifiche ai moduli mobile senza variazione del nome cache del service worker potevano lasciare dispositivi già installati sul vecchio app shell.

**Correzione:** cache service worker incrementata da `equai-mobile-v18` a `equai-mobile-v19`, così la nuova installazione ricarica gli asset dichiarati.

### 6. Documentazione non allineata — corretta

Aggiornati README principale, piano QA e README Cloudflare:
- distinzione tra PWA Cloudflare pubblica, FastAPI local-first e Gateway standard-library loopback;
- stato reale della PWA e delle funzionalità P2P;
- trigger CI effettivi su `main`;
- limite reale di due pagine web lette per ricerca, non tre.

## Evidenze CI sulla PR #114

Sul commit più recente del branch `6a1775b3200d31f2a45dbcf9c56ae71d9b5baa6d`, che include anche la correzione della documentazione per il kit tester, tutti i workflow GitHub Actions della PR sono terminati con successo:

| Workflow | Run | Esito |
|---|---:|---|
| EquaAI quality checks | #297 | **Success** |
| Gateway tests | #29 | **Success** |
| Cloudflare Worker tests | #129 | **Success** |
| EquaAI live web smoke checks | #88 | **Success** |

Evidenze dai log:
- 24 test Python standard-library superati;
- 6 test backend FastAPI superati;
- 24 test mobile/core superati;
- 9 test P2P superati e 5 test del nucleo di trasferimento file superati (14 test combinati);
- 64 test Cloudflare Worker superati, incluso il nuovo test che impedisce l'inoltro di query sensibili da `POST /v1/search`;
- compilazione Python, controlli sintassi JavaScript, build web e verifica degli asset completati;
- smoke suite pubblica in sola lettura su Gateway, Pages, asset e CORS superata senza consumare Neurons AI.

Questi esiti dimostrano il superamento degli scenari automatizzati presenti. Non dimostrano collegamento P2P reale, corretto funzionamento su ogni telefono, sicurezza indipendente o conformità di accessibilità.

## Rischi e limiti che restano aperti

1. **Cloudflare demo pubblica:** l'endpoint chat non richiede token personale; il limiter è in memoria per istanza/isolate e non offre quote affidabili per utente. Prima di un lancio più ampio servono controlli Cloudflare distribuiti/WAF, quote persistenti e una strategia di autenticazione.
2. **Web reader / SSRF:** il reader blocca IP letterali, host locali e redirect verso destinazioni non ammesse. Va ancora verificata la protezione rispetto a risoluzioni DNS/rebinding e a host pubblici che possano risolvere verso indirizzi privati.
3. **Privacy:** i pattern identificano solo alcune forme di email, telefono, ID e credenziali; non garantiscono anonimizzazione completa né sostituiscono autorizzazioni e revisione.
4. **P2P:** STUN non è un relay; reti con NAT/firewall restrittivi possono richiedere TURN. I codici di signaling espongono metadati ICE e potenzialmente indirizzi IP, da condividere solo col peer previsto.
5. **Gateway multipli:** Cloudflare Worker, FastAPI e server standard-library sono implementazioni separate; i contratti e le politiche non sono ancora consolidati in un unico servizio canonico.
6. **Accessibilità:** la presenza di controlli e anteprime non certifica conformità né sostituisce test con persone e tecnologie assistive reali.
7. **Native release:** il workflow APK è manuale e produce una build debug; non rappresenta una release firmata, pubblicata o validata.

## Priorità operative

### P0 — chiudere l'audit e verificare le correzioni
- [ ] Eseguire CI del branch e risolvere eventuali regressioni.
- [ ] Revisionare la PR e integrare solo dopo esito positivo e approvazione.
- [ ] Verificare che GitHub Pages serva il nuovo service worker v19 dopo il deploy.

### P1 — P2P sul campo
- [ ] Configurare TURN con credenziali temporanee generate lato server.
- [ ] Testare due Android sulla stessa Wi-Fi.
- [ ] Ripetere su reti differenti (Wi-Fi ↔ rete mobile), verificando fallimenti, riconnessione, revoca e cancellazione dati.

### P1 — sicurezza della demo pubblica
- [ ] Configurare rate limiting Cloudflare/WAF e quote persistenti.
- [ ] Definire autenticazione opzionale/identità prima di multiutente e memoria persistente.
- [ ] Testare DNS rebinding/risoluzioni private del web reader con una review mirata SSRF.
- [ ] Ampliare la suite avversariale privacy senza inviare dati reali.

### P2 — piattaforme, accessibilità e prodotto
- [ ] Installare e testare una APK debug su Android reale; solo dopo progettare firma e release.
- [ ] Testare PWA su Chrome Android, Safari iOS, desktop Windows/macOS/Linux.
- [ ] Valutare keyboard-only, TalkBack/VoiceOver, zoom, contrasto e reduced motion.
- [ ] Co-progettare e validare Braille italiano, LIS/LIST, Malossi e Lorm prima di dichiarare funzioni complete.
- [ ] Integrare trasferimento file P2P nell'interfaccia solo con consenso, limiti e scansione/gestione sicura dei file.
- [ ] Consolidare i contratti dei Gateway e implementare i pacchetti Agentic Platform solo dopo identity, policy, audit e approvazioni umane.

## Link operativi

- Repository: https://github.com/Ubiond1988/equai
- Branch audit: https://github.com/Ubiond1988/equai/tree/fix/audit-remote-consent-gate
- Pull request draft #114: https://github.com/Ubiond1988/equai/pull/114
- PWA: https://ubiond1988.github.io/equai/preview/mobile/index.html
- Gateway health: https://equai-mobile-gateway.ubiond1988.workers.dev/health
- Gateway models: https://equai-mobile-gateway.ubiond1988.workers.dev/v1/models
- GitHub Actions: https://github.com/Ubiond1988/equai/actions

## Regola di rilascio

Nessuna modifica viene integrata in `main` o distribuita in produzione senza revisione, test richiesti e approvazione esplicita. Un test CI verde dimostra solo il superamento degli scenari automatizzati presenti.
