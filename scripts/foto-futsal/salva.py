#!/usr/bin/env python3
"""risultati/*.json (gli aiutanti, una partita per file) -> social/futsal/foto-giocatori.json
e foto-squadre.json nel repo. Tiene le voci fatte a mano prima (centro, qualita, nota)
quando la stessa foto e lo stesso giocatore ci sono gia'.

  LAVORO=/tmp/foto-futsal python3 scripts/foto-futsal/salva.py
"""
import os, json, pathlib

D = pathlib.Path(os.environ.get('LAVORO', '/tmp/foto-futsal'))
REPO = pathlib.Path(__file__).resolve().parents[2]
FG, FS = REPO / 'social/futsal/foto-giocatori.json', REPO / 'social/futsal/foto-squadre.json'
NOMI = {'virtus': 'Virtus', 'trepenne': 'Tre Penne', 'juvenes': 'Juvenes Dogana', 'folgore': 'Folgore',
        'libertas': 'Libertas', 'faetano': 'Faetano', 'cosmos': 'Cosmos', 'domagnano': 'Domagnano',
        'sangiovanni': 'San Giovanni', 'trefiori': 'Tre Fiori', 'lafiorita': 'La Fiorita',
        'pennarossa': 'Pennarossa', 'murata': 'Murata', 'cailungo': 'Cailungo', 'fiorentino': 'Fiorentino'}
COME = [
    "Foto Flickr FSGC del futsal 2026-27, TUTTE quelle delle giornate 1-14 (16.872), guardate una per una (Alex, 01/12 e 23/12).",
    "Un giocatore e' segnato solo se numero o cognome sulla maglia combaciano con la distinta FSGC della partita.",
    "Per voce: flickr (id), url (Flickr 1024 px, per scaricarla), credito, partita, giornata, tipo (azione, esultanza,",
    "squadra, ritratto, altro), principale (la foto e' su di lui), certezza 'media' se il numero era poco leggibile;",
    "centro, qualita e nota solo nelle voci guardate a mano il 30/11. Ordinate: prima da protagonista, poi per giornata.",
    "Su Drive la stessa foto si chiama flickr_<id>.jpg (cerca per titolo). Ogni foto si usa una volta: le usate in docs/futsal/STATO.md.",
    "Si rifa' con scripts/foto-futsal/ (ricetta in docs/futsal/RICETTE.md).",
]


def vecchie(p):
    if not p.exists():
        return {}
    d = json.loads(p.read_text(encoding='utf-8'))
    return {(k, v['flickr']): v for k, lista in d.items() if not k.startswith('_') for v in lista}


def main():
    partite = {p['chiave']: p for p in json.loads((D / 'partite.json').read_text())}
    prima_g, prima_s = vecchie(FG), vecchie(FS)
    G, S = {}, {}
    for f in sorted((D / 'risultati').glob('*.json')):
        r = json.loads(f.read_text())
        p = partite[r.get('chiave') or f.stem]
        idx = {i + 1: x for i, x in enumerate(p['foto'])}
        dist = {g['id'] for lato in (p['distinte'] or []) for g in lato} or None
        for x in r.get('foto', []):
            m = idx.get(x.get('n'))
            if not m:
                continue
            base = {'flickr': m['id'],
                    'url': f"https://live.staticflickr.com/{m['server']}/{m['id']}_{m['secret']}_b.jpg",
                    'credito': f"© FSGC / {m['fotografo']}", 'partita': f"{NOMI[p['casa']]} – {NOMI[p['ospite']]}",
                    'giornata': p['giornata'] or p['album'], 'tipo': x.get('tipo', 'azione')}
            if x.get('tipo') == 'squadra' and x.get('club') in (p['casa'], p['ospite']):
                v = {**base, **{k: prima_s[(x['club'], m['id'])][k] for k in ('centro', 'qualita', 'nota') if k in prima_s.get((x['club'], m['id']), {})}}
                S.setdefault(x['club'], {})[m['id']] = v
            for g in x.get('giocatori', []):
                gid = g.get('id')
                if g.get('certezza') not in ('alta', 'media') or (dist is not None and gid not in dist):
                    continue
                v = dict(base)
                if x.get('principale') == gid:
                    v['principale'] = True
                if g.get('certezza') == 'media':
                    v['certezza'] = 'media'
                for k in ('centro', 'qualita', 'nota'):
                    if k in prima_g.get((gid, m['id']), {}):
                        v[k] = prima_g[(gid, m['id'])][k]
                G.setdefault(gid, {})[m['id']] = v
    # Partita rifatta: valgono i risultati nuovi. Restano le voci delle altre partite e quelle fatte a mano (con «qualita»).
    rifatte = {x['id'] for f in (D / 'risultati').glob('*.json') for x in partite[json.loads(f.read_text()).get('chiave') or f.stem]['foto']}
    prima_g = {k: v for k, v in prima_g.items() if 'qualita' in v or k[1] not in rifatte}
    prima_s = {k: v for k, v in prima_s.items() if 'qualita' in v or k[1] not in rifatte}
    for (gid, fid), v in prima_g.items():
        G.setdefault(gid, {}).setdefault(fid, {k: w for k, w in v.items() if k != 'drive'})
    for (club, fid), v in prima_s.items():
        S.setdefault(club, {}).setdefault(fid, {k: w for k, w in v.items() if k != 'drive'})

    def ordina(d):
        return [d[k] for k in sorted(d, key=lambda k: (not d[k].get('principale'), -d[k].get('qualita', 0), d[k]['giornata'], k))]

    def scrivi(p, d):
        righe = [f' "_come": {json.dumps(COME, ensure_ascii=False)}']
        for k in sorted(d):
            voci = ',\n  '.join(json.dumps(v, ensure_ascii=False) for v in ordina(d[k]))
            righe.append(f' "{k}": [\n  {voci}\n ]')
        p.write_text('{\n' + ',\n'.join(righe) + '\n}\n', encoding='utf-8')

    scrivi(FG, G)
    scrivi(FS, S)
    print(f'giocatori {len(G)}, voci {sum(len(v) for v in G.values())}; squadre {len(S)}, foto {sum(len(v) for v in S.values())}')


if __name__ == '__main__':
    main()
