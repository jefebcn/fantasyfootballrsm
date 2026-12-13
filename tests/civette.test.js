/**
 * I dati civetta (scripts/civette.mjs): con FT_CIVETTE il sito pubblicato ha
 * in piu' le righe inventate, e l'app le scarta. Le civette di questa prova
 * sono finte: quelle vere stanno solo nella variabile del progetto Vercel.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { conCivette, leggiCivette } from '../scripts/civette.mjs';

const CIV = { listone: [['cosmos', 'Prova', 'Civetta', 'C', 6, 23]], futsal: [['f99999', 'virtus', 'Prova', 'Civetta', 'Laterale', 99]] };

test('senza variabile o con JSON rotto i file restano come sono', () => {
  assert.equal(leggiCivette(''), null);
  assert.equal(leggiCivette('{rotto'), null);
  const t = 'export const LISTONE = [\n  ["a","B","C","P",1,2],\n];\n';
  assert.equal(conCivette('src/listone-dati.js', t, null), t);
  assert.equal(conCivette('src/altro.js', t, CIV), t);
});

test('la riga civetta va in fondo, col settimo campo a 1', () => {
  const t = 'export const LISTONE = [\n  ["a","B","C","P",1,2],\n];\nexport const X = [\n];\n';
  const out = conCivette('src/listone-dati.js', t, CIV);
  assert.match(out, /\["a","B","C","P",1,2\],\n {2}\["cosmos","Prova","Civetta","C",6,23,1\],\n\];\nexport const X/);
});

test('nel sito pubblicato le civette ci sono e l\'app non le vede', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'civette-'));
  try {
    execFileSync(process.execPath, ['scripts/costruisci.mjs', dir], { env: { ...process.env, FT_CIVETTE: JSON.stringify(CIV) }, stdio: 'pipe' });
    assert.match(readFileSync(join(dir, 'src/listone-dati.js'), 'utf8'), /"Civetta","C",6,23,1\]/);
    const url = (f) => pathToFileURL(join(dir, 'src', f)).href;
    const { LISTONE } = await import(url('listone-dati.js'));
    assert.deepEqual(LISTONE.at(-1), ['cosmos', 'Prova', 'Civetta', 'C', 6, 23, 1]);
    const { GIOCATORI } = await import(url('futsal-dati.js'));
    assert.equal(GIOCATORI.at(-1)[0], 'f99999');
    const { buildSeason } = await import(url('data.js'));
    assert.ok(!buildSeason().players.some((p) => p.lastName === 'Civetta'), 'il calcio non mostra la civetta');
    const F = await import(url('futsal.js'));
    assert.ok(!F.GIOCATORI_FUTSAL.some((g) => g.id === 'f99999'), 'il futsal non mostra la civetta');
    assert.equal(F.GIOCATORI_FUTSAL.length, GIOCATORI.length - 1);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
