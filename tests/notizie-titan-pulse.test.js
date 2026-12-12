// Le notizie della home vengono da Titan Pulse (Alex, 12/12): solo calcio e
// futsal, e una foto si mostra solo con il suo credito.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leggiFeed, leggiFoto } from '../api/notizie.js';

const voce = (titolo, slug, sport) => `<item>
      <title>${titolo}</title>
      <link>https://titanpulse.site/notizie/${slug}</link>
      <description>Sommario di ${slug} &amp; altro</description>
      <pubDate>Fri, 11 Dec 2026 08:00:00 GMT</pubDate>
      <category>${sport}</category>
    </item>`;

test('dal feed restano solo calcio e futsal', () => {
  const xml = `<rss><channel>${[
    voce('Verso la 13ª giornata', 'verso-la-tredicesima', 'calcio'),
    voce('Volley, la Gemini Med', 'volley-gemini-med-montorio', 'pallavolo'),
    voce('Futsal, l&#39;Ungheria batte la Nazionale', 'futsal-nazionale-ungheria', 'futsal'),
    voce('Canicross, due titoli', 'canicross', 'altro'),
  ].join('')}</channel></rss>`;
  const n = leggiFeed(xml);
  assert.deepEqual(n.map((x) => x.sezione), ['calcio', 'futsal']);
  assert.equal(n[1].titolo, "Futsal, l'Ungheria batte la Nazionale");
  assert.equal(n[0].sommario, 'Sommario di verso-la-tredicesima & altro');
  assert.equal(n[0].data, '2026-12-11T08:00:00.000Z');
});

test('link fuori da titanpulse.site/notizie scartati', () => {
  const xml = `<item><title>X</title><link>https://altro.sm/notizie/x</link><category>calcio</category></item>`;
  assert.equal(leggiFeed(xml).length, 0);
});

const pagina = (og, credito) => `<head><meta property="og:image" content="${og}"/></head>
  <figure><figcaption><span>La festa del Faetano</span>${credito ? `<span class="text-xs italic">${credito}</span>` : ''}</figcaption></figure>`;

test('foto ridimensionata e credito FSGC', () => {
  const f = leggiFoto(pagina('https://titanpulse.site/foto/2026/futsal-faetano-cailungo.jpg', '© FSGC / Ronconi'));
  assert.equal(f.credito, '© FSGC / Ronconi');
  assert.equal(f.foto, 'https://titanpulse.site/_next/image?url=%2Ffoto%2F2026%2Ffutsal-faetano-cailungo.jpg&w=1080&q=75');
  assert.match(f.fotoMini, /&w=256&/);
});

test('senza credito o con l\'immagine generica niente foto', () => {
  assert.equal(leggiFoto(pagina('https://titanpulse.site/foto/2026/a.jpg', '')), null);
  assert.equal(leggiFoto(pagina('https://titanpulse.site/opengraph-image.png?x', '© FSGC / Ronconi')), null);
});
