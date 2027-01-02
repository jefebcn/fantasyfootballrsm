// Mercato d'inverno (Alex, 25/12): chi ha lasciato il campionato non si compra e
// non si schiera; i nuovi stanno in coda, cosi' gli id di prima non si spostano.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSeason } from '../src/data.js';
import { validaAcquisto } from '../src/engine.js';
import { PARTITI } from '../src/partiti.js';

const { players } = buildSeason();
const g = (id) => players.find((p) => p.id === id);

test('i partiti esistono nel listone e sono fuori dal campionato', () => {
  for (const id of Object.keys(PARTITI)) assert.equal(g(id)?.isActive, false, id);
  assert.deepEqual(['libertas_5', 'libertas_6', 'libertas_21'].map((id) => g(id).lastName), ['De Biagi', 'Gregorio', 'Osayande']);
  // due gennaio: il Rimini pesca nel campionato. Nel listone c'e' anche un altro Arlotti (Diego, Libertas), che resta
  assert.deepEqual(['domagnano_24', 'pennarossa_13'].map((id) => [g(id).firstName, g(id).lastName, g(id).verso]), [['Scott', 'Arlotti', 'Rimini'], ['Soufiane', 'Belward', 'Rimini']]);
  assert.match(validaAcquisto({ rosa: [], crediti: 500, player: g('libertas_6'), prezzo: 15 })[0], /Fuori dal campionato/);
});

test('i quattro nuovi della Libertas sono in coda e si comprano', () => {
  const nuovi = players.filter((p) => p.clubId === 'libertas').slice(-4);
  assert.deepEqual(nuovi.map((p) => [p.id, p.lastName, p.role, p.isActive]), [
    ['libertas_24', 'Gheller', 'C', true], ['libertas_25', 'Rama', 'C', true],
    ['libertas_26', 'Ugolini', 'A', true], ['libertas_27', 'Arlotti', 'D', true]]);
});
