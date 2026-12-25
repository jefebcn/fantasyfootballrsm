import test from 'node:test';
import assert from 'node:assert/strict';
import { proponiRosa } from '../src/rosa-auto.js';

// un listino finto: 20 per ruolo, dal prezzo 5 al 43, chi costa di piu' rende di piu'
const g = ['P', 'D', 'C', 'A'].flatMap((role) => Array.from({ length: 20 }, (_, i) => ({ id: `${role}${i}`, role, quotation: 5 + i * 2 })));
const per = new Map(g.map((x) => [x.id, x]));
const valore = (id) => 4 + per.get(id).quotation / 12;
const manca = { P: 3, D: 8, C: 8, A: 6 };
const costo = (ids) => ids.reduce((s, id) => s + per.get(id).quotation, 0);
const base = { giocatori: g, manca, crediti: 500, valore };

test('riempie tutti i posti, coi ruoli giusti, senza doppioni e dentro i crediti', () => {
  const r = proponiRosa(base);
  assert.equal(new Set(r).size, 25);
  for (const x of 'PDCA') assert.equal(r.filter((id) => per.get(id).role === x).length, manca[x]);
  assert.ok(costo(r) <= 500, `spende ${costo(r)}`);
  assert.ok(costo(r) > 450, `e non lascia crediti inutili (${costo(r)})`);
});
test('completa quello che manca e basta', () => {
  const r = proponiRosa({ ...base, giocatori: g.filter((x) => x.id !== 'A19'), manca: { P: 0, D: 1, C: 0, A: 2 }, haGia: { P: 3, D: 7, C: 8, A: 4 }, crediti: 40 });
  assert.equal(r.length, 3); assert.ok(costo(r) <= 40);
});
test('coi crediti contati prende i meno cari; se non bastano torna null', () => {
  const minimo = [3, 8, 8, 6].reduce((s, n) => s + Array.from({ length: n }, (_, i) => 5 + i * 2).reduce((a, b) => a + b, 0), 0);
  assert.equal(costo(proponiRosa({ ...base, crediti: minimo })), minimo);
  assert.equal(proponiRosa({ ...base, crediti: minimo - 1 }), null);
});
test('due proposte non sono la stessa squadra', () => {
  const viste = new Set(Array.from({ length: 5 }, () => proponiRosa(base).slice().sort().join()));
  assert.ok(viste.size > 1);
});
test('i titolari valgono piu\' delle riserve: il primo portiere costa piu\' del terzo', () => {
  const r = proponiRosa({ ...base, caso: () => 0.5 }).filter((id) => id[0] === 'P').map((id) => per.get(id).quotation);
  assert.ok(r[0] > r[2], r.join());
});
