#!/usr/bin/env node
/**
 * Carica i poster gol (Alex, 20/12) nel secchio «storie» di Supabase, in
 * poster-gol/<id>.jpg: da li' li prende la diretta (scripts/foto_gol.py,
 * poster_per). Una volta sola, e di nuovo quando un poster cambia.
 *
 *   SUPABASE_SERVICE_KEY=... node scripts/carica-poster-gol.mjs <cartella dei jpg>
 *
 * Carica solo i giocatori di social/gol/poster-gol.json; alla fine controlla
 * che ognuno si apra dall'indirizzo pubblico.
 */
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { SUPABASE_URL } from '../src/config.js';

const [cartella] = process.argv.slice(2);
const chiave = process.env.SUPABASE_SERVICE_KEY;
if (!cartella || !chiave) {
  console.error('uso: SUPABASE_SERVICE_KEY=... node scripts/carica-poster-gol.mjs <cartella dei jpg>');
  process.exit(1);
}
const ids = Object.keys(JSON.parse(readFileSync(new URL('../social/gol/poster-gol.json', import.meta.url)))).filter((k) => !k.startsWith('_'));
const mancano = ids.filter((id) => !existsSync(join(cartella, `${id}.jpg`)));
if (mancano.length) { console.error('mancano i file di', mancano.join(', ')); process.exit(1); }

let fatti = 0, errori = 0;
for (let i = 0; i < ids.length; i += 8) {
  await Promise.all(ids.slice(i, i + 8).map(async (id) => {
    const r = await fetch(`${SUPABASE_URL}/storage/v1/object/storie/poster-gol/${id}.jpg`, {
      method: 'POST',
      headers: { apikey: chiave, authorization: `Bearer ${chiave}`, 'content-type': 'image/jpeg', 'x-upsert': 'true', 'cache-control': '3600' },
      body: readFileSync(join(cartella, `${id}.jpg`)),
    });
    if (r.ok) fatti++; else { errori++; console.error('ERRORE', id, r.status, (await r.text()).slice(0, 200)); }
  }));
  process.stdout.write(`\r${fatti}/${ids.length}`);
}
console.log(`\ncaricati ${fatti}, errori ${errori}`);
let aperti = 0;
for (const id of ids) {
  const r = await fetch(`${SUPABASE_URL}/storage/v1/object/public/storie/poster-gol/${id}.jpg`, { method: 'HEAD' });
  if (r.ok) aperti++; else console.error('NON SI APRE', id, r.status);
}
console.log(`si aprono ${aperti} di ${ids.length}`);
process.exit(errori || aperti < ids.length ? 1 : 0);
