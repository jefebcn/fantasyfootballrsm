#!/usr/bin/env python3
"""
Gibilterra: squadre, giocatori, calendario, formazioni ed eventi della
Gibraltar Football League dal sito della federazione (GFA), che pubblica i
dati del suo sistema COMET in pagine HTML pubbliche.

Fonti (docs/gibilterra/STATO.md):
  - calendario ufficiale con le giornate (GW): la notizia GFA del 3/8/2026
  - elenco dei referti:   /competitions/<campionato>/matches
  - referto di partita:   /competitions/<campionato>/match-report/<slug>-<id>
  - scheda del giocatore: /player/<slug>-<id>  (nome e cognome scritti bene)

Produce, in data/gibilterra/, gli stessi file e la stessa forma di data/malta/
(così il build dell'anteprima funziona allo stesso modo):
  squadre.json     le 11 squadre
  giocatori.json   chi è entrato in una distinta (ruolo D/C/A: NON c'è nella fonte)
  partite.json     calendario con giornata, distinte, cambi, eventi
  classifica.json  la classifica come la mostra la federazione

Trappole note (le corregge lo script, non a mano):
  - i minuti del secondo tempo sono scritti con 45 in più («102 min.» = 57');
  - l'autogol sta nella colonna della squadra che ne beneficia;
  - i cartellini non hanno minuto: giallo + rosso sullo stesso giocatore = doppio giallo;
  - alcuni marcatori sono «N/A»: si prova con l'icona del pallone sul giocatore,
    altrimenti il gol resta senza giocatore (avviso).

Non tocca il database né l'app: scrive solo i file. Va piano (una pagina ogni
mezzo secondo) e tiene le pagine già lette in .cache/gfa/ (le schede giocatore
non cambiano; i referti delle partite giocate nemmeno).

    python3 scripts/importa-gfa.py              # scarica e scrive
    python3 scripts/importa-gfa.py --controlla  # esce con errore se i gol non tornano
"""
import html as H
import json, re, sys, time, pathlib, urllib.request
from collections import defaultdict
from datetime import datetime
from zoneinfo import ZoneInfo

RADICE = pathlib.Path(__file__).resolve().parent.parent
USCITA = RADICE / 'data' / 'gibilterra'
CACHE = RADICE / '.cache' / 'gfa'
SITO = 'https://www.gibraltarfa.com'
CAMPIONATO = 'gibraltar-football-league-26-27-3395567'
CALENDARIO = '/news/men-s-domestic-football-fixtures-confirmed-for-the-2026-27-season-866'
FUSO = ZoneInfo('Europe/Gibraltar')
INTESTAZIONI = {'User-Agent': 'fantatitano-import/1.0'}  # con «Mozilla» il sito chiude la connessione

# Nomi diversi della stessa squadra (calendario, referti, classifica) -> nome nostro
SQUADRE = {
    'College 1975 FC': 'College 1975', 'Europa FC': 'Europa', 'Europa Point FC': 'Europa Point',
    'FC Hound Dogs': 'Hound Dogs', 'FC Magpies': 'Magpies', 'FCB Magpies': 'Magpies',
    'Glacis United FC': 'Glacis United', 'Lincoln Red Imps FC': 'Lincoln Red Imps',
    'Lions Gibraltar FC': 'Lions Gibraltar', 'Lynx FC': 'Lynx', 'Mons Calpe FC': 'Mons Calpe',
    'Mons Calpe SC': 'Mons Calpe', "St Joseph's FC": "St Joseph's", "St. Joseph's FC": "St Joseph's",
    "St. Joseph's": "St Joseph's", "St Joseph's": "St Joseph's",
}


# Stesso giocatore con due codici GFA (doppia registrazione in COMET): si tiene il primo.
STESSO = {23190: 22898}  # Neo Meijer Persson (Hound Dogs, n. 27)


def squadra(nome):
    n = re.sub(r'\s+', ' ', H.unescape(nome)).strip().replace('’', "'")
    if n not in SQUADRE:
        raise SystemExit(f'squadra sconosciuta: {n!r} (aggiungila a SQUADRE)')
    return SQUADRE[n]


def sid(nome):
    return re.sub(r'[^a-z0-9]+', '-', nome.lower().replace("'", '')).strip('-')


def prendi(percorso, tieni=False):
    """GET di una pagina, con qualche tentativo; `tieni` la salva nella cache."""
    f = CACHE / (re.sub(r'[^A-Za-z0-9._-]+', '_', percorso.strip('/')) + '.html')
    if tieni and f.exists():
        return f.read_text(encoding='utf-8')
    ultimo = None
    for i in range(4):
        try:
            req = urllib.request.Request(SITO + percorso, headers=INTESTAZIONI)
            with urllib.request.urlopen(req, timeout=60) as r:
                testo = r.read().decode('utf-8')
            time.sleep(0.5)
            if tieni:
                f.parent.mkdir(parents=True, exist_ok=True)
                f.write_text(testo, encoding='utf-8')
            return testo
        except Exception as e:  # noqa: BLE001 — si ritenta qualsiasi errore di rete
            ultimo = e
            time.sleep(2 * (i + 1))
    raise RuntimeError(f'{percorso}: fallito: {ultimo}')


def solo_testo(s):
    s = re.sub(r'<script.*?</script>', ' ', s, flags=re.S)
    return re.sub(r'\s+', ' ', H.unescape(re.sub(r'<[^>]+>', ' ', s))).strip()


def minuto(testo):
    """«31» -> 31, «45 +2» -> 47, «102» -> 57, «135 +2» -> 92: oltre 90 è il secondo tempo + 45."""
    m = re.match(r"\s*(\d+)\s*(?:\+\s*(\d+))?", testo or '')
    if not m:
        return None
    v, extra = int(m.group(1)), int(m.group(2) or 0)
    if v > 90:
        v -= 45
    return v + extra


# ---------------------------------------------------------------- calendario
def calendario():
    """Le partite della stagione regolare con la GW ufficiale e l'ora di Gibilterra."""
    t = solo_testo(prendi(CALENDARIO))
    t = t[t.find('Gibraltar Football League GW'):t.find('GFL Championship')]
    out = []
    for blocco in re.split(r'(?=GW\d+\**\s)', t):
        m = re.match(r'GW(\d+)', blocco)
        if not m:
            continue
        gw = int(m.group(1))
        for d, ora, casa, osp in re.findall(r'(\d\d/\d\d/\d{4}) — (\d\d:\d\d) — (.+?) v (.+?)(?= \d\d/\d\d/\d{4}| GW|$)', blocco):
            quando = datetime.strptime(f'{d} {ora}', '%d/%m/%Y %H:%M').replace(tzinfo=FUSO)
            out.append({'gw': gw, 'data': quando.astimezone(ZoneInfo('UTC')).strftime('%Y-%m-%dT%H:%M:%SZ'),
                        'casa': sid(squadra(casa)), 'ospite': sid(squadra(osp))})
    return out


# ---------------------------------------------------------------- referti
def scheda(pid, slug):
    """Nome e cognome dalla scheda del giocatore (la distinta ha solo il cognome)."""
    t = solo_testo(prendi(f'/player/{slug}-{pid}', tieni=True))
    m = re.search(r'BACK (.+?) Team ', t)
    parti = (m.group(1) if m else '').split()
    cogn = [p for p in parti if p.isupper() and len(p) > 1]
    nomi = [p for p in parti if p not in cogn]
    pos = re.search(r'Position (\w+)', t)
    return ' '.join(nomi), ' '.join(p.capitalize() for p in cogn) or slug.replace('-', ' ').title(), pos.group(1) if pos else None


def chiave(nome):
    """Per confrontare i nomi: minuscole, senza accenti né punteggiatura."""
    import unicodedata
    n = unicodedata.normalize('NFKD', nome).encode('ascii', 'ignore').decode().lower()
    return set(re.findall(r'[a-z]+', n))


def leggi_referto(percorso):
    s = prendi(percorso, tieni=True)
    pid = int(re.search(r'(\d+)$', percorso).group(1))
    dati = s[s.find('id="match-results"'):s.find('id="footer"')]
    colonne = dati.split('class="col-12 col-md-12 col-lg-6')[1:3]
    if any(not re.search(r'class="score">\s*(?:<[^>]*>\s*)*\d', c) for c in colonne):
        return pid, None  # referto senza risultato: partita non ancora giocata (o rinviata)
    lati = []
    for c in colonne:
        lati.append({
            'nome': squadra(re.search(r'title="([^"]+)" alt="[^"]*Logo"', c).group(1)),
            'gol': int(re.search(r'class="score">\s*(?:<[^>]*>\s*)*(\d+)', c).group(1)),
            'righe': [re.sub(r'\s+', ' ', H.unescape(g)).strip() for g in re.findall(r'fa-futbol[^"]*"></i>([^<]*)', c)],
        })
    gioc = dati[dati.find('id="match-players"'):]
    blocchi = gioc.split('<h3 class="title">Lineup</h3>')[1:]
    for lato, b in zip(lati, blocchi):
        tit, pan = b.split('Substitutes')[0], b.split('Substitutes')[1]
        lato['distinta'] = []
        for parte, titolare in ((tit, True), (pan, False)):
            for p in re.split(r'<div class="player', parte)[1:]:
                a = re.search(r'player/([^"]+)-(\d+)">([^<]+)', p)
                if not a:
                    continue
                num = re.search(r'class="number">\s*([^<]*)<', p)
                cambio = re.search(r"exchange-alt\"></i>\s*([^<]+?) - ([^<]*?)&#039;", p)
                lato['distinta'].append({
                    'id': STESSO.get(int(a.group(2)), int(a.group(2))), 'slug': a.group(1), 'numero': (num.group(1).strip() if num else ''),
                    'titolare': titolare, 'portiere': '(GK)' in p, 'capitano': 'captain' in p.split('>')[0],
                    'palloni': p.count('ball-black'), 'autogol': p.count('ball-red'),
                    'gialli': p.count('yellow-card'), 'rossi': p.count('red-card'),
                    'esce_per': (H.unescape(cambio.group(1)).strip(), minuto(cambio.group(2))) if cambio else None,
                })
    return pid, lati


def chi(nome, distinta, nomi):
    """Il giocatore della distinta che ha quel nome («COGNOME Nome»), o None."""
    k = chiave(nome)
    cand = [g for g in distinta if chiave(' '.join(nomi[g['id']])) == k]
    if not cand:
        cand = [g for g in distinta if chiave(' '.join(nomi[g['id']])) >= k or k >= chiave(' '.join(nomi[g['id']]))]
    if not cand:
        cand = [g for g in distinta if k & chiave(nomi[g['id']][1]) == chiave(nomi[g['id']][1]) and chiave(nomi[g['id']][1])]
    return cand[0] if len(cand) == 1 else None


def main():
    avvisi = []
    cal = calendario()
    pagina = prendi(f'/competitions/{CAMPIONATO}/matches')
    referti = sorted(set(re.findall(rf'/competitions/{CAMPIONATO}/match-report/[a-z0-9-]+-\d+', pagina)))
    nomi, schede, giocatori = {}, {}, {}
    partite_lette = []
    for r in referti:
        pid, lati = leggi_referto(r)
        if lati is None:
            continue
        for lato in lati:
            for g in lato['distinta']:
                if g['id'] not in nomi:
                    n, c, pos = scheda(g['id'], g['slug'])
                    nomi[g['id']] = (n, c)
                    schede[g['id']] = pos
        partite_lette.append((pid, lati, r))

    # referti -> partite del calendario (stessa coppia di squadre, in casa e fuori)
    per_coppia = {(p['casa'], p['ospite']): p for p in cal}
    if len(per_coppia) != len(cal):
        avvisi.append('calendario: la stessa partita due volte')
    for pid, lati, r in partite_lette:
        casa, osp = sid(lati[0]['nome']), sid(lati[1]['nome'])
        p = per_coppia.get((casa, osp))
        if not p:
            avvisi.append(f'{r}: {casa}-{osp} non è nel calendario')
            continue
        p['id'] = pid
        p['risultato'] = [lati[0]['gol'], lati[1]['gol']]
        p['distinte'] = {}
        p['eventi'], p['cambi'] = [], []
        for nome_lato, lato, altro in (('casa', lati[0], lati[1]), ('ospite', lati[1], lati[0])):
            d = lato['distinta']
            p['distinte'][nome_lato] = [{k: g[k] for k in ('id', 'numero', 'titolare', 'portiere', 'capitano')} for g in d]
            if sum(g['titolare'] for g in d) != 11:
                avvisi.append(f'{r}: {lato["nome"]} ha {sum(g["titolare"] for g in d)} titolari')
            # gol dalle righe dei marcatori (minuto vero), poi le icone per i «N/A»
            contati = defaultdict(int)
            for riga in lato['righe']:
                m = re.match(r'(.+?) \(([^)]*?) min\.\)(.*)', riga)
                if not m:
                    avvisi.append(f'{r}: riga marcatore strana {riga!r}')
                    continue
                nome, mm, coda = m.group(1).strip(), minuto(m.group(2)), m.group(3)
                if '(o.g.)' in coda:
                    g = chi(nome, altro['distinta'], nomi)
                    if g:
                        p['eventi'].append([g['id'], mm, 'own_goal'])
                    else:
                        avvisi.append(f'{r}: autogol di {nome!r} senza giocatore')
                    continue
                g = None if nome == 'N/A' else chi(nome, d, nomi)
                if g:
                    contati[g['id']] += 1
                    p['eventi'].append([g['id'], mm, 'goal'] + (['rig'] if '(pen.)' in coda else []))
                else:
                    contati[None] += 1
                    p['eventi'].append([None, mm, 'goal'] + (['rig'] if '(pen.)' in coda else []))
            # i gol «N/A»: se un giocatore ha più palloni che righe, sono suoi
            for g in d:
                for _ in range(g['palloni'] - contati[g['id']]):
                    senza = next((e for e in p['eventi'] if e[0] is None and e[2] == 'goal'), None)
                    if senza:
                        senza[0] = g['id']
                    else:
                        p['eventi'].append([g['id'], None, 'goal'])
            for g in d:
                if g['gialli'] and g['rossi']:
                    p['eventi'] += [[g['id'], None, 'yellow'], [g['id'], None, 'second_yellow']]
                else:
                    p['eventi'] += [[g['id'], None, 'yellow']] * g['gialli'] + [[g['id'], None, 'red_direct']] * g['rossi']
                if g['esce_per']:
                    entra = chi(g['esce_per'][0], [x for x in d if x is not g], nomi)
                    if not entra and g['esce_per'][0] != 'N/A':
                        # la panchina della fonte a volte è incompleta: chi entra si cerca fra
                        # i giocatori delle altre distinte e si aggiunge come panchinaro
                        tutti = [{'id': i} for i in nomi if i not in {x['id'] for x in d}]
                        entra = chi(g['esce_per'][0], tutti, nomi)
                        if entra:
                            p['distinte'][nome_lato].append({'id': entra['id'], 'numero': '', 'titolare': False,
                                                             'portiere': False, 'capitano': False})
                            avvisi.append(f'{r}: {g["esce_per"][0]} entra ma non era in panchina: aggiunto')
                    if entra:
                        p['cambi'].append([g['id'], entra['id'], g['esce_per'][1]])
                    else:
                        avvisi.append(f'{r}: cambio, non trovo chi entra {g["esce_per"][0]!r}')
        rimasti = [e for e in p['eventi'] if e[0] is None]
        if rimasti:
            avvisi.append(f'{r}: {len(rimasti)} gol senza marcatore')
            p['eventi'] = [e for e in p['eventi'] if e[0] is not None]
        p['eventi'].sort(key=lambda e: (e[1] is None, e[1] or 0))

    # giornate: nell'ordine in cui si giocano (le GW 1 e 3 sono scambiate nel calendario ufficiale)
    inizio = {}
    for p in cal:
        inizio[p['gw']] = min(inizio.get(p['gw'], p['data']), p['data'])
    ordine = {gw: i + 1 for i, gw in enumerate(sorted(inizio, key=lambda g: inizio[g]))}
    partite = []
    for p in sorted(cal, key=lambda x: (ordine[x['gw']], x['data'])):
        partite.append({'id': p.get('id'), 'data': p['data'], 'fase': 'regular', 'gw': p['gw'], 'giornata': ordine[p['gw']],
                        'casa': p['casa'], 'ospite': p['ospite'], 'stadio': 'Gibraltar',
                        'risultato': p.get('risultato'), 'distinte': p.get('distinte'),
                        'eventi': p.get('eventi'), 'cambi': p.get('cambi')})
        if not p.get('risultato'):
            for k in ('distinte', 'eventi', 'cambi'):
                partite[-1].pop(k)

    # giocatori: squadra dell'ultima distinta, minuti dai cambi
    for p in partite:
        if not p.get('risultato'):
            continue
        uscite = {c[0]: c[2] for c in p['cambi']}
        entrate = {c[1]: c[2] for c in p['cambi']}
        espulsi = {e[0]: e[1] for e in p['eventi'] if e[2] in ('second_yellow', 'red_direct')}
        for lato in ('casa', 'ospite'):
            for g in p['distinte'][lato]:
                x = giocatori.setdefault(g['id'], {'id': g['id'], 'nome': nomi[g['id']][0], 'cognome': nomi[g['id']][1],
                                                   'squadra': None, 'portiere': False, 'numero': '', 'distinte': 0,
                                                   'presenze': 0, 'titolare': 0, 'minuti': 0, 'gol': 0})
                x['squadra'] = p[lato]
                x['portiere'] = x['portiere'] or g['portiere']
                x['numero'] = g['numero'] or x['numero']
                x['distinte'] += 1
                if g['titolare']:
                    fine = uscite.get(g['id']) or espulsi.get(g['id']) or 90
                    x['presenze'] += 1; x['titolare'] += 1; x['minuti'] += fine
                elif g['id'] in entrate:
                    fine = uscite.get(g['id']) or espulsi.get(g['id']) or 90
                    x['presenze'] += 1; x['minuti'] += max(1, fine - entrate[g['id']])
        for e in p['eventi']:
            if e[2] == 'goal':
                giocatori[e[0]]['gol'] += 1
    for gid, pos in schede.items():
        if pos and gid in giocatori:
            giocatori[gid]['ruoloFonte'] = pos

    # controllo: gol + autogol = risultato
    errori = 0
    giocate = [p for p in partite if p.get('risultato')]
    for p in giocate:
        dove = {g['id']: lato for lato in ('casa', 'ospite') for g in p['distinte'][lato]}
        fatti = {'casa': 0, 'ospite': 0}
        for e in p['eventi']:
            if e[2] == 'goal':
                fatti[dove[e[0]]] += 1
            elif e[2] == 'own_goal':
                fatti['ospite' if dove[e[0]] == 'casa' else 'casa'] += 1
        if [fatti['casa'], fatti['ospite']] != p['risultato']:
            errori += 1
            avvisi.append(f"partita {p['id']} ({p['casa']}-{p['ospite']}): eventi {fatti['casa']}-{fatti['ospite']}, risultato {p['risultato'][0]}-{p['risultato'][1]}")

    # classifica come la mostra la federazione
    t = solo_testo(prendi(f'/competitions/{CAMPIONATO}'))
    t = t[t.find('Team P W D L GD PTS') + 19:t.find('RESULTS')]
    classifica = [{'posizione': i + 1, 'squadra': sid(squadra(n)), 'giocate': int(a), 'vinte': int(b), 'pari': int(c),
                   'perse': int(d), 'differenza': int(e), 'punti': int(f)}
                  for i, (n, a, b, c, d, e, f) in enumerate(re.findall(r"(.+?) (\d+) (\d+) (\d+) (\d+) (-?\d+) (\d+)\s*", t))]

    nomi_sq = sorted({squadra(n) for n in SQUADRE})
    USCITA.mkdir(parents=True, exist_ok=True)
    scrivi = lambda nome, dati: (USCITA / nome).write_text(json.dumps(dati, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    fonte = 'Gibraltar FA (gibraltarfa.com, dati COMET)'
    scrivi('squadre.json', {'fonte': fonte, 'competizione': 'Gibraltar Football League 2026/27',
                            'squadre': [{'id': sid(n), 'nome': n} for n in nomi_sq]})
    scrivi('giocatori.json', {'fonte': fonte, 'nota': 'ruolo D/C/A assente nella fonte (ruoloFonte solo per pochi)',
                              'giocatori': sorted(giocatori.values(), key=lambda g: (g['squadra'], g['cognome']))})
    scrivi('partite.json', {'fonte': fonte, 'calendario': SITO + CALENDARIO,
                            'nota': 'giornata = ordine in cui si gioca; gw = numero ufficiale GFA (GW1 e GW3 scambiate)',
                            'partite': partite})
    scrivi('classifica.json', {'fonte': fonte, 'classifica': classifica})

    print(f'gibilterra: {len(nomi_sq)} squadre, {len(giocatori)} giocatori, {len(partite)} partite '
          f'({len(giocate)} giocate, {len(giocate) - errori} con i gol che tornano), {max(ordine.values())} giornate')
    for a in avvisi:
        print('AVVISO', a)
    if '--controlla' in sys.argv and errori:
        sys.exit(1)


if __name__ == '__main__':
    main()
