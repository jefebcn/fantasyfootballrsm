# Prova grafica di FantaTitano Malta (docs/malta/STATO.md): converte data/malta/ nel formato
# dei file generati dell'app sammarinese e prepara lingua inglese e stemmi. Non tocca il repo:
#   python3 docs/malta/prova-grafica/genera.py . /tmp/malta-prova
#   node -r ./prove/strumenti/servi-da-disco.cjs docs/malta/prova-grafica/gira.cjs
# Ruoli e quotazioni qui sono PROVVISORI (stimati), solo per vedere le schermate.
import json, re, sys, os
R = sys.argv[1]; OUT = sys.argv[2]; os.makedirs(OUT, exist_ok=True)
sq = json.load(open(f'{R}/data/malta/squadre.json'))['squadre']
gi = json.load(open(f'{R}/data/malta/giocatori.json'))['giocatori']
pa = json.load(open(f'{R}/data/malta/partite.json'))['partite']
def slug(n): return re.sub(r'[^a-z]', '', n.lower().split()[0] if n.startswith(('Birzebbuga','Zabbar','Hamrun','Gzira','Sliema')) else n.lower())
SHORT = {'Balzan':'BAL','Birkirkara':'BKR','Birzebbuga St.Peter\'s':'BZB','Gzira United':'GZI','Mosta':'MOS','Zabbar St.Patrick':'ZAB',
 'Floriana':'FLO','Hamrun Spartans':'HAM','Hibernians':'HIB','Marsaxlokk':'MXK','Sliema Wanderers':'SLI','Valletta':'VAL'}
COL = {'Balzan':'#C8102E','Birkirkara':'#E2B007','Birzebbuga St.Peter\'s':'#1F4E9C','Gzira United':'#7A1F3D','Mosta':'#1D4F8A','Zabbar St.Patrick':'#2E8B57',
 'Floriana':'#2E8B57','Hamrun Spartans':'#B03A2E','Hibernians':'#222222','Marsaxlokk':'#3B8ED0','Sliema Wanderers':'#3AA6E0','Valletta':'#C9A227'}
club = {s['id']: slug(s['nome']) for s in sq}
# ruolo PROVVISORIO (solo per la prova): portiere dalla fonte, gli altri stimati dal numero di maglia e dai gol
def ruolo(g):
    if g['portiere']: return 'P'
    n = int(g['numero']) if (g.get('numero') or '').isdigit() else 0
    if g['gol'] >= 3 or n in (7, 9, 11, 19, 99): return 'A'
    if n in (2, 3, 4, 5, 6, 13, 15, 22, 23, 24, 26, 33, 44): return 'D'
    if n in (8, 10, 14, 16, 17, 18, 20, 21, 27, 28): return 'C'
    return 'DCA'[n % 3]
gi.sort(key=lambda g: (club[g['squadra']], 'PDCA'.index(ruolo(g)), -g['minuti']))
pid = {}; per = {}; righe = []
for g in gi:
    c = club[g['squadra']]; per[c] = per.get(c, 0) + 1; pid[g['id']] = f'{c}_{per[c]}'
    q = max(5, min(40, round(4 + g['minuti'] / 70 + g['gol'] * 1.5)))
    righe.append([c, g['nome'], g['cognome'], ruolo(g), q, None])
J = lambda x: json.dumps(x, ensure_ascii=False)
open(f'{OUT}/listone-dati.js','w').write('export const LISTONE = [\n' + ',\n'.join(J(r) for r in righe) + '\n];\n')
open(f'{OUT}/listone-extra.js','w').write('export const LISTONE_EXTRA = [];\n')
from datetime import datetime, timezone, timedelta
def iso(d):
    t = datetime.fromisoformat(d.replace('Z','+00:00')).astimezone(timezone(timedelta(hours=1)))
    return t.isoformat()
pa.sort(key=lambda p: (p['giornata'], p['data']))
G = max(p['giornata'] for p in pa)
cal = [[p['giornata'], club[p['casa']], club[p['ospite']], iso(p['data']), p['stadio'].split(',')[0],
        *(p['risultato'] or [None, None])] for p in pa]
open(f'{OUT}/calendario-dati.js','w').write(f'export const GIORNATE = {G};\nexport const CALENDARIO = [\n' + ',\n'.join(J(r) for r in cal) + '\n];\n')
ref = []
for p in pa:
    if not p['risultato']: continue
    d = p['distinte']; tit = [[pid[x['id']] for x in d[l] if x['titolare'] and x['id'] in pid] for l in ('casa','ospite')]
    ev = [[pid[e[0]], e[1] or 45, e[2]] for e in p['eventi'] if e[0] in pid]
    ca = [[pid[c[0]], pid[c[1]], c[2] or 60] for c in p['cambi'] if c[0] in pid and c[1] in pid]
    ref.append({'g': p['giornata'], 'casa': club[p['casa']], 'ospite': club[p['ospite']], 'arbitro': p.get('arbitro') or '', 'titolari': tit, 'eventi': ev, 'cambi': ca})
open(f'{OUT}/eventi-dati.js','w').write('export const REFERTI = [\n' + ',\n'.join(J(r) for r in ref) + '\n];\n')
clubs = ',\n'.join(f"  {{ id: '{club[s['id']]}', name: {J(s['nome'])}, shortName: '{SHORT[s['nome']]}', color: '{COL[s['nome']]}', strength: 3 }}" for s in sq)
d = open(f'{R}/src/data.js').read()
d = re.sub(r'export const CLUBS = \[.*?\n\];', 'export const CLUBS = [\n' + clubs + '\n];', d, flags=re.S)
d = re.sub(r"export const VENUES = \[.*?\];", "export const VENUES = ['Ta\\' Qali', 'Hamrun', 'Mosta', 'Tedesco'];", d)
d = d.replace("new Date('2026-09-05T15:00:00+02:00')", "new Date('2026-08-14T18:00:00+02:00')")
open(f'{OUT}/data.js','w').write(d)
print('giocatori', len(righe), 'partite', len(cal), 'referti', len(ref), 'giornate', G, {k: sum(1 for r in righe if r[3]==k) for k in 'PDCA'})

# lingua inglese: lingua.js con il dizionario di en.json
QUI = os.path.dirname(os.path.abspath(__file__))
src = open(f'{R}/src/lingua.js').read()
for a, b in [("import { ES } from './lingue/es.js';", "import { EN } from '/mt/en.js';"), ("const DIZIONARI = { es: ES };", "const DIZIONARI = { en: EN };"),
             ("return /^es\\b/i.test(nav) ? 'es' : 'it';", "return 'en';"), ("(attuale === 'es' ? 'es-ES' : 'it-IT')", "(attuale === 'en' ? 'en-GB' : 'it-IT')")]:
    assert a in src, a; src = src.replace(a, b)
open(f'{OUT}/lingua.js', 'w').write(src)
open(f'{OUT}/en.js', 'w').write('export const EN = ' + open(f'{QUI}/en.json').read() + ';\n')
# stemmi dal Match Centre (solo per la prova privata: per pubblicarli serve il permesso)
import subprocess
os.makedirs(f'{OUT}/stemmi', exist_ok=True)
for s in sq:
    f = f"{OUT}/stemmi/{club[s['id']]}.png"
    if not os.path.exists(f): subprocess.run(['curl', '-s', '-o', f, s['stemma']], check=True)
