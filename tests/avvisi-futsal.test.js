// «Voti arrivati» del futsal sul telefono (futsal-18, Alex 15/12).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { giornataFutsal, giornataParziale, votiDaMandare, correzioniAdesso, correzioneNelTesto, CORREZIONI_DA_ANNUNCIARE } from '../scripts/avvisi-futsal.mjs';
import { migliore, testoVotiFutsal, testoCorrezione, BENE } from '../supabase/functions/promemoria/voti-futsal.js';

const leggi = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

const CAL = [
  [5, 'a', 'b', '2026-12-07T20:15:00+01:00'],
  [5, 'c', 'd', '2026-12-07T21:45:00+01:00'],
  [5, 'e', 'f', '2026-12-08T22:00:00+01:00'],
];
const tutti = [{ g: 5, casa: 'a', ospite: 'b' }, { g: 5, casa: 'c', ospite: 'd' }, { g: 5, casa: 'e', ospite: 'f' }];

test('quando: tutti i referti, di giorno, entro tre giorni', () => {
  assert.equal(giornataFutsal(Date.parse('2026-12-09T12:00:00+01:00'), CAL, tutti), 5);
  assert.equal(giornataFutsal(Date.parse('2026-12-09T12:00:00+01:00'), CAL, tutti.slice(0, 2)), null, 'manca un referto');
  assert.equal(giornataFutsal(Date.parse('2026-12-09T23:30:00+01:00'), CAL, tutti), null, 'di notte si aspetta');
  assert.equal(giornataFutsal(Date.parse('2026-12-13T12:00:00+01:00'), CAL, tutti), null, 'giornata vecchia');
});

const VOTI = {
  giocatori: { f1: [15, 'Ercolani M.', 3], f2: [6.5, 'Rossi A.', 0], f3: [9.5, 'Bianchi L.', 1], f9: [20, 'Fuori P.', 4] },
  porta: { murata: [9.5, 'Murata'], cosmos: [3, 'Cosmos'] },
};
const F = { porta: 'cosmos', D: ['f2', 'f4'], A: ['f1', 'f3', 'f5'], titolari: ['f1', 'f2', 'f4', 'f5'], sesto: 'f3', capitano: 'f1', vice: 'f2' };

test('il migliore fra in campo, sesto e Porta; la panchina no', () => {
  const m = migliore(F, VOTI);
  assert.equal(m.id, 'f1');
  assert.equal(m.capitano, true);
  assert.equal(migliore({ ...F, titolari: ['f2'], sesto: 'f3' }, VOTI).id, 'f3', 'conta anche il sesto uomo');
  assert.equal(migliore({ porta: 'murata', titolari: ['f2'] }, VOTI).porta, true);
  assert.equal(migliore({}, VOTI), null);
});

test('testo: con il migliore, con la Porta, e senza nessuno sopra la soglia', () => {
  const a = testoVotiFutsal({ squadra: 'I Draghi', formazione: F }, 14, VOTI);
  assert.equal(a.titolo, 'Futsal · voti della 14ª giornata');
  assert.equal(a.corpo, 'Ercolani M. a 15 con 3 gol, il tuo capitano: il migliore di I Draghi. Guarda i tuoi punti.');
  assert.equal(a.tag, 'futsal-voti-14');
  assert.equal(a.url, './#/futsal/squadra/14');
  const p = testoVotiFutsal({ squadra: 'X', formazione: { porta: 'murata', titolari: ['f2'] } }, 14, VOTI);
  assert.equal(p.corpo, 'Porta Murata a 9,5, senza gol subiti: il meglio di X. Guarda i tuoi punti.');
  const n = testoVotiFutsal({ squadra: 'X', formazione: { porta: 'cosmos', titolari: ['f2'] } }, 14, VOTI);
  assert.equal(n.corpo, 'Sono arrivati i referti ufficiali: guarda i punti di X e la classifica.');
  assert.ok(BENE > 6.5, 'una vittoria e basta non e\' «ha fatto bene»');
});

test('i voti mandati sono quelli del motore, senza riposi', () => {
  const v = votiDaMandare(13);
  assert.ok(Object.keys(v.giocatori).length > 50);
  for (const [voto, nome, gol] of Object.values(v.giocatori)) {
    assert.ok(Number.isFinite(voto) && typeof nome === 'string' && nome && Number.isInteger(gol));
  }
  assert.ok(Object.values(v.porta).every(([voto, nome]) => Number.isFinite(voto) && nome));
});

test('niente nomi vietati nei testi e la funzione usa il modulo', () => {
  const testo = leggi('supabase/functions/promemoria/voti-futsal.js');
  assert.doesNotMatch(testo, /sammarines|FSGC/i);
  assert.match(leggi('supabase/functions/promemoria/index.ts'), /futsal_voti_da_avvisare/);
  assert.match(leggi('.github/workflows/promemoria.yml'), /avvisi-futsal\.mjs --spedisci/);
});

test('primi voti (futsal-19): giornata a metà, testo con «finora», stesso tag sul telefono', () => {
  assert.equal(giornataParziale(Date.parse('2026-12-08T17:00:00+01:00'), CAL, tutti.slice(0, 2)), 5);
  assert.equal(giornataParziale(Date.parse('2026-12-08T17:00:00+01:00'), CAL, tutti), null, 'completa: va l\'avviso normale');
  assert.equal(giornataParziale(Date.parse('2026-12-08T17:00:00+01:00'), CAL, []), null, 'nessun referto');
  assert.equal(giornataParziale(Date.parse('2026-12-08T23:00:00+01:00'), CAL, tutti.slice(0, 2)), null, 'di notte no');
  const a = testoVotiFutsal({ squadra: 'I Draghi', formazione: F }, 14, VOTI, true);
  assert.equal(a.titolo, 'Futsal · primi voti della 14ª giornata');
  assert.equal(a.corpo, 'Ercolani M. a 15 con 3 gol, il tuo capitano: il migliore di I Draghi finora. Guarda i tuoi punti.');
  assert.equal(a.tag, 'futsal-voti-14');
  const n = testoVotiFutsal({ squadra: 'X', formazione: { porta: 'cosmos', titolari: ['f2'] } }, 14, VOTI, true);
  assert.equal(n.corpo, 'Sono arrivati i primi referti ufficiali: guarda i punti di X.');
  assert.match(leggi('supabase/functions/promemoria/index.ts'), /futsal_voti_parziali_da_avvisare/);
  assert.match(leggi('.github/workflows/promemoria.yml'), /--parziale/);
});

test('referto corretto: di giorno, prima della scadenza, solo se il sito ha l\'evento giusto (futsal-20)', () => {
  const c = { tag: 'futsal-correzione-14-x', giornata: 14, giocatori: ['f80'], evento: ['f272', 35, 'goal'], scade: '2026-12-22' };
  assert.equal(correzioniAdesso(Date.parse('2026-12-16T10:00:00+01:00'), [c]).length, 1);
  assert.equal(correzioniAdesso(Date.parse('2026-12-15T23:30:00+01:00'), [c]).length, 0, 'di notte no');
  assert.equal(correzioniAdesso(Date.parse('2026-12-23T10:00:00+01:00'), [c]).length, 0, 'scaduta');
  assert.ok(correzioneNelTesto('  {g:14,casa:"murata",eventi:[["f80", 35, "goal"], ["f272", 35, "goal"]]}', c));
  assert.ok(!correzioneNelTesto('  {g:14,casa:"murata",eventi:[["f80", 35, "goal"], ["f80", 35, "goal"]]}', c));
  assert.ok(!correzioneNelTesto('  {g:13,casa:"murata",eventi:[["f272", 35, "goal"]]}', c), 'giornata sbagliata');
  for (const x of CORREZIONI_DA_ANNUNCIARE) assert.match(x.tag, /^futsal-correzione-[a-z0-9-]{1,60}$/);
  const a = testoCorrezione({ squadra: 'Alex FC' }, { ...CORREZIONI_DA_ANNUNCIARE[0] });
  assert.match(a.corpo, /Alex FC/);
  assert.doesNotMatch(a.titolo + a.corpo, /FSGC|sammarinese/i);
  assert.equal(a.url, './#/futsal/squadra/14');
});
