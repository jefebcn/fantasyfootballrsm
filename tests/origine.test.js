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
