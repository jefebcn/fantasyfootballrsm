# FantaTitano Gibilterra: ruoli e valori da Transfermarkt agganciati ai giocatori dei referti GFA (copia di malta-ruoli.py).
#   python3 scripts/gibilterra-ruoli.py   -> data/gibilterra/ruoli.json
# Entrate: data/gibilterra/transfermarkt.json (rose 2026/27), data/gibilterra/giocatori.json (GFA).
# Aggancio: stessa squadra, poi nome (tutte le parole di Transfermarkt nel nome MFA, oppure
# meta' delle parole + stesso numero); i soprannomi di una parola (Dodo, Foguete) col numero.
# Chi e' nei referti ma non nelle rose resta "senza_ruolo": il ruolo lo decide Alex in
# "a_mano" (si conserva fra un giro e l'altro); i portieri si sanno dal referto.
# "fonti_a_mano" {id GFA: {testata, url, testo}}: da dove viene un ruolo messo a mano (mai inventati).
# "abbina_a_mano" {id GFA: profilo Transfermarkt}: stesso giocatore anche con squadra diversa
# (trasferito; vale la squadra dei referti). Si conserva anche questo.
import json, unicodedata, re, difflib, collections, os
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'gibilterra')
tm = json.load(open(f'{R}/transfermarkt.json'))['giocatori']
sq = {s['id']: s['nome'] for s in json.load(open(f'{R}/squadre.json'))['squadre']}
gi = json.load(open(f'{R}/giocatori.json'))['giocatori']
vecchio = json.load(open(f'{R}/ruoli.json')) if os.path.exists(f'{R}/ruoli.json') else {}
RU = {'Goalkeeper': 'P', 'Centre-Back': 'D', 'Right-Back': 'D', 'Left-Back': 'D', 'Defender': 'D',
      'Central Midfield': 'C', 'Attacking Midfield': 'C', 'Defensive Midfield': 'C', 'Midfielder': 'C',
      'Left Midfield': 'C', 'Right Midfield': 'C',
      'Centre-Forward': 'A', 'Striker': 'A', 'Second Striker': 'A', 'Left Winger': 'A', 'Right Winger': 'A'}
def parole(s):
    s = unicodedata.normalize('NFKD', s.replace('Đ', 'D').replace('đ', 'd')).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z ]', ' ', s).split()
chiave = lambda s: re.sub(r'[^a-z]', '', s.lower())
CL = {chiave(v): k for k, v in sq.items()}
per = collections.defaultdict(list)
for g in gi: per[g['squadra']].append(g)
def punti(g, t):
    a, b = set(parole(g['nome'] + ' ' + g['cognome'])), set(parole(t['giocatore']))
    tok = len(a & b) / max(1, min(len(a), len(b)))
    r = difflib.SequenceMatcher(None, ' '.join(sorted(a)), ' '.join(sorted(b))).ratio()
    num = bool(g.get('numero')) and t['numero'] is not None and str(t['numero']) == g['numero']
    return tok + 0.5 * r + (0.6 if num else 0), tok, r, num
dati = lambda t: {'ruolo': RU[t['posizione']], 'posizione': t['posizione'], 'valore': t['valore'], 'nascita': t['nascita']}
coppie = []
for i, t in enumerate(tm):
    for g in per[CL[chiave(t['squadra'])]]:
        p = punti(g, t)
        if p[1] >= 1 or (p[1] >= 0.5 and p[3]) or (p[3] and p[2] >= 0.5): coppie.append((p[0], i, g))
coppie.sort(key=lambda x: -x[0])
presi, usati, giocatori = set(), set(), {}
abbina = vecchio.get('abbina_a_mano', {})
for mid, prof in abbina.items():
    i = next(i for i, t in enumerate(tm) if t.get('profilo') == prof)
    presi.add(i); usati.add(int(mid)); giocatori[mid] = dati(tm[i])
for _, i, g in coppie:
    if i in presi or g['id'] in usati: continue
    presi.add(i); usati.add(g['id']); giocatori[str(g['id'])] = dati(tm[i])
for i, t in enumerate(tm):
    if i in presi or t['numero'] is None or len(t['giocatore'].split()) > 1: continue
    c = [g for g in per[CL[chiave(t['squadra'])]] if g['id'] not in usati and g.get('numero') == str(t['numero'])]
    if len(c) == 1: presi.add(i); usati.add(c[0]['id']); giocatori[str(c[0]['id'])] = dati(t)
nuovi = []
for i, t in enumerate(tm):
    if i in presi: continue
    p = t['giocatore'].split(' ', 1)
    nuovi.append({'squadra': CL[chiave(t['squadra'])], 'nome': p[0] if len(p) > 1 else '', 'cognome': p[-1],
                  'numero': str(t['numero']) if t['numero'] is not None else None, **dati(t)})
senza = [{'id': g['id'], 'squadra': sq[g['squadra']], 'giocatore': f"{g['nome']} {g['cognome']}", 'numero': g.get('numero'), 'minuti': g['minuti']}
         for g in sorted(gi, key=lambda g: -g['minuti']) if g['id'] not in usati and str(g['id']) not in vecchio.get('a_mano', {}) and g['minuti'] > 0 and not g['portiere']]
out = {'fonte': 'Transfermarkt (ruoli, valori) + GFA (giocatori dei referti)',
       'regola': 'P portiere; D difensori e terzini; C centrocampisti (anche trequartisti); A punte e ali',
       'a_mano': vecchio.get('a_mano', {}), 'fonti_a_mano': vecchio.get('fonti_a_mano', {}), 'abbina_a_mano': abbina, 'giocatori': giocatori, 'nuovi': nuovi, 'senza_ruolo': senza}
json.dump(out, open(f'{R}/ruoli.json', 'w'), ensure_ascii=False, indent=0)
print('agganciati', len(giocatori), 'solo nelle rose', len(nuovi), 'nei referti senza ruolo (con minuti)', len(senza))
