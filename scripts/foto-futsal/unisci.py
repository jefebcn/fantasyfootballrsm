#!/usr/bin/env python3
"""risultati/*.json -> sito/dati.json (per la pagina) + sito/sNN.jpg (miniature a mosaico)
e catalogo.json (per il repo: giocatore -> tutte le foto)."""
import os, json, pathlib
from PIL import Image

D = pathlib.Path(os.environ.get('LAVORO', '/tmp/foto-futsal'))  # cartella di lavoro (foto, fogli, risultati)
SITO = D / 'sito'
SITO.mkdir(exist_ok=True)
TW, TH, PER_RIGA, PER_FOGLIO = 240, 160, 10, 100

dati = json.loads((D / 'dati.json').read_text())
gioc = {g[0]: {'nome': f'{g[2]} {g[3]}', 'club': g[1], 'ruolo': g[4], 'numero': g[5]} for g in dati['GIOCATORI']}
partite = {p['chiave']: p for p in json.loads((D / 'partite.json').read_text())}

foto, per_gioc, per_club, viste = {}, {}, {}, 0
for f in sorted((D / 'risultati').glob('*.json')):
    try:
        r = json.loads(f.read_text())
    except ValueError:
        print('JSON rotto:', f.name); continue
    p = partite.get(r.get('chiave') or f.stem)
    if not p:
        print('partita sconosciuta:', f.name); continue
    idx = {i + 1: x for i, x in enumerate(p['foto'])}
    viste += len(p['foto'])
    for x in r.get('foto', []):
        meta = idx.get(x.get('n'))
        if not meta:
            continue
        ids = [g['id'] for g in x.get('giocatori', []) if g.get('id') in gioc and g.get('certezza') in ('alta', 'media')]
        club = x.get('club') if x.get('tipo') == 'squadra' and x.get('club') in (p['casa'], p['ospite']) else None
        if not ids and not club:
            continue
        fid = meta['id']
        foto[fid] = {'id': fid, 'p': p['chiave'], 'g': p['giornata'] or p['album'], 'cr': meta['fotografo'],
                     'w': meta['w'], 'h': meta['h'], 't': x.get('tipo', 'azione'), 'gi': ids,
                     'pr': x.get('principale') if x.get('principale') in ids else None,
                     'me': [g['id'] for g in x.get('giocatori', []) if g.get('certezza') == 'media'],
                     'sv': meta['server'], 'se': meta['secret']}
        for i in ids:
            per_gioc.setdefault(i, []).append(fid)
        if club:
            per_club.setdefault(club, []).append(fid)

# miniature a mosaico
ordine = sorted(foto, key=lambda k: (foto[k]['g'], foto[k]['p'], k))
for n in range(0, len(ordine), PER_FOGLIO):
    gruppo = ordine[n:n + PER_FOGLIO]
    righe = (len(gruppo) + PER_RIGA - 1) // PER_RIGA
    img = Image.new('RGB', (TW * PER_RIGA, TH * righe), (20, 20, 20))
    for i, fid in enumerate(gruppo):
        try:
            im = Image.open(D / 'foto' / f'{fid}.jpg').convert('RGB')
        except Exception:
            continue
        s = max(TW / im.width, TH / im.height)
        im = im.resize((round(im.width * s), round(im.height * s)))
        l, t = (im.width - TW) // 2, max(0, (im.height - TH) // 3)
        img.paste(im.crop((l, t, l + TW, t + TH)), ((i % PER_RIGA) * TW, (i // PER_RIGA) * TH))
        foto[fid]['sp'] = [n // PER_FOGLIO, i]
    img.save(SITO / f's{n // PER_FOGLIO:03d}.jpg', quality=70, optimize=True)

giocatori = {i: {**gioc[i], 'foto': sorted(v, key=lambda k: (foto[k]['pr'] != i, foto[k]['g'], k))} for i, v in per_gioc.items()}
pagina = {'giocatori': giocatori, 'squadre': per_club, 'foto': foto,
          'partite': {k: {'casa': p['casa'], 'ospite': p['ospite'], 'g': p['giornata'] or p['album'], 'tot': len(p['foto'])}
                      for k, p in partite.items() if (D / 'risultati' / f'{k}.json').exists()},
          'rose': {i: g for i, g in gioc.items()}, 'viste': viste, 'griglia': [TW, TH, PER_RIGA],
          'righe': [(min(PER_FOGLIO, len(ordine) - n) + PER_RIGA - 1) // PER_RIGA for n in range(0, len(ordine), PER_FOGLIO)]}
(SITO / 'dati.json').write_text(json.dumps(pagina, ensure_ascii=False, separators=(',', ':')))
print(f"partite {len(pagina['partite'])}, foto guardate {viste}, foto con giocatori {len(foto)}, "
      f"giocatori {len(giocatori)}/{len(gioc)}, foto di squadra {sum(len(v) for v in per_club.values())}, "
      f"mosaici {(len(ordine) + PER_FOGLIO - 1) // PER_FOGLIO}")
