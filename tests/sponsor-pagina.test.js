// Le pagine pubbliche (scripts/pagine-pubbliche.mjs): /partner, /campionati, /sponsor,
// /club e /san-marino. Statiche e separate dall'app.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { NOMI, pagina } from '../scripts/pagine-pubbliche.mjs';

const leggi = (f) => readFileSync(f, 'utf8');
const PAGINE = Object.fromEntries(NOMI.map((n) => [n, leggi(`${n}.html`)]));
const TUTTE = Object.values(PAGINE).join('\n');
const SCRIPT = leggi('media/pagina-sponsor/pagina.js');

test('le pagine sono quelle che escono da pagine/ (se no: node scripts/pagine-pubbliche.mjs)', () => {
  for (const n of NOMI) assert.equal(PAGINE[n], pagina(n), n);
  assert.doesNotMatch(TUTTE, /\{\{|undefined/);
});

test('gli indirizzi portano alle pagine, e le pagine vanno online', () => {
  const v = JSON.parse(leggi('vercel.json'));
  for (const n of NOMI) {
    assert.ok(v.rewrites.some((r) => r.source === `/${n}` && r.destination === `/${n}.html`), n);
    for (const f of ['scripts/costruisci.mjs', 'scripts/costruisci-malta.mjs']) assert.ok(leggi(f).includes(`'${n}.html'`), `${f}: ${n}`);
    assert.ok(leggi('scripts/vercel-controlla.sh').includes(` ${n}.html `), n);
  }
});

test('i motori di ricerca le trovano (Alex, 27/12: «ok pubblica»)', () => {
  const mappa = leggi('sitemap.xml');
  for (const n of NOMI) {
    assert.doesNotMatch(PAGINE[n], /noindex/, n);
    assert.ok(PAGINE[n].includes(`<link rel="canonical" href="https://fantatitano.site/${n}">`), n);
    assert.ok(mappa.includes(`<loc>https://fantatitano.site/${n}</loc>`), n);
  }
});

test('la pagina dei link di Instagram porta a sponsor e campionati', () => {
  const link = leggi('link.html');
  for (const n of ['sponsor', 'partner']) assert.ok(link.includes(`data-voce="${n}" href="/${n}"`), n);
});

test('si scrive a support@, la casella che riceve (Alex, 28/12)', () => {
  const posta = new Set((TUTTE + SCRIPT).match(/[\w.]+@fantatitano\.site/g));
  assert.deepEqual([...posta], ['support@fantatitano.site']);
});

test('immagini, font, stile e script ci sono, e sono leggeri', () => {
  const file = new Set([...(TUTTE + leggi('media/pagina-sponsor/pagina.css')).matchAll(/(?:src|href)="(\/media\/[^"]+)"|url\('(\/media\/[^']+)'\)/g)].map((m) => m[1] || m[2]));
  file.add('/media/pagina-sponsor/anteprima.jpg');
  assert.ok(file.size > 10);
  for (const f of file) {
    assert.ok(existsSync(f.slice(1)), `manca ${f}`);
    assert.ok(statSync(f.slice(1)).size < 200_000, `${f} pesa troppo`);
    assert.ok(!f.includes('-sorgenti/'), `${f} non va online`);
  }
});

test('pagine ferme: nessuna chiamata al database ne\' ad altri siti', () => {
  assert.doesNotMatch(TUTTE + SCRIPT, /supabase|fetch\(|XMLHttpRequest|import |<script(?![^>]*src="\/media\/pagina-sponsor\/)/i);
});

test('i nomi e le cose che le pagine non devono dire', () => {
  assert.doesNotMatch(TUTTE, /sammarinese|Coppa Titano|referto FSGC|€|\bpremi\b/i);
});

test('i punti dove scaricare, con gli stessi indirizzi di /app', () => {
  const app = leggi('app.html');
  for (const u of ['https://apps.apple.com/it/app/fantatitano/id6834601552', 'https://play.google.com/store/apps/details?id=app.fantatitano.site']) {
    assert.ok(app.includes(u));
    for (const n of NOMI) assert.ok(PAGINE[n].includes(`href="${u}"`), n);
  }
});

test('i rimandi fra le pagine e dentro le pagine esistono', () => {
  for (const n of NOMI) {
    for (const [, dove, id] of PAGINE[n].matchAll(/href="(?:\/([a-z-]+))?(?:\?[^"#]*)?#([\w-]+)"/g)) assert.ok(PAGINE[dove || n].includes(`id="${id}"`), `${n}: ${dove || ''}#${id}`);
    for (const [, dove] of PAGINE[n].matchAll(/href="\/([a-z-]+)"/g)) assert.ok(NOMI.includes(dove), `${n}: /${dove}`);
    const id = [...PAGINE[n].matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(id).size, id.length, `${n}: id doppi`);
  }
});

test('niente cifre da tenere aggiornate (Alex, 27/12)', () => {
  const siLegge = TUTTE.replace(/<[^>]+>/g, ' ');
  const cifre = /\d\s*%|\d\s+(persone|iscritti|registrazioni|personaggi|comparse|volte)/i;
  assert.match('<b>240</b><span>persone'.replace(/<[^>]+>/g, ' '), cifre);
  assert.doesNotMatch(siLegge, cifre);
});

test('il service worker e l\'app iPhone le lasciano al browser', () => {
  const re = new RegExp(leggi('sw.js').match(/if \(\/(\^\\\/\(\(sponsor.*?)\/\.test\(url\.pathname\)\) return;/)[1]);
  const voci = JSON.parse(leggi('.well-known/apple-app-site-association')).applinks.details[0].components;
  const prima = voci.slice(0, voci.findIndex((c) => c['/'] === '/*'));
  for (const p of NOMI.flatMap((n) => [`/${n}`, `/${n}.html`])) {
    assert.ok(re.test(p), p);
    assert.ok(prima.some((c) => c['/'] === p && c.exclude), p);
  }
  for (const p of ['/media/pagina-sponsor/pagina.js', '/media/pagina-sponsor/pagina.css']) assert.ok(re.test(p), p);
  for (const p of ['/', '/index.html', '/src/views/sponsor.js', '/src/sponsor-partner.js', '/media/sponsor/pepitos.png']) assert.ok(!re.test(p), `${p} e' dell'app`);
});
