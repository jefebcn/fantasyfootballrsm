// Palleggi con Tito (sfida di Natale 4, 087): il motore che usano sia l'app sia il server.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as P from '../src/palleggi.js';

/**
 * Un giocatore automatico: tocca il centro del pallone quando scende sotto
 * y=40; alle carte prende la prima di «preferite» che esce (se no la prima).
 */
function gioca(seme, quanti, preferite = ['doppi', 'oro', 'scudo'], om = P.OGNI_MONDO) {
  let s = P.nuova(seme, om); const tocchi = [];
  for (let t = 0; s.n < quanti; t += 16) {
    if (s.carte) {
      const i = Math.max(0, s.carte.findIndex((c) => preferite.includes(c)));
      s = P.scegli(s, i); tocchi.push([i]);
    }
    s = P.avanza(s, t);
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
  assert.equal(tocchi.filter((k) => k.length === 3).length, 60);
  assert.equal(tocchi.filter((k) => k.length === 1).length, 5, 'una carta a 10, 20, 30, 40 e 50 palleggi');
  const r = P.rifai(424242, tocchi);
  assert.equal(r.ok, true);
  assert.equal(r.om, 10);
  assert.equal(r.palleggi, 60);
  assert.ok(r.durata > tocchi.at(-1)[0], 'la partita finisce dopo l\'ultimo tocco');
});

test('le partite giocate col mondo ogni 15 palleggi (fino al 21/12) valgono ancora', () => {
  const tocchi = gioca(424242, 60, undefined, P.OGNI_MONDO_PRIMA);
  assert.equal(tocchi.filter((k) => k.length === 1).length, 3, 'una carta a 15, 30 e 45 palleggi');
  const r = P.rifai(424242, tocchi);
  assert.deepEqual([r.ok, r.palleggi, r.om], [true, 60, 15]);
  assert.equal(P.rifai(424242, tocchi, 10).ok, false, 'con la regola nuova le carte arrivano prima');
  const corta = gioca(99, 8);   // sotto i 10 palleggi le due regole sono uguali: vale la nuova
  assert.equal(P.rifai(99, corta).om, 10);
});

test('i tocchi di una partita non valgono con un altro seme', () => {
  const tocchi = gioca(1, 40);
  const r = P.rifai(2, tocchi);
  assert.equal(r.ok, false);
});

test('un tocco spostato o inventato fa scartare la partita', () => {
  const tocchi = gioca(7, 30);
  const spostato = tocchi.map((k) => [...k]); spostato[8][1] += 300;   // il 10º tocco porta le carte: l'8 è ancora un tocco
  assert.equal(P.rifai(7, spostato).ok, false);
  const inventato = [...tocchi, [tocchi.at(-1)[0] + 5000, 500, 500]];
  assert.equal(P.rifai(7, inventato).ok, false);
  assert.equal(P.rifai(7, [[100, 500, 1180, 9]]).ok, false, 'un tocco con 4 numeri');
  assert.equal(P.rifai(7, [[100.5, 500, 1180]]).ok, false, 'tempi non interi');
  assert.equal(P.rifai(7, 'tanti').ok, false);
});

test('niente tocchi più fitti di un dito, e niente tocchi a pallone caduto', () => {
  let s = P.nuova(3);
  s = P.tocca(s, 400, 500, Math.round(P.posizione(s, 400).y * 10));
  assert.ok(s, 'il primo tocco al centro vale');
  const p = P.posizione(s, 450);
  assert.equal(P.tocca(s, 450, Math.round(p.x * 10), Math.round(p.y * 10)), null, '50 ms dopo il tocco prima');
  const giu = Math.ceil(P.caduta(s)) + 10;
  const q = P.posizione(s, giu);
  assert.equal(P.tocca(s, giu, Math.round(q.x * 10), Math.round(q.y * 10)), null);
  assert.equal(P.tocca(P.nuova(3), 400, 100, 100), null, 'lontano dal pallone');
});

test('nessun tocco è il record di zero, e la velocità cresce coi palleggi', () => {
  const r = P.rifai(9, []);
  assert.deepEqual([r.ok, r.palleggi], [true, 0]);
  assert.ok(P.gravita(50) > P.gravita(10) && P.gravita(10) > P.gravita(0));
  assert.ok(P.gravita(1000) <= 5000);
  const t = gioca(11, 120).filter((k) => k.length === 3);
  const pausa = (i) => t[i][0] - t[i - 1][0];
  assert.ok(pausa(110) < pausa(5) * 0.6, `a 110 palleggi si va più veloci (${pausa(5)} → ${pausa(110)} ms)`);
});

/** La partita col bot fino alle prime carte (10 palleggi). */
function finoAlleCarte(seme) {
  let s = P.nuova(seme); const tocchi = [];
  for (let t = 0; !s.carte; t += 16) {
    s = P.avanza(s, t);
    const p = P.posizione(s, t);
    if (P.scende(s, t) && p.y < 40) {
      const k = [t, Math.round(p.x * 10), Math.round(p.y * 10)];
      const dopo = P.tocca(s, ...k);
      if (dopo) { s = dopo; tocchi.push(k); }
    }
  }
  return { s, tocchi };
}
/** Il primo seme le cui prime carte contengono l'abilità id. */
const semeCon = (id) => { let x = 1; while (!P.carte({ ...P.nuova(x), n: P.OGNI_MONDO }).includes(id)) x++; return x; };

test('mondi e carte: 3 carte diverse dal seme, si sceglie solo una di quelle', () => {
  const { s, tocchi } = finoAlleCarte(77);
  assert.equal(s.n, P.OGNI_MONDO);
  assert.equal(P.mondo(s.n), 1);
  assert.equal(new Set(s.carte).size, 3);
  assert.deepEqual(P.carte(s), s.carte, 'stesse carte per lo stesso seme e mondo');
  assert.ok(s.carte.every((c) => P.ABILITA.some((a) => a.id === c)));
  assert.equal(P.scegli(s, 3), null, 'una quarta carta non c\'è');
  assert.equal(P.scegli(P.nuova(77), 0), null, 'niente carte, niente scelta');
  assert.equal(P.rifai(77, [...tocchi, [7]]).ok, false);
  assert.equal(P.rifai(77, [[0]]).ok, false, 'una carta al via');
  const t = tocchi.at(-1)[0] + 300;
  const p = P.posizione(s, t);
  assert.equal(P.tocca(s, t, Math.round(p.x * 10), Math.round(p.y * 10)), null, 'durante la scelta non si tocca');
  const r = P.rifai(77, [...tocchi, [1]]);
  assert.deepEqual([r.ok, r.palleggi], [true, P.OGNI_MONDO]);
  assert.equal(P.rifai(77, tocchi).ok, true, 'chi esce durante la scelta ha i suoi palleggi');
});

test('le abilità: scudo, punti doppi, gravità lunare, pallone grande', () => {
  const prova = (id) => { const seme = semeCon(id); const { s, tocchi } = finoAlleCarte(seme); const i = s.carte.indexOf(id); return { seme, s: P.scegli(s, i), tocchi: [...tocchi, [i]] }; };
  // scudo: il pallone a terra riparte, una volta
  const sc = prova('scudo');
  const giu = P.caduta(sc.s);
  const dopo = P.avanza(sc.s, giu + 50);
  assert.deepEqual([dopo.salvati, dopo.ab.scudo], [1, 0]);
  assert.ok(P.caduta(dopo) > giu + 500, 'dopo lo scudo vola ancora');
  assert.ok(P.rifai(sc.seme, sc.tocchi).durata > Math.ceil(giu), 'anche il server conta lo scudo');
  // punti doppi: 10 palleggi da 2 punti
  const pd = prova('doppi');
  assert.equal(pd.s.ab.doppi, 10);
  const prima = P.punti(pd.s);
  const t = Math.floor(P.caduta(pd.s)) - 40; const v = P.avanza(pd.s, t); const p = P.posizione(v, t);
  const uno = P.tocca(pd.s, t, Math.round(p.x * 10), Math.round(p.y * 10));
  assert.equal(P.punti(uno) - P.punti(v), 2);
  assert.ok(P.punti(v) >= prima);
  // gravità lunare: più piano, stessa altezza
  const gl = prova('luna');
  const { s: base } = finoAlleCarte(gl.seme);
  const cima = (x) => x.y0 + (x.vy * x.vy) / (2 * x.g);
  assert.ok(gl.s.g < base.g);
  assert.ok(Math.abs(cima(gl.s) - cima(base)) < 1e-6);
  // pallone grande: più grande e resta nel campo
  const pg = prova('grande');
  assert.ok(P.raggio(pg.s) > P.RAGGIO && pg.s.r === P.raggio(pg.s));
  for (let x = pg.s.t0; x < P.caduta(pg.s); x += 7) { const q = P.posizione(pg.s, x); assert.ok(q.x >= pg.s.r - 1e-9 && q.x <= P.L - pg.s.r + 1e-9); }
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

test('la scena sullo sfondo: il modulo si carica e le sue immagini ci sono', async () => {
  const Sc = await import('../src/palleggi-scena.js');
  assert.equal(typeof Sc.scena, 'function');
  assert.equal(Sc.scenaViva(0), false, 'all\'inizio non si muove niente');
  for (const n of ['slitta', 'ufo', 'pupazzo', 'pinguino', 'regalo', 'regalo-oro']) {
    assert.ok(readFileSync(new URL(`../media/natale/palleggi/${n}.webp`, import.meta.url)).length > 1000, n);
  }
  // i panorami dei mondi, in HD
  const G = await import('../src/palleggi-grafica.js');
  assert.equal(G.MONDI.length, 5);
  for (const m of G.MONDI) assert.ok(readFileSync(new URL(`../media/natale/palleggi/mondi/${m.foto}.webp`, import.meta.url)).length > 50000, m.foto);
  assert.deepEqual([G.quale(P.nuova(1)), G.quale({ n: P.OGNI_MONDO }), G.quale({ n: 5 * P.OGNI_MONDO }), G.quale({ n: 15, om: 15 })], [0, 1, 0, 1], 'dopo il quinto mondo si ricomincia');
});

test('si tocca solo col pallone che scende e sotto la linea', () => {
  const s0 = P.nuova(21);
  const alto = P.posizione(s0, 150);   // appena partito: è ancora sopra la linea
  assert.ok(alto.y > P.TETTO);
  assert.equal(P.tocca(s0, 150, Math.round(alto.x * 10), Math.round(alto.y * 10)), null, 'sopra la linea');
  const s1 = P.tocca(s0, 600, 500, Math.round(P.posizione(s0, 600).y * 10));
  assert.ok(s1, 'sotto la linea, mentre scende');
  const su = P.posizione(s1, 750);   // 150 ms dopo il tocco sale ancora
  assert.ok(!P.scende(s1, 750));
  assert.equal(P.tocca(s1, 750, Math.round(su.x * 10), Math.round(su.y * 10)), null, 'mentre sale');
});

test('il vento: niente fino al livello 4, poi soffia e cambia ogni 10 palleggi', () => {
  assert.equal(P.vento(P.VENTO_DA - 1, 5), 0);
  const v = [15, 25, 35, 45, 55].map((n) => P.vento(n, 777));
  assert.ok(v.every((x) => x !== 0 && Math.abs(x) < 300), `vento ${v}`);
  assert.equal(P.vento(15, 777), P.vento(24, 777), 'per 10 palleggi è lo stesso');
  const versi = new Set([...Array(40)].map((_, i) => Math.sign(P.vento(15, i))));
  assert.equal(versi.size, 2, 'soffia da tutte e due le parti');
});

test('i regali: il telefono (a ogni fotogramma) e il server (tutto insieme) ne contano gli stessi', () => {
  let presi = 0;
  for (let seme = 1; seme <= 40; seme++) {
    const tocchi = gioca(seme, 40, seme % 2 ? ['doppi', 'oro', 'calamita'] : ['scudo', 'luna', 'grande']);
    const r = P.rifai(seme, tocchi);
    assert.equal(r.ok, true);
    // come il telefono: avanza a ogni fotogramma (16 ms), e al tocco riparte dallo stato del tocco
    let s = P.nuova(seme), v = s, i = 0;
    for (let t = 0; t <= r.durata + 16; t += 16) {
      while (i < tocchi.length && (tocchi[i].length === 1 || tocchi[i][0] <= t)) { s = tocchi[i].length === 1 ? P.scegli(s, tocchi[i][0]) : P.tocca(s, ...tocchi[i]); v = s; i++; }
      v = P.avanza(s, t);
    }
    assert.equal(v.regali, r.regali, `seme ${seme}`);
    assert.equal(P.punti(v), r.punti, `seme ${seme}: stessi punti`);
    presi += r.regali;
  }
  assert.ok(presi > 0, 'in 40 partite almeno un regalo preso per caso');
});
