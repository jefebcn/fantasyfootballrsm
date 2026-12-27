#!/usr/bin/env bash
# Le prove decidono se il deploy parte. Gira su Vercel, prima del build.
#
# PERCHE'. Vercel distribuisce ogni push su main, e la CI di GitHub gira in
# parallelo: se una prova era rossa, la versione rotta era comunque online da
# un pezzo quando il rosso arrivava. Finche' gli utenti erano due andava bene.
# Con gente vera, un push sbagliato di domenica mattina e' la formazione di
# qualcuno che non si salva.
#
# ATTENZIONE ALLA LOGICA, che e' rovesciata e non per scelta mia: questo file
# e' l'"ignoreCommand" di Vercel, cioe' risponde alla domanda "devo IGNORARE
# questo commit?".
#   uscita 0  ->  ignora: il deploy NON parte, resta online la versione di prima
#   uscita 1  ->  procedi: il deploy parte
# Quindi le prove passate valgono 1 e le prove rotte valgono 0. Per non
# sbagliarsi ci sono due funzioni con il nome di quello che fanno.
#
# Gira solo le prove SENZA browser (lint, sintassi, motore di calcolo,
# formato del video, tavolozza, funzione del promemoria): sono dieci secondi.
# Quelle col browser servono un Chromium e stanno in CI, dove il rosso arriva
# comunque — ma almeno un file JS con un errore di sintassi, o un motore di
# calcolo rotto, non arrivano piu' in produzione.
#
# Si prova da qui:  ./scripts/vercel-controlla.sh ; echo $?
set -uo pipefail
cd "$(dirname "$0")/.."

procedi() { echo "==> prove passate: il deploy puo' partire"; exit 1; }
ferma()   { echo "::error::$1"; echo "==> IL DEPLOY NON PARTE: resta online la versione di prima"; exit 0; }

# PRIMA DI TUTTO: e' cambiato qualcosa di quello che va online? (Alex, 02/12:
# Vercel si fa pagare ogni minuto di build, e un commit che tocca solo
# docs/, prove/, social/ o supabase/ ripubblicava il sito identico.)
# ONLINE = l'ELENCO di scripts/costruisci.mjs (lo controlla
# tests/vercel-controlla.test.js) + quello che decide come si costruisce.
# Il confronto e' con l'ultimo deploy riuscito (VERCEL_GIT_PREVIOUS_SHA):
# i commit saltati si sommano, niente si perde. Se manca, se e' lo stesso
# commit (un "Redeploy" a mano, per esempio dopo aver cambiato una variabile)
# o se non e' nella copia di Vercel, si va avanti come sempre.
ONLINE=(
  index.html privacy.html termini.html cancella-account.html assistenza.html link.html app.html coppia.html secondhalf.html sponsor.html san-marino.html partner.html campionati.html club.html 404.html
  manifest.webmanifest sw.js robots.txt sitemap.xml
  .well-known src styles media icons vendor design/tokens
  vercel.json .vercelignore package.json package-lock.json
  scripts/costruisci.mjs scripts/widget-dati.mjs scripts/civette.mjs scripts/vercel-controlla.sh
)
prima="${VERCEL_GIT_PREVIOUS_SHA:-}"
if [ -n "$prima" ] && git cat-file -e "$prima^{commit}" 2>/dev/null \
   && [ "$(git rev-parse "$prima")" != "$(git rev-parse HEAD)" ] \
   && git diff --quiet "$prima" HEAD -- "${ONLINE[@]}"; then
  echo "==> dall'ultimo deploy (${prima:0:7}) non cambia niente di quello che va online: deploy saltato"
  exit 0
fi

# Su Vercel l'ignoreCommand gira prima dell'installazione: le dipendenze qui
# non ci sono ancora. PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD perche' i browser
# servono alle prove col browser, che qui non girano: sono 150 MB per niente.
if [ ! -d node_modules/eslint ]; then
  echo "==> installo le dipendenze per le prove"
  PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm ci --no-audit --no-fund --silent \
    || PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm install --no-audit --no-fund --silent \
    || ferma "non riesco a installare le dipendenze: non posso provare niente, e senza prove non distribuisco"
fi

echo "==> lint"
npx --no-install eslint . || ferma "il lint non passa"

echo "==> prove senza browser"
node --test tests/*.test.js || ferma "le prove non passano"

procedi
