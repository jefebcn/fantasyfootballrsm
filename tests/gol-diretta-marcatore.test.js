// 29/11, 10ª giornata: tre storie dei gol col marcatore sbagliato, mentre il
// referto finale FSGC e l'app erano giusti.
//   Libertas–Domagnano 35': storia N. Bonetti, referto D. Babboni
//   Libertas–Domagnano 90': storia L. Contadini, referto S. Nanni
//   La Fiorita–Tre Penne 40': storia L. Pastorelli (l'assist), referto R. Pieri
// Le pagine finali (tests/fsgc/*-1129.html) il parser le legge giuste: i nomi
// sbagliati li ha scritti la FSGC in diretta e poi li ha corretti (alle 15:51
// il gol di Contadini e' sparito dalla pagina, riga ANNULLATO nel log). Qui:
// il parser su quelle pagine e su due varianti, l'attesa col marcatore fermo,
// il controllo «goal, non assist», la storia rifatta dopo una correzione e il
// crollo del turno (KeyError 'bruciati').
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const PRELUDIO = `
import importlib.util, json, sys
def carica(nome, file):
    spec = importlib.util.spec_from_file_location(nome, file)
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m
fsgc = carica('fsgc', 'scripts/importa-fsgc.py')
diretta = carica('diretta', 'scripts/gol-in-diretta.py')
dati = json.load(sys.stdin)
`;
const py = (codice, dati = {}) => JSON.parse(execFileSync('python3', ['-c', PRELUDIO + codice],
  { encoding: 'utf8', input: JSON.stringify(dati) }));

// Il tabellino di una pagina salvata, con l'indice vero dei giocatori.
// Il parser delle pagine usa BeautifulSoup. Su GitHub c'e'; nel controllo
// di Vercel (scripts/vercel-controlla.sh) no: senza questo le quattro prove
// del parser sono rosse lassu' e fermano OGNI deploy (14-15/12). Dove bs4
// manca saltano solo quelle; il resto del file gira dappertutto.
const haBs4 = (() => { try { execFileSync('python3', ['-c', 'import bs4'], { stdio: 'ignore' }); return true; } catch { return false; } })();
const CON_BS4 = { skip: !haBs4 && 'manca bs4 (build di Vercel): il parser si prova in CI' };

const tabellino = (html, squadre) => py(`
t = fsgc.tabellino('salvata', fsgc.indice_giocatori(), tuple(dati['squadre']), html=dati['html'])
print(json.dumps({'eventi': t['eventi'], 'sospetti': t['sospetti'], 'mancanti': t['mancanti'],
                  'controlli': {f'{p}-{m}-{tipo}': diretta.controllo_marcatore(t, p, m, tipo) for p, m, tipo in dati.get('prova', [])}}))
`, { html, squadre, prova: PROVA });
const PROVA = [['trepenne_24', 40, 'goal'], ['trepenne_13', 40, 'goal'],
  ['domagnano_23', 35, 'goal'], ['domagnano_21', 35, 'goal'], ['domagnano_9', 90, 'goal'], ['domagnano_15', 90, 'goal']];

const FIORITA = readFileSync('tests/fsgc/la-fiorita-tre-penne-1129.html', 'utf8');
const LIBERTAS = readFileSync('tests/fsgc/libertas-domagnano-1129.html', 'utf8');
const gol = (t) => t.eventi.filter((e) => e[2] === 'goal' || e[2] === 'assist');

test('Libertas–Domagnano: al 35\' Babboni e al 90\' Nanni, non Bonetti e Contadini', CON_BS4, () => {
  const t = tabellino(LIBERTAS, ['libertas', 'domagnano']);
  assert.deepEqual(gol(t), [['domagnano_9', 90, 'goal'], ['domagnano_23', 35, 'goal'], ['libertas_12', 19, 'goal']]);
  assert.deepEqual(t.mancanti, {});
  assert.equal(t.controlli['domagnano_23-35-goal'], null);
  assert.equal(t.controlli['domagnano_9-90-goal'], null);
  assert.match(t.controlli['domagnano_21-35-goal'], /non ha un evento goal/);
  assert.match(t.controlli['domagnano_15-90-goal'], /non ha un evento goal/);
});

test('La Fiorita–Tre Penne: al 40\' il gol e\' di Pieri, Pastorelli fa l\'assist', CON_BS4, () => {
  const t = tabellino(FIORITA, ['lafiorita', 'trepenne']);
  assert.deepEqual(gol(t), [['lafiorita_17', 86, 'goal'], ['trepenne_13', 40, 'assist'], ['trepenne_24', 40, 'goal']]);
  assert.deepEqual(t.sospetti, []);
  assert.equal(t.controlli['trepenne_24-40-goal'], null);
  assert.match(t.controlli['trepenne_13-40-goal'], /non ha un evento goal/);
});

// Il blocco dell'assist e quello del gol, al 40', come sono sulla pagina.
const ASSIST_E_GOL = /<div class="align-items-center">\s*<i class="fa-solid fa-handshake[^]*?pastorelli-lorenzo[^]*?<\/div>\s*<div class="align-items-center">\s*(<i class="fa-solid fa-futbol[^]*?pieri-riccardo[^]*?<\/a>\s*<\/div>)/;

test('assist e gol nello stesso blocco: il gol resta a Pieri', CON_BS4, () => {
  assert.match(FIORITA, ASSIST_E_GOL, 'la pagina salvata ha i due blocchi del 40\'');
  // un solo <div> con dentro «Assist L. Pastorelli Gol R. Pieri»
  const unito = FIORITA.replace(ASSIST_E_GOL, (tutto) => tutto.replace(/<\/a>\s*<\/div>\s*<div class="align-items-center">/, '</a>'));
  assert.notEqual(unito, FIORITA);
  const t = tabellino(unito, ['lafiorita', 'trepenne']);
  assert.deepEqual(gol(t), [['lafiorita_17', 86, 'goal'], ['trepenne_13', 40, 'assist'], ['trepenne_24', 40, 'goal']]);
  assert.equal(t.controlli['trepenne_24-40-goal'], null);
});

test('un «Gol» con l\'icona dell\'assist non diventa una storia', CON_BS4, () => {
  const strano = FIORITA.replace(ASSIST_E_GOL, (tutto, g) => tutto.replace(g, g.replace('fa-futbol', 'fa-handshake')));
  const t = tabellino(strano, ['lafiorita', 'trepenne']);
  assert.deepEqual(t.sospetti.map((s) => s.slice(0, 3)), [['trepenne_24', 40, 'goal']]);
  assert.match(t.controlli['trepenne_24-40-goal'], /icona/);
});

test('chi risulta anche autore dell\'assist dello stesso gol non va in storia', () => {
  const r = py(`print(json.dumps(diretta.controllo_marcatore({'eventi': dati['eventi']}, 'trepenne_13', 40, 'goal')))`,
    { eventi: [['trepenne_13', 40, 'assist'], ['trepenne_13', 40, 'goal']] });
  assert.match(r, /assist/);
});

test('il gol esce solo col marcatore fermo da 3 minuti; se cambia, si riparte', () => {
  // Il 90' di Libertas–Domagnano: prima Contadini, poi la FSGC scrive Nanni.
  const r = py(`
stato, x, k = {}, 'g-dom-2', '10-libertas-domagnano'
giri = []
for ora, impronta in dati['giri']:
    giri.append(sorted(diretta.fermi(stato, k, {k + '-domagnano-2': impronta}, ora)))
print(json.dumps({'giri': giri, 'stabile': diretta.STABILE}))
`, { giri: [[0, '90-domagnano_15'], [15, '90-domagnano_15'], [75, '90-domagnano_9'], [240, '90-domagnano_9'], [255, '90-domagnano_9']] });
  assert.equal(r.stabile, 180);
  // a 15 s Contadini non esce piu' (prima usciva al secondo giro); a 75 s
  // la FSGC scrive Nanni e l'attesa riparte; esce Nanni a 255 s (75 + 180).
  assert.deepEqual(r.giri, [[], [], [], [], ['10-libertas-domagnano-domagnano-2']]);
});

test('marcatore cambiato dopo la storia: CORRETTO e una storia nuova, al massimo due volte', () => {
  const r = py(`
stato = {'usciti': {'k-domagnano-2': 'domagnano_15'}}
visti = ['k-domagnano-1', 'k-domagnano-2']
righe1 = diretta.corretti(stato, 'k', {'k-domagnano-1': ('domagnano_23', 35, 'goal'), 'k-domagnano-2': ('domagnano_9', 90, 'goal')}, visti)
dopo1 = list(visti)
stato['usciti']['k-domagnano-2'] = 'domagnano_9'; visti.append('k-domagnano-2')
diretta.corretti(stato, 'k', {'k-domagnano-2': ('domagnano_15', 90, 'goal')}, visti)
stato['usciti']['k-domagnano-2'] = 'domagnano_15'; visti.append('k-domagnano-2')
righe3 = diretta.corretti(stato, 'k', {'k-domagnano-2': ('domagnano_9', 90, 'goal')}, visti)
print(json.dumps({'righe1': righe1, 'dopo1': dopo1, 'righe3': righe3, 'visti': visti, 'bruciati': stato['bruciati']}))
`);
  assert.equal(r.righe1.length, 1);
  assert.match(r.righe1[0], /^CORRETTO k-domagnano-2: storia uscita con domagnano_15, la FSGC ora scrive domagnano_9/);
  assert.deepEqual(r.dopo1, ['k-domagnano-1'], 'il gol torna da fare, l\'altro no');
  assert.match(r.righe3[0], /troppe correzioni/);
  assert.ok(r.visti.includes('k-domagnano-2'), 'alla terza correzione niente storia nuova');
  assert.deepEqual(r.bruciati, { 'k-domagnano-2': 2 });
});

test('il primo gol tolto della stagione non fa cadere il turno (KeyError bruciati)', () => {
  const r = py(`
stato = {}
print(json.dumps([diretta.brucia(stato, 'x'), diretta.brucia(stato, 'x'), stato]))
`);
  assert.deepEqual(r, [1, 2, { bruciati: { x: 2 } }]);
});
