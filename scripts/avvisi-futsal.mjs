/**
 * «Voti arrivati» del futsal sul telefono (futsal-18, Alex 15/12).
 *
 * Lo chiama ogni ora l'azione del promemoria (.github/workflows/promemoria.yml).
 * Il quando e' quello di «Giornata finita» del calcio (giornataFinita in
 * scripts/avvisi.mjs) sui dati del futsal: tutti i referti ufficiali della
 * giornata ci sono, di giorno (9-22), entro tre giorni dall'ultima partita.
 * In piu' aspetta che il sito pubblicato abbia gli stessi referti: l'import li
 * committa, Vercel li mette online qualche minuto dopo, e l'avviso non deve
 * arrivare prima dei voti.
 *
 * I voti li calcola il motore dell'app (votiGiornata in src/futsal.js): qui si
 * mandano solo quelli veri, la funzione sceglie il migliore di ogni squadra
 * (supabase/functions/promemoria/voti-futsal.js). A non avvisare due volte ci
 * pensa il database: chiamare ogni ora e' sicuro.
 *
 *   node scripts/avvisi-futsal.mjs              -> stampa la giornata e i migliori, o niente
 *   node scripts/avvisi-futsal.mjs --spedisci   -> e chiama la funzione (URL e token dall'ambiente)
 *   ADESSO=2026-12-09T12:00:00+01:00 node scripts/avvisi-futsal.mjs   -> per le prove
 *
 * --parziale (futsal-19, Alex 15/12): i primi voti di una giornata a cui
 * manca ancora qualche referto. Solo a mano, dall'azione con l'opzione
 * «parziale»; l'avviso completo parte lo stesso quando arriva l'ultimo.
 */
import { CALENDARIO, REFERTI } from '../src/futsal-dati.js';
import * as F from '../src/futsal.js';
import { giornataFinita } from './avvisi.mjs';

export const SITO = 'https://fantatitano.site/src/futsal-dati.js';

/** La giornata del futsal da annunciare adesso, o null. */
export const giornataFutsal = (adesso = Date.now(), calendario = CALENDARIO, referti = REFERTI) =>
  giornataFinita(adesso, calendario, referti);

/** La giornata con alcuni referti ma non tutti, di giorno (9-22), o null. */
export function giornataParziale(adesso = Date.now(), calendario = CALENDARIO, referti = REFERTI) {
  const h = Number(new Intl.DateTimeFormat('it-IT', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Europe/Rome' }).format(adesso));
  if (h < 9 || h >= 22) return null;
  let scelta = null;
  for (const g of new Set(calendario.map((p) => p[0]))) {
    const partite = calendario.filter((p) => p[0] === g).length;
    const entrati = referti.filter((r) => r.g === g).length;
    if (entrati > 0 && entrati < partite && (!scelta || g > scelta)) scelta = g;
  }
  return scelta;
}

/** I voti veri della giornata: { giocatori: { id: [voto, nome, gol] }, porta: { club: [voto, nome] } }. */
export function votiDaMandare(n, referti = REFERTI) {
  const v = F.votiGiornata(n);
  const gol = new Map();
  for (const r of referti) if (r.g === n) for (const [id, , tipo] of r.eventi || []) if (tipo === 'goal') gol.set(id, (gol.get(id) || 0) + 1);
  const giocatori = {};
  for (const [id, x] of v.giocatori) if (!x.sv && !x.riposo) giocatori[id] = [x.totale, F.nomeBreve(F.giocatore(id)), gol.get(id) || 0];
  const porta = {};
  for (const [club, x] of v.porta) if (!x.sv && !x.riposo) porta[club] = [x.totale, F.squadra.get(club)?.nome || club];
  return { giocatori, porta };
}

/** Il sito pubblicato ha gia' tutti i referti della giornata? */
export async function nelSito(n, attesi = REFERTI.filter((r) => r.g === n).length) {
  const r = await fetch(SITO, { cache: 'no-store' });
  if (!r.ok) return false;
  const testo = await r.text();
  const pubblicati = await import(`data:text/javascript;base64,${Buffer.from(testo).toString('base64')}`);
  return (pubblicati.REFERTI || []).filter((x) => x.g === n).length >= attesi;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const adesso = process.env.ADESSO ? Date.parse(process.env.ADESSO) : Date.now();
  const parziale = process.argv.includes('--parziale');
  const g = parziale ? giornataParziale(adesso) : giornataFutsal(adesso);
  if (!g) { console.log(`futsal: nessuna giornata da annunciare${parziale ? ' con i primi voti' : ''}`); process.exit(0); }
  const voti = votiDaMandare(g);
  const top = Object.entries(voti.giocatori).sort((a, b) => b[1][0] - a[1][0]).slice(0, 3).map(([, x]) => `${x[1]} ${x[0]}`);
  const quanti = REFERTI.filter((r) => r.g === g).length;
  console.log(`futsal: giornata ${g} con ${parziale ? `${quanti} referti su ${CALENDARIO.filter((p) => p[0] === g).length}` : 'tutti i referti'}; i migliori: ${top.join(', ')}`);
  if (!process.argv.includes('--spedisci')) process.exit(0);
  if (!(await nelSito(g).catch(() => false))) { console.log('il sito non ha ancora questi referti: riprovo alla prossima corsa'); process.exit(0); }
  const url = String(process.env.SUPABASE_FUNCTIONS_URL || '').replace(/\s+/g, '').replace(/\/$/, '');
  const token = String(process.env.PROMEMORIA_TOKEN || '').replace(/\s+/g, '');
  const nome = String(process.env.PROMEMORIA_FUNZIONE || '').replace(/\s+/g, '') || 'promemoria';
  if (!url || !token) { console.log('SUPABASE_FUNCTIONS_URL o PROMEMORIA_TOKEN non impostati: non spedisco'); process.exit(0); }
  const r = await fetch(`${url}/${nome}`, {
    method: 'POST', headers: { 'x-promemoria-token': token, 'content-type': 'application/json' },
    body: JSON.stringify({ tipo: 'futsal-voti', giornata: g, voti, ...(parziale ? { parziale: true } : {}) }),
  });
  console.log(`HTTP ${r.status}`, await r.text());
  process.exit(r.ok ? 0 : 1);
}
