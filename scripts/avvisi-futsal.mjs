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
 *
 * CORREZIONI_DA_ANNUNCIARE (futsal-20, Alex 15/12): quando correggiamo a mano
 * un referto (CORREZIONI in scripts/importa-futsal.py), un avviso solo a chi
 * aveva in campo o come sesto uno dei giocatori toccati. Parte da solo alla
 * prima corsa di giorno dopo che il sito ha il referto corretto; una volta
 * sola, lo segna il database. Passata la settimana la riga si può togliere.
 */
import { CALENDARIO, REFERTI } from '../src/futsal-dati.js';
import * as F from '../src/futsal.js';
import { giornataFinita } from './avvisi.mjs';

export const SITO = 'https://fantatitano.site/src/futsal-dati.js';

export const CORREZIONI_DA_ANNUNCIARE = [
  {
    tag: 'futsal-correzione-14-celli', giornata: 14, giocatori: ['f80', 'f272'],
    // la correzione è sul sito quando c'è questo evento (formato di src/futsal-dati.js)
    evento: ['f272', 35, 'goal'], scade: '2026-12-22',
    titolo: 'Futsal · referto corretto',
    corpo: "Murata–Pennarossa: il gol del 35' è di Simone Celli, non di Samuel Toccaceli. I punti di {squadra} sono aggiornati.",
  },
];

const oraRoma = (adesso) => Number(new Intl.DateTimeFormat('it-IT', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Europe/Rome' }).format(adesso));

/** Le correzioni da annunciare adesso: di giorno (9-22) e non scadute. */
export const correzioniAdesso = (adesso = Date.now(), lista = CORREZIONI_DA_ANNUNCIARE) => {
  const h = oraRoma(adesso);
  if (h < 9 || h >= 22) return [];
  return lista.filter((c) => adesso < Date.parse(`${c.scade}T23:59:59+01:00`));
};

/** Il testo pubblicato ha la correzione? (l'evento giusto nella giornata giusta) */
export const correzioneNelTesto = (testo, c) =>
  new RegExp(`\\{g:${c.giornata},[^\\n]*\\["${c.evento[0]}",\\s*${c.evento[1]},\\s*"${c.evento[2]}"\\]`).test(testo);

/** La giornata del futsal da annunciare adesso, o null. */
export const giornataFutsal = (adesso = Date.now(), calendario = CALENDARIO, referti = REFERTI) =>
  giornataFinita(adesso, calendario, referti);

/** La giornata con alcuni referti ma non tutti, di giorno (9-22), o null. */
export function giornataParziale(adesso = Date.now(), calendario = CALENDARIO, referti = REFERTI) {
  const h = oraRoma(adesso);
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

/** URL e token della funzione dall'ambiente, o null. */
function funzione() {
  const url = String(process.env.SUPABASE_FUNCTIONS_URL || '').replace(/\s+/g, '').replace(/\/$/, '');
  const token = String(process.env.PROMEMORIA_TOKEN || '').replace(/\s+/g, '');
  const nome = String(process.env.PROMEMORIA_FUNZIONE || '').replace(/\s+/g, '') || 'promemoria';
  return url && token ? { indirizzo: `${url}/${nome}`, token } : null;
}

async function annunciaCorrezioni(adesso, spedisci) {
  const lista = correzioniAdesso(adesso);
  if (!lista.length) return;
  for (const c of lista) console.log(`futsal: correzione da annunciare ${c.tag} (giornata ${c.giornata})`);
  if (!spedisci) return;
  const f = funzione();
  if (!f) { console.log('SUPABASE_FUNCTIONS_URL o PROMEMORIA_TOKEN non impostati: non spedisco'); return; }
  const r = await fetch(SITO, { cache: 'no-store' }).catch(() => null);
  const testo = r && r.ok ? await r.text() : '';
  for (const c of lista) {
    if (!correzioneNelTesto(testo, c)) { console.log(`${c.tag}: il sito non ha ancora il referto corretto, riprovo alla prossima corsa`); continue; }
    const { tag, giornata, giocatori, titolo, corpo } = c;
    const risposta = await fetch(f.indirizzo, {
      method: 'POST', headers: { 'x-promemoria-token': f.token, 'content-type': 'application/json' },
      body: JSON.stringify({ tipo: 'futsal-correzione', tag, giornata, giocatori, titolo, corpo }),
    });
    console.log(`HTTP ${risposta.status}`, await risposta.text());
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const adesso = process.env.ADESSO ? Date.parse(process.env.ADESSO) : Date.now();
  const parziale = process.argv.includes('--parziale');
  if (!parziale) await annunciaCorrezioni(adesso, process.argv.includes('--spedisci')).catch((e) => console.log('correzioni:', e.message));
  const g = parziale ? giornataParziale(adesso) : giornataFutsal(adesso);
  if (!g) { console.log(`futsal: nessuna giornata da annunciare${parziale ? ' con i primi voti' : ''}`); process.exit(0); }
  const voti = votiDaMandare(g);
  const top = Object.entries(voti.giocatori).sort((a, b) => b[1][0] - a[1][0]).slice(0, 3).map(([, x]) => `${x[1]} ${x[0]}`);
  const quanti = REFERTI.filter((r) => r.g === g).length;
  console.log(`futsal: giornata ${g} con ${parziale ? `${quanti} referti su ${CALENDARIO.filter((p) => p[0] === g).length}` : 'tutti i referti'}; i migliori: ${top.join(', ')}`);
  if (!process.argv.includes('--spedisci')) process.exit(0);
  if (!(await nelSito(g).catch(() => false))) { console.log('il sito non ha ancora questi referti: riprovo alla prossima corsa'); process.exit(0); }
  const f = funzione();
  if (!f) { console.log('SUPABASE_FUNCTIONS_URL o PROMEMORIA_TOKEN non impostati: non spedisco'); process.exit(0); }
  const r = await fetch(f.indirizzo, {
    method: 'POST', headers: { 'x-promemoria-token': f.token, 'content-type': 'application/json' },
    body: JSON.stringify({ tipo: 'futsal-voti', giornata: g, voti, ...(parziale ? { parziale: true } : {}) }),
  });
  console.log(`HTTP ${r.status}`, await r.text());
  process.exit(r.ok ? 0 : 1);
}
