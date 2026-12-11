// Avvisi sulla formazione consegnata (migrazione 103, Alex 11/12).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { espulsiPerGiornata } from '../scripts/avvisi-rosa.mjs';
import { inFinestra, raggruppa, testoRosa } from '../supabase/functions/promemoria/rosa.js';
import { legaDallIndirizzo } from '../src/collegamento.js';

const leggi = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const LEGA = '11111111-2222-3333-4444-555555555555';

test('espulsi: rosso diretto, doppio giallo scritto in tutti e due i modi, saltano la giornata dopo', () => {
  const referti = [
    { g: 12, eventi: [['a_1', 80, 'red_direct'], ['a_2', 50, 'yellow'], ['a_2', 70, 'yellow'], ['a_3', 60, 'yellow']] },
    { g: 12, eventi: [['b_4', 85, 'second_yellow']] },
    { g: 11, eventi: [['c_5', 10, 'goal']] },
  ];
  assert.deepEqual(espulsiPerGiornata(referti), { 13: ['a_1', 'a_2', 'b_4'] });
});

test('finestra: da 48 a 2 ore prima della chiusura, e solo di giorno', () => {
  const giorno = Date.parse('2026-12-12T10:00:00+01:00');
  const notte = Date.parse('2026-12-12T23:30:00+01:00');
  assert.equal(inFinestra(24, giorno), true);
  assert.equal(inFinestra(2, giorno), true);
  assert.equal(inFinestra(1.9, giorno), false, 'troppo vicino: non c\'e\' tempo per cambiare');
  assert.equal(inFinestra(49, giorno), false);
  assert.equal(inFinestra(-1, giorno), false);
  assert.equal(inFinestra(24, notte), false, 'di notte si aspetta la mattina');
});

const riga = (problema, extra = {}) => ({
  endpoint: 'https://push/1', p256dh: 'k', auth: 'a', member_id: 'm1', league_id: LEGA,
  team_name: 'Tigri', league_name: 'Amici', problema, player_id: null, nome: null, nota: null, ...extra,
});

test('un avviso per telefono e squadra, anche con piu\' problemi', () => {
  const g = raggruppa([riga('capitano'), riga('sq:x_1', { nome: 'Rossi M.' }), riga('capitano', { member_id: 'm2' })]);
  assert.equal(g.length, 2);
  assert.equal(g[0].length, 2);
});

test('capitano mancante: dice cosa fare e apre la formazione di quella lega', () => {
  const a = testoRosa([riga('capitano')], 13, 20);
  assert.equal(a.titolo, 'Giornata 13: non hai scelto il capitano');
  assert.match(a.corpo, /Tigri in Amici/);
  assert.match(a.corpo, /fra 20 ore/);
  assert.equal(a.url, `./#/rosa/formazione?lega=${LEGA}`);
  assert.equal(a.tag, 'rosa-13-m1');
});

test('uno squalificato: nome senza iniziale, motivo, e il capitano se manca anche lui', () => {
  const a = testoRosa([riga('sq:x_1', { nome: 'Rossi M.' }), riga('capitano')], 13, 5);
  assert.equal(a.titolo, 'Hai un giocatore squalificato in formazione');
  assert.match(a.corpo, /^Rossi è squalificato per la 13ª giornata/);
  assert.match(a.corpo, /Manca anche il capitano\.$/);
  const senzaNome = testoRosa([riga('inf:folgore_12', { nome: 'folgore_12' })], 13, 5);
  assert.match(senzaNome.corpo, /^Un tuo titolare è infortunato/, 'mai l\'id del giocatore in una notifica');
});

test('piu\' titolari fuori: li elenca con il perche\'', () => {
  const a = testoRosa([riga('sq:x_1', { nome: 'Rossi M.' }), riga('inf:x_2', { nome: 'Bianchi' }), riga('out:x_3', { nome: 'Verdi' })], 13, 30);
  assert.equal(a.titolo, '3 titolari non giocano la 13ª');
  assert.match(a.corpo, /Rossi \(squalificato\), Bianchi \(infortunato\), Verdi \(indisponibile\)/);
});

test('la notifica cambia lega solo se e\' una delle sue, e si toglie dall\'indirizzo', () => {
  const leghe = [{ id: LEGA }, { id: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee' }];
  assert.deepEqual(legaDallIndirizzo(`#/rosa/formazione?lega=${LEGA}`, leghe, 'altra'), { pulito: '#/rosa/formazione', lega: LEGA });
  assert.deepEqual(legaDallIndirizzo(`#/rosa/formazione?lega=${LEGA}`, leghe, LEGA), { pulito: '#/rosa/formazione', lega: null });
  assert.equal(legaDallIndirizzo(`#/rosa/formazione?lega=${LEGA}`, [], null), null, 'leghe non ancora caricate: si aspetta');
  assert.deepEqual(legaDallIndirizzo('#/rosa/formazione?lega=99999999-9999-9999-9999-999999999999', leghe, LEGA).lega, null);
  assert.equal(legaDallIndirizzo('#/rosa/formazione', leghe, LEGA), null);
});

test('migrazione 103: solo dati confermati, una volta sola, chiusa a chi sta fuori', () => {
  const sql = leggi('supabase/migrations/103-avvisi-rosa.sql');
  assert.match(sql, /public\.squalifiche/);
  assert.match(sql, /public\.indisponibili/);
  assert.match(sql, /on conflict \(giornata, member_id, endpoint, problema\) do nothing/);
  assert.match(sql, /revoke execute on function public\.avvisi_rosa\(int, text\[\]\) from public, anon, authenticated/);
  assert.match(sql, /revoke execute on function public\.avvisi_rosa_da_rifare\(int, jsonb\) from public, anon, authenticated/);
  assert.match(sql, /submitted_at < now\(\) - interval '30 minutes'/);
});

test('il workflow orario chiama lo script, e la funzione sa rispondere al tipo rosa', () => {
  assert.match(leggi('.github/workflows/promemoria.yml'), /node scripts\/avvisi-rosa\.mjs --spedisci/);
  const ts = leggi('supabase/functions/promemoria/index.ts');
  assert.match(ts, /richiesta\.tipo === 'rosa'/);
  assert.match(ts, /from '\.\/rosa\.js'/);
});
