// Alex, 20/12: la storia del gol col poster del marcatore. Il poster c'e' solo
// per chi e' nell'elenco, e gli altri restano con la foto di prima; i numeri
// della fascia vengono dai referti.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { buildSeason } from '../src/data.js';
import { storieDellaGiornata, htmlPoster } from '../social/gol/storia-gol.mjs';

const POSTER = JSON.parse(readFileSync('social/gol/poster-gol.json', 'utf8'));

test('ogni poster e\' di un giocatore di movimento che esiste', () => {
  const giocatori = new Map(buildSeason().players.map((p) => [p.id, p]));
  const ids = Object.keys(POSTER).filter((k) => !k.startsWith('_'));
  assert.ok(ids.length >= 300);
  for (const id of ids) {
    assert.ok(giocatori.has(id), id);
    assert.notEqual(giocatori.get(id).role, 'P', id);
  }
});

test('minuto, gol e presenze: la doppietta di Gjoni alla 14ª', () => {
  const s = storieDellaGiornata(14, { tutti: true }).find((x) => x.id === '14-faetano-virtus-62-virtus_23');
  assert.deepEqual(s.numeri, { gol: 5, presenze: 9 });
  const html = htmlPoster(s, { file: 'x.jpg', ...POSTER.virtus_23 });
  assert.match(html, />62'</);
  assert.match(html, /1 – 4/);
  assert.match(html, /DOPPIETTA/);
  assert.doesNotMatch(html, /fantapunti|fantavoto|[Ss]ammarinese/);
});

test('il poster solo a chi ce l\'ha', () => {
  const out = execFileSync('python3', ['-c', `
import importlib.util, json
s = importlib.util.spec_from_file_location('f', 'scripts/foto_gol.py'); f = importlib.util.module_from_spec(s); s.loader.exec_module(f)
p = f.poster_per('virtus_23')
print(json.dumps([p['tipo'], p['foto'].endswith('/poster-gol/virtus_23.jpg'), bool(p['accento']), f.poster_per('virtus_1')]))
`], { encoding: 'utf8' });
  assert.deepEqual(JSON.parse(out), ['poster', true, true, null]);
});

// La diretta scarta le storie senza foto guardando il modello fra parentesi:
// quelle col poster devono passare.
test('la diretta pubblica anche le storie col poster', () => {
  assert.match(readFileSync('scripts/gol-in-diretta.py', 'utf8'), /'\[foto\]' not in riga and '\[poster\]' not in riga/);
  assert.match(readFileSync('scripts/storie-gol.mjs', 'utf8'), /poster \? 'poster'/);
});
