/**
 * PALLEGGI CON TITO: il motore (4ª sfida di Natale, 21-24/12; Alex, 02/12/2026).
 *
 * Il pallone cade, lo tocchi mentre scende e torna su; se lo colpisci di lato
 * va di traverso e rimbalza sui bordi. Ogni 5 palleggi la gravità cresce,
 * quindi tutto va più veloce. Dal livello 4 soffia il vento di neve, che
 * cambia verso ogni 10 palleggi. In cielo c'è sempre un regalo: se il pallone
 * ci passa sopra vale REGALO punti, poi ne compare un altro. Il punteggio è
 * palleggi + regali × REGALO; conta il record. (Alex, 02/12 sera, dopo la
 * prima prova dal telefono: «molto basic e molto easy».)
 *
 * PERCHÉ È FATTO COSÌ. Lo stesso file gira nel telefono (per giocare) e nel
 * server (supabase/functions/palleggi, per controllare): il telefono non manda
 * il punteggio ma i tocchi, e il server rifà la partita da capo. Per questo:
 *  - niente fotogrammi: la posizione del pallone è una formula del tempo
 *    trascorso dall'ultimo tocco, quindi telefono e server la calcolano uguale
 *    qualunque sia la velocità dello schermo;
 *  - i regali si controllano in istanti fissi (ogni PASSO ms dall'ultimo
 *    tocco), così il telefono, che controlla a ogni fotogramma, e il server,
 *    che controlla tutto insieme, vedono gli stessi regali presi;
 *  - i tocchi viaggiano come numeri interi (millisecondi dal via, decimi di
 *    unità per x e y): il telefono arrotonda PRIMA di chiedere al motore se il
 *    tocco vale, così vede esattamente quello che vedrà il server;
 *  - il caso (rimbalzi, vento, regali) viene dal seme che dà il database al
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
export const TETTO = 110;           // il tocco vale solo sotto questa altezza...
export const MIN_TRA_TOCCHI = 90;   // ms: più veloce di così non tocca un dito
export const MAX_TOCCHI = 4000;
export const REGALO = 5;            // punti di un regalo
export const RAGGIO_REGALO = 7;
export const VITA_REGALO = 6;       // palleggi dopo cui un regalo non preso si sposta
export const VENTO_DA = 15;         // palleggi: dal livello 4
const PASSO = 10;                   // ms tra un controllo dei regali e l'altro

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

/**
 * Il vento dopo n palleggi, in unità/s² verso destra (negativo: verso
 * sinistra). Niente fino a VENTO_DA, poi cambia ogni 10 palleggi e si fa più
 * forte: verso e forza vengono dal seme.
 */
export function vento(n, seme) {
  if (n < VENTO_DA) return 0;
  const k = Math.floor((n - VENTO_DA) / 10);
  const [r] = caso((seme ^ Math.imul(k + 1, 0x9E3779B1)) >>> 0);
  const forza = 45 + 22 * Math.min(k, 5);
  return (r < 0.5 ? -1 : 1) * forza * (0.75 + (r < 0.5 ? r : r - 0.5) * 0.5);
}

/** Il regalo numero i: dove sta, tenuto lontano dai bordi e dal fondo. */
function regalo(seme, i) {
  const [rx, s1] = caso((seme ^ Math.imul(i + 7, 0x85EBCA6B)) >>> 0);
  const [ry] = caso(s1);
  return { x: 16 + rx * (L - 32), y: 58 + ry * 82 };
}

/** La partita al via: il pallone fermo in alto al centro, il primo regalo in cielo. */
export function nuova(seme) {
  const sm = seme >>> 0;
  return {
    seme: sm, caso: sm, n: 0, t0: 0, x0: L / 2, y0: PARTENZA, vx: 0, vy: 0, g: gravita(0), ax: 0, ultimo: -Infinity,
    regali: 0, ir: 0, regaloDa: 0, ...posRegalo(sm, 0), k: 0,
  };
}
const posRegalo = (seme, i) => { const r = regalo(seme, i); return { rx: r.x, ry: r.y }; };

/** La x di un punto che va avanti e indietro tra i bordi (il pallone rimbalza sui lati). */
function rimbalza(xu) {
  const corsa = L - 2 * RAGGIO;
  const m = (((xu - RAGGIO) % (2 * corsa)) + 2 * corsa) % (2 * corsa);
  return RAGGIO + (m <= corsa ? m : 2 * corsa - m);
}

/** Dov'è il pallone t millisecondi dopo il via. */
export function posizione(s, t) {
  const dt = (t - s.t0) / 1000;
  return { x: rimbalza(s.x0 + s.vx * dt + (s.ax * dt * dt) / 2), y: s.y0 + s.vy * dt - (s.g * dt * dt) / 2 };
}

/** Quando (ms dal via) il pallone arriva al fondo, se nessuno lo tocca. */
export function caduta(s) {
  const dt = (s.vy + Math.sqrt(s.vy * s.vy + 2 * s.g * s.y0)) / s.g;
  return s.t0 + dt * 1000;
}

/** Il pallone sta scendendo al tempo t? */
export const scende = (s, t) => s.vy - (s.g * (t - s.t0)) / 1000 < 0;

/**
 * Porta avanti la partita fino al tempo t (ms dal via) senza tocchi: controlla
 * i regali negli istanti t0 + PASSO, t0 + 2·PASSO, … fino a t (e non oltre la
 * caduta). Restituisce la partita aggiornata (la stessa se non cambia niente).
 */
export function avanza(s, t) {
  const fine = Math.min(t, caduta(s));
  let k = s.k, x = s;
  while (s.t0 + (k + 1) * PASSO <= fine) {
    k++;
    const p = posizione(s, s.t0 + k * PASSO);
    if (Math.hypot(p.x - x.rx, p.y - x.ry) <= RAGGIO + RAGGIO_REGALO) {
      const ir = x.ir + 1;
      x = { ...x, regali: x.regali + 1, ir, regaloDa: x.n, ...posRegalo(x.seme, ir), k };
    }
  }
  return k === s.k ? s : (x === s ? { ...s, k } : { ...x, k });
}

/** I punti: palleggi più regali. */
export const punti = (s) => s.n + s.regali * REGALO;

/**
 * Un tocco al tempo t (ms interi) nel punto (dx, dy) in decimi di unità.
 * Restituisce la partita dopo il tocco, o null se il tocco non vale: troppo
 * presto, a pallone perso, lontano dal pallone, col pallone che sale o
 * sopra il TETTO.
 */
export function tocca(s0, t, dx, dy) {
  if (!Number.isInteger(t) || !Number.isInteger(dx) || !Number.isInteger(dy)) return null;
  if (t < 0 || t - s0.ultimo < MIN_TRA_TOCCHI || t >= caduta(s0)) return null;
  const s = avanza(s0, t);
  const p = posizione(s, t);
  const tx = dx / 10, ty = dy / 10;
  if (Math.hypot(tx - p.x, ty - p.y) > PRESA) return null;
  if (!scende(s, t) || p.y > TETTO) return null;
  const n = s.n + 1;
  const g = gravita(n);
  const [r, statoCaso] = caso(s.caso);
  // sale fino a SALTO sopra il punto del tocco, ma non oltre il bordo alto
  const su = Math.max(Math.min(p.y + SALTO, A - RAGGIO) - p.y, 16);
  // colpito a sinistra va a destra e viceversa; lo scarto a caso cresce coi palleggi
  const scarto = (r - 0.5) * 30 * (1 + n / 40);
  const vx = Math.max(-95, Math.min(95, (p.x - tx) * 5 + scarto));
  // un regalo non preso per VITA_REGALO palleggi si sposta
  const sposta = n - s.regaloDa >= VITA_REGALO;
  const ir = sposta ? s.ir + 1 : s.ir;
  return {
    ...s, caso: statoCaso, n, t0: t, x0: p.x, y0: p.y, vx, vy: Math.sqrt(2 * g * su), g, ax: vento(n, s.seme), ultimo: t, k: 0,
    ir, regaloDa: sposta ? n : s.regaloDa, ...(sposta ? posRegalo(s.seme, ir) : {}),
  };
}

/**
 * Rifà una partita intera dai tocchi, come il server.
 * @param {number} seme
 * @param {Array<[number, number, number]>} tocchi  [ms dal via, x in decimi, y in decimi]
 * @returns {{ ok: boolean, palleggi: number, regali: number, punti: number, durata: number, motivo?: string }}
 *   durata: ms dal via a quando il pallone è caduto
 */
export function rifai(seme, tocchi) {
  const no = (motivo) => ({ ok: false, palleggi: 0, regali: 0, punti: 0, durata: 0, motivo });
  if (!Array.isArray(tocchi) || tocchi.length > MAX_TOCCHI) return no('tocchi non validi');
  let s = nuova(seme);
  for (let i = 0; i < tocchi.length; i++) {
    const k = tocchi[i];
    if (!Array.isArray(k) || k.length !== 3) return no(`tocco ${i + 1} non valido`);
    const dopo = tocca(s, k[0], k[1], k[2]);
    if (!dopo) return no(`il tocco ${i + 1} non prende il pallone`);
    s = dopo;
  }
  const durata = Math.ceil(caduta(s));
  s = avanza(s, durata);
  return { ok: true, palleggi: s.n, regali: s.regali, punti: punti(s), durata };
}
