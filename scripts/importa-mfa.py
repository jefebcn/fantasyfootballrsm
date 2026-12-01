#!/usr/bin/env python3
"""
Malta: squadre, giocatori, calendario, formazioni ed eventi del campionato
maltese (VBET Malta Premier) dal Match Centre della federazione (MFA).

Fonte: l'interfaccia JSON di https://matchcentre.mfa.com.mt (sistema COMET).
Ogni richiesta vuole l'intestazione Referer del Match Centre. Le schede
complete dei campi e le trappole sono in docs/malta/STATO.md.

Produce, in data/malta/:
  squadre.json     le 12 squadre con lo stemma
  giocatori.json   chi è entrato in una distinta: id MFA, nome, squadra,
                   portiere sì/no, presenze, minuti, gol (ruolo D/C/A: NON
                   c'è nella fonte, si aggiunge a parte)
  partite.json     calendario con giornata e fase, distinte, cambi, eventi
  classifica.json  la classifica per fase così come la dà la federazione

Non tocca il database né l'app: scrive solo i file. Da lanciare a mano:

    python3 scripts/importa-mfa.py            # scarica e scrive
    python3 scripts/importa-mfa.py --controlla  # esce con errore se i gol
                                                 # non tornano col risultato
"""
import json, re, sys, time, pathlib, urllib.request
import concurrent.futures as cf
from collections import defaultdict

RADICE = pathlib.Path(__file__).resolve().parent.parent
USCITA = RADICE / 'data' / 'malta'
API = 'https://api.mfa.com.mt/api'
COMPETIZIONE = 58539               # VBET Malta Premier (stesso id ogni stagione)
STAGIONE_DAL = '2026-07-01'        # le partite prima di questa data sono della stagione scorsa
INTESTAZIONI = {'Referer': 'https://matchcentre.mfa.com.mt/',
                'User-Agent': 'Mozilla/5.0 (compatible; fantatitano-import)'}
TENTATIVI = 4

# Tipi COMET -> tipi del nostro motore (gli stessi di scripts/importa-fsgc.py).
# Il rigore segnato è un gol come gli altri: si segna 'rig' come quarto campo.
TIPI = {'GOAL': 'goal', 'PENALTY': 'goal', 'OWN_GOAL': 'own_goal',
        'PENALTY_FAILED': 'pen_missed', 'YELLOW': 'yellow',
        'SECOND_YELLOW': 'second_yellow', 'RED': 'red_direct'}


def prendi(percorso):
    """GET JSON con qualche tentativo: la rete del Match Centre ogni tanto salta."""
    ultimo = None
    for i in range(TENTATIVI):
        try:
            req = urllib.request.Request(API + percorso, headers=INTESTAZIONI)
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except Exception as e:  # noqa: BLE001 — si ritenta qualsiasi errore di rete
            ultimo = e
            time.sleep(2 * (i + 1))
    raise RuntimeError(f'{percorso}: fallito dopo {TENTATIVI} tentativi: {ultimo}')


def minuto(t):
    """«58'» -> 58, «90+2'» -> 92. Il minuto vuoto («'») torna None: va visto a mano."""
    m = re.fullmatch(r"\s*(\d+)(?:\+(\d+))?'?\s*", t or '')
    if not m:
        return None
    return int(m.group(1)) + int(m.group(2) or 0)


def nome_cognome(nome):
    """«Matias Nicolas GARCIA» -> («Matias Nicolas», «Garcia»). Il cognome è la parte maiuscola."""
    parti = nome.split()
    cogn = [p for p in parti if p.isupper() and len(p) > 1]
    nomi = [p for p in parti if p not in cogn]
    return ' '.join(nomi), ' '.join(p.capitalize() for p in cogn) or nome


def giornate(partite):
    """
    La fonte non numera le giornate. Dentro ogni fase (girone unico, Top 6,
    Bottom 6, ...) ogni squadra gioca una volta per turno: il turno di una
    partita è il successivo dell'ultimo turno giocato dalle due squadre.
    Le fasi in parallelo (Top 6 e Bottom 6) partono dallo stesso numero.
    Il turno di una partita è il primo che nessuna delle due squadre ha ancora
    giocato: così un recupero torna al turno suo. I casi dubbi (una squadra due
    volte nella stessa giornata, giornate incomplete) escono negli avvisi.
    """
    per_fase = defaultdict(list)
    for p in partite:
        per_fase[p['fase']].append(p)
    turni = {}
    for fase, ps in per_fase.items():
        occupate = defaultdict(set)      # squadra -> turni già giocati
        for p in sorted(ps, key=lambda x: x['data']):
            # il primo turno libero per tutte e due: un recupero torna al suo
            # turno invece di spingere avanti le giornate dopo
            t = 1
            while t in occupate[p['casa']] or t in occupate[p['ospite']]:
                t += 1
            occupate[p['casa']].add(t)
            occupate[p['ospite']].add(t)
            p['turno'] = t
        turni[fase] = (min(x['data'] for x in ps), max(x['data'] for x in ps),
                       max(max(v) for v in occupate.values()))
    # numerazione unica: una fase parte dopo tutte quelle finite prima del suo inizio
    base = {}
    for fase in sorted(turni, key=lambda f: turni[f][0]):
        inizio = turni[fase][0]
        prima = [base[f] + turni[f][2] for f in base if turni[f][1] < inizio]
        base[fase] = max(prima, default=0)
    for p in partite:
        p['giornata'] = base[p['fase']] + p.pop('turno')
    avvisi = []
    conta = defaultdict(lambda: defaultdict(int))
    for p in partite:
        conta[p['giornata']][p['casa']] += 1
        conta[p['giornata']][p['ospite']] += 1
    for g, sq in sorted(conta.items()):
        doppie = [s for s, n in sq.items() if n > 1]
        if doppie:
            avvisi.append(f'giornata {g}: squadre con due partite {doppie}')
        if len(sq) % 2 == 0 and len(sq) < 12 and g <= max(conta):
            avvisi.append(f'giornata {g}: solo {len(sq) // 2} partite (rinvio?)')
    return avvisi


def leggi_partita(m):
    """Distinte, cambi ed eventi di una partita giocata, uniti senza doppioni."""
    L = prendi(f"/matches/{m['id']}/lineup")
    R = prendi(f"/matches/{m['id']}/result")
    distinte = {'casa': [], 'ospite': []}
    eventi_grezzi = {}
    for lato, chiave in (('casa', 'homeTeam'), ('ospite', 'awayTeam')):
        blocco = L.get(chiave) or {}
        for p in blocco.get('players', []):
            distinte[lato].append({
                'id': p['id'], 'nome': p['name'], 'numero': p.get('number'),
                'titolare': bool(p.get('startingLineup')),
                'portiere': bool(p.get('isGoalkeeper')),
                'capitano': bool(p.get('isCaptain')),
                'foto': p.get('profilePhoto') if not str(p.get('profilePhoto', '')).endswith('id=') else None,
            })
            for e in p.get('events', []):
                eventi_grezzi[e['id']] = e
        distinte[lato + 'Allenatore'] = blocco.get('coach')
    # Gialli e rigori sbagliati ci sono solo nelle distinte, alcuni doppi gialli
    # solo nel risultato: si uniscono per id dell'evento.
    for e in R.get('events', []):
        eventi_grezzi.setdefault(e['id'], e)
    eventi, cambi, senza_minuto, sconosciuti, senza_giocatore = [], [], [], [], []
    for e in sorted(eventi_grezzi.values(), key=lambda x: (minuto(x.get('time')) or 0, x['id'])):
        mn = minuto(e.get('time'))
        if 'playerId' not in e:
            # visto il 1/12 su 3 doppi gialli: senza giocatore (staff?) -> non contano
            senza_giocatore.append(f"{e['type']} {e.get('time')}")
            continue
        if mn is None:
            senza_minuto.append(e['id'])
        if e['type'] == 'SUBSTITUTION':
            # playerId entra, playerIdTwo esce
            cambi.append([e['playerId'], e.get('playerIdTwo'), mn])
            continue
        tipo = TIPI.get(e['type'])
        if not tipo:
            sconosciuti.append(e['type'])
            continue
        riga = [e['playerId'], mn, tipo]
        if e['type'] == 'PENALTY':
            riga.append('rig')
        eventi.append(riga)
    return {
        'id': m['id'],
        'data': m['startDate'][:19] + 'Z',
        'fase': m['competitionId'],
        'casa': m['homeTeam']['id'], 'ospite': m['awayTeam']['id'],
        'stadio': (m.get('venue') or {}).get('name'),
        'arbitro': next((r['name'] for r in m.get('referees', []) if r.get('role') == 'Referee'), None),
        'risultato': [int(R['homeScore']), int(R['awayScore'])],
        'distinte': distinte,
        'cambi': cambi,
        'eventi': eventi,
        '_senzaMinuto': senza_minuto,
        '_sconosciuti': sconosciuti,
        '_senzaGiocatore': senza_giocatore,
    }


def gol_tornano(p):
    """
    I gol degli eventi danno il risultato? L'autogol va all'avversaria di chi
    lo segna. Trappola: la fonte scrive la squadra dell'autogol in due modi
    diversi (nella distinta quella del giocatore, nel risultato quella che ne
    beneficia), quindi «team» non si usa: conta in che distinta sta il giocatore.
    """
    gioca = {}
    for lato in ('casa', 'ospite'):
        for g in p['distinte'][lato]:
            gioca[g['id']] = lato
    conti = {'casa': 0, 'ospite': 0}
    for e in p['eventi']:
        if e[2] == 'goal' and e[0] in gioca:
            conti[gioca[e[0]]] += 1
        elif e[2] == 'own_goal' and e[0] in gioca:
            conti['ospite' if gioca[e[0]] == 'casa' else 'casa'] += 1
    return [conti['casa'], conti['ospite']] == p['risultato']


def minuti_giocati(p):
    """Minuti in campo per giocatore: 90 + recupero non contato; cambi ed espulsioni tagliano."""
    fine = 90
    dentro = {}
    for lato in ('casa', 'ospite'):
        for g in p['distinte'][lato]:
            if g['titolare']:
                dentro[g['id']] = [0, fine]
    for entra, esce, mn in p['cambi']:
        mn = min(mn or fine, fine)
        if esce in dentro:
            dentro[esce][1] = mn
        dentro[entra] = [mn, fine]
    for e in p['eventi']:
        if e[2] in ('second_yellow', 'red_direct') and e[0] in dentro:
            dentro[e[0]][1] = min(dentro[e[0]][1], e[1] or fine)
    return {pid: max(0, b - a) for pid, (a, b) in dentro.items()}


def main():
    controlla = '--controlla' in sys.argv
    USCITA.mkdir(parents=True, exist_ok=True)

    sq = prendi(f'/competitions/{COMPETIZIONE}/teams')[0]
    squadre = [{'id': s['id'], 'nome': s['name'], 'stemma': s['image']} for s in sq['data']]
    nomi_sq = {s['id']: s['nome'] for s in squadre}

    giocate = [m for m in prendi(f'/competitions/{COMPETIZIONE}/pastMatches?pageSize=500')
               if m['startDate'] >= STAGIONE_DAL and m.get('status') == 'PLAYED']
    future = [m for m in prendi(f'/competitions/{COMPETIZIONE}/upcomingMatches?pageSize=500')
              if m['startDate'] >= STAGIONE_DAL]
    classifica = prendi(f'/competitions/{COMPETIZIONE}/standings')
    nomi_fase = {g['id']: g['competitionName']
                 for ph in classifica.get('phases', []) for g in ph.get('groups', [])}

    with cf.ThreadPoolExecutor(4) as ex:
        dettagli = list(ex.map(leggi_partita, giocate))

    partite = dettagli + [{
        'id': m['id'], 'data': m['startDate'][:19] + 'Z', 'fase': m['competitionId'],
        'casa': m['homeTeam']['id'], 'ospite': m['awayTeam']['id'],
        'stadio': (m.get('venue') or {}).get('name'), 'risultato': None,
    } for m in future]
    avvisi = giornate(partite)

    # anagrafica dai giocatori entrati in distinta
    gioc = {}
    for p in dettagli:
        mins = minuti_giocati(p)
        for lato in ('casa', 'ospite'):
            squadra = p[lato]
            for g in p['distinte'][lato]:
                nome, cognome = nome_cognome(g['nome'])
                x = gioc.setdefault(g['id'], {
                    'id': g['id'], 'nome': nome, 'cognome': cognome, 'nomeFonte': g['nome'],
                    'squadra': squadra, 'portiere': False, 'numero': None, 'foto': None,
                    'distinte': 0, 'presenze': 0, 'titolare': 0, 'minuti': 0, 'gol': 0, 'ultima': ''})
                if p['data'] >= x['ultima']:      # chi cambia squadra prende l'ultima
                    x.update(squadra=squadra, numero=g['numero'], ultima=p['data'])
                    x['foto'] = g['foto'] or x['foto']
                x['portiere'] = x['portiere'] or g['portiere']
                x['distinte'] += 1
                x['titolare'] += g['titolare']
                if mins.get(g['id']):
                    x['presenze'] += 1
                    x['minuti'] += mins[g['id']]
        for e in p['eventi']:
            if e[2] == 'goal' and e[0] in gioc:
                gioc[e[0]]['gol'] += 1
    giocatori = sorted(gioc.values(), key=lambda g: (nomi_sq.get(g['squadra'], ''), not g['portiere'], g['cognome']))
    for g in giocatori:
        g.pop('ultima')

    # controlli
    sbagliate = [p for p in dettagli if not gol_tornano(p)]
    senza_min = sum(len(p['_senzaMinuto']) for p in dettagli)
    sconosciuti = sorted({t for p in dettagli for t in p['_sconosciuti']})
    for p in dettagli:
        for x in p['_senzaGiocatore']:
            avvisi.append(f"partita {p['id']}: evento senza giocatore, saltato ({x})")
    for p in partite:
        for k in ('_senzaMinuto', '_sconosciuti', '_senzaGiocatore'):
            p.pop(k, None)
        # nome e foto stanno una volta sola in giocatori.json
        for lato in ('casa', 'ospite'):
            for g in (p.get('distinte') or {}).get(lato, []):
                g.pop('nome', None)
                g.pop('foto', None)
    partite.sort(key=lambda p: (p['giornata'], p['data']))

    def scrivi(nome, dato, compatto=False):
        testo = (json.dumps(dato, ensure_ascii=False, separators=(',', ':')) if compatto
                 else json.dumps(dato, ensure_ascii=False, indent=1))
        (USCITA / nome).write_text(testo + '\n', encoding='utf-8')

    scrivi('squadre.json', {'fonte': 'MFA Match Centre', 'competizione': sq['competitionTypeName'], 'squadre': squadre})
    scrivi('giocatori.json', {'fonte': 'MFA Match Centre', 'nota': 'ruolo D/C/A assente nella fonte', 'giocatori': giocatori})
    scrivi('partite.json', {'fonte': 'MFA Match Centre', 'fasi': nomi_fase, 'partite': partite}, compatto=True)
    scrivi('classifica.json', classifica, compatto=True)

    print(f'squadre {len(squadre)} · giocatori {len(giocatori)} (portieri {sum(g["portiere"] for g in giocatori)})')
    print(f'partite giocate {len(dettagli)} · da giocare {len(future)} · giornate {max(p["giornata"] for p in partite)}')
    print(f'gol che non tornano col risultato: {len(sbagliate)} · eventi senza minuto: {senza_min}'
          + (f' · tipi sconosciuti: {sconosciuti}' if sconosciuti else ''))
    for p in sbagliate:
        print(f"  NON TORNA {p['id']} {nomi_sq[p['casa']]}-{nomi_sq[p['ospite']]} {p['risultato']}")
    for a in avvisi:
        print('  AVVISO', a)
    if controlla and (sbagliate or sconosciuti):
        sys.exit(1)


if __name__ == '__main__':
    main()
