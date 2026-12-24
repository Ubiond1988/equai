# EquaAI — architettura chat ibrida (cloud + Ollama)

**Stato:** implementazione client iniziale in branch dedicato; non è un deployment cloud e non è ancora verificata su Android.

## Comportamento previsto

1. Il client prova prima l'endpoint Ollama configurato, usando il modello locale indicato (predefinito: `qwen2.5:1.5b`).
2. Se Ollama non risponde, il client può passare al Gateway cloud solo quando l'utente ha configurato URL e token e ha selezionato il consenso cloud.
3. Il cloud resta opzionale. Non vengono inserite chiavi API dei provider nel client.
4. Se entrambi i percorsi falliscono, la richiesta non viene dichiarata riuscita e il messaggio utente resta visibile; il contesto conversazionale non conserva un turno fallito.

## Configurazione Ollama

- Installare e avviare Ollama sul PC che ospita i modelli.
- Scaricare un modello compatibile con le risorse disponibili e verificare il nome esatto con `ollama list`.
- Inserire nelle impostazioni EquaAI l'endpoint OpenAI-compatible Ollama e il nome esatto del modello.
- Per un browser su HTTPS, un endpoint Ollama in HTTP può essere bloccato dal browser come contenuto misto. In quel caso usare un tunnel HTTPS privato e autenticato (ad esempio una rete privata mesh), non aprire pubblicamente la porta Ollama.
- Non esporre la porta predefinita 11434 su Internet. Ollama locale normalmente non fornisce autenticazione utente per un'esposizione pubblica.

## Configurazione cloud

Il client richiede un Gateway HTTPS con autenticazione utente. Le chiavi dei provider devono essere conservate esclusivamente come secret server-side. Prima di dichiarare un provider gratuito, verificare prezzo, limiti, condizioni e disponibilità correnti: il flag amministrativo `free: true` non garantisce da solo che non possa essere addebitato un costo.

Il Gateway HTTP incluso nel prototipo continua a essere loopback-only e **non deve essere pubblicato**. Un servizio cloud richiede un backend separato con TLS, identità utenti, token revocabili, quote e rate limit persistenti, limiti di spesa, logging senza prompt/secret, CORS allowlist, gestione segreti e revisione di sicurezza.

## Limiti della prima integrazione

- Ollama è chiamato direttamente dal browser tramite API OpenAI-compatible; CORS, rete privata, HTTPS e autenticazione del tunnel devono essere configurati correttamente.
- Il client non può raggiungere il PC tramite `127.0.0.1` dal POCO: quell'indirizzo indica il telefono.
- La cronologia resta in memoria della pagina; non è ancora persistente.
- Nessun streaming, allegati, multimodalità o tool calling.
- La selezione cloud dipende dal Gateway configurato; il Model Manager non è ancora collegato al routing HTTP.
- Il modello predefinito è un suggerimento modificabile, non una conferma che sia già installato.

## Verifiche prima del rilascio

- Testare Ollama su PC con un modello realmente installato.
- Testare cloud con provider Free effettivamente verificato e account senza fatturazione attiva.
- Testare il fallback con Ollama spento e consenso cloud attivo; verificare che senza consenso non parta alcuna richiesta cloud.
- Testare il caso opposto: cloud non disponibile, Ollama raggiungibile.
- Verificare CORS, HTTPS, token, quote e rate limiting del backend.
- Eseguire CI e test manuali su POCO X6 Pro 5G.
