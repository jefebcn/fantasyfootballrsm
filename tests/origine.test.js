// Da dove si usa il gioco (077): app degli store, sito salvato sulla Home o browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { origine, ORIGINI } from '../src/origine.js';

const cap = (piattaforma) => ({ Capacitor: { isNativePlatform: () => true, getPlatform: () => piattaforma } });

test("l'app iPhone dell'App Store e l'app Android si riconoscono da Capacitor", () => {
  assert.equal(origine(cap('ios')), 'app-ios');
  assert.equal(origine(cap('android')), 'app-android');
});

test('il sito: salvato sulla Home (iPhone o Android) o nel browser', () => {
  assert.equal(origine({ navigator: { standalone: true } }), 'sito-home');
  assert.equal(origine({ navigator: {}, matchMedia: () => ({ matches: true }) }), 'sito-home');
  assert.equal(origine({ navigator: {}, matchMedia: () => ({ matches: false }) }), 'sito');
  assert.equal(origine({ Capacitor: { isNativePlatform: () => false }, navigator: {} }), 'sito');
});

test('nel dubbio è il sito, e ogni parola ha il suo nome', () => {
  assert.equal(origine(null), 'sito');
  assert.equal(origine({ get Capacitor() { throw new Error('x'); } }), 'sito');
  for (const k of ['app-ios', 'app-android', 'sito-home', 'sito', '?']) assert.ok(ORIGINI[k]);
});

test("l'app Android del Play Store (TWA) si riconosce dal referrer e resta per la visita", () => {
  const memoria = new Map();
  const ss = { getItem: (k) => memoria.get(k) ?? null, setItem: (k, v) => memoria.set(k, v) };
  const twa = { document: { referrer: 'android-app://app.fantatitano.site/' }, sessionStorage: ss, navigator: {}, matchMedia: () => ({ matches: true }) };
  assert.equal(origine(twa), 'app-android');
  // pagina dopo: niente referrer, ma la visita e' la stessa
  assert.equal(origine({ document: { referrer: '' }, sessionStorage: ss, navigator: {}, matchMedia: () => ({ matches: true }) }), 'app-android');
  // un'altra app Android o il sito sulla Home non sono la nostra app
  assert.equal(origine({ document: { referrer: 'android-app://com.instagram.android/' }, sessionStorage: { getItem: () => null }, navigator: {}, matchMedia: () => ({ matches: true }) }), 'sito-home');
});
