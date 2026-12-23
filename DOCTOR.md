# EquaAI Doctor — progettazione e limiti della prima versione

## Obiettivo
EquaAI Doctor è un assistente diagnostico in modalità assistita, disponibile nel client web/PWA/mobile e nel client desktop Windows. Aiuta a individuare problemi semplici e a preparare una procedura di verifica comprensibile.

## Comportamento
1. Esegue controlli locali non invasivi su componenti dell'interfaccia, supporto del browser, connettività dichiarata e configurazione del backend.
2. Mostra esiti, limiti e suggerimenti; distingue un controllo locale da un test realmente eseguito sul servizio remoto.
3. Può chiedere un'analisi a un modello configurato solo dopo un'azione esplicita e il consenso previsto per il backend.
4. Invia al modello un riepilogo tecnico minimizzato; non invia il valore del token, chiavi provider, messaggi della chat, file, contatti o posizione.
5. Le piccole azioni locali disponibili (ripristino dimensione testo e ricarica) chiedono conferma. Non modificano codice, file, registro, impostazioni di sistema o dati dell'utente.

## Sicurezza e privacy
- Nessuna riparazione automatica silenziosa.
- Nessuna scansione in background e nessuna telemetria.
- Il token Gateway è usato solo per la richiesta autorizzata e non viene mostrato nel report.
- L'analisi remota è disabilitata se manca il consenso; la modalità locale desktop richiede una conferma separata.
- Il modello fornisce suggerimenti, non prova che una causa sia certa né che una riparazione sia stata eseguita.
- Il prototipo Gateway non deve essere esposto direttamente su Internet.

## Copertura iniziale
- Web/PWA/Android: HTTPS, elementi UI essenziali, stili, rete dichiarata dal browser, API Service Worker, voce, dettatura, vibrazione, configurazione Gateway e consenso.
- Windows desktop: versione Python, sistema operativo, modalità backend, formato URL, modello, presenza token e consenso.
- La prima versione non esegue test di velocità, scansione antivirus, riparazioni di sistema, modifiche del codice o controlli completi di accessibilità.

## Verifiche prima della distribuzione
- Eseguire i quality checks GitHub Actions.
- Testare la PWA su Android reale e il client desktop su Windows.
- Verificare che un Gateway autorizzato riceva solo il riepilogo minimizzato dopo consenso.
- Raccogliere feedback da tester con diverse esigenze di accessibilità.
- Non dichiarare una riparazione riuscita senza un controllo successivo che la confermi.
