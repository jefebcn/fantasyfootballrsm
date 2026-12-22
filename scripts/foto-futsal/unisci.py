#!/usr/bin/env python3
"""Catalogo del repo (foto-giocatori.json, foto-squadre.json) + dati.json ->
sito/dati.json e sito/sNNN.jpg (miniature a mosaico) per la pagina «Archivio foto FantaFutsal».
La pagina ha tre cataloghi: giocatori, squadre, partite (sito.html, copiata in sito/index.html).
Le miniature mancanti si scaricano da Flickr in foto/."""
import concurrent.futures as cf, json, os, pathlib, re, shutil, subprocess
from PIL import Image

D = pathlib.Path(os.environ.get('LAVORO', '/tmp/foto-futsal'))  # cartella di lavoro (foto, fogli, risultati)
QUI = pathlib.Path(__file__).resolve().parent
REPO = QUI.parents[1]
SITO, FOTO = D / 'sito', D / 'foto'
SITO.mkdir(exist_ok=True)
FOTO.mkdir(exist_ok=True)
TW, TH, PER_RIGA, PER_FOGLIO = 240, 160, 10, 100
NOMI = {'virtus': 'Virtus', 'trepenne': 'Tre Penne', 'juvenes': 'Juvenes Dogana', 'folgore': 'Folgore',
        'libertas': 'Libertas', 'faetano': 'Faetano', 'cosmos': 'Cosmos', 'domagnano': 'Domagnano',
        'sangiovanni': 'San Giovanni', 'trefiori': 'Tre Fiori', 'lafiorita': 'La Fiorita',
        'pennarossa': 'Pennarossa', 'murata': 'Murata', 'cailungo': 'Cailungo', 'fiorentino': 'Fiorentino'}
CHIAVE = {v: k for k, v in NOMI.items()}

dati = json.loads((D / 'dati.json').read_text())
rose = {g[0]: {'nome': f'{g[2]} {g[3]}', 'club': g[1], 'ruolo': g[4], 'numero': g[5]} for g in dati['GIOCATORI']}
distinte = {(r['casa'], r['ospite']): r['distinte'] for r in dati['REFERTI']}
leggi = lambda n: {k: v for k, v in json.loads((REPO / 'social/futsal' / n).read_text(encoding='utf-8')).items() if not k.startswith('_')}
G, S = leggi('foto-giocatori.json'), leggi('foto-squadre.json')

foto, partite = {}, {}


def scheda(v):
    if v['flickr'] in foto:
        return foto[v['flickr']]
    casa, osp = (CHIAVE[x] for x in v['partita'].split(' – '))
    p = f'{casa}-{osp}'
    partite.setdefault(p, {'casa': casa, 'ospite': osp, 'g': v['giornata']})
    sv, se = re.search(r'\.com/(\d+)/\d+_(\w+)_b\.jpg', v['url']).groups()
    foto[v['flickr']] = f = {'id': v['flickr'], 'p': p, 'g': v['giornata'], 'cr': v['credito'].split(' / ')[-1],
                             't': v.get('tipo', 'azione'), 'gi': [], 'pr': None, 'me': [], 'cl': [], 'sv': sv, 'se': se}
    return f


def con_club(f, c):
    if c and c not in f['cl']:
        f['cl'].append(c)


for gid, voci in G.items():
    for v in voci:
        f = scheda(v)
        f['gi'].append(gid)
        if v.get('principale'):
            f['pr'] = gid
        if v.get('certezza') == 'media':
            f['me'].append(gid)
        # La squadra di quel giorno (dalla distinta), non quella di oggi: vale per chi ha cambiato maglia.
        p = partite[f['p']]
        lati = distinte.get((p['casa'], p['ospite'])) or [[], []]
        con_club(f, p['casa'] if gid in lati[0] else p['ospite'] if gid in lati[1] else rose[gid]['club'] if rose[gid]['club'] in p.values() else None)
for c, voci in S.items():
    for v in voci:
        con_club(scheda(v), c)


def scarica(f):
    p = FOTO / f"{f['id']}.jpg"
    if not (p.exists() and p.stat().st_size > 1500):
        subprocess.run(['curl', '-sfL', '--retry', '4', '--max-time', '40', '-A', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0 Safari/537.36',
                        '-o', str(p), f"https://live.staticflickr.com/{f['sv']}/{f['id']}_{f['se']}_n.jpg"])
    return p.exists()


with cf.ThreadPoolExecutor(6) as ex:
    mancano = len(foto) - sum(ex.map(scarica, foto.values()))

ordine = sorted(foto, key=lambda k: (foto[k]['g'], foto[k]['p'], k))


def mosaico(n):
    gruppo = ordine[n:n + PER_FOGLIO]
    img = Image.new('RGB', (TW * PER_RIGA, TH * ((len(gruppo) + PER_RIGA - 1) // PER_RIGA)), (20, 20, 20))
    for i, fid in enumerate(gruppo):
        try:
            im = Image.open(FOTO / f'{fid}.jpg').convert('RGB')
        except Exception:
            continue
        s = max(TW / im.width, TH / im.height)
        im = im.resize((round(im.width * s), round(im.height * s)))
        l, t = (im.width - TW) // 2, max(0, (im.height - TH) // 3)
        img.paste(im.crop((l, t, l + TW, t + TH)), ((i % PER_RIGA) * TW, (i // PER_RIGA) * TH))
        foto[fid]['sp'] = [n // PER_FOGLIO, i]
    img.save(SITO / f's{n // PER_FOGLIO:03d}.jpg', quality=70, optimize=True)


for v in SITO.glob('s*.jpg'):
    v.unlink()
with cf.ThreadPoolExecutor(3) as ex:
    list(ex.map(mosaico, range(0, len(ordine), PER_FOGLIO)))

pagina = {'giocatori': {g: {**rose[g], 'foto': sorted({v['flickr'] for v in voci}, key=lambda k: (foto[k]['pr'] != g, foto[k]['g'], k))} for g, voci in G.items()},
          'squadre': {c: [v['flickr'] for v in voci] for c, voci in S.items()}, 'foto': foto, 'partite': partite, 'rose': rose,
          'viste': int(re.search(r'\(([\d.]+)\)', json.loads((REPO / 'social/futsal/foto-giocatori.json').read_text(encoding='utf-8'))['_come'][0]).group(1).replace('.', '')),
          'griglia': [TW, TH, PER_RIGA],
          'righe': [(min(PER_FOGLIO, len(ordine) - n) + PER_RIGA - 1) // PER_RIGA for n in range(0, len(ordine), PER_FOGLIO)]}
(SITO / 'dati.json').write_text(json.dumps(pagina, ensure_ascii=False, separators=(',', ':')))
shutil.copy(QUI / 'sito.html', SITO / 'index.html')
print(f"partite {len(partite)}, foto {len(foto)} (miniature mancanti {mancano}), giocatori {len(G)}/{len(rose)}, "
      f"foto di squadra {sum(len(v) for v in S.values())}, mosaici {len(pagina['righe'])}")
