# EquaAI Universal AI Gateway

## Decisione approvata dalla comunità fondatrice

- **Selezione provider:** automatica.
- **Credenziali:** pool di chiavi comunitarie, custodite esclusivamente lato server.
- **Policy:** free-first e free-only per il router automatico. Nessun fallback a servizi a pagamento senza una decisione esplicita e un consenso separato.
- **Local-first:** il gateway cloud è facoltativo; l'inferenza locale resta disponibile e non invia prompt all'esterno.

## Architettura

```
Windows / Android PWA / APK
        | HTTPS + token utente a breve durata
        v
EquaAI API Gateway
  - autenticazione e quote per utente
  - consenso cloud e informativa provider
  - router automatico free-only
  - rate limit e protezione abusi
  - contatore utilizzi senza salvare i prompt
        |
        +--> Provider adapter: Gemini
        +--> Provider adapter: Groq
        +--> Provider adapter: OpenRouter
        +--> Provider adapter: Cloudflare Workers AI
        |
        +--> fallback locale: Ollama (solo rete privata/configurata)
```

Il gateway è un punto di accesso comune, non un modello AI. Gli adattatori traducono la richiesta EquaAI nel protocollo del provider. I provider e i modelli attivi sono configurati lato server; non sono fissati nell'app.

## Regole del router

1. L'app propone prima il percorso locale quando disponibile e compatibile con la richiesta.
2. Il percorso cloud richiede consenso esplicito, visibile prima dell'invio.
3. Il router considera soltanto provider abilitati dall'amministratore e modelli con stato gratuito verificato.
4. Per ogni modello gratuito si registrano data di verifica, condizioni, limiti, regione e informativa privacy.
5. Il router sceglie automaticamente tra i candidati idonei in base a disponibilità, capacità richieste, latenza osservata e quota residua.
6. In caso di errore o limite, prova un altro candidato **solo se ancora gratuito e idoneo**.
7. Se non resta alcuna opzione gratuita, restituisce un errore chiaro. Non effettua upgrade silenziosi.
8. Le quote dei provider cambiano: nessuna promessa di disponibilità o uso illimitato.

## Pool comunitario: modello operativo

Le chiavi Gemini/Groq/OpenRouter/Cloudflare sono segreti del server e non devono mai comparire in Git, PWA, APK, log, issue o risposte API. Un amministratore autorizzato le configura tramite secret manager o variabili d'ambiente protette.

Prima di aprire il servizio al pubblico servono:
- autenticazione individuale (account o token breve), revoca e protezione da abuso;
- quote per account e limiti globali per provider;
- circuit breaker e tetto massimo di spesa pari a zero per il router free-only;
- dashboard pubblica aggregata: richieste, quote consumate, provider e donazioni, senza prompt o dati personali;
- procedura per rotazione/revoca chiavi e gestione incidenti;
- verifica periodica delle condizioni e delle policy privacy di ciascun provider;
- governance multi-persona per modifiche a provider, budget e segreti.

**Non distribuire una chiave condivisa nell'app.** Un'app pubblica non può custodire un segreto comune: chiunque potrebbe estrarlo e consumare la quota di tutti.

## Privacy e consenso

Prima di una richiesta cloud, l'interfaccia deve dichiarare che testo/allegati selezionati lasceranno il dispositivo, indicare il provider effettivo e collegare la relativa informativa. Non inviare dati sensibili per impostazione predefinita. Il gateway non deve registrare prompt, risposte, header Authorization o chiavi; conservare solo metadati minimi di utilizzo e sicurezza con retention limitata.

Le condizioni dei provider non sono equivalenti: alcuni piani gratuiti possono prevedere uso dei contenuti per migliorare i servizi. Il router deve escludere provider non compatibili con la preferenza privacy selezionata.

## API pubblica prevista

- `GET /health`: stato tecnico, senza dettagli segreti.
- `GET /v1/providers`: provider/modelli attivi, classe tariffaria, capacità, privacy e ultima verifica.
- `POST /v1/chat/completions`: schema compatibile Chat Completions, con selezione automatica lato server.
- `GET /v1/usage`: quota dell'utente autenticato.

L'endpoint di sviluppo incluso in `gateway/server.py` è un prototipo locale, non un servizio pubblico pronto per la produzione. Non implementa ancora identità utenti, quote persistenti, dashboard, secret manager o verifica dinamica delle condizioni gratuite.

## Fasi d'implementazione

### Fase 1 — base sicura (questo commit)
- Specifica architetturale.
- Gateway locale di sviluppo, compatibile con provider OpenAI-style.
- Segreti solo da variabili d'ambiente; accesso locale e token client obbligatorio.
- Registro provider esplicito e allowlist free-only; nessun provider configurato di default.

### Fase 2 — integrazione client
- Adapter desktop e PWA verso un unico endpoint EquaAI.
- Avviso/consenso cloud e indicatore del provider selezionato.
- Gestione errori, timeout, annullamento e fallback.

### Fase 3 — servizio comunitario
- Backend deployato dietro HTTPS, autenticazione utenti, quote persistenti e rate limit distribuiti.
- Secret manager, monitoraggio aggregato e audit comunitario.
- Revisione sicurezza/privacy prima dell'apertura pubblica.

### Fase 4 — provider e APK
- Adapter Gemini nativo e convalida dei formati multimodali.
- Test reali di fallback e quota.
- Confezionamento APK dopo stabilizzazione della PWA.
