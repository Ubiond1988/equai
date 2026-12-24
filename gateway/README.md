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

Per la procedura aggiornata usare:

```powershell
py gateway/start_groq_windows.py
```

Lo script legge la lista dei modelli visibili alla chiave, chiede l'ID esatto e richiede una conferma manuale dopo aver verificato nel pannello Groq il piano Free e le condizioni del modello. La verifica `/models` non certifica prezzi o quote e non blocca tecnicamente eventuali addebiti. La chiave resta nell'ambiente del processo e non viene salvata su disco dal helper.

**Prima di inviare prompt**, controllare piano, limiti e condizioni correnti. Per tutti i dettagli e i limiti di sicurezza leggere [la guida Groq per EquaAI](../docs/groq-cloud-setup.md).

Il Gateway resta limitato a `127.0.0.1:8787`: non esporlo su Internet o sulla rete Wi-Fi. Questo test è per il client desktop sullo stesso PC; non rende il Gateway raggiungibile dal telefono.



## Model Manager — base di selezione (in sviluppo)

Il modulo `gateway/model_manager.py` introduce una funzione di ranking deterministica e senza rete. Filtra candidati disabilitati/non disponibili, rifiuta classi di prezzo sconosciute, richiede le capacità e il contesto richiesti e mantiene i modelli a pagamento esclusi salvo opt-in esplicito (`allow_paid=True`). A parità di classe prezzo può preferire modelli locali, poi privacy, contesto e latenza dichiarati.

**Limite importante:** il modulo è una base testata isolatamente, non è ancora collegato al routing HTTP del Gateway. I metadati di disponibilità, latenza, privacy e gratuità devono provenire da verifiche attendibili e aggiornate; il ranking non certifica che un piano sia gratuito e non effettua chiamate o installazioni. Il percorso di produzione richiederà controlli di quota/costo lato server prima di ogni richiesta.

## Memory Manager — memoria SQLite esplicita (prototipo isolato)

Il modulo `gateway/memory_manager.py` offre una memoria locale basata esclusivamente su SQLite standard. Non è collegato automaticamente alla chat, non raccoglie messaggi o dati personali e non effettua chiamate di rete.

L'istanza riceve un percorso SQLite configurato e parte con scrittura disabilitata:

```python
memory = MemoryManager("/percorso/locale/memory.sqlite", opt_in=True)
memory.add("tema", {"nome": "scuro"}, ttl_seconds=86400)
records = memory.list()
exported = memory.export_json()
memory.delete("tema")
```

Senza `opt_in=True`, `add()` e `delete()` rifiutano l'operazione. `set_opt_in(True)` attiva esplicitamente le scritture successive. Anche l'eliminazione richiede opt-in perché è una modifica del database.

### Schema e percorso dati

Il database viene creato solo al primo tentativo di scrittura o eliminazione su un database esistente. Il percorso configurato è l'unico luogo locale dove i dati sono salvati. Le tabelle sono:

- `memory_metadata`: coppie nome/valore; contiene `schema_version=1`.
- `memory_items`: `key`, `value_json`, `created_at` e `expires_at`.

`key` usa al massimo 128 caratteri ASCII tra lettere, cifre, punto, underscore e trattino. Il valore deve essere serializzabile in JSON e non può superare 1 MB in forma serializzata. `ttl_seconds`, se presente, deve essere un numero positivo finito.

Lo schema usa `CREATE TABLE IF NOT EXISTS` e controlla la versione. Una versione sconosciuta viene rifiutata invece di essere modificata implicitamente; una migrazione futura deve essere esplicita e testata.

### Comportamento privacy e limiti

- Nessuna scrittura, esportazione o raccolta è attivata dalla chat o dal Gateway.
- `list()` ed export sono strettamente read-only: non inizializzano lo schema e non modificano né eliminano record.
- Export restituisce solo i record attivi come JSON; i dati non vengono inviati altrove.
- La cancellazione elimina un solo elemento identificato dalla chiave e richiede opt-in esplicito.
- Le righe con TTL scaduto sono escluse da `list()` ed esportazione, ma restano nel database finché non vengono eliminate esplicitamente.
- Con `include_expired=True`, `list()` può mostrare anche gli elementi scaduti senza attivare scritture.
- Un database assente restituisce liste ed export vuoti; le operazioni di scrittura su percorsi non utilizzabili restituiscono un errore di storage senza modifiche parziali.
- Il modulo non esegue scansione o cancellazione automatica di segreti. Chi integra il modulo deve evitare di passare credenziali, token o dati sensibili ai record.
- Questo è un prototipo di sviluppo isolato, non memoria pronta per produzione e non certifica sicurezza, crittografia at-rest, replica, backup o controllo degli accessi.
