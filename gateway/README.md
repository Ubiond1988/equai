# EquaAI Gateway — prototipo locale

Questo è un gateway di sviluppo, non un servizio pubblico pronto per la produzione. Accetta richieste Chat Completions e le inoltra a un provider OpenAI-compatible configurato dall'amministratore.

## Requisiti

- Python 3.10+
- Nessuna dipendenza esterna

## Avvio PowerShell

Dalla cartella principale del repository:

```powershell
$env:EQUAAI_GATEWAY_TOKEN = "inserisci-un-token-lungo-e-casuale"
$env:EQUAAI_PROVIDERS = '[{"id":"groq","base_url":"https://api.groq.com/openai/v1","api_key_env":"EQUAAI_GROQ_API_KEY","models":[{"id":"MODEL_ID_VERIFICATO","free":true,"verified_on":"2026-12-21"}]}]'
$env:EQUAAI_GROQ_API_KEY = "segreto-fornito-dall'amministratore"
py gateway/server.py
```

Sostituisci MODEL_ID_VERIFICATO con un ID attualmente disponibile nel tuo account e verifica prima le condizioni del piano gratuito. Non inserire mai chiavi vere nei file del repository o negli screenshot. Il gateway rifiuta configurazioni senza token e senza provider.

Il server ascolta solo su `127.0.0.1:8787`. Non esporlo direttamente su Internet o sulla rete Wi-Fi. Per un servizio comunitario pubblico occorrono HTTPS, autenticazione utenti, quote persistenti, secret manager, rate limit distribuiti, monitoraggio e revisione sicurezza.

## Chiamata di prova

```powershell
$headers = @{ Authorization = "Bearer $env:EQUAAI_GATEWAY_TOKEN" }
$body = @{
  model = "auto"
  messages = @(@{ role = "user"; content = "Ciao EquaAI" })
  stream = $false
} | ConvertTo-Json -Depth 8
Invoke-RestMethod -Uri "http://127.0.0.1:8787/v1/chat/completions" -Method Post -Headers $headers -ContentType "application/json" -Body $body
```

Il campo `model` è ignorato per la selezione automatica: il server sceglie soltanto modelli esplicitamente marcati `free: true`. La marcatura è una dichiarazione amministrativa, non una verifica automatica del provider. Il gateway non effettua fallback verso modelli a pagamento.

## Limiti attuali

- Solo provider con endpoint compatibile OpenAI Chat Completions.
- Nessuna registrazione prompt; il prototipo non offre ancora account, quote per utente o dashboard.
- `free: true` deve essere verificato e aggiornato manualmente dall'amministratore.
- Il prototipo usa un semplice ciclo di candidati e timeout; non misura ancora latenza storica o quote provider.
- Non supporta streaming, tool calling o upload multimodali.
