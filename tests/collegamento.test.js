/**
 * fantatitano.site/app?to=… (src/collegamento.js): dentro l'app la schermata,
 * su iPhone l'App Store, su Android Google Play (o l'app via intent da Chrome),
 * sul computer la pagina con le tre scelte. E mai una 404 generica.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { destinazione, percorso, schermata, sistema, APP_STORE, PLAY } from '../src/collegamento.js';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const IPAD_MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';
const CHROME_ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const INSTAGRAM_ANDROID = 'Mozilla/5.0 (Linux; Android 14; SM-S911B; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 Instagram 360.0.0.0.0 Android';
const DESKTOP = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

test('«to» accetta solo percorsi dell\'app', () => {
  assert.equal(percorso('rosa/formazione'), 'rosa/formazione');
  assert.equal(percorso('/#/rosa/formazione/'), 'rosa/formazione');
  assert.equal(percorso('giocatore/123'), 'giocatore/123');
  for (const male of ['https://altro.it', '//altro.it', 'a b', 'javascript:alert(1)', '../x', '', null]) {
    assert.equal(percorso(male), '', String(male));
  }
  assert.equal(schermata('rosa/formazione'), '/#/rosa/formazione');
  assert.equal(schermata('https://altro.it'), '/');
});

test('dentro l\'app si va dritti alla schermata', () => {
  assert.deepEqual(destinazione({ to: 'rosa/formazione', capacitor: true, ua: IPHONE }), { tipo: 'app', url: '/#/rosa/formazione' });
  assert.deepEqual(destinazione({ to: 'leghe', referrer: 'android-app://app.fantatitano.site/', ua: CHROME_ANDROID }), { tipo: 'app', url: '/#/leghe' });
  assert.equal(destinazione({ to: 'leghe', twa: true, ua: CHROME_ANDROID }).tipo, 'app');
});

test('iPhone e iPad senza app: App Store', () => {
  assert.deepEqual(destinazione({ to: 'leghe', ua: IPHONE }), { tipo: 'ios', url: APP_STORE });
  assert.equal(sistema(IPAD_MAC, 5), 'ios');
  assert.equal(sistema(IPAD_MAC, 0), '', 'un Mac vero resta computer');
});

test('Android: da Chrome prova l\'app e ripiega su Play, dentro Instagram Play diretto', () => {
  const c = destinazione({ to: 'rosa/formazione', ua: CHROME_ANDROID });
  assert.equal(c.tipo, 'android');
  assert.match(c.url, /^intent:\/\/fantatitano\.site\/app\?to=rosa%2Fformazione#Intent;scheme=https;package=app\.fantatitano\.site;/);
  assert.ok(c.url.includes(`S.browser_fallback_url=${encodeURIComponent(PLAY)}`));
  assert.deepEqual(destinazione({ to: 'x', ua: INSTAGRAM_ANDROID }), { tipo: 'android', url: PLAY });
});

test('computer o sistema sconosciuto: resta la pagina di scelta', () => {
  assert.deepEqual(destinazione({ to: 'classifica', ua: DESKTOP }), { tipo: 'scelta', url: '/#/classifica' });
  assert.equal(destinazione({}).tipo, 'scelta');
});

test('/app e la 404 esistono, vanno online e non usano script inline', () => {
  const vercel = JSON.parse(readFileSync('vercel.json', 'utf8'));
  assert.ok(vercel.rewrites.some((r) => r.source === '/app' && r.destination === '/app.html'));
  const elenco = readFileSync('scripts/costruisci.mjs', 'utf8');
  for (const f of ['app.html', '404.html']) {
    assert.ok(existsSync(f), f);
    assert.ok(elenco.includes(`'${f}'`), `${f} manca nell'elenco di costruisci.mjs`);
    const html = readFileSync(f, 'utf8');
    assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/, `${f}: script inline bloccato dalla CSP`);
  }
  assert.match(readFileSync('app.html', 'utf8'), /<script type="module" src="\/src\/collegamento\.js"><\/script>/);
  // l'app iPhone non esclude /app dai link universali: con l'app installata si apre lei
  const aasa = JSON.parse(readFileSync('.well-known/apple-app-site-association', 'utf8'));
  const esclusi = aasa.applinks.details[0].components.filter((c) => c.exclude).map((c) => c['/']);
  assert.ok(!esclusi.includes('/app'));
});
