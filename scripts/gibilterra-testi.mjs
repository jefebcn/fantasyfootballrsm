/**
 * FantaTitano Gibraltar (copia di malta-testi.mjs): le scritte che San Marino tiene fisse nel codice (senza t()),
 * tradotte nel build senza toccare src/.
 *
 * gibilterra/testi/<percorso dentro src>.json  ->  src/<percorso>.js
 *   es. gibilterra/testi/views/impostazioni.json -> src/views/impostazioni.js
 * Ogni file e' una lista di coppie [italiano, inglese]: il pezzo italiano e' copiato
 * esatto dal sorgente e si sostituisce dappertutto in quel file. Se un pezzo non c'e'
 * piu' (San Marino ha cambiato il testo), il build si ferma e dice quale.
 *
 * Due lingue: gibilterra/testi/ (inglese) e gibilterra/testi-es/ (spagnolo), stesse frasi italiane.
 *
 * Controllo:  node scripts/gibilterra-testi.mjs        (applica tutto e verifica che il JS regga)
 */
import { readFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const RADICE = join(dirname(fileURLToPath(import.meta.url)), '..');
const CARTELLA = (nome = 'testi') => join(RADICE, 'gibilterra', nome);

async function elenco(dir) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...await elenco(p));
    else if (e.name.endsWith('.json')) out.push(p);
  }
  return out;
}

/** { 'src/views/impostazioni.js': [[it, en], ...], ... } */
export async function tabelle(nome = 'testi') {
  const out = {};
  for (const f of await elenco(CARTELLA(nome))) {
    const rel = 'src/' + relative(CARTELLA(nome), f).replace(/\\/g, '/').replace(/\.json$/, '.js');
    if (!existsSync(join(RADICE, rel))) throw new Error(`${relative(RADICE, f)}: ${rel} non esiste`);
    const coppie = JSON.parse(await readFile(f, 'utf8'));
    if (!Array.isArray(coppie) || coppie.some((c) => !Array.isArray(c) || c.length !== 2 || typeof c[0] !== 'string' || typeof c[1] !== 'string' || !c[0])) {
      throw new Error(`${relative(RADICE, f)}: serve una lista di coppie [italiano, inglese]`);
    }
    out[rel] = coppie;
  }
  return out;
}

/** Applica a `codice` (il sorgente di `rel`) le coppie della sua tabella. */
export function traduci(rel, codice, tab) {
  for (const [it, en] of tab[rel] || []) {
    if (!codice.includes(it)) throw new Error(`gibilterra/testi (${rel}): non trovo ${JSON.stringify(it)}`);
    codice = codice.split(it).join(en);
  }
  return codice;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { transform } = await import('esbuild');
  let errori = 0;
  for (const nome of ['testi', 'testi-es']) {
    const tab = await tabelle(nome);
    for (const rel of Object.keys(tab)) {
      try {
        const codice = traduci(rel, await readFile(join(RADICE, rel), 'utf8'), tab);
        await transform(codice, { loader: 'js', format: 'esm' });
        console.log(`ok ${nome} ${rel}: ${tab[rel].length} frasi`);
      } catch (e) { errori++; console.error(`ERRORE ${nome}: ${e.message}`); }
    }
  }
  process.exit(errori ? 1 : 0);
}
