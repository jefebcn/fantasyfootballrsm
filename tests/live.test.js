// La diretta del campionato (083, Alex 01/12): le righe di partite_live
// diventano presenze ed eventi come quelli del referto, e il motore ne fa i
// fantapunti «se finisse adesso». Dati veri: Murata-Fiorentino del 01/12,
// letta dalla pagina FSGC al 43' (1-0, gol di murata_21, assist murata_26).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mappaLive, chiaveLive, partitaLive, presenzeLive, etichettaLive, VALIDA_MS } from '../src/live.js';
import { computeRating, DEFAULT_RULES } from '../src/engine.js';
import { buildSeason } from '../src/data.js';

const ORA = Date.parse('2026-12-01T21:00:00Z');
const RIGA = {
  giornata: 11, casa: 'murata', ospite: 'fiorentino', gc: 1, go: 0, stato: 'live', aggiornato_at: '2026-12-01T20:58:00Z',
  referto: {
    titolari: [['murata_2', 'murata_10', 'murata_16', 'murata_26', 'murata_18', 'murata_6', 'murata_14', 'murata_11', 'murata_9', 'murata_20', 'murata_21'],
      ['fiorentino_1', 'fiorentino_3', 'fiorentino_15', 'fiorentino_23', 'fiorentino_13', 'fiorentino_6', 'fiorentino_9', 'fiorentino_7', 'fiorentino_10', 'fiorentino_11', 'fiorentino_8']],
    eventi: [['murata_26', 43, 'assist'], ['murata_21', 43, 'goal']],
    cambi: [],
  },
};

test('la mappa tiene le righe buone, per giornata, casa e ospite', () => {
  const m = mappaLive([RIGA], ORA);
  const d = m.get(chiaveLive(11, 'murata', 'fiorentino'));
  assert.equal(m.size, 1);
  assert.equal(d.gc, 1); assert.equal(d.go, 0); assert.equal(d.finita, false);
  assert.equal(d.referto.eventi.length, 2);
  assert.equal(etichettaLive(d), 'LIVE');
  assert.equal(etichettaLive(mappaLive([{ ...RIGA, stato: 'finished' }], ORA).values().next().value), 'FINALE');
});

test('scarta le righe vecchie, senza punteggio o rotte', () => {
  const vecchia = { ...RIGA, aggiornato_at: new Date(ORA - VALIDA_MS - 1000).toISOString() };
  const senza = { ...RIGA, gc: null };
  const negativa = { ...RIGA, go: -1 };
  const eventoRotto = { ...RIGA, referto: { ...RIGA.referto, eventi: [['murata_21', 'x', 'goal'], [3, 10, 'goal'], 'niente'] } };
  assert.equal(mappaLive([vecchia, senza, negativa, null, 'a'], ORA).size, 0);
  assert.equal(mappaLive(null, ORA).size, 0);
  assert.equal(mappaLive([eventoRotto], ORA).values().next().value.referto.eventi.length, 0);
});

test('presenze ed eventi come il referto, con id che non toccano quelli veri', () => {
  const d = mappaLive([RIGA], ORA).values().next().value;
  const m = { id: 'md11_m2', homeClubId: 'murata', awayClubId: 'fiorentino' };
  const { appearances, events } = presenzeLive(d, m);
  assert.equal(appearances.length, 22);
  assert.ok(appearances.every((a) => a.started && a.minutesPlayed === 90), 'i titolari restano in campo fino al 90\'');
  assert.equal(events.length, 2);
  assert.ok(events.every((e) => e.id.startsWith('live-md11_m2-')));
  assert.equal(events.find((e) => e.type === 'goal').clubId, 'murata');
});

test('i fantapunti «se finisse adesso» escono dal motore vero', () => {
  const season = buildSeason();
  const P = new Map(season.players.map((p) => [p.id, p]));
  const d = mappaLive([RIGA], ORA).values().next().value;
  const m = { id: 'md11_m2', matchday: 11, homeClubId: 'murata', awayClubId: 'fiorentino', status: 'scheduled', homeGoals: null, awayGoals: null };
  const pm = partitaLive(m, d);
  assert.equal(pm.homeGoals, 1); assert.equal(pm.status, 'played');
  assert.equal(m.homeGoals, null, 'la partita vera non si tocca');
  const { appearances, events } = presenzeLive(d, m);
  const voto = (id) => computeRating({ player: P.get(id), appearance: appearances.find((a) => a.playerId === id), events, match: pm, rules: DEFAULT_RULES });
  const marcatore = voto('murata_21'); const assistman = voto('murata_26'); const altro = voto('murata_10');
  assert.equal(marcatore.isSV, false);
  assert.ok(marcatore.breakdown.some((l) => /^Gol/.test(l.label)), 'il gol conta');
  assert.ok(assistman.breakdown.some((l) => /^Assist/.test(l.label)), 'l\'assist conta');
  assert.ok(marcatore.fantaVote > altro.fantaVote && assistman.fantaVote > altro.fantaVote);
  // chi perde adesso prende l'esito della sconfitta
  const perde = computeRating({ player: P.get('fiorentino_3'), appearance: appearances.find((a) => a.playerId === 'fiorentino_3'), events, match: pm, rules: DEFAULT_RULES });
  assert.ok(perde.breakdown.some((l) => l.label === 'Esito collettivo' && l.value < 0));
});
