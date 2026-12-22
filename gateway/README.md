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

Lo script chiede la chiave con input nascosto, crea un token temporaneo per il Gateway e avvia il server su `127.0.0.1:8787`. Copia il token mostrato nel client desktop EquaAI quando selezioni il backend `gateway`. La chiave Groq resta nell'ambiente del processo e non viene scritta nel repository o su disco. Chiudendo il server, la configurazione temporanea termina.

La configurazione iniziale usa `openai/gpt-oss-20b`. Groq pubblica limiti specifici anche per il piano Free (attualmente indicati nella propria documentazione); disponibilità, quote e condizioni possono cambiare e vanno verificate nel proprio account. Il flag `free: true` abilita solo il routing verso il modello dichiarato gratuito dall'amministratore: non verifica automaticamente fatturazione o consumo. Non attivare un piano a pagamento per questo test.

**Nota:** questo avvio serve per il test dal client desktop sullo stesso PC. Non rende il Gateway raggiungibile dal telefono: il server è volutamente limitato a loopback. Per Android servirà un servizio HTTPS distribuito e messo in sicurezza.
