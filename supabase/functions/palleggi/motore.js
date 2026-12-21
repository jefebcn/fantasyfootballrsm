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
 * MONDI E CARTE (Alex, 03/12). Ogni OGNI_MONDO palleggi si cambia mondo
 * (panorama nuovo, lo disegna la grafica) e il gioco si ferma: escono 3 carte
 * abilità (ABILITA) e se ne sceglie 1; le abilità si sommano. Le 3 carte
 * vengono dal seme (carte()), la scelta viaggia coi tocchi come [indice] e il
 * server la rifà (scegli()): non si può prendere una carta che non è uscita.
 * Durante la scelta il tempo della partita è fermo: il pallone riparte dal
 * punto del tocco come se la pausa non ci fosse stata.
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
export const OGNI_MONDO = 10;       // palleggi per mondo: poi si sceglie una carta (Alex, 21/12: prima 15)
export const OGNI_MONDO_PRIMA = 15; // le partite giocate fino al 21/12 mattina: valgono ancora
const PASSO = 10;                   // ms tra un controllo dei regali e l'altro

/**
 * Le carte abilità: id, nome, emoji, cosa fa, quante volte si può prendere.
 * Gli effetti sono in raggio(), presa(), tetto(), valoreRegalo(),
 * raggioRegalo(), forzaG(), soffio() e, per scudo e doppi, in avanza() e tocca().
 */
export const ABILITA = [
  { id: 'grande', nome: 'Pallone grande', emoji: '⚽', testo: 'Più grande e più facile da prendere', max: 2 },
  { id: 'luna', nome: 'Gravità lunare', emoji: '🌙', testo: 'Il pallone cade più piano', max: 3 },
  { id: 'oro', nome: 'Regali d\'oro', emoji: '🎁', testo: `Ogni regalo vale ${REGALO} punti in più`, max: 3 },
  { id: 'calamita', nome: 'Calamita', emoji: '🧲', testo: 'I regali si prendono da più lontano', max: 2 },
  { id: 'scudo', nome: 'Scudo di neve', emoji: '🛡️', testo: 'Salva il pallone una volta, se cade', max: 99 },
  { id: 'antivento', nome: 'Antivento', emoji: '🧣', testo: 'Il vento soffia la metà', max: 3 },
  { id: 'alta', nome: 'Linea più alta', emoji: '⬆️', testo: 'Puoi toccare il pallone più in alto', max: 2 },
  { id: 'doppi', nome: 'Punti doppi', emoji: '✖️', testo: 'I prossimi 10 palleggi valgono 2 punti', max: 99 },
];
const NESSUNA = Object.fromEntries(ABILITA.map((a) => [a.id, 0]));

/** Il mondo dopo n palleggi: 0, 1, 2, … (la grafica ne ha 5 e poi ricomincia). */
export const mondo = (n, ogni = OGNI_MONDO) => Math.floor(n / ogni);
/** Il mondo di una partita, con la sua regola (s.om: palleggi per mondo). */
export const mondoDi = (s) => mondo(s.n, s.om || OGNI_MONDO);
/** Gli effetti delle abilità prese (s.ab: quante volte ciascuna). */
export const raggio = (s) => RAGGIO + 2.5 * s.ab.grande;
export const presa = (s) => PRESA + 5 * s.ab.grande;
export const tetto = (s) => Math.min(TETTO + 12 * s.ab.alta, A - 20);
export const valoreRegalo = (s) => REGALO * (1 + s.ab.oro);
export const raggioRegalo = (s) => RAGGIO_REGALO + 5 * s.ab.calamita;
const forzaG = (s, n) => gravita(n) * Math.pow(0.85, s.ab.luna);
const soffio = (s, n) => vento(n, s.seme) * Math.pow(0.5, s.ab.antivento);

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
export function nuova(seme, om = OGNI_MONDO) {
  const sm = seme >>> 0;
  return {
    om, seme: sm, caso: sm, n: 0, t0: 0, x0: L / 2, y0: PARTENZA, vx: 0, vy: 0, g: gravita(0), ax: 0, ultimo: -Infinity,
    regali: 0, ir: 0, regaloDa: 0, ...posRegalo(sm, 0), k: 0,
    bonus: 0, ab: NESSUNA, carte: null, salvati: 0, r: RAGGIO,
  };
}
const posRegalo = (seme, i) => { const r = regalo(seme, i); return { rx: r.x, ry: r.y }; };

/** La x di un punto che va avanti e indietro tra i bordi (il pallone rimbalza sui lati). */
function rimbalza(xu, r) {
  const corsa = L - 2 * r;
  const m = (((xu - r) % (2 * corsa)) + 2 * corsa) % (2 * corsa);
  return r + (m <= corsa ? m : 2 * corsa - m);
}

/** Dov'è il pallone t millisecondi dopo il via. */
export function posizione(s, t) {
  const dt = (t - s.t0) / 1000;
  return { x: rimbalza(s.x0 + s.vx * dt + (s.ax * dt * dt) / 2, s.r), y: s.y0 + s.vy * dt - (s.g * dt * dt) / 2 };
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
 * caduta). Se il pallone arriva a terra e c'è uno scudo di neve, lo scudo si
 * consuma e il pallone riparte da terra. Restituisce la partita aggiornata
 * (la stessa se non cambia niente).
 */
export function avanza(s, t) {
  let x = s;
  for (;;) {
    const c = caduta(x);
    const fine = Math.min(t, c);
    let k = x.k, y = x;
    while (x.t0 + (k + 1) * PASSO <= fine) {
      k++;
      const p = posizione(x, x.t0 + k * PASSO);
      if (Math.hypot(p.x - y.rx, p.y - y.ry) <= x.r + raggioRegalo(x)) {
        const ir = y.ir + 1;
        y = { ...y, regali: y.regali + 1, bonus: y.bonus + valoreRegalo(y), ir, regaloDa: y.n, ...posRegalo(y.seme, ir), k };
      }
    }
    if (k !== x.k) x = y === x ? { ...x, k } : { ...y, k };
    if (t < c || !x.ab.scudo) return x;
    x = rilancia(x, c);
  }
}

/** Lo scudo di neve: il pallone arrivato a terra al tempo c riparte dritto verso l'alto. */
function rilancia(s, c) {
  const p = posizione(s, c);
  return { ...s, t0: c, x0: p.x, y0: 0, vx: 0, vy: Math.sqrt(2 * s.g * 80), k: 0, ab: { ...s.ab, scudo: s.ab.scudo - 1 }, salvati: s.salvati + 1 };
}

/** I punti: palleggi più regali (e i punti doppi). */
export const punti = (s) => s.n + s.bonus;

/**
 * Un tocco al tempo t (ms interi) nel punto (dx, dy) in decimi di unità.
 * Restituisce la partita dopo il tocco, o null se il tocco non vale: troppo
 * presto, a pallone perso, lontano dal pallone, col pallone che sale o
 * sopra il tetto, o mentre ci sono le carte da scegliere. Il tocco che
 * porta in un mondo nuovo restituisce la partita con le carte (s.carte).
 */
export function tocca(s0, t, dx, dy) {
  if (!Number.isInteger(t) || !Number.isInteger(dx) || !Number.isInteger(dy)) return null;
  if (s0.carte || t < 0 || t - s0.ultimo < MIN_TRA_TOCCHI) return null;
  const s = avanza(s0, t);
  if (t >= caduta(s)) return null;
  const p = posizione(s, t);
  const tx = dx / 10, ty = dy / 10;
  if (Math.hypot(tx - p.x, ty - p.y) > presa(s)) return null;
  if (!scende(s, t) || p.y > tetto(s)) return null;
  const n = s.n + 1;
  const g = forzaG(s, n);
  const [r, statoCaso] = caso(s.caso);
  // sale fino a SALTO sopra il punto del tocco, ma non oltre il bordo alto
  const su = Math.max(Math.min(p.y + SALTO, A - s.r) - p.y, 16);
  // colpito a sinistra va a destra e viceversa; lo scarto a caso cresce coi palleggi
  const scarto = (r - 0.5) * 30 * (1 + n / 40);
  const vx = Math.max(-95, Math.min(95, (p.x - tx) * 5 + scarto));
  // un regalo non preso per VITA_REGALO palleggi si sposta
  const sposta = n - s.regaloDa >= VITA_REGALO;
  const ir = sposta ? s.ir + 1 : s.ir;
  // i punti doppi: un punto in più per palleggio finché durano
  const doppio = s.ab.doppi > 0 ? 1 : 0;
  const dopo = {
    ...s, caso: statoCaso, n, t0: t, x0: p.x, y0: p.y, vx, vy: Math.sqrt(2 * g * su), g, ax: soffio(s, n), ultimo: t, k: 0,
    ir, regaloDa: sposta ? n : s.regaloDa, ...(sposta ? posRegalo(s.seme, ir) : {}),
    bonus: s.bonus + doppio, ab: doppio ? { ...s.ab, doppi: s.ab.doppi - 1 } : s.ab,
  };
  return n % s.om === 0 ? { ...dopo, carte: carte(dopo) } : dopo;
}

/**
 * Le carte che escono entrando nel mondo di s.n: fino a 3 abilità diverse,
 * tra quelle non ancora al massimo, scelte col seme e col numero del mondo.
 */
export function carte(s) {
  const libere = ABILITA.filter((a) => s.ab[a.id] < a.max).map((a) => a.id);
  let stato = (s.seme ^ Math.imul(mondoDi(s) + 3, 0xC2B2AE35)) >>> 0;
  const fuori = [];
  while (fuori.length < 3 && libere.length) {
    const [r, st] = caso(stato); stato = st;
    fuori.push(libere.splice(Math.floor(r * libere.length), 1)[0]);
  }
  return fuori;
}

/**
 * La carta scelta (indice tra quelle uscite): restituisce la partita con
 * l'abilità presa, o null se non c'era niente da scegliere. Il pallone è
 * fermo all'istante del tocco (t0): da lì riparte con le regole nuove.
 */
export function scegli(s, i) {
  if (!s.carte || !Number.isInteger(i) || i < 0 || i >= s.carte.length) return null;
  const id = s.carte[i];
  const ab = { ...s.ab, [id]: s.ab[id] + (id === 'doppi' ? 10 : 1) };
  const x = { ...s, ab, carte: null };
  if (id === 'grande') { x.r = raggio(x); x.x0 = Math.max(x.r, Math.min(L - x.r, x.x0)); }
  if (id === 'luna') { const g = forzaG(x, x.n); x.vy = Math.sqrt((s.vy * s.vy * g) / s.g); x.g = g; }   // sale alla stessa altezza
  if (id === 'antivento') x.ax = soffio(x, x.n);
  return x;
}

/**
 * Rifà una partita intera dai tocchi, come il server.
 * @param {number} seme
 * @param {Array<[number, number, number] | [number]>} tocchi
 *   [ms dal via, x in decimi, y in decimi], oppure [indice] per la carta scelta
 * @returns {{ ok: boolean, palleggi: number, regali: number, punti: number, durata: number, motivo?: string }}
 *   durata: ms di gioco dal via a quando il pallone è caduto (senza le pause delle carte)
 *   om: i palleggi per mondo con cui la partita torna
 * Senza om prova la regola di oggi e poi quella di prima (15): le partite
 * giocate prima del cambio, o con l'app vecchia in cache, valgono ancora.
 */
export function rifai(seme, tocchi, om) {
  if (om === undefined) {
    const ora = rifai(seme, tocchi, OGNI_MONDO);
    if (ora.ok) return ora;
    const prima = rifai(seme, tocchi, OGNI_MONDO_PRIMA);
    return prima.ok ? prima : ora;
  }
  const no = (motivo) => ({ ok: false, palleggi: 0, regali: 0, punti: 0, durata: 0, om, motivo });
  if (!Array.isArray(tocchi) || tocchi.length > MAX_TOCCHI) return no('tocchi non validi');
  let s = nuova(seme, om);
  for (let i = 0; i < tocchi.length; i++) {
    const k = tocchi[i];
    if (Array.isArray(k) && k.length === 1) {
      const dopo = scegli(s, k[0]);
      if (!dopo) return no(`la carta ${i + 1} non è tra quelle uscite`);
      s = dopo; continue;
    }
    if (!Array.isArray(k) || k.length !== 3) return no(`tocco ${i + 1} non valido`);
    const dopo = tocca(s, k[0], k[1], k[2]);
    if (!dopo) return no(`il tocco ${i + 1} non prende il pallone`);
    s = dopo;
  }
  // uscito durante la scelta: la partita va avanti senza carta
  if (s.carte) s = { ...s, carte: null };
  s = avanza(s, Infinity);
  const durata = Math.ceil(caduta(s));
  return { ok: true, palleggi: s.n, regali: s.regali, punti: punti(s), durata, om };
}
