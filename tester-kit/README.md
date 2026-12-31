# EquaAI — Kit ufficiale per i tester

Benvenuto nel gruppo di prova di EquaAI. Questa cartella raccoglie istruzioni, checklist e modalità per inviare i risultati.

## Portale guidato (nuovo)

Apri [Portale EquaAI Tester](portal.html) per eseguire controlli automatici nel browser, vedere i risultati e generare un report Markdown. Il portale:
- esegue controlli locali su rete, HTTPS e API browser disponibili;
- include una checklist manuale per avvio, chat autorizzata, avatar e funzioni inclusive;
- distingue le prove effettivamente eseguite da quelle non provate nel report;
- non invia telemetria in background e non legge file o dati personali;
- mostra un consenso esplicito prima di includere informazioni tecniche;
- permette di scaricare il report oppure aprire GitHub con il testo precompilato;
- richiede sempre una revisione e un invio manuale su GitHub: non usa token o credenziali.

Il portale è una prima versione statica e non richiede un server di raccolta. I controlli non certificano la qualità del modello, non misurano le prestazioni reali e non sostituiscono test con persone e dispositivi reali.

## Prima di iniziare

- Il progetto è un prototipo in sviluppo, non un servizio pronto per la produzione.
- Non usare password, dati sanitari, documenti, informazioni private o dati di altre persone durante le prove.
- Non inserire chiavi API, token o password nei report, negli screenshot o nei log.
- Non esporre il Gateway di sviluppo su Internet e non condividere il suo token.
- La chat cloud va usata solo con consenso consapevole. Il provider esterno può trattare i messaggi secondo le proprie condizioni.
- Non tutte le funzioni di accessibilità descritte nella roadmap sono già implementate.

## Scaricare il progetto

Scarica il codice sorgente ZIP:
https://github.com/Ubiond1988/equai/archive/refs/heads/main.zip

Estrai lo ZIP. La cartella contiene il client desktop, la PWA mobile, il Gateway prototipo, i test automatici e la documentazione.

## Istruzioni per piattaforma

### Windows 10/11 — app desktop

1. Installa Python 3.10 o superiore da https://www.python.org/downloads/ (su Windows seleziona l'opzione per aggiungere Python al PATH, se proposta).
2. Estrai il progetto ZIP.
3. Apri PowerShell nella cartella estratta.
4. Esegui `py main.py`.
5. Annota se l'app si apre, eventuali messaggi d'errore e il comportamento dei controlli.

Per provare modelli locali serve anche Ollama: https://ollama.com/download. È facoltativo e dipende dalle risorse del computer. Non scaricare modelli grandi su PC poco potenti.

### Android — PWA

La PWA si trova in `mobile/`. Per provarla come sito/installabile deve essere pubblicata su un hosting HTTPS. Aprire semplicemente i file locali sul telefono può impedire alcune funzioni del browser e l'installazione.

In questa fase non considerare disponibile una APK aggiornata e certificata per il gruppo tester. Non installare APK ricevute da fonti non ufficiali.

### iPhone/iPad — PWA

Usa Safari e un indirizzo HTTPS della PWA pubblicata. Il comando “Aggiungi alla schermata Home” dipende dalla versione iOS. Alcune API, ad esempio vibrazione e riconoscimento vocale, possono non essere disponibili.

### Linux/macOS

Il codice può essere esaminato e testato da sviluppatori; per il client desktop verifica prima le dipendenze e le istruzioni nel README principale. Segnala sistema operativo e versione Python nel report.

## Cosa provare

Segui la checklist in [TEST_CHECKLIST.md](TEST_CHECKLIST.md). Puoi fare anche solo le prove compatibili con il tuo dispositivo.

## Come inviare il risultato

1. Apri il [Portale EquaAI Tester](portal.html), genera e controlla il report, quindi scegli “Apri invio GitHub”; oppure
2. Apri https://github.com/Ubiond1988/equai/issues/new/choose e seleziona **EquaAI tester report**.
3. Controlla che il report non contenga dati personali, credenziali o informazioni riservate, poi invia.
4. Il risultato pubblicato apparirà nella bacheca Issues del repository.

Se non hai un account GitHub, scarica il report Markdown e chiedi al coordinatore del test di raccoglierlo. Non condividere credenziali con nessuno.

## Sviluppo e proposte

Per proporre una funzione o contribuire al codice: https://github.com/Ubiond1988/equai

Ogni modifica al codice deve essere proposta tramite branch e Pull Request, così può essere revisionata prima di entrare nella versione principale.

## Limiti attuali da conoscere

- Il repository include un Gateway locale di sviluppo; la PWA pubblica di anteprima usa un Worker Cloudflare separato. Quest'ultimo è una demo temporanea pubblica, non un servizio cloud multiutente pronto per la produzione.
- La selezione free-first dipende dalla configurazione e dai limiti effettivi dei provider; non significa uso illimitato o gratuito garantito.
- La demo Braille è limitata e non è una trascrizione italiana certificata.
- LIS, LIST, Malossi e Lorm non sono ancora traduttori automatici implementati.
- Avatar e funzioni vocali sono prototipi e variano in base al browser.
- Il test automatico CI non sostituisce le prove reali sui dispositivi.

Grazie per contribuire a rendere EquaAI più accessibile a tutti.


## Anteprima nuova interfaccia

La nuova interfaccia minimal è disponibile in anteprima separata (non sostituisce la versione principale): https://ubiond1988.github.io/equai/preview/mobile/index.html
