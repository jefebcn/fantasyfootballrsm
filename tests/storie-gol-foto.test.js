// Le storie dei gol con la foto FSGC (Alex, 7/11): dietro il marcatore o la
// sua squadra, sotto il risultato, «Marcatore: D. Babboni» e i numeri del gol.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { chipDelGol, fattiDelGol, htmlFoto, sigla } from '../social/gol/storia-gol.mjs';

const referto = {
  g: 8, casa: 'faetano', ospite: 'domagnano',
  eventi: [['domagnano_23', 52, 'goal']], titolari: [[], []], cambi: [],
};

test('la sigla è iniziale e cognome intero', () => {
  assert.equal(sigla('domagnano_23'), 'D. Babboni');
  assert.equal(sigla('virtus_5'), 'U. De Lucia');
  // omonimi della Folgore: il nome intero, se no Augusto e Azael sono tutti e due «A. Garcia Rufer»
  assert.equal(sigla('folgore_23'), 'Augusto Garcia Rufer');
  assert.equal(sigla('folgore_14'), 'Azael Garcia Rufer');
});

test('con la foto il marcatore e i suoi numeri ci sono anche senza consenso', () => {
  const senza = fattiDelGol(referto, 0, {});
  const con = fattiDelGol(referto, 0, { tutti: true });
  assert.ok(!senza.fatti.some((f) => f.chiave === 'stagione'));
  assert.ok(con.fatti.some((f) => f.chiave === 'stagione'));
  assert.equal(con.sigla, 'D. Babboni');
  const html = htmlFoto({ ...con, n: 0 }, { file: '/tmp/foto.jpg', credito: '©FSGC/Palmieri', centro: 0.46 });
  // 13/12: il protagonista e' il marcatore, la squadra sta sotto
  assert.match(html, /<h1>GOL!<\/h1><h2>Babboni<\/h2><div class="chi">Domagnano<\/div>/);
  assert.match(html, /Foto ©FSGC \/ Palmieri/);
  assert.match(html, /object-position:46%/);
  assert.match(html, /class="eroe"/);
  // 13/12 (Rivas): il punto «centro» va nel mezzo della parte nitida, non dietro le scritte
  assert.match(html, /880-46\/100\*W/);
  // 13/12 (Hassler, Scarpellini): le scritte nella colonna di sinistra, il giocatore libero a destra
  assert.match(html, /h2\{width:640px/);
  assert.match(html, /scrollWidth>640/);
  assert.match(html, /\.chip\{min-width:460px;max-width:640px/);
  assert.match(html, /CONTROLLA LA TUA ROSA/);
  assert.doesNotMatch(html, /Link in bio|fantatitano\.site/i);
});

test('storia con la foto: al massimo tre chip, prima il marcatore, poi il fantacalcio, poi la partita', () => {
  const r = { g: 13, casa: 'juvenes', ospite: 'academy', eventi: [['juvenes_10', 9, 'goal']], titolari: [[], []], cambi: [] };
  const s = fattiDelGol(r, 0, { tutti: true, possesso: { juvenes_10: 11 }, squadre: 40 });
  const chip = chipDelGol(s);
  assert.ok(chip.length <= 3);
  assert.match(chip[0], /GOL IN CAMPIONATO$/);
  assert.equal(chip[1], '11 SQUADRE IN ROSA');
  assert.equal(chip[2], 'VANTAGGIO');
  // niente numeri della squadra (classifica, media) nei chip
  assert.ok(!chip.some((c) => /POSTO|MEDIA/.test(c)));
});

test('il chip dell assist nomina chi ha fatto l assist, non «ASSIST DI ASSIST» (Scarpellini, 13/12)', () => {
  const r = { g: 13, casa: 'juvenes', ospite: 'academy', eventi: [['juvenes_10', 9, 'goal'], ['juvenes_11', 9, 'assist']], titolari: [[], []], cambi: [] };
  const chip = chipDelGol(fattiDelGol(r, 0, { tutti: true }));
  assert.ok(chip.includes(`ASSIST DI ${sigla('juvenes_11')}`.toUpperCase()), chip.join(' | '));
  assert.ok(!chip.some((c) => /ASSIST DI ASSIST/.test(c)));
});

test('storia con la foto della squadra o autogol: niente ritaglio grande, il nome è della squadra', () => {
  const r = { g: 13, casa: 'folgore', ospite: 'trepenne', eventi: [['folgore_14', 60, 'own_goal']], titolari: [[], []], cambi: [] };
  const s = fattiDelGol(r, 0, { tutti: true });
  const html = htmlFoto({ ...s, n: 0 }, { file: '/tmp/foto.jpg', credito: '©FSGC/Novelli', centro: 0.5, tipo: 'squadra' });
  assert.doesNotMatch(html, /class="eroe"/);
  assert.match(html, /class="intera"/); assert.doesNotMatch(html, /stemmone/);
  assert.match(html, /<h2>Tre Penne<\/h2><div class="chi">Autogol di Azael Garcia Rufer<\/div>/);
  const conLui = fattiDelGol({ ...r, eventi: [['folgore_14', 60, 'goal']] }, 0, { tutti: true });
  assert.doesNotMatch(htmlFoto({ ...conLui, n: 0 }, { file: '/tmp/f.jpg', credito: '©FSGC/Novelli', tipo: 'squadra' }), /class="eroe"/,
    'foto di gruppo: nessun compagno in grande col nome del marcatore');
});

test('le foto scelte a mano: giocatore, poi squadra di gruppo, poi niente', () => {
  const py = (pid) => JSON.parse(execFileSync('python3', ['-c', `
import importlib.util, json
s = importlib.util.spec_from_file_location('f', 'scripts/foto_gol.py'); f = importlib.util.module_from_spec(s); s.loader.exec_module(f)
x = f.foto_per(${JSON.stringify(pid)}, None, f.giocatori())
print(json.dumps(x and {'tipo': x['tipo'], 'credito': x['credito'], 'fronte': bool(x.get('fronte'))}))`], { encoding: 'utf8' }));
  assert.deepEqual(py('folgore_9'), { tipo: 'giocatore', credito: '©FSGC/Palmieri', fronte: false });
  assert.deepEqual(py('juvenes_10'), { tipo: 'giocatore', credito: '©FSGC/Caminiti', fronte: true }, 'il ritaglio di fronte passa davanti');
  assert.deepEqual(py('domagnano_23'), { tipo: 'giocatore', credito: '©FSGC/MovieByDaniels', fronte: true });
  assert.equal(py('libertas_4')?.tipo, 'squadra'); // libertas_2 dal 17/11 ha la sua foto nel catalogo
  assert.equal(py('murata_2')?.tipo, 'squadra');
  assert.equal(py('nessuno_1'), null, 'squadra senza foto di gruppo: niente foto');
});

test('ogni foto degli elenchi ha credito FSGC, indirizzo e taglio', () => {
  for (const f of ['social/gol/foto-giocatori.json', 'social/gol/foto-squadre.json']) {
    for (const [k, v] of Object.entries(JSON.parse(readFileSync(f, 'utf8')))) {
      if (k.startsWith('_')) continue;
      for (const x of v) {
        assert.match(x.credito, /^©(FSGC\/)?\S/, `${k}: credito`);
        assert.match(x.foto, /^https:\/\//, `${k}: indirizzo`);
        assert.ok(x.centro >= 0 && x.centro <= 1, `${k}: centro`);
        // solo calcio della prima squadra: il Murata del futsal ha lo stesso nome e altri giocatori
        const slug = x.foto.match(/\/cdn\/news\/([^/]+)\//)?.[1];
        if (slug) assert.match(slug, /^(campionato|coppa-titano|supercoppa)/, `${k}: articolo ${slug}`);
      }
    }
  }
});

// 21/11: le frasi giuste per il gol (Alex, «sistema tutto prima di domani»).
// il referto FSGC elenca i gol dal piu' recente: qui si scrivono in ordine e si girano
const partita = (eventi) => ({ g: 9, casa: 'cosmos', ospite: 'faetano', eventi: [...eventi].reverse(), titolari: [[], []], cambi: [] });
const momento = (r, k) => fattiDelGol(r, k, { tutti: true }).fatti.find((f) => f.chiave === 'momento');

test('«riapre la partita» solo se resta un gol da recuperare', () => {
  const r = partita([['cosmos_21', 62, 'goal'], ['cosmos_21', 71, 'goal'], ['cosmos_19', 75, 'goal'], ['faetano_25', 85, 'goal']]);
  assert.deepEqual([momento(r, 3).valore, momento(r, 3).testo], ['-2', 'gol della bandiera']);
  const presto = partita([['cosmos_21', 10, 'goal'], ['cosmos_21', 20, 'goal'], ['cosmos_19', 25, 'goal'], ['faetano_25', 30, 'goal']]);
  assert.equal(momento(presto, 3).testo, 'accorcia le distanze');
  const uno = partita([['cosmos_21', 10, 'goal'], ['faetano_25', 30, 'goal']]);
  assert.equal(momento(uno, 1).valore, 'PAREGGIO');
  const due = partita([['cosmos_21', 10, 'goal'], ['cosmos_19', 20, 'goal'], ['faetano_25', 30, 'goal']]);
  assert.deepEqual([momento(due, 2).valore, momento(due, 2).testo], ['-1', 'riapre la partita']);
});

test('la media è della squadra e il capocannoniere ha una riga sola', () => {
  const r = partita([['cosmos_21', 62, 'goal'], ['cosmos_21', 71, 'goal']]);
  const f = fattiDelGol(r, 1, { tutti: true }).fatti;
  assert.ok(!f.some((x) => x.testo === 'gol a partita finora'));
  const media = fattiDelGol(r, 1, { tutti: true }).fatti.find((x) => x.chiave === 'media');
  if (media) assert.equal(media.testo, 'media gol della squadra');
  const numeri = f.filter((x) => x.chiave === 'stagione' || x.chiave === 'marcatori');
  assert.equal(numeri.length, 1);
});

test('le storie usano solo foto controllate: di fronte o verificate, mai scartate', () => {
  // Alex, 13/12: «controlla sempre che esca con la persona giusta e che si veda».
  // Una foto aggiunta senza controllo non esce: c'e' la foto di squadra.
  const fuori = JSON.parse(execFileSync('python3', ['-c', `
import importlib.util, json
s = importlib.util.spec_from_file_location('f', 'scripts/foto_gol.py'); f = importlib.util.module_from_spec(s); s.loader.exec_module(f)
g = f.giocatori(); d = json.load(open('social/gol/foto-giocatori.json'))
out = []
for pid in d:
    if pid.startswith('_'): continue
    x = f.foto_per(pid, None, g)
    if x and x['tipo'] == 'giocatore' and (x.get('scartata') or not (x.get('fronte') or x.get('verificata'))): out.append(pid)
f._elenco = lambda nome, _v=f._elenco: {'prova_1': [{'id': 1, 'foto': 'https://x/y.jpg', 'credito': '©FSGC', 'centro': 0.5}]} if nome == 'foto-giocatori.json' else _v(nome)
x = f.foto_per('prova_1', None, {})
if x and x['tipo'] == 'giocatore': out.append('prova_1 non controllata')
print(json.dumps(out))`], { encoding: 'utf8' }));
  assert.deepEqual(fuori, []);
});

test('nella stessa giornata il secondo gol non riusa la foto del primo (doppietta di Hassler, 13/12)', () => {
  const r = JSON.parse(execFileSync('python3', ['-c', `
import importlib.util, json
s = importlib.util.spec_from_file_location('f', 'scripts/foto_gol.py'); f = importlib.util.module_from_spec(s); s.loader.exec_module(f)
f._elenco = lambda nome, _v=f._elenco: {'prova_1': [
    {'id': 1, 'foto': 'https://x/1.jpg', 'credito': '©FSGC', 'centro': 0.5, 'verificata': '13/12'},
    {'id': 2, 'foto': 'https://x/2.jpg', 'credito': '©FSGC', 'centro': 0.5, 'verificata': '13/12'}]} if nome == 'foto-giocatori.json' else _v(nome)
a = f.foto_per('prova_1', None, {})
b = f.foto_per('prova_1', None, {}, [a['id']])
c = f.foto_per('prova_1', None, {}, [1, 2])
print(json.dumps([a['id'], b['id'], (c or {}).get('tipo')]))`], { encoding: 'utf8' }));
  // la prima, poi l'altra; finite le sue, la foto di squadra (mai la stessa due volte)
  assert.equal(r[0], 1);
  assert.equal(r[1], 2);
  assert.notEqual(r[2], 'giocatore');
});

test('foto di squadra con pochi giocatori: prima una di gruppo, se no sfocata, mai uno nitido col nome di un altro (Baldazzi, 13/12)', () => {
  const r = JSON.parse(execFileSync('python3', ['-c', `
import importlib.util, json
s = importlib.util.spec_from_file_location('f', 'scripts/foto_gol.py'); f = importlib.util.module_from_spec(s); s.loader.exec_module(f)
print(json.dumps([[c, (f.foto_squadra(c) or {}).get('sfocata')] for c in ('murata', 'folgore')]))`], { encoding: 'utf8' }));
  assert.deepEqual(r, [['murata', true], ['folgore', false]]);
  const s = fattiDelGol({ g: 13, casa: 'murata', ospite: 'faetano', eventi: [['murata_10', 71, 'goal']], titolari: [[], []], cambi: [] }, 0, { tutti: true });
  const html = htmlFoto({ ...s, n: 0 }, { file: '/tmp/foto.jpg', credito: '©FSGC/Onofri', centro: 0.7, tipo: 'squadra', sfocata: true });
  assert.doesNotMatch(html, /class="intera"|class="eroe"/);
  assert.match(html, /blur\(36px\)/);
});
