// Palleggi con Tito (sfida di Natale 4, 087): il motore che usano sia l'app sia il server.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as P from '../src/palleggi.js';

/** Un giocatore automatico: tocca il centro del pallone quando scende sotto y=40. */
function gioca(seme, quanti) {
  let s = P.nuova(seme); const tocchi = [];
  for (let t = 0; s.n < quanti; t += 16) {
    if (t >= P.caduta(s)) break;
    const p = P.posizione(s, t);
    const scende = s.vy - (s.g * (t - s.t0)) / 1000 < 0;
    if (scende && p.y < 40) {
      const k = [t, Math.round(p.x * 10), Math.round(p.y * 10)];
      const dopo = P.tocca(s, ...k);
      if (dopo) { s = dopo; tocchi.push(k); }
    }
  }
  return tocchi;
}

test('la copia del motore nella funzione del server è identica a quella dell\'app', () => {
  const app = readFileSync(new URL('../src/palleggi.js', import.meta.url), 'utf8');
  const server = readFileSync(new URL('../supabase/functions/palleggi/motore.js', import.meta.url), 'utf8');
  assert.equal(server, app, 'copia src/palleggi.js in supabase/functions/palleggi/motore.js');
});

test('rifare la partita dai tocchi dà gli stessi palleggi', () => {
  const tocchi = gioca(424242, 60);
  assert.equal(tocchi.length, 60);
  const r = P.rifai(424242, tocchi);
  assert.equal(r.ok, true);
  assert.equal(r.palleggi, 60);
  assert.ok(r.durata > tocchi.at(-1)[0], 'la partita finisce dopo l\'ultimo tocco');
});

test('i tocchi di una partita non valgono con un altro seme', () => {
  const tocchi = gioca(1, 40);
  const r = P.rifai(2, tocchi);
  assert.equal(r.ok, false);
});

test('un tocco spostato o inventato fa scartare la partita', () => {
  const tocchi = gioca(7, 30);
  const spostato = tocchi.map((k) => [...k]); spostato[10][1] += 300;
  assert.equal(P.rifai(7, spostato).ok, false);
  const inventato = [...tocchi, [tocchi.at(-1)[0] + 5000, 500, 500]];
  assert.equal(P.rifai(7, inventato).ok, false);
  assert.equal(P.rifai(7, [[100, 500, 1180, 9]]).ok, false, 'un tocco con 4 numeri');
  assert.equal(P.rifai(7, [[100.5, 500, 1180]]).ok, false, 'tempi non interi');
  assert.equal(P.rifai(7, 'tanti').ok, false);
});

test('niente tocchi più fitti di un dito, e niente tocchi a pallone caduto', () => {
  let s = P.nuova(3);
  s = P.tocca(s, 200, 500, Math.round(P.posizione(s, 200).y * 10));
  assert.ok(s, 'il primo tocco al centro vale');
  const p = P.posizione(s, 250);
  assert.equal(P.tocca(s, 250, Math.round(p.x * 10), Math.round(p.y * 10)), null, '50 ms dopo il tocco prima');
  const giu = Math.ceil(P.caduta(s)) + 10;
  const q = P.posizione(s, giu);
  assert.equal(P.tocca(s, giu, Math.round(q.x * 10), Math.round(q.y * 10)), null);
  assert.equal(P.tocca(P.nuova(3), 200, 100, 100), null, 'lontano dal pallone');
});

test('nessun tocco è il record di zero, e la velocità cresce coi palleggi', () => {
  const r = P.rifai(9, []);
  assert.deepEqual([r.ok, r.palleggi], [true, 0]);
  assert.ok(P.gravita(50) > P.gravita(10) && P.gravita(10) > P.gravita(0));
  assert.ok(P.gravita(1000) <= 5000);
  const t = gioca(11, 120);
  const pausa = (i) => t[i][0] - t[i - 1][0];
  assert.ok(pausa(110) < pausa(5) * 0.6, `a 110 palleggi si va più veloci (${pausa(5)} → ${pausa(110)} ms)`);
});

test('il pallone resta nel campo', () => {
  let s = P.nuova(5);
  s = P.tocca(s, 300, 400, Math.round(P.posizione(s, 300).y * 10));   // colpito a sinistra: va a destra forte
  for (let t = 300; t < P.caduta(s); t += 7) {
    const p = P.posizione(s, t);
    assert.ok(p.x >= P.RAGGIO - 1e-9 && p.x <= P.L - P.RAGGIO + 1e-9, `x=${p.x} a ${t} ms`);
    assert.ok(p.y <= P.A, `y=${p.y}`);
  }
});

test('la pagina e la grafica si caricano (ogni import esiste)', async () => {
  const V = await import('../src/views/palleggi.js');
  const G = await import('../src/palleggi-grafica.js');
  assert.equal(typeof V.futsalPalleggi.render, 'function');
  assert.equal(typeof G.disegna, 'function');
  assert.equal(G.CAMPO > 0, true);
});
