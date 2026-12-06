/**
 * «Duello», il gioco del giorno: i duelli, la risposta giusta, la condivisione.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { duelliDel, giusto, condivisione, numero, DOMANDE, VARIE_DAL } from '../src/duello.js';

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

test('il numero del Duello parte dal 6 dicembre e la condivisione non ha nomi', () => {
  assert.equal(numero('2026-12-06'), 1);
  assert.equal(numero('2026-12-10'), 5);
  const testo = condivisione('2026-12-07', 3);
  assert.match(testo, /#2/);
  assert.equal((testo.match(/🟩/g) || []).length, 3);
  assert.match(testo, /🟥/);
});

// i dati delle domande dal 7/12
const piu = {
  ...dati,
  stagione: new Map(giocatori.map((p, i) => [p.id, { presenze: 1 + (i % 9), gol: i % 5, assist: i % 3, media: 5 + (i % 7) / 2, minuti: 60 * (1 + (i % 9)), cartellini: i % 4, forma: 5 + (i % 5) / 2 }])),
  extra: new Map(giocatori.map((p, i) => [p.id, { record: 6 + (i % 8), totale: 10 + i * 3, ...(i < 6 ? { inviolate: i % 4 } : {}) }])),
  eta: new Map(giocatori.map((p, i) => [p.id, 17 + i])),
  posizione: new Map(giocatori.map((p, i) => [p.id, 1 + (i % 15)])),
};

test('domande nuove solo dal 7 dicembre: il 6 restano le sei del lancio', () => {
  const vecchie = new Set(['fantapunti', 'gol', 'media', 'presenze', 'assist', 'quotazione']);
  assert.ok(duelliDel('2026-12-06', piu).every((d) => vecchie.has(d.domanda)));
  // i dati nuovi non cambiano i duelli gia' giocati
  assert.deepEqual(duelliDel('2026-12-06', piu), duelliDel('2026-12-06', dati));
  const tipi = new Set(Array.from({ length: 10 }, (_, k) => `2026-12-${String(7 + k).padStart(2, '0')}`).flatMap((g) => duelliDel(g, piu).map((d) => d.domanda)));
  for (const k of ['minuti', 'cartellini', 'forma', 'record', 'totale', 'eta', 'classifica']) assert.ok(tipi.has(k), `manca ${k}`);
  assert.equal(VARIE_DAL, '2026-12-07');
});

test('piu\' giovane e piu\' in alto: vince il numero piu\' basso', () => {
  assert.equal(giusto({ domanda: 'eta', va: 19, vb: 30 }, 'a'), true);
  assert.equal(giusto({ domanda: 'eta', va: 19, vb: 30 }, 'b'), false);
  assert.equal(giusto({ domanda: 'classifica', va: 5, vb: 1 }, 'b'), true);
  assert.equal(giusto({ domanda: 'gol', va: 5, vb: 1 }, 'a'), true);
});

test('porta inviolata: solo fra portieri', () => {
  for (let k = 0; k < 15; k++) {
    for (const d of duelliDel(`2027-01-${String(1 + k).padStart(2, '0')}`, piu).filter((x) => x.domanda === 'inviolate')) {
      assert.ok(piu.extra.get(d.a).inviolate !== undefined && piu.extra.get(d.b).inviolate !== undefined);
    }
  }
});

test('tre tentativi dal 7 dicembre, ognuno coi suoi duelli; il primo come prima', async () => {
  const { tentativiDel } = await import('../src/duello.js');
  assert.equal(tentativiDel('2026-12-06'), 1);
  assert.equal(tentativiDel('2026-12-07'), 3);
  const t1 = duelliDel('2026-12-08', piu), t2 = duelliDel('2026-12-08', piu, 2), t3 = duelliDel('2026-12-08', piu, 3);
  assert.deepEqual(t1, duelliDel('2026-12-08', piu, 1));
  assert.notDeepEqual(t1.slice(0, 5), t2.slice(0, 5));
  assert.notDeepEqual(t2.slice(0, 5), t3.slice(0, 5));
  assert.deepEqual(t2, duelliDel('2026-12-08', piu, 2));
});
