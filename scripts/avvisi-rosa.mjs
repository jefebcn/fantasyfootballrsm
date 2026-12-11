/**
 * Avvisi sulla formazione consegnata (migrazione 103, Alex 11/12).
 *
 * Lo chiama ogni ora l'azione del promemoria (.github/workflows/promemoria.yml).
 * Qui si calcolano solo gli ESPULSI: chi ha preso il rosso (diretto o doppio
 * giallo) in una giornata salta la successiva. E' la stessa regola dell'app
 * (squalifica() in src/state.js) sugli stessi referti ufficiali
 * (src/eventi-dati.js). Le squalifiche scritte dal Giudice Dati, gli
 * indisponibili, il capitano e il «quando» li guarda la funzione promemoria.
 *
 *   node scripts/avvisi-rosa.mjs              -> stampa gli espulsi per giornata
 *   node scripts/avvisi-rosa.mjs --spedisci   -> e chiama la funzione (URL e token dall'ambiente)
 */
import { REFERTI } from '../src/eventi-dati.js';

const ESPULSIONI = new Set(['second_yellow', 'red_direct']);

/** { "<giornata che saltano>": [id, ...] } dai referti. */
export function espulsiPerGiornata(referti = REFERTI) {
  const out = {};
  for (const r of referti) {
    const gialli = new Map();
    const fuori = new Set();
    for (const [id, , tipo] of r.eventi || []) {
      if (ESPULSIONI.has(tipo)) fuori.add(id);
      // l'import dal sito FSGC il doppio giallo lo scrive come due 'yellow'
      if (tipo === 'yellow') { gialli.set(id, (gialli.get(id) || 0) + 1); if (gialli.get(id) >= 2) fuori.add(id); }
    }
    if (!fuori.size) continue;
    const k = String(r.g + 1);
    out[k] = [...new Set([...(out[k] || []), ...fuori])].sort();
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const espulsi = espulsiPerGiornata();
  console.log('espulsi per giornata:', JSON.stringify(espulsi));
  if (!process.argv.includes('--spedisci')) process.exit(0);
  const url = String(process.env.SUPABASE_FUNCTIONS_URL || '').replace(/\s+/g, '').replace(/\/$/, '');
  const token = String(process.env.PROMEMORIA_TOKEN || '').replace(/\s+/g, '');
  const nome = String(process.env.PROMEMORIA_FUNZIONE || '').replace(/\s+/g, '') || 'promemoria';
  if (!url || !token) { console.log('SUPABASE_FUNCTIONS_URL o PROMEMORIA_TOKEN non impostati: non spedisco'); process.exit(0); }
  const r = await fetch(`${url}/${nome}`, {
    method: 'POST', headers: { 'x-promemoria-token': token, 'content-type': 'application/json' },
    body: JSON.stringify({ tipo: 'rosa', espulsi }),
  });
  console.log(`HTTP ${r.status}`, await r.text());
  process.exit(r.ok ? 0 : 1);
}
