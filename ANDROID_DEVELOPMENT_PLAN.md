# EquaAI Android — piano di sviluppo

## Obiettivo

Realizzare due modalità complementari per Android:

1. **PWA installabile**: prima versione da provare rapidamente dal browser Android, senza Play Store.
2. **App Android APK**: confezionamento della stessa esperienza in un'app Android installabile, dopo aver stabilizzato la PWA.

La PWA e l'APK devono condividere interfaccia, logica e principi di accessibilità, evitando due prodotti divergenti.

## Stato iniziale verificato nel repository

- Esiste già una PWA in `mobile/` con manifest, service worker, anteprima Braille didattica e test aptico.
- La PWA attuale non contiene ancora una chat AI completa.
- Il client Windows usa un endpoint compatibile con Ollama (`/api/chat`) e permette anche un backend remoto compatibile con Chat Completions.
- La PWA attuale non è un'app Android nativa e non deve essere descritta come tale.

## Fasi

### Fase A — PWA Android
- Aggiungere una chat responsive con cronologia di sessione, stato di caricamento, messaggi di errore comprensibili e pulsante di annullamento ove supportato.
- Consentire la configurazione esplicita dell'endpoint del motore AI e del modello.
- Supportare Ollama raggiungibile in rete locale e provider compatibili solo quando l'utente li configura consapevolmente.
- Non incorporare chiavi API nel codice, nel repository o nel service worker.
- Mostrare chiaramente quando le richieste lasciano il dispositivo e raggiungono un server remoto.
- Mantenere le funzioni accessibili già presenti: Braille dimostrativo, feedback aptico facoltativo e sezioni informative LIS/LIST/Malossi/Lorm.
- Usare HTTPS per distribuzione e installazione PWA; localhost è riservato allo sviluppo sullo stesso dispositivo.

### Fase B — APK Android
- Usare un contenitore Android mantenuto (preferibilmente Capacitor) che riutilizzi la PWA.
- Aggiungere configurazione Android, icone, splash screen, gestione rete e permessi minimi.
- Verificare che l'accesso a endpoint locali sia limitato e documentato; nessun server locale deve essere esposto su Internet per comodità.
- Produrre prima un APK debug per test; release firmate e Play Store saranno valutati in seguito.
- Non richiedere permessi non necessari e non raccogliere dati in background.

### Fase C — test e rilascio
- Test su Android reale: installazione, rotazione, tastiera, rete Wi-Fi, perdita di connessione, accessibilità, dimensioni testo e vibrazione.
- Verificare il funzionamento con TalkBack e preferenze di movimento ridotto.
- Testare separatamente il backend locale e gli eventuali provider remoti.
- Documentare limiti, modelli supportati, licenze e costi dei provider.

## Collegamento a Ollama dal telefono

Il modello installato sul PC Windows non viene eseguito automaticamente sul telefono. Nella prima prova PWA, il POCO può inviare richieste al servizio Ollama del PC sulla stessa rete Wi-Fi. Questo richiede una configurazione esplicita di Ollama per accettare connessioni LAN, una regola firewall limitata alla rete privata e l'origine web autorizzata. Non aprire la porta di Ollama su Internet e non usare reti Wi-Fi pubbliche per questo test.

Con 8 GB di RAM sul PC, il modello locale selezionato deve rimanere piccolo; le prestazioni dipendono anche dal carico di Windows. L'APK non rende più potente il PC né sposta automaticamente l'inferenza sul telefono.

## Principi non negoziabili

- Local-first e scelta informata dell'utente.
- Nessuna telemetria non necessaria.
- Nessuna promessa di modelli gratuiti o inferenza illimitata.
- Accessibilità progettata con il coinvolgimento e la validazione delle comunità interessate.
- LIS è una lingua naturale; LIST, Malossi e Lorm non sono intercambiabili e non saranno simulati con traduzioni automatiche non validate.
- Il progetto resta sotto la licenza e le politiche comunitarie pubblicate nel repository.
