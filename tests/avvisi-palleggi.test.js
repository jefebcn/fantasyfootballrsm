// Le notifiche dei Palleggi con Tito (migrazione 113, Alex 17/12).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { avvisoPalleggi, testoPalleggi } from '../supabase/functions/promemoria/natale.js';

const leggi = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const quando = (s) => avvisoPalleggi(Date.parse(s))?.tag || null;

test('quando: apertura dal 21 mattina, ultime ore il 24 fino alle 19.30, mai di notte', () => {
  assert.equal(quando('2026-12-20T23:30:00+01:00'), null, 'prima dell\'apertura niente');
  assert.equal(quando('2026-12-21T03:00:00+01:00'), null, 'aperto, ma di notte si aspetta');
  assert.equal(quando('2026-12-21T08:10:00+01:00'), 'natale-palleggi-apre');
  assert.equal(quando('2026-12-22T15:00:00+01:00'), 'natale-palleggi-apre', 'chi si iscrive dopo lo riceve lo stesso');
  assert.equal(quando('2026-12-22T23:00:00+01:00'), null);
  assert.equal(quando('2026-12-24T07:30:00+01:00'), null);
  assert.equal(quando('2026-12-24T08:00:00+01:00'), 'natale-palleggi-ultime');
  assert.equal(quando('2026-12-24T19:20:00+01:00'), 'natale-palleggi-ultime');
  assert.equal(quando('2026-12-24T19:40:00+01:00'), null, 'troppo vicino alla chiusura');
  assert.equal(quando('2026-12-17T12:00:00+01:00'), null);
});

test('testi: apertura uguale per tutti, ultime ore con la tua posizione e senza nomi', () => {
  const a = testoPalleggi('natale-palleggi-apre');
  assert.match(a.titolo, /Palleggi con Tito/);
  assert.match(a.corpo, /24\/12 alle 21/);
  assert.equal(a.url, './#/futsal/natale/palleggi');
  assert.match(testoPalleggi('natale-palleggi-ultime', { record: 57, posizione: 1, primo: 57 }).corpo, /^Sei 1º con 57 punti: difendi il record/);
  assert.match(testoPalleggi('natale-palleggi-ultime', { record: 41, posizione: 3, primo: 57 }).corpo, /^Sei 3º con 41 punti, il 1º ne ha 57\./);
  assert.match(testoPalleggi('natale-palleggi-ultime', { record: 1, posizione: 9, primo: 57 }).corpo, /con 1 punto,/);
  assert.match(testoPalleggi('natale-palleggi-ultime', { record: null, posizione: null, primo: 57 }).corpo, /^Il record da battere è 57 punti/);
  assert.match(testoPalleggi('natale-palleggi-ultime', { record: null, posizione: null, primo: null }).corpo, /stasera alle 21/);
  for (const t of [a, testoPalleggi('natale-palleggi-ultime', { record: 4, posizione: 2, primo: 9 })]) {
    assert.ok(!/sammarinese|scrivetelo|commenti/i.test(t.titolo + t.corpo));
  }
});

test('database: una volta sola per telefono, senza partite di prova, solo dal service role', () => {
  const sql = leggi('supabase/migrations/113-avvisi-palleggi.sql');
  assert.match(sql, /insert into public\.avvisi_inviati[\s\S]*on conflict \(tag, endpoint\) do nothing/);
  assert.match(sql, /not p\.prova/);
  assert.match(sql, /revoke execute on function public\.avvisi_palleggi\(text\) from public, anon, authenticated/);
  const fn = leggi('supabase/functions/promemoria/index.ts');
  assert.match(fn, /sb\.rpc\('avvisi_palleggi'/);
  assert.match(fn, /avvisi_da_rifare', \{ p_tag: pall\.tag/);
});
