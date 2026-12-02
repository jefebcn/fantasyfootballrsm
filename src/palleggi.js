/**
 * PALLEGGI CON TITO: il motore (4ª sfida di Natale, 21-24/12; Alex, 02/12/2026).
 *
 * Il pallone cade, lo tocchi e torna su; se lo colpisci di lato va di
 * traverso e rimbalza sui bordi. Ogni 5 palleggi la gravità cresce, quindi
 * tutto va più veloce. Conta il record.
 *
 * PERCHÉ È FATTO COSÌ. Lo stesso file gira nel telefono (per giocare) e nel
 * server (supabase/functions/palleggi, per controllare): il telefono non manda
 * il punteggio ma i tocchi, e il server rifà la partita da capo. Per questo:
 *  - niente fotogrammi: la posizione del pallone è una formula del tempo
 *    trascorso dall'ultimo tocco, quindi telefono e server la calcolano uguale
 *    qualunque sia la velocità dello schermo;
 *  - i tocchi viaggiano come numeri interi (millisecondi dal via, decimi di
 *    unità per x e y): il telefono arrotonda PRIMA di chiedere al motore se il
 *    tocco vale, così vede esattamente quello che vedrà il server;
 *  - il caso (lo scarto dei rimbalzi) viene dal seme che dà il database al
 *    via di ogni partita: una partita non si prepara prima.
 *
 * Il campo è largo L e alto A, in unità; y cresce verso l'alto, 0 è il fondo.
 * Il pallone è perso quando il suo centro arriva al fondo.
 *
 * Nessuna dipendenza e niente DOM: lo importa anche Deno. La copia in
 * supabase/functions/palleggi/motore.js deve restare identica (la prova
 * tests/palleggi.test.js lo controlla).
 */

export const L = 100;
export const A = 160;
export const RAGGIO = 9;            // il pallone
export const PRESA = 16;            // quanto lontano dal centro vale il tocco (il dito è grosso)
export const PARTENZA = 118;        // l'altezza da cui cade al via
export const SALTO = 72;            // quanto sale dopo un tocco, al massimo
export const MIN_TRA_TOCCHI = 90;   // ms: più veloce di così non tocca un dito
export const MAX_TOCCHI = 4000;

/** La gravità dopo n palleggi: cresce del 10% ogni 5, fino a un tetto. */
export function gravita(n) {
  return Math.min(5000, 220 * Math.pow(1.1, Math.floor(n / 5)));
}

/** Un passo del generatore (mulberry32): [numero tra 0 e 1, stato nuovo]. */
export function caso(stato) {
  const s = (stato + 0x6D2B79F5) >>> 0;
  let t = s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, s];
}

/** La partita al via: il pallone fermo in alto al centro. */
export function nuova(seme) {
  return { seme: seme >>> 0, caso: seme >>> 0, n: 0, t0: 0, x0: L / 2, y0: PARTENZA, vx: 0, vy: 0, g: gravita(0), ultimo: -Infinity };
}

/** La x di un punto che va avanti e indietro tra i bordi (il pallone rimbalza sui lati). */
function rimbalza(xu) {
  const corsa = L - 2 * RAGGIO;
  const m = (((xu - RAGGIO) % (2 * corsa)) + 2 * corsa) % (2 * corsa);
  return RAGGIO + (m <= corsa ? m : 2 * corsa - m);
}

/** Dov'è il pallone t millisecondi dopo il via. */
export function posizione(s, t) {
  const dt = (t - s.t0) / 1000;
  return { x: rimbalza(s.x0 + s.vx * dt), y: s.y0 + s.vy * dt - (s.g * dt * dt) / 2 };
}

/** Quando (ms dal via) il pallone arriva al fondo, se nessuno lo tocca. */
export function caduta(s) {
  const dt = (s.vy + Math.sqrt(s.vy * s.vy + 2 * s.g * s.y0)) / s.g;
  return s.t0 + dt * 1000;
}

/**
 * Un tocco al tempo t (ms interi) nel punto (dx, dy) in decimi di unità.
 * Restituisce la partita dopo il tocco, o null se il tocco non vale (troppo
 * presto, a pallone perso, o lontano dal pallone).
 */
export function tocca(s, t, dx, dy) {
  if (!Number.isInteger(t) || !Number.isInteger(dx) || !Number.isInteger(dy)) return null;
  if (t < 0 || t - s.ultimo < MIN_TRA_TOCCHI || t >= caduta(s)) return null;
  const p = posizione(s, t);
  const tx = dx / 10, ty = dy / 10;
  if (Math.hypot(tx - p.x, ty - p.y) > PRESA) return null;
  const n = s.n + 1;
  const g = gravita(n);
  const [r, statoCaso] = caso(s.caso);
  // sale fino a SALTO sopra il punto del tocco, ma non oltre il bordo alto
  const su = Math.max(Math.min(p.y + SALTO, A - RAGGIO) - p.y, 16);
  // colpito a sinistra va a destra e viceversa; lo scarto a caso cresce coi palleggi
  const scarto = (r - 0.5) * 30 * (1 + n / 40);
  const vx = Math.max(-95, Math.min(95, (p.x - tx) * 5 + scarto));
  return { seme: s.seme, caso: statoCaso, n, t0: t, x0: p.x, y0: p.y, vx, vy: Math.sqrt(2 * g * su), g, ultimo: t };
}

/**
 * Rifà una partita intera dai tocchi, come il server.
 * @param {number} seme
 * @param {Array<[number, number, number]>} tocchi  [ms dal via, x in decimi, y in decimi]
 * @returns {{ ok: boolean, palleggi: number, durata: number, motivo?: string }}
 *   durata: ms dal via a quando il pallone è caduto
 */
export function rifai(seme, tocchi) {
  if (!Array.isArray(tocchi) || tocchi.length > MAX_TOCCHI) return { ok: false, palleggi: 0, durata: 0, motivo: 'tocchi non validi' };
  let s = nuova(seme);
  for (let i = 0; i < tocchi.length; i++) {
    const k = tocchi[i];
    if (!Array.isArray(k) || k.length !== 3) return { ok: false, palleggi: 0, durata: 0, motivo: `tocco ${i + 1} non valido` };
    const dopo = tocca(s, k[0], k[1], k[2]);
    if (!dopo) return { ok: false, palleggi: 0, durata: 0, motivo: `il tocco ${i + 1} non prende il pallone` };
    s = dopo;
  }
  return { ok: true, palleggi: s.n, durata: Math.ceil(caduta(s)) };
}
