// fantatitano.site/secondhalf (secondhalf.html + src/secondhalf-link.js): il
// link delle storie porta nell'app, al modulo della lega Second Half.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mossa, INTENT, ISCRIZIONE, PONTE, RISERVA, CODICE } from '../src/secondhalf-link.js';
import { APP_STORE, PLAY } from '../src/collegamento.js';

const IG_IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83 Instagram 360.0.0 (iPhone15,2; iOS 18_1)';
const SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const IG_ANDROID = 'Mozilla/5.0 (Linux; Android 14; SM-S911B; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 Instagram 360.0.0.0.0 Android';
const PC = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const host = 'fantatitano.site';

test('dentro l\'app si va dritti all\'iscrizione, anche tornando con p=2', () => {
  assert.match(CODICE, /^[A-Z0-9]{6}$/);
  for (const search of ['', '?p=2']) {
    assert.deepEqual(mossa({ ua: IG_IOS, host, search, capacitor: true }), { tipo: 'vai', url: ISCRIZIONE });
    assert.deepEqual(mossa({ ua: IG_ANDROID, host, search, referrer: 'android-app://app.fantatitano.site/' }), { tipo: 'vai', url: ISCRIZIONE });
  }
});

test('iPhone: ponte, tocco verso l\'app, Safari se Instagram trattiene il link', () => {
  assert.deepEqual(mossa({ ua: IG_IOS, host }), { tipo: 'vai', url: `https://${PONTE}/secondhalf?p=1` });
  assert.deepEqual(mossa({ ua: IG_IOS, host, search: '?p=1' }), { tipo: 'vai', url: `https://${RISERVA}/secondhalf` }, 'www rimanda ancora al sito: niente giri senza fine');
  assert.equal(mossa({ ua: IG_IOS, host: PONTE, search: '?p=1' }).tipo, 'tasto');
  assert.equal(mossa({ ua: IG_IOS, host: RISERVA }).tipo, 'tasto');
  const t = mossa({ ua: IG_IOS, host: PONTE });
  assert.equal(t.tipo, 'tasto');
  assert.notEqual(new URL(t.url).host, PONTE, 'il link universale vale solo verso un altro indirizzo');
  assert.equal(new URL(t.url).host, host);
  assert.deepEqual(mossa({ ua: IG_IOS, host, search: '?p=2' }), { tipo: 'safari', url: 'x-safari-https://fantatitano.site/secondhalf', store: APP_STORE });
  assert.equal(mossa({ ua: SAFARI, host: PONTE }).tipo, 'tasto');
  assert.equal(mossa({ ua: SAFARI, host, search: '?p=2' }).url, APP_STORE, 'da Safari e senza app: App Store, niente giri a vuoto');
});

test('Android: intent con il codice, e Play se l\'app manca', () => {
  assert.deepEqual(mossa({ ua: IG_ANDROID, host }), { tipo: 'intent', url: INTENT, store: PLAY });
  assert.match(INTENT, /^intent:\/\/fantatitano\.site\/\?invito=38A87B#Intent;scheme=https;package=app\.fantatitano\.site;/);
  assert.equal(mossa({ ua: IG_ANDROID, host, search: '?p=2' }).url, PLAY);
});

test('computer: subito all\'iscrizione', () => {
  assert.deepEqual(mossa({ ua: PC, host }), { tipo: 'vai', url: `https://fantatitano.site${ISCRIZIONE}` });
});

test('Vercel: la pagina si pubblica e il ponte serve solo quella', () => {
  const v = JSON.parse(readFileSync('vercel.json', 'utf8'));
  assert.ok(v.rewrites.some((r) => r.source === '/secondhalf' && r.destination === '/secondhalf.html'));
  assert.ok(readFileSync('scripts/costruisci.mjs', 'utf8').includes('\'secondhalf.html\''));
  for (const casa of [PONTE, RISERVA]) {
    const r = v.redirects.find((x) => x.has?.some((h) => h.value === casa));
    const re = new RegExp(`^${r.source}$`);
    for (const p of ['/', '/index.html', '/app', '/sw.js', '/link']) assert.ok(re.test(p), `${p} deve tornare al sito`);
    for (const p of ['/secondhalf', '/src/secondhalf-link.js', '/src/collegamento.js', '/styles/font.css', '/media/font/x.woff2']) assert.ok(!re.test(p), `${p} serve al ponte`);
  }
  assert.match(readFileSync('secondhalf.html', 'utf8'), /<script type="module" src="\/src\/secondhalf-link\.js"><\/script>/);
});
