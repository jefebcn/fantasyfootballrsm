// Chi cambia squadra dentro il campionato (mercato d'inverno): stesso id, squadra
// nuova da una certa giornata, e quelle giocate prima restano com'erano.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { buildSeason, presenzeDalReferto } from '../src/data.js';
import { computeRating, DEFAULT_RULES } from '../src/engine.js';
import { TRASFERITI, clubNella } from '../src/trasferiti.js';

const s = buildSeason();
const g = (id) => s.players.find((p) => p.id === id);

test('i trasferiti sono quelli giusti, in vendita e con la squadra nuova', () => {
  assert.deepEqual(Object.keys(TRASFERITI).map((id) => [g(id).firstName, g(id).lastName, g(id).clubId, g(id).isActive]), [
    ['Marco', 'Gasperoni', 'academy', true], ['Alberto', 'Guerra', 'academy', true], ['Mattia', 'Aprea', 'domagnano', true], ['Raul', 'Ura', 'domagnano', true]]);
  for (const [id, x] of Object.entries(TRASFERITI)) assert.ok(s.clubs.some((c) => c.id === x.a) && !id.startsWith(`${x.a}_`), id);
});

test('la squadra dipende dalla giornata', () => {
  const ura = g('folgore_24');
  assert.deepEqual([clubNella(ura, 14), clubNella(ura, 15), clubNella(ura)], ['folgore', 'domagnano', 'domagnano']);
  assert.equal(clubNella(g('folgore_1'), 3), 'folgore');
  assert.deepEqual([13, 14].map((n) => clubNella(g('virtus_24'), n)), ['virtus', 'academy']);
});

test('ogni presenza ha la squadra di quella giornata, e il lato giusto del tabellino', () => {
  for (const id of Object.keys(TRASFERITI)) {
    const sue = s.appearances.filter((a) => a.playerId === id);
    assert.ok(sue.length > 0, id);
    for (const a of sue) { const m = s.matches.find((x) => x.id === a.matchId); assert.equal(a.clubId, clubNella(g(id), m.matchday), `${id} ${a.matchId}`); }
  }
});

test('con la maglia nuova conta il lato del tabellino, anche contro la squadra di prima', () => {
  const m = { id: 'x', matchday: 15, homeClubId: 'domagnano', awayClubId: 'folgore', homeGoals: 1, awayGoals: 0, status: 'played' };
  const r = { titolari: [['domagnano_2', 'folgore_24'], ['folgore_1']], cambi: [['juvenes_11', 'domagnano_2', 60]], eventi: [['folgore_24', 30, 'goal']] };
  const { appearances, events } = presenzeDalReferto(r, m);
  assert.deepEqual(appearances.map((a) => [a.playerId, a.clubId]), [['domagnano_2', 'domagnano'], ['folgore_24', 'domagnano'], ['folgore_1', 'folgore'], ['juvenes_11', 'domagnano']]);
  assert.equal(events[0].clubId, 'domagnano');
  const voto = computeRating({ player: g('folgore_24'), appearance: appearances[1], events, match: m, rules: { ...DEFAULT_RULES, decisiveGoal: 1 } });
  assert.ok(voto.breakdown.some((x) => x.note?.startsWith('vittoria')) && voto.breakdown.some((x) => x.label === 'Gol decisivo'));
});

test('senza formazioni (diretta) decide l\'id con la giornata, e Python legge la stessa lista', () => {
  const m = { id: 'x', matchday: 15, homeClubId: 'folgore', awayClubId: 'domagnano' };
  assert.equal(presenzeDalReferto({ eventi: [['folgore_24', 30, 'goal']] }, m).events[0].clubId, 'domagnano');
  assert.equal(presenzeDalReferto({ eventi: [['folgore_24', 30, 'goal']] }, { ...m, matchday: 3 }).events[0].clubId, 'folgore');
  const py = JSON.parse(execFileSync('python3', ['-c', `import sys, json
sys.path.insert(0, 'scripts')
from trasferiti import TRASFERITI, club_di
import foto_gol as F
print(json.dumps([{k: {'a': a, 'dalla': g} for k, (a, g) in TRASFERITI.items()}, club_di('folgore_24', 14), club_di('folgore_24', 15),
  club_di('folgore_24', 15, {'titolari': [['folgore_24'], []]}, 'folgore', 'domagnano'), F.poster_per('folgore_24'), F.poster_per('domagnano_23') is not None, (F.foto_per('folgore_24') or {}).get('tipo')]))`]).toString());
  assert.deepEqual(py[0], TRASFERITI);
  assert.deepEqual(py.slice(1, 5), ['folgore', 'domagnano', 'folgore', null]);
  assert.ok(py[5]); assert.notEqual(py[6], 'giocatore');
});
