// fantatitano.site/sponsor (sponsor.html + media/pagina-sponsor/pagina.js): la pagina
// per sponsor e club e' statica e separata dall'app.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';

const leggi = (f) => readFileSync(f, 'utf8');
const html = leggi('sponsor.html');

test('l\'indirizzo /sponsor porta alla pagina, e la pagina va online', () => {
  const v = JSON.parse(leggi('vercel.json'));
  assert.ok(v.rewrites.some((r) => r.source === '/sponsor' && r.destination === '/sponsor.html'));
  assert.ok(leggi('scripts/costruisci.mjs').includes('\'sponsor.html\''));
});

test('le immagini, i font e lo script della pagina ci sono, e sono leggeri', () => {
  const file = new Set([...html.matchAll(/(?:src|href)="(\/(?:media|src)\/[^"]+)"|url\('(\/media\/[^']+)'\)/g)].map((m) => m[1] || m[2]));
  file.add('/media/pagina-sponsor/anteprima.jpg');
  assert.ok(file.size > 10);
  for (const f of file) {
    assert.ok(existsSync(f.slice(1)), `manca ${f}`);
    assert.ok(statSync(f.slice(1)).size < 200_000, `${f} pesa troppo`);
    assert.ok(!f.includes('-sorgenti/'), `${f} non va online`);
  }
});

test('pagina ferma: nessuna chiamata al database ne\' ad altri siti', () => {
  assert.doesNotMatch(html + leggi('media/pagina-sponsor/pagina.js'), /supabase|fetch\(|XMLHttpRequest|import |<script(?![^>]*src="\/media\/pagina-sponsor\/)/i);
});

test('i nomi e le cose che la pagina non deve dire', () => {
  const testo = html.replace(/<style>[\s\S]*?<\/style>/, '');
  assert.doesNotMatch(testo, /sammarinese|Coppa Titano|referto FSGC|Malta|€|\bpremi\b/i);
});

test('niente cifre da tenere aggiornate (Alex, 27/12)', () => {
  const siLegge = html.replace(/<style>[\s\S]*?<\/style>/, '').replace(/<[^>]+>/g, ' ');
  const cifre = /\d\s*%|\d\s+(persone|iscritti|registrazioni|personaggi|comparse|volte)/i;
  assert.match('<b>240</b><span>persone'.replace(/<[^>]+>/g, ' '), cifre);
  assert.doesNotMatch(siLegge, cifre);
});

test('il service worker e l\'app iPhone la lasciano al browser', () => {
  const re = new RegExp(leggi('sw.js').match(/if \(\/(\^\\\/\(sponsor.*?)\/\.test\(url\.pathname\)\) return;/)[1]);
  for (const p of ['/sponsor', '/sponsor.html', '/media/pagina-sponsor/pagina.js', '/media/pagina-sponsor/tel-campo.webp']) assert.ok(re.test(p), p);
  for (const p of ['/', '/index.html', '/src/views/sponsor.js', '/src/sponsor-partner.js', '/media/sponsor/pepitos.png']) assert.ok(!re.test(p), `${p} e' dell'app`);
  const voci = JSON.parse(leggi('.well-known/apple-app-site-association')).applinks.details[0].components;
  const tutto = voci.findIndex((c) => c['/'] === '/*');
  for (const p of ['/sponsor', '/sponsor.html']) assert.ok(voci.slice(0, tutto).some((c) => c['/'] === p && c.exclude), p);
});
