/**
 * «Duello», il gioco del giorno: i duelli, la risposta giusta, la condivisione.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { duelliDel, giusto, condivisione, numero, DOMANDE } from '../src/duello.js';

// 40 giocatori finti con numeri diversi
const giocatori = Array.from({ length: 40 }, (_, i) => ({ id: `g${i}` }));
const dati = {
  giocatori,
  giornata: 9,
  fantapunti: new Map(giocatori.map((p, i) => [p.id, 3 + (i % 11)])),
  stagione: new Map(giocatori.map((p, i) => [p.id, { presenze: 1 + (i % 9), gol: i % 5, assist: i % 3, media: 5 + (i % 7) / 2 }])),
  quotazioni: new Map(giocatori.map((p, i) => [p.id, 2 + i])),
};

test('i duelli del giorno sono gli stessi per tutti e cambiano col giorno', () => {
  const a = duelliDel('2026-12-07', dati);
  assert.deepEqual(a, duelliDel('2026-12-07', dati));
  assert.notDeepEqual(a, duelliDel('2026-12-08', dati));
  assert.ok(a.length >= 15, `pochi duelli: ${a.length}`);
});

test('mai un giocatore contro se stesso, mai un pari, al massimo due volte a testa', () => {
  const lista = duelliDel('2026-12-07', dati);
  const usati = new Map();
  for (const d of lista) {
    assert.notEqual(d.a, d.b);
    assert.ok(Math.abs(d.va - d.vb) >= DOMANDE[d.domanda].scarto, `${d.domanda}: ${d.va} contro ${d.vb}`);
    for (const id of [d.a, d.b]) usati.set(id, (usati.get(id) || 0) + 1);
  }
  assert.ok(Math.max(...usati.values()) <= 2);
});

test('i primi cinque sono facili: il piu\' basso al massimo meta\' del piu\' alto', () => {
  for (const d of duelliDel('2026-12-07', dati).slice(0, 5)) assert.ok(Math.min(d.va, d.vb) <= Math.max(d.va, d.vb) / 2, `${d.va} contro ${d.vb}`);
});

test('giusto e\' chi ha il numero piu\' alto', () => {
  assert.equal(giusto({ va: 7, vb: 3 }, 'a'), true);
  assert.equal(giusto({ va: 7, vb: 3 }, 'b'), false);
  assert.equal(giusto({ va: 1, vb: 4 }, 'b'), true);
});

test('senza dati niente duelli (l\'app mostra «torna dopo le prime giornate»)', () => {
  assert.deepEqual(duelliDel('2026-12-07', { ...dati, giocatori: [] }), []);
});

test('il numero del Duello parte dal 7 dicembre e la condivisione non ha nomi', () => {
  assert.equal(numero('2026-12-07'), 1);
  assert.equal(numero('2026-12-10'), 4);
  const testo = condivisione('2026-12-08', 3);
  assert.match(testo, /#2/);
  assert.equal((testo.match(/🟩/g) || []).length, 3);
  assert.match(testo, /🟥/);
});
