# Configurazione Groq per EquaAI (sviluppo locale)

Questa procedura configura Groq come provider cloud del Gateway locale. È una procedura di sviluppo: **non è un deployment cloud** e non rende il Gateway accessibile da Internet o dal telefono.

## Prima di iniziare

1. Crea una API key nel pannello Groq.
2. Non inviare la chiave in chat, issue, screenshot o repository.
3. Controlla nel pannello Groq il piano dell'organizzazione, i limiti e l'eventuale presenza di un metodo di pagamento o di un piano a consumo.
4. Verifica che il modello scelto sia effettivamente utilizzabile nel piano Free del tuo account.

La disponibilità di un modello nell'endpoint `/models` **non dimostra** che sia gratuito. Groq può modificare modelli, quote, prezzi e condizioni. Il Gateway attuale non dispone di un controllo tecnico capace di bloccare la fatturazione lato provider.

## Avvio Windows

Dalla cartella principale del repository, in PowerShell:

```powershell
py gateway/start_groq_windows.py
```

Lo script:
- chiede la chiave con input nascosto;
- interroga solo l'endpoint `/models`, senza inviare prompt;
- mostra gli ID dei modelli visibili alla chiave;
- richiede l'ID esatto del modello;
- richiede di scrivere `GRATUITO` dopo aver verificato piano e condizioni nel pannello Groq;
- crea un token temporaneo e avvia il Gateway su `127.0.0.1:8787`.

La chiave e il token restano nell'ambiente del processo e non vengono scritti su disco dal helper. Il token è mostrato una sola volta nel terminale: trattalo come una password. Chiudi il processo con CTRL+C per terminare il Gateway e rimuovere le variabili dall'ambiente di quel processo.

## Limiti e sicurezza

- La conferma `GRATUITO` è una verifica manuale, non una garanzia tecnica anti-addebito.
- Il campo `free: true` è metadato dichiarativo usato dal catalogo Gateway; non controlla il piano di fatturazione Groq.
- Se non puoi verificare la gratuità del modello e del piano, interrompi la procedura e non inviare prompt.
- Il Gateway è loopback-only: ascolta solo su `127.0.0.1`. Non aprire la porta nel firewall, non esporla su Wi-Fi e non pubblicarla su Internet.
- Da un telefono, `127.0.0.1` indica il telefono stesso, non il PC.
- Per Android servirà in seguito un endpoint HTTPS privato, autenticato e sottoposto a revisione di sicurezza.
- Le chiavi provider non devono mai essere inserite nel frontend, nell'APK o in GitHub.

## Verifica successiva

Dopo l'avvio, un test locale può controllare lo stato del Gateway su:

`http://127.0.0.1:8787/health`

La prova di una chat invia dati al provider cloud e può consumare quote: effettuala solo dopo aver verificato piano, modello e limiti nel pannello Groq.
