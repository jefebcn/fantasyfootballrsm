/**
 * La pagina del link in bio (link.html): la prima voce segue il calendario,
 * ogni link porta l'etichetta di provenienza, e la pagina va davvero online.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync('link.html', 'utf8');

/** Esegue lo script della pagina con un documento finto e restituisce window. */
function pagina({ ua = 'Mozilla/5.0 (Linux; Android 14)', widget = null } = {}) {
  const el = {};
  const nodo = (id) => (el[id] ||= {
    id, hidden: false, textContent: '', href: '', attrs: {}, parentNode: { appendChild() {}, parentNode: { appendChild() {} } },
    getAttribute(k) { return this.attrs[k]; }, setAttribute(k, v) { this.attrs[k] = v; },
  });
  const voci = [...html.matchAll(/<a class="voce[^"]*"(?: id="([^"]+)")? data-voce="([^"]+)" href="([^"]+)"/g)]
    .map(([, id, voce, href], i) => Object.assign(nodo(id || `v${i}`), { attrs: { 'data-voce': voce, href } }));
  const window = {};
  const ctx = {
    window, navigator: { userAgent: ua, maxTouchPoints: 0 }, setInterval() {}, Date, Math,
    document: { getElementById: nodo, querySelectorAll: () => voci },
    fetch: () => Promise.resolve(widget ? { ok: true, json: () => widget } : { ok: false }),
  };
  vm.runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], ctx);
  return { window, voci, el };
}

const G = (n, chiusura, partite) => ({ giornata: n, chiusura, partite: partite.map((quando) => ({ casa: 'A', ospite: 'B', quando })) });
const CAL = [
  G(8, '2026-11-07T13:50:00.000Z', ['2026-11-07T14:00:00.000Z', '2026-11-08T14:00:00.000Z']),
  G(9, '2026-11-20T20:05:00.000Z', ['2026-11-20T20:15:00.000Z', '2026-11-21T14:00:00.000Z']),
];

test('link: prima della chiusura invita a schierare la formazione, con giorno, ora di Roma e conto alla rovescia', () => {
  const { window } = pagina();
  const o = window.__adesso(CAL, Date.parse('2026-11-15T10:00:00Z'));
  assert.equal(o.voce, 'formazione');
  assert.match(o.t, /9ª giornata/);
  assert.match(o.s, /venerdì 20 novembre alle 21:05/);
  assert.equal(o.c, 'mancano 5 giorni');
});

test('link: a giornata in corso porta ai voti, a stagione finita alla classifica', () => {
  const { window } = pagina();
  assert.equal(window.__adesso(CAL, Date.parse('2026-11-21T15:00:00Z')).voce, 'voti');
  assert.equal(window.__adesso(CAL, Date.parse('2026-11-22T10:00:00Z')).voce, 'classifica');
  // fra le due giornate (finita l'8ª) torna la formazione della 9ª
  assert.equal(window.__adesso(CAL, Date.parse('2026-11-10T10:00:00Z')).voce, 'formazione');
  assert.equal(window.__adesso(CAL, Date.parse('2026-11-20T19:30:00Z')).c, 'mancano 35 minuti');
});

test('link: ogni link del sito porta utm_source=instagram e il nome della voce, prima del #', () => {
  const { voci } = pagina();
  const sito = voci.filter((a) => !/^https?:/.test(a.attrs.href));
  assert.ok(sito.length >= 4);
  for (const a of sito) {
    assert.match(a.href, /^(?:\.\/\?utm_source=instagram&utm_medium=bio&utm_content=[a-z-]+#\/|\/(sponsor|partner)\?utm_source=instagram&utm_medium=bio&utm_content=\1$)/, a.href);
  }
  const ios = voci.find((a) => a.id === 'ios');
  assert.match(ios.attrs.href, /^https:\/\/apps\.apple\.com\/it\/app\/fantatitano\/id6834601552$/);
});

test('link: i link portano a schermate che l\'app ha davvero', () => {
  const rotte = readFileSync('src/app.js', 'utf8');
  for (const [, r] of html.matchAll(/href="\.\/#\/([a-z/]*)"/g)) {
    if (r) assert.ok(rotte.includes(`['${r}'`), `l'app non ha la rotta #/${r}`);
  }
});

test('link: va online come /link e resta nel browser anche con l\'app installata', () => {
  const elenco = readFileSync('scripts/costruisci.mjs', 'utf8').match(/export const ELENCO = \[([\s\S]*?)\];/)[1];
  assert.match(elenco, /'link\.html'/, 'link.html manca nell\'elenco di costruisci.mjs');
  const v = JSON.parse(readFileSync('vercel.json', 'utf8'));
  assert.ok(v.rewrites?.some((r) => r.source === '/link' && r.destination === '/link.html'));
  const aasa = JSON.parse(readFileSync('.well-known/apple-app-site-association', 'utf8'));
  const c = aasa.applinks.details[0].components;
  const i = c.findIndex((x) => x['/'] === '/link' && x.exclude);
  assert.ok(i >= 0 && i < c.findIndex((x) => x['/'] === '/*'), 'le esclusioni vanno prima di /*');
});

test('link: niente strumenti di terzi nella pagina', () => {
  const esterni = [...html.matchAll(/<(?:script|link)[^>]+(?:src|href)="(https?:[^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(esterni, []);
});

test('link: sull\'iPhone la formazione va all\'App Store, restano video e regole', async () => {
  const CAL2 = [G(9, '2099-11-20T20:05:00.000Z', ['2099-11-20T20:15:00.000Z'])];
  const { voci, el } = pagina({ ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X)', widget: { giornate: CAL2 } });
  await new Promise((r) => setTimeout(r, 0));
  const nascoste = voci.filter((a) => a.parentNode.hidden).map((a) => a.attrs['data-voce']);
  assert.deepEqual(nascoste.sort(), ['gioca', 'google-play', 'lega'], 'video e regole restano anche sull\'iPhone');
  assert.match(el.ora.attrs.href, /^https:\/\/apps\.apple\.com\//, 'la formazione si fa nell\'app');
  assert.match(el['ora-s'].textContent, /nell'app/);
  assert.equal(el['ios-t'].textContent, "Apri l'app Fantatitano");
});

test('link: su Android la formazione e l\'app vanno a Google Play, col referrer di Instagram', async () => {
  const CAL2 = [G(13, '2099-12-11T20:05:00.000Z', ['2099-12-12T14:00:00.000Z'])];
  const { voci, el } = pagina({ ua: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/131.0 Mobile', widget: { giornate: CAL2 } });
  await new Promise((r) => setTimeout(r, 0));
  const nascoste = voci.filter((a) => a.parentNode.hidden).map((a) => a.attrs['data-voce']);
  assert.deepEqual(nascoste.sort(), ['app-store', 'gioca', 'lega']);
  const PLAY = /^https:\/\/play\.google\.com\/store\/apps\/details\?id=app\.fantatitano\.site&referrer=utm_source%3Dinstagram%26utm_medium%3Dsocial$/;
  assert.match(el.ora.attrs.href, PLAY, 'Schiera la formazione della 13ª porta a Google Play');
  assert.match(el['ora-t'].textContent, /13ª giornata/);
  assert.match(el['ora-s'].textContent, /nell'app/);
  assert.equal(el['and-t'].textContent, "Apri l'app Fantatitano");
  assert.match(voci.find((a) => a.id === 'and').attrs.href.replace(/&amp;/g, '&'), PLAY);
});

test('link: sul computer ci sono tutte e due le app e la formazione resta sul sito', async () => {
  const CAL2 = [G(13, '2099-12-11T20:05:00.000Z', ['2099-12-12T14:00:00.000Z'])];
  const { voci, el } = pagina({ ua: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/131.0', widget: { giornate: CAL2 } });
  await new Promise((r) => setTimeout(r, 0));
  assert.deepEqual(voci.filter((a) => a.parentNode.hidden), []);
  assert.match(el.ora.attrs.href, /^\.\/#\/rosa\/formazione$/);
});

test('link: il futsal e\' una voce come le altre, dal telefono apre l\'app (Alex, 28/12)', () => {
  assert.doesNotMatch(html, /class="futsal"|bollino|01\/12/);
  const v = (ua) => pagina({ ua }).el.futsal.attrs.href;
  assert.match(v('Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X)'), /^https:\/\/apps\.apple\.com\//);
  assert.match(v('Mozilla/5.0 (Linux; Android 14)'), /^https:\/\/play\.google\.com\//);
  assert.equal(v('Mozilla/5.0 (X11; Linux x86_64)'), './#/futsal');
});

test('link: ogni voce ha la sua icona, leggera, e la prima cambia con la giornata', async () => {
  const icone = [...html.matchAll(/media\/link\/[a-z]+\.webp/g)].map((m) => m[0]);
  assert.equal(new Set(icone).size, 8);
  for (const f of [...icone, 'media/link/classifica.webp']) assert.ok(readFileSync(f).length < 20_000, f);
  const { el } = pagina({ ua: 'Mozilla/5.0 (X11; Linux x86_64)', widget: { giornate: [G(1, '2020-01-01T10:00:00Z', ['2020-01-01T10:00:00Z'])] } });
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(el['ora-i'].attrs.src, 'media/link/classifica.webp');
});
