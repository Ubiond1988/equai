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