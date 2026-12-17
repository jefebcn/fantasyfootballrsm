/**
 * Le notifiche dei Palleggi con Tito, la sfida 4 di Natale (migrazione 113,
 * Alex 17/12): una all'apertura e una il 24 mattina, a tutti i telefoni
 * iscritti, una volta sola per telefono (il segno lo mette il database).
 *
 * Le manda il giro orario della funzione promemoria: l'azione pianificata
 * non passa davvero ogni ora (a volte 3-6 ore), per questo ogni avviso ha
 * una finestra larga e parte solo di giorno, mai di notte.
 *
 * JavaScript puro, senza niente di Deno: lo usa index.ts e lo provano i test
 * in node (tests/avvisi-palleggi.test.js). Nessun nome di altri giocatori:
 * solo la tua posizione e il record da battere.
 */

export const AVVISI_PALLEGGI = [
  // il gioco apre il 21/12 a mezzanotte: l'avviso dalle 8 di mattina
  { tag: 'natale-palleggi-apre', dal: '2026-12-21T07:00:00Z', al: '2026-12-23T21:00:00Z' },
  // il 24 chiude alle 21: l'ultimo avviso fino alle 19.30, per avere tempo di giocare
  { tag: 'natale-palleggi-ultime', dal: '2026-12-24T07:00:00Z', al: '2026-12-24T18:30:00Z' },
];

const oraItalia = (t) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', hour: '2-digit', hourCycle: 'h23' }).format(new Date(t)));

/** Quale avviso dei Palleggi va mandato adesso (o null): dentro la finestra e dalle 8 alle 22. */
export function avvisoPalleggi(adesso = Date.now()) {
  const h = oraItalia(adesso);
  if (h < 8 || h >= 22) return null;
  return AVVISI_PALLEGGI.find((a) => adesso >= Date.parse(a.dal) && adesso < Date.parse(a.al)) || null;
}

const punti = (n) => `${n} ${n === 1 ? 'punto' : 'punti'}`;

/** Il testo per un telefono. r: { record, posizione, primo } dal database (null se non ha giocato). */
export function testoPalleggi(tag, r = {}) {
  const url = './#/futsal/natale/palleggi';
  if (tag === 'natale-palleggi-apre') {
    return {
      titolo: '🎄 Palleggi con Tito è aperto',
      corpo: 'L\'ultima sfida di Natale: tieni il pallone in aria più che puoi. Conta il record, partite illimitate fino al 24/12 alle 21. In palio un buono Pepitos.',
      tag, url,
    };
  }
  const { record, posizione, primo } = r;
  let corpo;
  if (posizione === 1) corpo = `Sei 1º con ${punti(record)}: difendi il record, si chiude stasera alle 21.`;
  else if (posizione > 1) corpo = `Sei ${posizione}º con ${punti(record)}, il 1º ne ha ${primo}. Si chiude stasera alle 21.`;
  else if (primo > 0) corpo = `Il record da battere è ${punti(primo)}. Si chiude stasera alle 21: in palio un buono Pepitos.`;
  else corpo = 'Si chiude stasera alle 21: in palio un buono Pepitos.';
  return { titolo: '⏳ Ultime ore per i Palleggi con Tito', corpo, tag, url };
}
