/**
 * Il controllo a fine turno delle storie dei gol (12/12: il 1-0 del Cailungo
 * accettato da Buffer, poi finito in errore e mai rimandato). Si prova il
 * pezzo che decide cosa rimandare, che non ha niente di Deno dentro.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { daRitentare, leggiMedia, mediaBuffer } from '../supabase/functions/pubblica-gol/controllo.js';

test('media_id: etichetta IA scritta e riletta', () => {
  assert.equal(mediaBuffer('6b1d5673669944ad5fda6ad5', true), 'buffer:6b1d5673669944ad5fda6ad5:ia');
  assert.equal(mediaBuffer('abc123', false), 'buffer:abc123:foto');
  assert.deepEqual(leggiMedia('buffer:abc123:foto'), { post: 'abc123', ai: false });
  assert.deepEqual(leggiMedia('buffer:abc123:ia'), { post: 'abc123', ai: true });
  // le righe scritte prima del controllo: etichetta non nota, si tiene accesa
  assert.deepEqual(leggiMedia('buffer:abc123'), { post: 'abc123', ai: true });
});

test('si rimandano solo le storie del turno in errore su Buffer', () => {
  const righe = [
    { id: '13-cailungo-lafiorita-cailungo-1', media_id: 'buffer:6b1d5673669944ad5fda6ad5', url: 'https://x/1.jpg' },
    { id: '13-cailungo-lafiorita-cailungo-2', media_id: 'buffer:6b1d57bb669944ad5fdae941:foto', url: 'https://x/2.jpg' },
    { id: 'futsal-1', media_id: 'buffer:ffff00001111', url: 'https://x/f.jpg' },
  ];
  const errori = ['6b1d5673669944ad5fda6ad5', 'vecchiodialtrigiorni'];
  assert.deepEqual(daRitentare(righe, errori), [
    { id: '13-cailungo-lafiorita-cailungo-1', url: 'https://x/1.jpg', post: '6b1d5673669944ad5fda6ad5', ai: true },
  ]);
});

test('una volta sola: le righe gia\' rimandate o senza indirizzo non tornano', () => {
  const righe = [
    { id: 'a', media_id: 'ritentata:abc', url: 'https://x/a.jpg' },
    { id: 'b', media_id: 'ritentata:fallita', url: 'https://x/b.jpg' },
    { id: 'c', media_id: 'buffer:abc', url: null },
    { id: 'd', media_id: 'ig:123', url: 'https://x/d.jpg' },
  ];
  assert.deepEqual(daRitentare(righe, ['abc']), []);
  assert.deepEqual(daRitentare([], ['abc']), []);
  assert.deepEqual(daRitentare(righe, []), []);
});

test('la funzione usa il controllo e il workflow lo chiama a fine turno', () => {
  const f = readFileSync(new URL('../supabase/functions/pubblica-gol/index.ts', import.meta.url), 'utf8');
  assert.match(f, /from '\.\/controllo\.js'/);
  assert.match(f, /media_id: mediaBuffer\(post\.id, ai\)/);
  assert.match(f, /update\(\{ media_id: `ritentata:\$\{nuovo\}` \}\)/);
  // una sola lettura a Buffer per controllo: una query posts, nessun ciclo di letture
  assert.equal((f.match(/posts\(input:/g) || []).length, 1);
  const w = readFileSync(new URL('../.github/workflows/storie-gol.yml', import.meta.url), 'utf8');
  assert.match(w, /name: Controllo a fine turno[\s\S]*?continue-on-error: true[\s\S]*?pubblica-storia\.mjs --controlla/);
  assert.ok(w.indexOf('Controllo a fine turno') < w.indexOf('name: Il turno dopo'));
});
