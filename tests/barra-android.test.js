// L'app Android aperta con la barra del browser (src/barra-android.js, 15/12).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { daMostrare, foglio, forse } from '../src/barra-android.js';

test('compare solo dentro l app Android senza tutto schermo, una volta al giorno', () => {
  assert.equal(daMostrare({ dentroAppAndroid: true, aTuttoSchermo: false, ultima: '', oggi: '2026-12-15' }), true);
  assert.equal(daMostrare({ dentroAppAndroid: true, aTuttoSchermo: false, ultima: '2026-12-14', oggi: '2026-12-15' }), true);
  assert.equal(daMostrare({ dentroAppAndroid: true, aTuttoSchermo: false, ultima: '2026-12-15', oggi: '2026-12-15' }), false);
  assert.equal(daMostrare({ dentroAppAndroid: true, aTuttoSchermo: true, oggi: '2026-12-15' }), false);
  assert.equal(daMostrare({ dentroAppAndroid: false, aTuttoSchermo: false, oggi: '2026-12-15' }), false);
});

test('il foglio ha i passi e il tasto per chiudere', () => {
  const h = foglio((s) => s);
  assert.match(h, /schermo intero/);
  assert.match(h, /Cancella spazio di archiviazione/);
  assert.match(h, /data-sheet-chiudi/);
});

test('forse: apre il foglio e segna il giorno; col tutto schermo niente', () => {
  const mem = {};
  const w = (standalone) => ({
    matchMedia: (q) => ({ matches: standalone && q.includes('standalone') }),
    localStorage: { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } },
  });
  let aperto = null;
  assert.equal(forse({ sheet: () => { aperto = 1; }, t: (s) => s, dentroAppAndroid: true, w: w(true), oggi: '2026-12-15' }), false);
  assert.equal(aperto, null);
  assert.equal(forse({ sheet: (h) => { aperto = h; }, t: (s) => s, dentroAppAndroid: true, w: w(false), oggi: '2026-12-15' }), true);
  assert.match(aperto, /barra-android/);
  assert.equal(mem['ft.barraAndroid'], '2026-12-15');
});
