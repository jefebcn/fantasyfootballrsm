#!/usr/bin/env python3
"""
Il catalogo delle foto FSGC del futsal per giocatore e per squadra (Alex, 30/11:
«quando parliamo di un giocatore si vede proprio lui dietro»). Come quello del
calcio (social/gol/foto-giocatori.json e foto-squadre.json), ma per il futsal:

  social/futsal/foto-giocatori.json   id giocatore FSGC -> foto in cui c'e' lui
  social/futsal/foto-squadre.json     id club           -> foto di squadra

Le foto sono quelle dell'archivio Flickr FSGC copiato su Drive (cartelle
«Futsal - Giornata NN», file flickr_<id>.jpg). Ogni foto e' stata guardata:
un giocatore e' segnato solo se numero o cognome sulla maglia combaciano con
la distinta FSGC di quella partita. Per scaricarne una: Drive
`download_file_content` con il campo `drive`.

Uso:
  python3 scripts/catalogo-foto-futsal.py unisci <cartella risultati>
      fonde i risultati (un .json per partita, formato in docs/futsal/RICETTE.md)
      nei due file del catalogo, senza doppioni.
  python3 scripts/catalogo-foto-futsal.py conta
      quante foto ha ogni squadra e chi non ne ha ancora nessuna.
"""
import json, pathlib, re, sys

RADICE = pathlib.Path(__file__).resolve().parent.parent
FG = RADICE / 'social' / 'futsal' / 'foto-giocatori.json'
FS = RADICE / 'social' / 'futsal' / 'foto-squadre.json'
COME = [
    "Foto FSGC del futsal (archivio Flickr FSGC su Drive), guardate una per una (Alex, 30/11).",
    "Un giocatore e' segnato solo se numero o cognome sulla maglia combaciano con la distinta FSGC della partita.",
    "Per voce: flickr (id), drive (id file su Drive, per scaricarla), credito, partita, giornata, centro (dove",
    "tagliare in verticale: 0 sinistra, 1 destra), qualita (3 = grande e nitido, 2 = buona, 1 = piccola),",
    "principale (true se la foto e' su di lui), esultanza, nota. Ordinate dalla migliore.",
    "Ogni foto si usa una sola volta nei post: le usate sono in docs/futsal/STATO.md.",
    "Si aggiorna con scripts/catalogo-foto-futsal.py unisci <risultati>.",
]


def leggi(p):
    return json.loads(p.read_text(encoding='utf-8')) if p.exists() else {'_come': COME}


def scrivi(p, d):
    d = {'_come': COME, **{k: v for k, v in sorted(d.items()) if not k.startswith('_')}}
    p.write_text(json.dumps(d, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')


def ordina(lista):
    return sorted(lista, key=lambda x: (not x.get('principale'), -x.get('qualita', 1), not x.get('esultanza'), x['flickr']))


def giocatori():
    """id -> (nome, club) dai dati dell'app."""
    testo = (RADICE / 'src' / 'futsal-dati.js').read_text(encoding='utf-8')
    return {i: (f'{n} {c}', cl) for i, cl, n, c in re.findall(r'\["(f\d+)","([a-z]+)","([^"]*)","([^"]*)"', testo)}


def unisci(cartella):
    G, S = leggi(FG), leggi(FS)
    lavori = pathlib.Path(cartella).parent / 'lavori'
    nuove = 0
    for f in sorted(pathlib.Path(cartella).glob('*.json')):
        r = json.loads(f.read_text(encoding='utf-8'))
        chiave = r['chiave'].replace('pilota-', '')
        lav = json.loads((lavori / f'{chiave}.json').read_text(encoding='utf-8')) if (lavori / f'{chiave}.json').exists() else {}
        partita = ' – '.join(d['nome'] for d in lav.get('distinte', [])) or lav.get('etichetta', '')
        base = {'credito': f"© FSGC / {r.get('fotografo') or lav.get('fotografo')}", 'partita': partita, 'giornata': lav.get('giornataVera')}
        for x in r['foto']:
            voce = {'flickr': str(x['flickr']), 'drive': x['drive'], **base, 'centro': x.get('centro', 0.5), 'qualita': x.get('qualita', 1)}
            if x.get('esultanza'):
                voce['esultanza'] = True
            if x['tipo'] == 'squadra' and x.get('club'):
                lista = S.setdefault(x['club'], [])
                if all(v['flickr'] != voce['flickr'] for v in lista):
                    lista.append({**voce, 'nota': x.get('nota', '')}); nuove += 1
            for g in x.get('giocatori', []):
                if g.get('certezza') not in ('alta', 'media'):
                    continue
                lista = G.setdefault(g['id'], [])
                if any(v['flickr'] == voce['flickr'] for v in lista):
                    continue
                v = {**voce, 'nota': x.get('nota', '')}
                if x.get('principale') == g['id']:
                    v['principale'] = True
                if g.get('certezza') == 'media':
                    v['certezza'] = 'media'
                lista.append(v); nuove += 1
    for d in (G, S):
        for k in d:
            if not k.startswith('_'):
                d[k] = ordina(d[k])
    scrivi(FG, G); scrivi(FS, S)
    print(f'{nuove} voci nuove; giocatori con foto: {len([k for k in G if not k.startswith("_")])}; squadre: {len([k for k in S if not k.startswith("_")])}')


def conta():
    G, S, tutti = leggi(FG), leggi(FS), giocatori()
    per = {}
    for pid, (nome, club) in tutti.items():
        per.setdefault(club, []).append((nome, len(G.get(pid, [])), any(v.get('principale') for v in G.get(pid, []))))
    for club in sorted(per):
        con = [x for x in per[club] if x[1]]
        print(f"{club:12} squadra {len(S.get(club, []))} foto · giocatori con foto {len(con)}/{len(per[club])}"
              f" · da protagonista {sum(1 for x in con if x[2])}")


if __name__ == '__main__':
    if len(sys.argv) >= 3 and sys.argv[1] == 'unisci':
        unisci(sys.argv[2])
    elif len(sys.argv) >= 2 and sys.argv[1] == 'conta':
        conta()
    else:
        print(__doc__)
