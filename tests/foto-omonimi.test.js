// Omonimi della Folgore (Alex, 12/12: «Augusto e Azael non devono più essere confusi»).
// Augusto Garcia Rufer è folgore_23 e gioca col n.11; Azael è folgore_14, n.23, e sulla
// maglia ha «GARCIA RUFER AZ». Tre foto del 23 di spalle erano finite sotto Augusto e una
// è uscita nel post del 04/12 che parlava di lui: questa prova ferma il catalogo se ricapita.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const foto = JSON.parse(readFileSync(new URL('../social/gol/foto-giocatori.json', import.meta.url), 'utf8'));
const GIUSTO = { folgore_23: { nome: 'Augusto', numero: '11' }, folgore_14: { nome: 'Azael', numero: '23' } };

test('le foto dei Garcia Rufer stanno sotto il fratello giusto', () => {
  for (const [id, lista] of Object.entries(foto)) {
    if (id.startsWith('_')) continue;
    for (const f of lista) {
      const testo = `${f.nota || ''} ${f.didascalia || ''}`;
      if (/augusto/i.test(testo)) assert.equal(id, 'folgore_23', `foto ${f.id}: nomina Augusto ma è sotto ${id}`);
      if (/azael|GARCIA RUFER AZ/i.test(testo)) assert.equal(id, 'folgore_14', `foto ${f.id}: nomina Azael ma è sotto ${id}`);
    }
  }
});

test('il numero scritto nella nota è quello del fratello giusto', () => {
  for (const [id, { numero }] of Object.entries(GIUSTO)) {
    for (const f of foto[id] || []) {
      const numeri = (f.nota || '').match(/\b\d{1,2}\b/g) || [];
      for (const n of numeri) assert.equal(n, numero, `foto ${f.id} sotto ${id}: nella nota c'è il ${n}, ${GIUSTO[id].nome} ha il ${numero}`);
    }
  }
});
