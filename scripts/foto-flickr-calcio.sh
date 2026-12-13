#!/bin/bash
# Foto del Campionato Sammarinese (calcio a 11) e della Coppa Titano dagli album
# Flickr della FSGC, sul Mac di Alex (gemello di foto-flickr-futsal.sh).
# Scarica nella cartella «FOTO FSGC» di Google Drive:
#   FOTO FSGC/flickr/FSGC _ official/Albums/Calcio a 11 - Giornata NN/flickr_<id>.jpg (+ .json)
#   FOTO FSGC/flickr/FSGC _ official/Albums/Calcio a 11 - Coppa Titano - <turno>/...
# e scrive FOTO FSGC/catalogo-calcio.csv (id, cartella, partita, fotografo, data, misure).
# Gli album si trovano da soli (titolo «Campionato Sammarinese 2026-27 | N. giornata»
# e «Coppa Titano 2026-27 | ...»). Le foto già nella cartella (anche quelle scaricate
# a novembre da Windows) non si riscaricano: dopo ogni giornata basta rilanciarlo.
# Uso:  bash foto-flickr-calcio.sh                 tutte le giornate e la Coppa
#       bash foto-flickr-calcio.sh 4 5 6 9 10 11   solo quelle giornate
#       bash foto-flickr-calcio.sh coppa           solo la Coppa Titano
#       bash foto-flickr-calcio.sh <cartella> ...  in un'altra cartella
set -euo pipefail

UTENTE='https://www.flickr.com/photos/153298317@N08/albums'
STAGIONE='2026-27'

DEST=''; SCELTE=''
for a in "$@"; do
  if [[ "$a" =~ ^[0-9]+$ || "$a" == coppa ]]; then SCELTE="$SCELTE $a"; else DEST="$a"; fi
done

# 1. Dove scaricare: la cartella «FOTO FSGC» di Google Drive per desktop, se c'è.
if [ -z "$DEST" ]; then
  DEST=$(ls -d "$HOME"/Library/CloudStorage/GoogleDrive-*/*/"FOTO FSGC" 2>/dev/null | head -1 || true)
  if [ -z "$DEST" ]; then
    DRIVE=$(ls -d "$HOME"/Library/CloudStorage/GoogleDrive-*/"Il mio Drive" "$HOME"/Library/CloudStorage/GoogleDrive-*/"My Drive" 2>/dev/null | head -1 || true)
    if [ -n "$DRIVE" ]; then DEST="$DRIVE/FOTO FSGC"; else DEST="$HOME/Pictures/FOTO FSGC"; fi
  fi
fi
mkdir -p "$DEST"
echo "Cartella: $DEST"
case "$DEST" in *CloudStorage*) ;; *) echo "ATTENZIONE: non è la cartella di Google Drive. Per usarla: bash foto-flickr-calcio.sh \"<percorso di FOTO FSGC>\"";; esac

# 2. gallery-dl in un ambiente suo (lo stesso del futsal: non tocca il Python del Mac).
VENV="$HOME/.fantatitano-foto"
if [ ! -x "$VENV/bin/gallery-dl" ]; then
  echo "Installo gallery-dl (solo la prima volta)..."
  python3 -m venv "$VENV"
  "$VENV/bin/pip" install -q --upgrade pip gallery-dl
fi
PY="$VENV/bin/python"

# 3. Gli album del campionato e della Coppa della stagione, dall'elenco degli album FSGC.
echo "Cerco gli album del campionato $STAGIONE..."
ALBUM=$("$PY" -m gallery_dl -j --range 1 "$UTENTE" 2>/dev/null | "$PY" -c '
import json, re, sys
stagione, scelte = sys.argv[1], sys.argv[2].split()
for x in json.load(sys.stdin):
    if x[0] != 6 or not isinstance(x[2], dict):
        continue
    t = x[2].get("title", "")
    g = re.match(r"Campionato Sammarinese " + stagione + r" \| (\d+)\. giornata", t)
    c = re.match(r"Coppa Titano " + stagione + r" \| ", t)
    if g and (not scelte or g.group(1) in scelte) or c and (not scelte or "coppa" in scelte):
        print(x[1], t, x[2].get("count_photos", ""), sep="\t")
' "$STAGIONE" "$SCELTE" || true)
if [ -z "$ALBUM" ]; then echo "Nessun album trovato: controlla la connessione e riprova."; exit 1; fi
echo "$ALBUM" | cut -f2,3 | sed 's/\t/  (foto: /; s/$/)/; s/^/  /'

cd "$DEST"
ARCHIVIO='flickr-calcio-mac.sqlite'

# 4. Le foto già presenti (anche in cartelle rinominate) entrano nell'archivio: non si riscaricano.
"$PY" - "$ARCHIVIO" <<'PYEOF'
import pathlib, re, sqlite3, sys
db = sqlite3.connect(sys.argv[1])
db.execute('CREATE TABLE IF NOT EXISTS archive (entry TEXT PRIMARY KEY)')
alb = pathlib.Path('flickr') / 'FSGC _ official' / 'Albums'
ids = {m.group(1) for f in (alb.rglob('flickr_*.jpg') if alb.exists() else [])
       if (m := re.match(r'flickr_(\d+)\.jpg$', f.name))}
db.executemany('INSERT OR IGNORE INTO archive (entry) VALUES (?)', [('flickr' + i,) for i in ids])
db.commit()
print(f'Foto già nella cartella: {len(ids)}')
PYEOF

# 5. Scaricamento (1024 px, come le foto già catalogate). Salta quelle già scaricate.
echo "Scarico (sono migliaia di foto, circa 170 KB l'una: lascialo lavorare)..."
RANGE=(); if [ -n "${FOTO_PROVA:-}" ]; then RANGE=(--range "1-$FOTO_PROVA"); fi
# Un album alla volta: se Flickr risponde «502 Bad Gateway» (succede dopo qualche
# migliaio di foto), aspetta e ritenta lo stesso album fino a 5 volte. Le foto già
# arrivate restano nell'archivio e non si riscaricano.
MANCANTI=''
while IFS=$'\t' read -r URL TITOLO _; do
  echo "== $TITOLO"
  for PAUSA in 0 30 60 120 240; do
    if [ "$PAUSA" -gt 0 ]; then echo "   Flickr non risponde: riprovo tra $PAUSA secondi..."; sleep "$PAUSA"; fi
    if "$PY" -m gallery_dl --write-metadata -o size-max=1024 -o path-restrict=windows \
        -o archive-format='{id}' --sleep-request 1 --retries 6 --download-archive "$ARCHIVIO" \
        ${RANGE[@]+"${RANGE[@]}"} -d . "$URL" < /dev/null; then
      continue 2
    fi
  done
  MANCANTI="$MANCANTI\n  $TITOLO"
done <<< "$ALBUM"
if [ -n "$MANCANTI" ]; then
  printf "Questi album non sono arrivati tutti (rilancia lo stesso comando più tardi, riprende da dove era):%b\n" "$MANCANTI"
fi

# 6. Nomi chiari per le cartelle («Calcio a 11 - Giornata 04»...) e catalogo-calcio.csv.
"$PY" - "$DEST" <<'PYEOF'
import collections, csv, json, pathlib, re, shutil, sys
radice = pathlib.Path(sys.argv[1])
alb = radice / 'flickr' / 'FSGC _ official' / 'Albums'
alb.mkdir(parents=True, exist_ok=True)
for d in sorted(p for p in alb.iterdir() if p.is_dir()):
    if d.name.startswith(('Calcio a 11 - ', 'Futsal - ')) or 'futsal' in d.name.lower() or 'Recupero' in d.name:
        continue
    m = re.search(r'Campionato Sammarinese \d{4}-\d{2} _ (\d+)\. giornata', d.name)
    c = re.search(r'Coppa Titano \d{4}-\d{2} _ (.+)$', d.name)
    if m:
        nuovo = alb / f'Calcio a 11 - Giornata {int(m.group(1)):02d}'
    elif c:
        nuovo = alb / f'Calcio a 11 - Coppa Titano - {c.group(1).strip()}'
    else:
        continue
    if nuovo.exists():
        for f in d.iterdir():
            shutil.move(str(f), str(nuovo / f.name))
        d.rmdir()
    else:
        d.rename(nuovo)
    print(f'{d.name}  ->  {nuovo.name}')
righe, conta = [], collections.Counter()
for g in sorted(alb.glob('Calcio a 11 - *')):
    for j in sorted(g.glob('*.json')):
        x = json.loads(j.read_text(encoding='utf-8'))
        m = re.search(r'©\s*FSGC\s*/\s*([^|\n]+)', x.get('description') or '')
        righe.append([x.get('id'), g.name, x.get('title'), m.group(1).strip() if m else '',
                      x.get('date'), x.get('width'), x.get('height')])
        conta[g.name] += 1
with open(radice / 'catalogo-calcio.csv', 'w', newline='', encoding='utf-8-sig') as f:
    w = csv.writer(f, quoting=csv.QUOTE_ALL)
    w.writerow(['id', 'cartella', 'partita', 'fotografo', 'data', 'larghezza', 'altezza'])
    w.writerows(righe)
for k, v in sorted(conta.items()):
    print(f'  {k}: {v}')
print(f'Foto nel catalogo: {len(righe)}')
PYEOF
echo "Fatto. Se la cartella è su Google Drive, aspetta che finisca la sincronizzazione (icona di Drive in alto)."
