import test from 'node:test';
import assert from 'node:assert/strict';
import { turnoCornice, giornoSanMarino } from '../src/ciclo-cornice.js';

// Alex 15/12: 4 giorni Time Off, 4 Pepitos, 2 il Matterello, poi da capo
const T = { id: 't', nome: 'Time Off', corniceGiorni: 4, corniceOrdine: 1 };
const P = { id: 'p', nome: 'Pepitos', corniceGiorni: 4, corniceOrdine: 2 };
const M = { id: 'm', nome: 'Matterello', corniceGiorni: 2, corniceOrdine: 3 };
const chi = (g, giro = [M, P, T]) => turnoCornice(giro, g)?.nome;

test('il ciclo di dieci giorni: 4 Time Off, 4 Pepitos, 2 Matterello', () => {
  assert.deepEqual(['2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'].map((g) => chi(g)), Array(4).fill('Time Off'));
  assert.deepEqual(['2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22'].map((g) => chi(g)), Array(4).fill('Pepitos'));
  assert.deepEqual(['2026-12-23', '2026-12-24'].map((g) => chi(g)), ['Matterello', 'Matterello']);
  assert.equal(chi('2026-12-25'), 'Time Off', 'poi ricomincia');
  assert.equal(chi('2027-01-04'), 'Time Off', 'anche a cavallo dell\'anno');
  assert.equal(chi('2026-12-14'), 'Matterello', 'e prima dell\'inizio torna indietro senza rompersi');
});

test('chi esce dal giro lascia il posto agli altri', () => {
  assert.equal(chi('2026-12-15', [P, M]), 'Pepitos');
  assert.equal(turnoCornice([], '2026-12-15'), null);
  assert.equal(turnoCornice([{ ...T, corniceGiorni: 0 }], '2026-12-15'), null);
});

test('il giorno cambia a mezzanotte di San Marino, non a quella di Londra', () => {
  assert.equal(giornoSanMarino(new Date('2026-12-18T23:30:00Z')), '2026-12-19');
  assert.equal(giornoSanMarino(new Date('2026-12-18T22:30:00Z')), '2026-12-18');
});
