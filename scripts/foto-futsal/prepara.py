#!/usr/bin/env python3
"""Dai metadati Flickr (meta/gNN.json) e dai dati FSGC (dati.json) ->
partite.json: una voce per partita con foto, distinte e numeri di maglia."""
import os, json, pathlib, re, sys, unicodedata

D = pathlib.Path(os.environ.get('LAVORO', '/tmp/foto-futsal'))  # cartella di lavoro (foto, fogli, risultati)
NOMI = {'virtus': 'virtus', 'tre penne': 'trepenne', 'juvenes dogana': 'juvenes', 'juvenes': 'juvenes',
        'folgore': 'folgore', 'libertas': 'libertas', 'faetano': 'faetano', 'cosmos': 'cosmos',
        'domagnano': 'domagnano', 'san giovanni': 'sangiovanni', 'tre fiori': 'trefiori',
        'la fiorita': 'lafiorita', 'pennarossa': 'pennarossa', 'murata': 'murata', 'cailungo': 'cailungo',
        'fiorentino': 'fiorentino'}
# Etichette Flickr sbagliate, verificate dalle maglie: (album, casa, ospite) -> partita vera.
SBAGLIATE = {(10, 'domagnano', 'cosmos'): ('domagnano', 'lafiorita'),
             (13, 'sangiovanni', 'faetano'): ('cailungo', 'faetano')}


def club(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower().strip()
    s = re.sub(r'\s+', ' ', s)
    if s in NOMI:
        return NOMI[s]
    for k, v in NOMI.items():
        if k in s:
            return v
    return None


dati = json.loads((D / 'dati.json').read_text())
gioc = {g[0]: {'id': g[0], 'club': g[1], 'nome': f'{g[2]} {g[3]}', 'ruolo': g[4], 'numero': g[5]} for g in dati['GIOCATORI']}
referti = {(r['casa'], r['ospite']): r for r in dati['REFERTI']}
cal = {(c[1], c[2]): c for c in dati['CALENDARIO']}

partite, sconosciute = {}, {}
for f in sorted((D / 'meta').glob('g*.json')):
    album_g = int(f.stem[1:])
    try:
        voci = json.loads(f.read_text())
    except ValueError:
        print('salto', f.name, '(non completo)'); continue
    for x in voci:
        if x[0] != 3:
            continue
        m = x[2]
        t = m['title']
        parti = re.split(r'\s+[-–]\s+', t)
        casa, osp = (club(parti[0]), club(parti[1])) if len(parti) == 2 else (None, None)
        if not casa or not osp:
            sconosciute[t] = sconosciute.get(t, 0) + 1
            continue
        casa, osp = SBAGLIATE.get((album_g, casa, osp), (casa, osp))
        # Il calendario ha andata e ritorno: vale il verso che si gioca nella giornata dell'album.
        if cal.get((casa, osp), [None])[0] != album_g and cal.get((osp, casa), [None])[0] == album_g:
            casa, osp = osp, casa
        chiave = f'{casa}-{osp}'
        fot = re.search(r'©\s*FSGC\s*/\s*([^|]+)', m.get('description', ''))
        p = partite.setdefault(chiave, {'chiave': chiave, 'casa': casa, 'ospite': osp, 'album': album_g,
                                        'giornata': cal.get((casa, osp), [None])[0], 'foto': []})
        p['foto'].append({'id': str(m['id']), 'server': m['server'], 'secret': m['secret'],
                          'w': m.get('width'), 'h': m.get('height'),
                          'fotografo': fot.group(1).strip() if fot else ''})

for p in partite.values():
    r = referti.get((p['casa'], p['ospite']))
    p['distinte'] = [[gioc[i] for i in lato if i in gioc] for lato in r['distinte']] if r else None
    p['foto'].sort(key=lambda f: f['id'])

(D / 'partite.json').write_text(json.dumps(sorted(partite.values(), key=lambda p: (p['album'], p['chiave'])), ensure_ascii=False))
for p in partite.values():
    if p['giornata'] != p['album']:
        print(f"ATTENZIONE {p['chiave']}: album della {p['album']}a, calendario {p['giornata']}a: recupero o etichetta sbagliata, guarda le maglie")
tot = sum(len(p['foto']) for p in partite.values())
print(f'{len(partite)} partite, {tot} foto; senza distinte: {[p["chiave"] for p in partite.values() if not p["distinte"]]}')
print('titoli non riconosciuti:', sconosciute)
