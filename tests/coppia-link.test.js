// fantatitano.site/coppia?c=…&da=… (coppia.html + src/coppia-link.js): la
// pagina con l'anteprima della Coppia di Natale che porta subito alla sfida.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { destinazione } from '../src/coppia-link.js';

test('il link porta alla coppia col codice e con chi ha invitato', () => {
  assert.equal(destinazione('?c=DCY62A&da=9f6ebac4-dc02-4111-9cd7-d9be8fc1d9f5'),
    '/?da=9f6ebac4-dc02-4111-9cd7-d9be8fc1d9f5#/natale/coppia?c=DCY62A');
  assert.equal(destinazione('?c=dcy62a'), '/#/natale/coppia?c=DCY62A');
});

test('codice e «da» strani si scartano: il link non porta altrove', () => {
  assert.equal(destinazione(''), '/#/natale/coppia');
  assert.equal(destinazione('?c=AB&da=x'), '/#/natale/coppia');
  assert.equal(destinazione('?c=ABC123%23/admin&da=%2F%2Fmale.com'), '/#/natale/coppia');
});

test('coppia.html ha l\'anteprima della sfida e lo script in un file (CSP)', () => {
  const html = readFileSync('coppia.html', 'utf8');
  assert.match(html, /property="og:image" content="https:\/\/fantatitano\.site\/media\/natale\/coppia-anteprima\.jpg"/);
  assert.match(html, /property="og:title"/);
  assert.match(html, /<script type="module" src="\/src\/coppia-link\.js"><\/script>/);
  assert.ok(statSync('media/natale/coppia-anteprima.jpg').size < 300 * 1024, 'anteprima sopra i 300 kB');
});

test('/coppia si pubblica e Vercel lo riscrive su coppia.html', () => {
  const elenco = readFileSync('scripts/costruisci.mjs', 'utf8').match(/export const ELENCO = \[([\s\S]*?)\];/)[1];
  assert.match(elenco, /'coppia\.html'/);
  const v = JSON.parse(readFileSync('vercel.json', 'utf8'));
  assert.ok(v.rewrites?.some((r) => r.source === '/coppia' && r.destination === '/coppia.html'));
});
