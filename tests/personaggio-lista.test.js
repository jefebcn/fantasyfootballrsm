/**
 * Il modulo del personaggio senza nomi a caso (Alex, 13/12: «RONALDO IL
 * FENOMENO», «NICO PAZ» in console). Il giocatore si sceglie dalla rosa della
 * squadra, chi ha chiesto di non comparire non c'e'; lo staff scrive il nome,
 * ma solo nome e cognome veri (lettere, almeno due parole).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { rosaDi, nomeStaff } from '../src/views/personaggio.js';
import * as S from '../src/state.js';
import { GIOCATORI_FUTSAL } from '../src/futsal.js';

test('la rosa del calcio: i giocatori del listone di quella squadra, in ordine di cognome', () => {
  const rosa = rosaDi('Fiorentino');
  const club = S.base.clubs.find((c) => c.name === 'Fiorentino');
  assert.ok(rosa.length > 10);
  assert.ok(rosa.every((x) => S.playersById.get(x.id)?.clubId === club.id));
  assert.deepEqual(rosa.map((x) => x.ordine), [...rosa.map((x) => x.ordine)].sort((a, b) => a.localeCompare(b, 'it')));
  assert.deepEqual(rosaDi(''), []);
  assert.deepEqual(rosaDi('Real Madrid'), []);
});

test('la rosa del futsal: quella della squadra, col numero di maglia', () => {
  const rosa = rosaDi('Fiorentino Futsal');
  assert.ok(rosa.length > 5);
  assert.ok(rosa.every((x) => GIOCATORI_FUTSAL.find((g) => g.id === x.id)?.club === 'fiorentino'));
});

test('lo staff: nome e cognome veri, il tutto maiuscolo si sistema', () => {
  assert.equal(nomeStaff('  manuel   amati '), 'Manuel Amati');
  assert.equal(nomeStaff('MANUEL AMATI'), 'Manuel Amati');
  assert.equal(nomeStaff('Gian-Luca D\'Angelo'), 'Gian-Luca D\'Angelo');
  assert.equal(nomeStaff('Manuel'), '');
  assert.equal(nomeStaff('Tito 3000'), '');
  assert.equal(nomeStaff('x y'), '');
  assert.equal(nomeStaff('@nico.paz'), '');
});
