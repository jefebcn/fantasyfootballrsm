// L'avviso «Scarica l'app» dopo l'iscrizione (src/scarica-app.js, Alex 15/12).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { daMostrare, foglio, LINK_APP } from '../src/scarica-app.js';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36';
const PC = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36';
const ORA = Date.parse('2026-12-15T10:00:00Z');
const nuovo = { id: 'u1', created_at: '2026-12-14T20:00:00Z' };
const base = { utente: nuovo, host: 'fantatitano.site', ora: ORA };

test('chi si e appena iscritto dal browser del telefono lo vede, col suo store', () => {
  assert.equal(daMostrare({ ...base, ua: IPHONE }), 'ios');
  assert.equal(daMostrare({ ...base, ua: ANDROID }), 'android');
});

test('non compare: computer, dentro l app, gia visto, senza account, iscritti vecchi, Malta', () => {
  assert.equal(daMostrare({ ...base, ua: PC }), null);
  assert.equal(daMostrare({ ...base, ua: IPHONE, dentroApp: true }), null);
  assert.equal(daMostrare({ ...base, ua: IPHONE, visto: true }), null);
  assert.equal(daMostrare({ ...base, ua: IPHONE, utente: null }), null);
  assert.equal(daMostrare({ ...base, ua: IPHONE, utente: { id: 'u2', created_at: '2026-11-01T10:00:00Z' } }), null);
  assert.equal(daMostrare({ ...base, ua: IPHONE, host: 'malta.fantatitano.site' }), null);
  assert.equal(daMostrare({ ...base, ua: IPHONE, utente: { id: 'u3' } }), null);
});

test('il foglio ha i due store (prima quello del telefono), il link e «Continua dal sito»', () => {
  const t = (s) => s;
  const a = foglio('android', t), i = foglio('ios', t);
  for (const h of [a, i]) {
    assert.match(h, /apps\.apple\.com/);
    assert.match(h, /play\.google\.com/);
    assert.match(h, /fantatitano\.site\/app/);
    assert.match(h, /data-continua/);
  }
  assert.ok(a.indexOf('play.google.com') < a.indexOf('apps.apple.com'));
  assert.ok(i.indexOf('apps.apple.com') < i.indexOf('play.google.com'));
  assert.equal(LINK_APP, 'https://fantatitano.site/app');
});
