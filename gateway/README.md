# EquaAI Gateway — prototipo locale

Questo è un gateway di sviluppo, non un servizio pubblico pronto per la produzione. Accetta richieste Chat Completions e le inoltra a provider OpenAI-compatible configurati dall'amministratore.

## Avvio Windows / PowerShell

Dalla cartella principale del repository:

```powershell
$env:EQUAAI_GATEWAY_TOKEN = "inserisci-un-token-lungo-e-casuale"
$env:EQUAAI_PROVIDERS = '[{"id":"groq","base_url":"https://api.groq.com/openai/v1","api_key_env":"EQUAAI_GROQ_API_KEY","models":[{"id":"MODEL_ID_VERIFICATO","free":true,"verified_on":"2026-12-21"}]}]'
$env:EQUAAI_GROQ_API_KEY = "segreto-fornito-dall'amministratore"
py gateway/server.py
```

Sostituisci MODEL_ID_VERIFICATO con un ID attualmente disponibile nel tuo account e verifica prima le condizioni del piano gratuito. Non inserire mai chiavi vere nei file del repository o negli screenshot. Il gateway rifiuta configurazioni senza token e senza provider.

Il server ascolta solo su `127.0.0.1:8787`. Non esporlo direttamente su Internet o sulla rete Wi-Fi. Il prototipo non è un endpoint pubblico.

## Collegamento alla chat desktop

Nella chat EquaAI seleziona **gateway**, imposta URL `http://127.0.0.1:8787`, inserisci il token di sviluppo e abilita il consenso all'invio remoto. Il modello viene selezionato automaticamente; non viene effettuato fallback a modelli a pagamento.

## Collegamento alla PWA Android

Nella sezione Chat EquaAI inserisci l'URL HTTPS del gateway distribuito, il token utente e abilita il consenso cloud. La PWA usa un token inserito dall'utente, non contiene le chiavi dei provider.

Per sviluppo browser, le origini abilitate sono controllate da `EQUAAI_ALLOWED_ORIGINS`, lista separata da virgole. Esempio:

```powershell
$env:EQUAAI_ALLOWED_ORIGINS = "http://localhost:8000,http://127.0.0.1:8000,https://app.example.org"
```

Il server continua ad ascoltare soltanto su loopback: quindi un telefono fisico non può raggiungere il gateway sul PC attraverso `127.0.0.1`. Per usarlo da Android serve un deployment HTTPS protetto e revisionato; non aprire la porta del prototipo su Internet.

## Limiti

- Solo provider con endpoint OpenAI Chat Completions compatibile.
- `free: true` è una dichiarazione amministrativa, non una verifica automatica di prezzo o quota.
- Nessuna identità utenti, quote persistenti, dashboard o secret manager.
- Rate limit IP in memoria, solo per sviluppo.
- Nessuno streaming, tool calling o upload multimodali.
- Le chiavi provider restano lato server e non devono mai essere incluse nell'app, nel repository o nel client.

## Avvio rapido Groq su Windows

È disponibile uno script che prepara una configurazione locale di prova senza salvare la chiave API:

```powershell
py gateway/start_groq_windows.py
```

Lo script chiede la chiave con input nascosto, verifica le credenziali tramite l'endpoint ufficiale `/models` (senza inviare un prompt) e controlla che `openai/gpt-oss-20b` sia disponibile per l'account. Poi crea un token temporaneo per il Gateway e avvia il server su `127.0.0.1:8787`. Nella chat desktop seleziona `gateway`: l'URL passa automaticamente a `http://127.0.0.1:8787`; incolla il token mostrato dal terminale. La chiave Groq resta nell'ambiente del processo e non viene scritta nel repository o su disco. Chiudendo il server, la configurazione temporanea termina.

La configurazione iniziale usa `openai/gpt-oss-20b`, che compare nella documentazione Groq con limiti per il piano Free. La documentazione riporta limiti base Free per questo modello (10 richieste/minuto, 100/giorno, 8.000 token/minuto e 200.000/giorno), ma i limiti effettivi dell'organizzazione vanno controllati nel pannello Groq e possono cambiare. Il modello ha anche prezzi pubblicati per i piani a consumo: il flag `free: true` è una dichiarazione di ammissibilità al percorso Free, non un blocco tecnico della fatturazione. Per questo test verifica che l'account sia sul piano Free e non attivare il piano Developer o un metodo di pagamento. Se hai già attivato un piano a pagamento, fermati prima di inviare richieste.

**Nota:** questo avvio serve per il test dal client desktop sullo stesso PC. Non rende il Gateway raggiungibile dal telefono: il server è volutamente limitato a loopback. Per Android servirà un servizio HTTPS distribuito e messo in sicurezza.


## Model Manager — base di selezione (in sviluppo)

Il modulo `gateway/model_manager.py` introduce una funzione di ranking deterministica e senza rete. Filtra candidati disabilitati/non disponibili, rifiuta classi di prezzo sconosciute, richiede le capacità e il contesto richiesti e mantiene i modelli a pagamento esclusi salvo opt-in esplicito (`allow_paid=True`). A parità di classe prezzo può preferire modelli locali, poi privacy, contesto e latenza dichiarati.

**Limite importante:** il modulo è una base testata isolatamente, non è ancora collegato al routing HTTP del Gateway. I metadati di disponibilità, latenza, privacy e gratuità devono provenire da verifiche attendibili e aggiornate; il ranking non certifica che un piano sia gratuito e non effettua chiamate o installazioni. Il percorso di produzione richiederà controlli di quota/costo lato server prima di ogni richiesta.
