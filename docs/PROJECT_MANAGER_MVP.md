# EquaAI Project Manager — MVP 0.1

## Disponibile in questa versione

- Dashboard in-app accessibile dalla barra superiore.
- Lettura pubblica del repository Ubiond1988/equai: metadati, pull request aperte e ultimi commit.
- Analisi IA delle evidenze caricate e preparazione di una proposta tecnica in italiano.
- Copia della proposta per revisione e tracciamento.
- Uso del Gateway già configurato; l'analisi IA richiede il consenso cloud già previsto dalla PWA.
- Nessun token o segreto GitHub viene richiesto o salvato nel browser.

## Limiti espliciti

Questa prima versione è **sola lettura**: non crea branch, non modifica file, non esegue test remoti, non apre PR e non pubblica release. La proposta generata dall'IA è un piano da verificare, non una modifica applicata. Il pannello non attribuisce percentuali automatiche di completamento senza dati verificabili.

## Evoluzione prevista

1. Integrare una GitHub App dedicata con permessi minimi: lettura repository, scrittura contenuti limitata a branch non protetti e creazione PR.
2. Conservare la credenziale esclusivamente come secret server-side nel Gateway/Worker; mai nel client PWA, nel repository o nell'APK.
3. Consentire al Project Manager di preparare patch su un branch isolato e aprire PR in bozza.
4. Eseguire i controlli CI sul branch/PR e mostrare esiti con link diretti.
5. Richiedere approvazione umana esplicita per merge su main, deploy, release, cambi di segreti o servizi a pagamento.

## Test manuale

- Aprire la PWA e toccare PM.
- Toccare Aggiorna stato GitHub: verificare branch, pull request aperte e commit.
- Inserire un obiettivo e, dopo aver attivato il consenso cloud, toccare Analizza e prepara proposta IA.
- Verificare che il risultato distingua dati disponibili e controlli mancanti e dichiari di non avere modificato il repository.
- Provare Copia proposta.
- Verificare che chat e funzioni esistenti continuino a funzionare.

## Sicurezza

I dati letti da GitHub e i contenuti del repository sono trattati come input non attendibili. I link mostrati sono limitati al dominio github.com. Nessuna azione di scrittura avviene dal browser.
## Prima capacità di scrittura controllata (in implementazione)

Il Gateway espone `POST /v1/project-manager/draft-pr`. Se configurato, crea blob, tree e commit Git su un branch `pm/*`, quindi apre una Pull Request **draft** verso `main`. Il branch base è fissato a `main`; il client non può specificare branch arbitrari. Sono ammessi al massimo 8 file, solo sotto `mobile/`, `docs/` o `cloudflare/`, con limiti di dimensione. Non esistono endpoint di merge o deploy.

La UI richiede un token PM temporaneo e il JSON dei file completi da aggiornare. Il token non viene salvato in localStorage. La proposta IA non viene applicata automaticamente: il contenuto va revisionato prima di premere **Crea branch e PR in bozza**.

### Configurazione obbligatoria Cloudflare

Configurare nel Worker `equai-mobile-gateway` i seguenti secrets/variabili server-side:

- `EQUAAI_PM_TOKEN`: segreto casuale di almeno 32 caratteri, comunicato solo al maintainer.
- `GITHUB_APP_ID`: ID numerico della GitHub App.
- `GITHUB_APP_INSTALLATION_ID`: ID dell'installazione della App sul repository `Ubiond1988/equai`.
- `GITHUB_APP_PRIVATE_KEY`: chiave privata PEM della GitHub App.

La GitHub App deve essere installata solo su `Ubiond1988/equai`, con permessi minimi: **Contents: Read and write** e **Pull requests: Read and write**. Non concedere Administration, Actions, Secrets o Workflows. La chiave privata e il token PM restano esclusivamente nei secrets Cloudflare, mai nel browser, APK o repository.

Dopo la configurazione eseguire i test del Worker e provare la funzione con una modifica documentale innocua. Se i secrets mancano, l'endpoint restituisce 503 e non tenta scritture.
