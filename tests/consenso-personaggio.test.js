// Il testo del personaggio che si legge in #/personaggio deve essere, parola
// per parola, quello che la 102 conserva con la sua impronta (p2): se uno
// cambia e l'altro no, l'attestato dimostrerebbe un testo che nessuno ha
// letto. Cambiando il testo si cambia anche la versione (p3) e la migrazione.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../src/views/personaggio.js', import.meta.url), 'utf8');
const TESTO = src.match(/export const TESTO = `([\s\S]*?)`;/)[1];
const frase = (nome) => src.match(new RegExp(`export const ${nome} = '((?:[^'\\\\]|\\\\.)*)';`))[1].replace(/\\'/g, '\'');
const pulisci = (h) => h.replace(/\$\{IG\}/g, 'fantatitano').replace(/<\/(h3|p|li)>/g, '\n').replace(/<[^>]+>/g, '')
  .split('\n').map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
const testoPersonaggio = () => ['Le frasi che si spuntano', `[obbligatoria] ${frase('FRASE_SI')}`,
  `[obbligatoria] ${frase('FRASE_IO')}`, pulisci(TESTO)].join('\n');
const sql = readFileSync(new URL('../supabase/migrations/102-personaggio-staff.sql', import.meta.url), 'utf8');

test('il testo del personaggio nell\'app e nella 102 è lo stesso', () => {
  assert.equal(sql.match(/\$testo\$([\s\S]*?)\$testo\$/)[1], testoPersonaggio());
});

test('la versione del personaggio nell\'app è quella della 102', () => {
  const v = readFileSync(new URL('../src/state.js', import.meta.url), 'utf8').match(/VERSIONE_PERSONAGGIO = '([^']+)'/)[1];
  assert.ok(sql.includes(`select '${v}', t,`), `la 102 non inserisce la versione ${v}`);
});

test('la p1 della 082 resta com\'era: chi l\'ha firmata ha letto quella', () => {
  const p1 = readFileSync(new URL('../supabase/migrations/082-personaggio-modulo.sql', import.meta.url), 'utf8');
  assert.ok(p1.includes('select \'p1 · 01/12/2026\', t,'));
  assert.match(p1, /con la maglia della tua squadra\. Compare accanto al tuo nome/);
});
