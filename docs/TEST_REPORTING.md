# EquaAI – protocollo per i test indipendenti

## Link ufficiali

- Applicazione Web/PWA: https://ubiond1988.github.io/equai/mobile/
- Gateway health (GET): https://equai-mobile-gateway.ubiond1988.workers.dev/health
- Modelli (GET): https://equai-mobile-gateway.ubiond1988.workers.dev/v1/models
- Registro e consegna report: https://github.com/Ubiond1988/equai/issues/86

## Regole di sicurezza e non interferenza

Questa campagna è di sola osservazione. Ogni collaboratore deve:

1. Non effettuare push, commit, merge o modifiche a file o branch.
2. Non modificare main, impostazioni GitHub o configurazioni Cloudflare.
3. Non avviare deploy o workflow manuali.
4. Non eseguire chiamate POST, chat, browse o test vocali che consumano Neurons.
5. Non cancellare cache o dati del profilo browser usato dal responsabile per i test vocali.
6. Non acquisire, incollare o condividere token, password, credenziali o dati personali.
7. Usare dispositivi, browser e profili separati; non modificare le impostazioni del dispositivo principale del responsabile.
8. Se un test richiede un'azione vietata, segnalarlo come BLOCCATO.

## Aree di test

- **UI mobile/responsive:** avatar, pannelli, controlli raggiungibili, tastiera, scroll, layout su schermi diversi.
- **Accessibilità:** navigazione da tastiera, focus, contrasto, dimensioni touch, etichette screen reader, finestre Configurazioni e Doctor.
- **Gateway/sicurezza:** solo richieste GET a health e models, HTTPS, messaggi di errore, assenza di credenziali nelle schermate.
- **PWA/browser:** installazione, ricaricamento, aggiornamento cache, risorse statiche, comportamento offline, compatibilità browser.

## Formato del commento da pubblicare nell'Issue #86

Copiare e compilare questo schema. Ripetere la riga **Esito:** per ogni singolo test, usando esattamente uno dei quattro valori.

```text
REPORT EQUAAI
Collaboratore:
Area:
Data e ora con fuso:
Dispositivo:
Sistema operativo:
Browser e versione:

Test:
Procedura:
Esito: SUPERATO
Evidenza/screenshot:
Gravità: bassa / media / alta / critica
Frequenza:
Impatto:
Suggerimento (senza modificare il codice):

Test:
Procedura:
Esito: FALLITO
Evidenza/screenshot:
Gravità:
Frequenza:
Impatto:
Suggerimento:

```

Valori ammessi nella riga Esito (scritti esattamente):
- SUPERATO
- FALLITO
- BLOCCATO
- NON ESEGUITO

Non inserire segreti o dati personali negli screenshot o nei commenti.

## Report aggregato

Il workflow GitHub Actions `.github/workflows/test-report-aggregator.yml` aggiorna un commento riepilogativo nell'Issue #86 ogni volta che un collaboratore pubblica o modifica un commento. Conta le righe `Esito:` e crea l'elenco dei report. I risultati sono autodichiarati e devono essere verificati dal responsabile prima di decidere le correzioni.
