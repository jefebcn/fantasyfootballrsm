#!/usr/bin/env bash
# Riscarica dal bucket pubblico «personaggi» i 23 disegni usati nel video (solo PERSONAGGI_ATTIVI).
# Uso: ./scarica-personaggi.sh   (da questa cartella)
set -euo pipefail
mkdir -p assets/pers
URL=https://nskgzpbcssnpfuxmbepa.supabase.co/storage/v1/object/public/personaggi/giocatori
for id in juvenes_2 domagnano_9 cailungo_7 sangiovanni_8 academy_5 cosmos_13 fiorentino_14 virtus_12 murata_20 faetano_25 lafiorita_22 \
          domagnano_23 trefiori_24 faetano_14 faetano_8 cailungo_20 folgore_21 murata_2 sangiovanni_22 cailungo_1 academy_4 domagnano_17 cosmos_6; do
  curl -sf -o "assets/pers/$id.webp" "$URL/$id.webp"
done
echo "ok: $(ls assets/pers | wc -l) personaggi in assets/pers"
