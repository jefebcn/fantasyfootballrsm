#!/bin/bash
# Foto del futsal dagli album Flickr della FSGC, sul Mac di Alex (versione Mac di
# foto-flickr-futsal.ps1). Scarica tutte le giornate del Campionato Sammarinese di
# futsal 2026-27 nella cartella «FOTO FSGC» di Google Drive:
#   FOTO FSGC/flickr/FSGC _ official/Albums/Futsal - Giornata NN/flickr_<id>.jpg (+ .json)
# e scrive FOTO FSGC/catalogo-futsal.csv (id, cartella, partita, fotografo, data, misure).
# Gli album si trovano da soli (titolo «Campionato Sammarinese di futsal 2026-27»):
# dopo ogni giornata basta rilanciarlo, scarica solo le foto nuove.
# Uso:  bash foto-flickr-futsal.sh            (cerca da solo la cartella di Google Drive)
#       bash foto-flickr-futsal.sh <cartella> (scarica in un'altra cartella)
set -euo pipefail

UTENTE='https://www.flickr.com/photos/153298317@N08/albums'
STAGIONE='2026-27'

# 1. Dove scaricare: la cartella «FOTO FSGC» di Google Drive per desktop, se c'è.
if [ $# -ge 1 ]; then
  DEST="$1"
else
  DEST=$(ls -d "$HOME"/Library/CloudStorage/GoogleDrive-*/*/"FOTO FSGC" 2>/dev/null | head -1 || true)
  if [ -z "$DEST" ]; then
    DRIVE=$(ls -d "$HOME"/Library/CloudStorage/GoogleDrive-*/"Il mio Drive" "$HOME"/Library/CloudStorage/GoogleDrive-*/"My Drive" 2>/dev/null | head -1 || true)
    if [ -n "$DRIVE" ]; then DEST="$DRIVE/FOTO FSGC"; else DEST="$HOME/Pictures/FOTO FSGC"; fi
  fi
fi
mkdir -p "$DEST"
echo "Cartella: $DEST"

# 2. gallery-dl in un ambiente suo (non tocca il Python del Mac).
VENV="$HOME/.fantatitano-foto"
if [ ! -x "$VENV/bin/gallery-dl" ]; then
  echo "Installo gallery-dl (solo la prima volta)..."
  python3 -m venv "$VENV"
  "$VENV/bin/pip" install -q --upgrade pip gallery-dl
fi
PY="$VENV/bin/python"

# 3. Gli album del futsal della stagione, dall'elenco degli album FSGC.
echo "Cerco gli album del futsal $STAGIONE..."
ALBUM=$("$PY" -m gallery_dl -j --range 1 "$UTENTE" 2>/dev/null | "$PY" -c '
import json, re, sys
stagione = sys.argv[1]
for x in json.load(sys.stdin):
    if x[0] == 6 and isinstance(x[2], dict):
        t = x[2].get("title", "")
        if re.search(r"Campionato Sammarinese di futsal,? " + stagione + r" \| \d+\. giornata", t):
            print(x[1])
' "$STAGIONE" || true)
if [ -z "$ALBUM" ]; then echo "Nessun album trovato: controlla la connessione e riprova."; exit 1; fi
echo "$ALBUM" | sed 's/^/  /'

# 4. Scaricamento (1024 px, come le foto già catalogate). Salta quelle già scaricate.
cd "$DEST"
echo "Scarico (la prima volta sono migliaia di foto: lascialo lavorare)..."
echo "$ALBUM" | "$PY" -m gallery_dl --write-metadata -o size-max=1024 -o path-restrict=windows \
  --sleep-request 0.5 --download-archive flickr-futsal-mac.sqlite -d . -i - || \
  echo "Qualche foto non è arrivata: rilancia lo stesso comando, riprende da dove era."

# 5. Nomi chiari per le cartelle («Futsal - Giornata 01»...) e catalogo-futsal.csv.
"$PY" - "$DEST" <<'PYEOF'
import csv, json, pathlib, re, shutil, sys
radice = pathlib.Path(sys.argv[1])
alb = radice / 'flickr' / 'FSGC _ official' / 'Albums'
for d in sorted(p for p in alb.iterdir() if p.is_dir()):
    m = re.search(r'futsal.*?(\d+)\. giornata', d.name)
    if not m or d.name.startswith('Futsal - '):
        continue
    nuovo = alb / f'Futsal - Giornata {int(m.group(1)):02d}'
    if nuovo.exists():
        for f in d.iterdir():
            shutil.move(str(f), str(nuovo / f.name))
        d.rmdir()
    else:
        d.rename(nuovo)
    print(f'{d.name}  ->  {nuovo.name}')
righe = []
for g in sorted(alb.glob('Futsal - Giornata *')):
    for j in sorted(g.glob('*.json')):
        x = json.loads(j.read_text(encoding='utf-8'))
        m = re.search(r'©\s*FSGC\s*/\s*([^|]+)', x.get('description') or '')
        righe.append([x.get('id'), g.name, x.get('title'), m.group(1).strip() if m else '',
                      x.get('date'), x.get('width'), x.get('height')])
with open(radice / 'catalogo-futsal.csv', 'w', newline='', encoding='utf-8-sig') as f:
    w = csv.writer(f, quoting=csv.QUOTE_ALL)
    w.writerow(['id', 'cartella', 'partita', 'fotografo', 'data', 'larghezza', 'altezza'])
    w.writerows(righe)
print(f'Foto nel catalogo: {len(righe)}')
PYEOF
echo "Fatto. Se la cartella è su Google Drive, aspetta che finisca la sincronizzazione (icona di Drive in alto)."
