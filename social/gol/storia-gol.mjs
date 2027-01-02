/**
 * LE STORIE DEI GOL: da un gol vero del Campionato Sammarinese a una storia
 * Instagram 1080x1920, con due o tre numeri sempre diversi.
 *
 * Qui solo i conti e l'HTML: niente rete, niente browser. La fotografia la fa
 * scripts/storie-gol.mjs, e la pubblicazione (quando ci sara') un altro passo.
 *
 * I DATI. Referti e calendario sono quelli dell'app (src/eventi-dati.js,
 * src/calendario-dati.js, dalla FSGC). Da fuori arrivano due cose che stanno
 * nel database e non nei file:
 *   - aderenti: i calciatori che hanno detto «ci sto», anche per i social
 *     (044, giocatori_aderenti()). SOLO LORO hanno nome e numeri personali in
 *     una storia; per gli altri la storia e' della squadra: «GOL DELLA VIRTUS».
 *   - possesso: in quante squadre di Fantatitano e' ciascun giocatore. Un
 *     numero aggregato, nessun nome di chi gioca.
 *
 * LE FIGURE. Niente foto dei calciatori (quelle della FSGC non sono nostre) e
 * niente stemmi ufficiali dei club: ogni squadra e' un tondo col suo colore e
 * la sua sigla, disegnato qui.
 */
import { buildSeason, mulberry32 } from '../../src/data.js';
import { squadreDelReferto } from '../../src/trasferiti.js';
import { CALENDARIO } from '../../src/calendario-dati.js';
import { REFERTI } from '../../src/eventi-dati.js';

const STAGIONE = buildSeason();
const GIOCATORI = new Map(STAGIONE.players.map((p) => [p.id, p]));
const CLUB = new Map(STAGIONE.clubs.map((c) => [c.id, c]));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Alex 03/12: una riga piccola in fondo a ogni contenuto, per pararsi. */
const NOTA = 'Contenuto a fini statistici e informativi · dati dai referti ufficiali';

/**
 * I gol di un referto in ordine di minuto. Il referto li elenca dal piu'
 * recente; l'autogol vale per l'altra squadra; l'assist e' l'evento «assist»
 * della stessa squadra allo stesso minuto.
 */
export function golDelReferto(r) {
  const ev = [...r.eventi].reverse();
  const out = []; const clubDi = squadreDelReferto(r, r.casa, r.ospite, r.g);
  for (const [pid, minuto, tipo] of ev) {
    if (tipo !== 'goal' && tipo !== 'own_goal') continue;
    const suo = clubDi(pid);
    const squadra = tipo === 'own_goal' ? (suo === r.casa ? r.ospite : r.casa) : suo;
    const assist = tipo === 'goal' ? ev.find(([a, m, t]) => t === 'assist' && m === minuto && clubDi(a) === suo)?.[0] || null : null;
    out.push({ pid, minuto, autogol: tipo === 'own_goal', squadra, assist });
  }
  return out;
}

/** Classifica prima di una giornata: 3 punti, 1, 0; poi differenza reti e gol fatti. */
export function classificaPrima(g) {
  const t = new Map(STAGIONE.clubs.map((c) => [c.id, { id: c.id, pt: 0, gf: 0, gs: 0, gio: 0 }]));
  for (const [n, casa, osp, , , gc, go] of CALENDARIO) {
    if (n >= g || gc == null || go == null) continue;
    const a = t.get(casa), b = t.get(osp);
    a.gio++; b.gio++; a.gf += gc; a.gs += go; b.gf += go; b.gs += gc;
    if (gc > go) a.pt += 3; else if (gc < go) b.pt += 3; else { a.pt++; b.pt++; }
  }
  return [...t.values()].sort((x, y) => y.pt - x.pt || (y.gf - y.gs) - (x.gf - x.gs) || y.gf - x.gf);
}

/** Gol (non autogol) segnati da ciascuno nelle giornate prima di g. */
function marcatoriPrima(g) {
  const m = new Map();
  for (const r of REFERTI) if (r.g < g) for (const x of golDelReferto(r)) if (!x.autogol) m.set(x.pid, (m.get(x.pid) || 0) + 1);
  return m;
}

/**
 * I numeri della fascia del poster (Alex, 19/12): gol in campionato compreso
 * questo, e presenze (titolare o subentrato nei referti) compresa questa
 * partita. Chi segna e' in campo: conta anche se la FSGC non ha ancora scritto
 * formazioni e cambi.
 */
export function numeriDelMarcatore(r, k) {
  const gol = golDelReferto(r), { pid } = gol[k];
  const nelMatch = gol.slice(0, k + 1).filter((y) => y.pid === pid && !y.autogol).length;
  const prima = REFERTI.filter((y) => y.g < r.g
    && (y.titolari.some((u) => u.includes(pid)) || (y.cambi || []).some(([entra]) => entra === pid))).length;
  return { gol: (marcatoriPrima(r.g).get(pid) || 0) + nelMatch, presenze: prima + 1 };
}

const nome = (pid) => { const p = GIOCATORI.get(pid); return p ? `${p.firstName} ${p.lastName}` : pid; };
/** «D. Babboni»: l'iniziale e il cognome, come nei tabellini. */
// Omonimi nella stessa squadra (Folgore: Augusto e Azael Garcia Rufer, 12/12 Alex: «non devono
// piu' essere confusi»): se l'iniziale non basta a distinguerli, il nome si scrive intero.
const corta = (p) => `${p.firstName ? p.firstName[0] + '. ' : ''}${p.lastName}`;
const OMONIMI = (() => {
  const conta = new Map();
  for (const p of GIOCATORI.values()) { const k = `${p.clubId}|${corta(p)}`; conta.set(k, (conta.get(k) || 0) + 1); }
  return conta;
})();
export const sigla = (pid) => {
  const p = GIOCATORI.get(pid);
  if (!p) return pid;
  return OMONIMI.get(`${p.clubId}|${corta(p)}`) > 1 && p.firstName ? `${p.firstName} ${p.lastName}` : corta(p);
};
const ord = (n) => `${n}°`;

/**
 * Tutto quello che si puo' dire di un gol, prima di scegliere. Ogni fatto ha
 * un peso: quelli rari (primo gol, tripletta, allo scadere) contano di piu'
 * e finiscono in cima alla storia.
 */
export function fattiDelGol(r, k, { aderenti = new Set(), possesso = {}, squadre = 0, tutti = false } = {}) {
  const gol = golDelReferto(r);
  const x = gol[k];
  const club = CLUB.get(x.squadra);
  const avv = x.squadra === r.casa ? r.ospite : r.casa;
  const conta = (fino) => gol.slice(0, fino).reduce((s, y) => { s[y.squadra === r.casa ? 0 : 1]++; return s; }, [0, 0]);
  const prima = conta(k), dopo = conta(k + 1);
  const io = x.squadra === r.casa ? 0 : 1;
  const nominabile = !x.autogol && aderenti.has(x.pid);
  const fatti = [];
  const f = (peso, valore, testo, chiave) => fatti.push({ peso, valore: String(valore), testo, chiave });

  // --- la partita
  const [mio, suo] = [prima[io], prima[1 - io]];
  if (mio === suo) f(5, 'VANTAGGIO', mio === 0 ? 'sblocca la partita' : `torna avanti, ${dopo[io]}-${dopo[1 - io]}`, 'momento');
  else if (mio + 1 === suo) f(6, 'PAREGGIO', `${dopo[io]}-${dopo[1 - io]}, tutto da rifare`, 'momento');
  else if (mio > suo) f(3, `+${mio + 1 - suo}`, 'la fuga continua', 'momento');
  // Alex, 21/11: «riapre la partita» solo se resta un gol da recuperare; sotto
  // di due o piu' e' un gol che accorcia (nel finale, il gol della bandiera).
  else if (suo - mio - 1 === 1) f(3, '-1', 'riapre la partita', 'momento');
  else f(3, `-${suo - mio - 1}`, x.minuto >= 75 ? 'gol della bandiera' : 'accorcia le distanze', 'momento');
  if (x.minuto >= 88) f(8, `${x.minuto}'`, x.minuto > 90 ? 'in pieno recupero' : 'allo scadere', 'minuto');
  else if (x.minuto <= 5) f(7, `${x.minuto}'`, 'dopo pochi minuti', 'minuto');

  const precedenti = REFERTI.filter((y) => y.g < r.g).flatMap((y) => golDelReferto(y));
  const piuVeloce = Math.min(...precedenti.map((y) => y.minuto));
  if (precedenti.length && x.minuto < piuVeloce) f(9, `${x.minuto}'`, 'il gol piu\' veloce della stagione', 'minuto');

  // --- la squadra
  const cl = classificaPrima(r.g);
  const pos = cl.findIndex((c) => c.id === x.squadra) + 1;
  const riga = cl[pos - 1];
  if (riga.gio) {
    f(2, ord(pos), 'posto in classifica prima di questa giornata', 'classifica');
    f(2, riga.gf + dopo[io], 'gol della squadra in campionato', 'golsquadra');
    f(1, (riga.gf / riga.gio).toFixed(1).replace('.', ','), 'media gol della squadra', 'media');
  }
  const andata = CALENDARIO.find(([n, a, b, , , gc]) => n < r.g && gc != null && ((a === r.casa && b === r.ospite) || (a === r.ospite && b === r.casa)));
  if (andata) {
    const [n, a, , , , gc, go] = andata;
    const [m, s] = a === x.squadra ? [gc, go] : [go, gc];
    f(3, `${m}-${s}`, `alla ${n}ª contro ${CLUB.get(avv).name}`, 'precedente');
  }

  // --- il giocatore, solo se ha detto «ci sto». Con `tutti` (le storie con la
  // foto, Alex 7/11) il marcatore e' un dato del referto come il minuto: entra
  // per tutti, come «D. Babboni», e con lui i suoi numeri.
  if (nominabile || (tutti && !x.autogol)) {
    const nelMatch = gol.slice(0, k + 1).filter((y) => y.pid === x.pid && !y.autogol).length;
    if (nelMatch === 2) f(8, 'DOPPIETTA', 'secondo gol in questa partita', 'match');
    if (nelMatch >= 3) f(10, 'TRIPLETTA', `${nelMatch} gol in questa partita`, 'match');
    const marc = marcatoriPrima(r.g);
    const stag = (marc.get(x.pid) || 0) + nelMatch;
    const testa = Math.max(0, ...marc.values());
    // In testa ai marcatori il numero e' gia' quello dei gol: una riga sola (21/11).
    if (stag === 1) f(7, '1°', 'primo gol in campionato', 'stagione');
    else if (stag > testa) f(9, stag, 'gol in campionato, in testa ai marcatori', 'marcatori');
    else f(4, stag, 'gol in campionato', 'stagione');
    // Il numero conta quando e' grande: «1 squadra lo ha in rosa» non dice niente.
    const n = possesso[x.pid] || 0;
    if (squadre && n >= 5) f(n >= 20 ? 7 : 5, n, 'squadre di Fantatitano lo hanno in rosa', 'fanta');
    if (x.assist && (tutti || aderenti.has(x.assist))) f(3, 'ASSIST', tutti ? sigla(x.assist) : nome(x.assist), 'assist');
  }

  return {
    id: `${r.g}-${r.casa}-${r.ospite}-${x.minuto}-${x.pid}`,
    g: r.g, minuto: x.minuto, autogol: x.autogol, nominabile,
    marcatore: nominabile ? nome(x.pid) : null,
    sigla: sigla(x.pid),
    numeri: x.autogol ? null : numeriDelMarcatore(r, k),
    ruolo: nominabile ? GIOCATORI.get(x.pid)?.role : null,
    squadra: club, avversaria: CLUB.get(avv),
    casa: CLUB.get(r.casa), ospite: CLUB.get(r.ospite), punteggio: dopo,
    fatti,
  };
}

/**
 * Due o tre fatti: il piu' raro sempre, gli altri pescati a caso fra i
 * rimanenti, un solo fatto per tema (due «minuti» insieme dicono la stessa
 * cosa). Il caso e' fissato dall'id del gol: la stessa storia rifatta esce
 * uguale.
 */
export function scegli(storia, quanti = 3) {
  // OGNI STORIA CON NUMERI DIVERSI (Alex, 20/11: «ogni volta metti scritte o
  // statistiche differenti»). Prima i fatti di QUESTO gol (il momento, il
  // minuto, la partita, l'assist, la stagione del marcatore): cambiano da soli
  // da un gol all'altro. I numeri della squadra (classifica, gol in
  // campionato, media) invece sono uguali per tutti i gol di quella squadra:
  // riempiono solo i posti rimasti, e girano con n (le storie gia' uscite
  // nella giornata), cosi' due storie di fila non mostrano lo stesso numero.
  const n = storia.n || 0;
  const SQUADRA = new Set(['classifica', 'golsquadra', 'media']);
  const ordinati = [...storia.fatti].sort((a, b) => b.peso - a.peso);
  const scelti = [];
  const prendi = (x) => { if (scelti.length < quanti && !scelti.some((y) => y.chiave === x.chiave)) scelti.push(x); };
  ordinati.filter((x) => !SQUADRA.has(x.chiave)).forEach(prendi);
  const comuni = ordinati.filter((x) => SQUADRA.has(x.chiave));
  const giro = comuni.length ? n % comuni.length : 0;
  [...comuni.slice(giro), ...comuni.slice(0, giro)].forEach(prendi);
  return scelti;
}

export const MODELLI = ['urlo', 'tabellone', 'scheda', 'squadra'];

/**
 * Gli sfondi (social/gol/sfondi) e le pose (social/gol/giocatori), tutti
 * generati per Fantatitano il 24/10/2026: il Titano in sei atmosfere, cinque
 * scorci di stadio, quattro astratti in grigio che prendono il colore della
 * squadra che segna. Le pose sono calciatori qualunque, non ritratti: hanno la
 * maglia magenta e la pagina la ridipinge nel colore del club.
 */
export const SFONDI = ['titano-tramonto', 'titano-notte', 'titano-temporale', 'titano-neve', 'titano-fuochi', 'titano-nebbia',
  'stadio-pioggia', 'stadio-rete', 'stadio-alto', 'stadio-bandierina', 'stadio-rigore',
  'astratto-esplosione', 'astratto-fumetto', 'astratto-velocita', 'astratto-tifo'];
export const POSE = ['braccia', 'scivolata', 'salto', 'tiro'];

const semeDi = (testo, base) => [...testo].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, base);

/**
 * Lo sfondo della n-esima storia della giornata. L'ordine e' rimescolato per
 * giornata e poi si scorre: due storie di fila non hanno mai lo stesso sfondo,
 * e prima di ripeterne uno passano tutti.
 */
export function sfondoPer(storia) {
  const rnd = mulberry32(storia.g * 7919);
  const giro = [...SFONDI].sort(() => rnd() - 0.5);
  return giro[(storia.n || 0) % giro.length];
}
export function posaPer(storia) {
  return POSE[(semeDi(storia.squadra.id, storia.g) + (storia.n || 0)) % POSE.length];
}

/** Il modello: chi non ha nome ha le storie della squadra; gli altri girano. */
export function modelloPer(storia) {
  if (!storia.nominabile) return (storia.n || 0) % 2 ? 'tabellone' : 'squadra';
  const rnd = mulberry32(semeDi(storia.id, 11));
  return ['urlo', 'tabellone', 'scheda'][Math.floor(rnd() * 3)];
}

/** Testo scuro sui colori chiari (il giallo della Folgore), bianco sugli altri. */
function inchiostro(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.45 ? '#0A0A0C' : '#FFFFFF';
}
/** «Gol della Virtus», «del Cosmos», «dell'Academy», «de La Fiorita». */
const ARTICOLO = { virtus: 'della ', folgore: 'della ', libertas: 'della ', juvenes: 'della ', lafiorita: 'de ', academy: "dell'" };
export const golDi = (c) => `Gol ${ARTICOLO[c.id] || 'del '}${c.name}`;
// Lo stemma di fantasia della squadra (media/stemmi, scelti da Alex il 17/11:
// «ricordati i nostri loghi delle squadre»), non piu' la sigla nel cerchio.
// RADICE la fissa la storia che si sta disegnando (htmlStoria, htmlFoto).
let RADICE = '../..';
const stemma = (c, cls = '') => `<img class="stemma ${cls}" src="${RADICE}/media/stemmi/${encodeURIComponent(c.id)}.webp" alt="${esc(c.shortName)}">`;
const tondo = (c, cls = '') => `<span class="tondo ${cls}">${stemma(c)}</span>`;

/**
 * La ridipintura della maglia, dentro la pagina: ogni pixel magenta prende il
 * colore del club tenendo la sua luce, cosi' pieghe e ombre del disegno
 * restano. Bianchi, pelle, capelli ed erba non sono magenta e non si toccano.
 * Finito, il body prende data-pronto: e' il segnale per la fotografia.
 */
const RIDIPINGI = `<script>
(async () => {
  const hsv = (r, g, b) => { const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m;
    let h = 0; if (d) h = M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [((h / 6) + 1) % 1, M ? d / M : 0, M]; };
  const rgb = (h, s, v) => { const f = (n) => { const k = (n + h * 6) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
    return [f(5), f(3), f(1)]; };
  for (const c of document.querySelectorAll('canvas.gioc')) {
    const img = new Image(); img.src = c.dataset.src; await img.decode();
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const dati = x.getImageData(0, 0, c.width, c.height), p = dati.data;
    const col = c.dataset.colore; const [th, ts, tv] = hsv(...[1, 3, 5].map((i) => parseInt(col.slice(i, i + 2), 16) / 255));
    for (let i = 0; i < p.length; i += 4) {
      if (p[i + 3] < 10) continue;
      const [h, s, v] = hsv(p[i] / 255, p[i + 1] / 255, p[i + 2] / 255);
      if (h < 0.78 || h > 0.95 || s < 0.2 || v < 0.05) continue;
      const luce = Math.min(1, v / 0.9);
      const nv = tv < 0.3 ? (tv * 0.85 + 0.15) * luce : tv * luce;
      const [r, g, b] = rgb(th, ts * Math.min(1, s / 0.75), Math.min(1, nv));
      p[i] = r * 255; p[i + 1] = g * 255; p[i + 2] = b * 255;
    }
    x.putImageData(dati, 0, 0);
  }
  await Promise.all(['400 100px Anton', '700 40px Lato', '900 40px Lato'].map((f) => document.fonts.load(f).catch(() => {})));
  await document.fonts.ready;
  await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
  document.body.dataset.pronto = '1';
})();
<\/script>`;

/** La storia in HTML. radice: l'indirizzo della cartella del progetto, per font, sfondi e pose. */
export function htmlStoria(storia, modello = modelloPer(storia), radice = '../..') {
  RADICE = radice;
  // la carta della squadra occupa mezza storia: li' i fatti sono due
  const fatti = scegli(storia, modello === 'squadra' ? 2 : 3);
  const [gc, go] = storia.punteggio;
  const sfondo = sfondoPer(storia);
  const chi = storia.nominabile ? esc(storia.marcatore) : storia.autogol ? 'Autogol' : esc(golDi(storia.squadra));
  const risultato = `<div class="ris">${tondo(storia.casa)}<b>${gc}<i>–</i>${go}</b>${tondo(storia.ospite)}</div>`;
  const chips = fatti.map((x) => `<div class="fatto"><b>${esc(x.valore)}</b><span>${esc(x.testo)}</span></div>`).join('');
  const testa = `<div class="testa"><img src="${radice}/media/logo-mask.png" alt=""><span>Fantatitano</span><em>${storia.g}ª giornata</em></div>`;
  const piede = `<div class="piede">Il fantacalcio del campionato del Titano · <b>link in bio</b><small>${NOTA}</small></div>`;
  const giocatore = (cls) => `<canvas class="gioc ${cls}" data-src="${radice}/social/gol/giocatori/${posaPer(storia)}.png" data-colore="${storia.squadra.color}"></canvas>`;
  const ruolo = storia.ruolo ? ` · ${{ P: 'portiere', D: 'difensore', C: 'centrocampista', A: 'attaccante' }[storia.ruolo]}` : '';
  let corpo, figura = '';
  if (modello === 'urlo') {
    figura = giocatore('a-destra');
    corpo = `<div class="urlo"><div class="min">${storia.minuto}'</div><h1>GOL!</h1><h2>${chi}</h2>
      <div class="sq">${tondo(storia.squadra, 'mini')}<span>${esc(storia.squadra.name)}</span></div></div>
      <div class="giu">${risultato}<div class="fatti">${chips}</div></div>`;
  } else if (modello === 'tabellone') {
    corpo = `<div class="tab"><div class="lampo">GOL · ${storia.minuto}'</div>
      <div class="squadre"><div>${tondo(storia.casa, 'big')}<span>${esc(storia.casa.name)}</span></div>
      <b class="num">${gc}<i>:</i>${go}</b>
      <div>${tondo(storia.ospite, 'big')}<span>${esc(storia.ospite.name)}</span></div></div>
      <h2>${chi}</h2></div><div class="giu"><div class="fatti">${chips}</div></div>`;
  } else if (modello === 'scheda') {
    figura = giocatore('al-centro');
    corpo = `<div class="scheda"><div class="occhio">GOL al ${storia.minuto}'</div><h2 class="nome">${chi}</h2>
      <div class="sq">${tondo(storia.squadra, 'mini')}<span>${esc(storia.squadra.name)}${ruolo}</span></div>
      <div class="griglia">${chips}</div>${risultato}</div>`;
  } else {
    figura = giocatore('sopra-carta');
    corpo = `<div class="colore" style="--c:${storia.squadra.color};--t:${inchiostro(storia.squadra.color)}">
      <h1>GOL</h1><h2>${esc(storia.squadra.name)}</h2><div class="min2">${storia.minuto}'</div></div>
      <div class="giu">${risultato}<div class="fatti">${chips}</div></div>`;
  }
  const tinta = sfondo.startsWith('astratto') ? `<div class="tinta" style="background:${storia.squadra.color}"></div>` : '';
  return `<!doctype html><html lang="it"><head><meta charset="utf-8"><style>
@font-face{font-family:Anton;src:url(${radice}/media/font/anton-400-latin.woff2)}
@font-face{font-family:Lato;font-weight:700;src:url(${radice}/media/font/lato-700-latin.woff2)}
@font-face{font-family:Lato;font-weight:900;src:url(${radice}/media/font/lato-900-latin.woff2)}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1080px;height:1920px;overflow:hidden}
body{font-family:Lato,sans-serif;color:#fff;background:#04173B;position:relative}
.sfondo{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.tinta{position:absolute;inset:0;mix-blend-mode:color;opacity:.9}
/* il velo: leggero in alto, dove lo sfondo racconta; pieno in basso, dove si legge */
.velo{position:absolute;inset:0;background:linear-gradient(180deg,rgba(4,23,59,.55) 0%,rgba(4,23,59,.1) 22%,rgba(4,23,59,.2) 45%,rgba(4,23,59,.8) 68%,rgba(4,23,59,.96) 100%)}
.gioc{position:absolute;z-index:1;filter:drop-shadow(0 30px 40px rgba(0,0,0,.55))}
.gioc.a-destra{right:-130px;top:470px;height:1080px}
.gioc.al-centro{left:50%;transform:translateX(-50%);top:250px;height:900px}
.gioc.sopra-carta{left:50%;transform:translateX(-50%);top:230px;height:640px}
.wrap{position:absolute;inset:0;z-index:2;padding:140px 72px 110px;display:flex;flex-direction:column;gap:40px}
.testa{display:flex;align-items:center;gap:16px;font:400 40px/1 Anton;letter-spacing:.03em;text-transform:uppercase;text-shadow:0 2px 12px rgba(0,0,0,.5)}
.testa img{width:60px;filter:brightness(0) saturate(100%) invert(91%) sepia(62%) saturate(758%) hue-rotate(20deg)}
.testa em{margin-left:auto;font-style:normal;color:#D9F51F;font-size:34px}
.tondo{display:inline-grid;place-items:center;width:120px;height:120px;border-radius:50%;font:400 40px/1 Anton;letter-spacing:.02em;
  border:6px solid #04173B;box-shadow:0 0 0 4px #D9F51F;flex:none;background:#F4F2FA}
.tondo .stemma{width:76%;height:76%;object-fit:contain}
.tondo.mini{width:72px;height:72px;font-size:24px;border-width:4px;box-shadow:0 0 0 3px #D9F51F}
.tondo.big{width:190px;height:190px;font-size:60px}
.ris{display:flex;align-items:center;justify-content:center;gap:40px;padding:26px;border-radius:40px;background:rgba(4,23,59,.72);
  border:3px solid rgba(255,255,255,.16);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.ris b{font:400 120px/1 Anton;letter-spacing:.02em}.ris b i{font-style:normal;color:#D9F51F;margin:0 18px}
.giu{margin-top:auto;display:flex;flex-direction:column;gap:40px}
.fatti{display:flex;flex-direction:column;gap:36px}
.fatto{display:flex;align-items:center;gap:30px;padding:22px 34px;border-radius:30px;background:#D9F51F;color:#0A0A0C;box-shadow:10px 10px 0 #4B06FC}
.fatto:nth-child(2){background:#fff;transform:rotate(-1.2deg)}
.fatto:nth-child(3){background:#4B06FC;color:#fff;box-shadow:10px 10px 0 #D9F51F;transform:rotate(.8deg)}
.fatto b{font:400 72px/1 Anton;min-width:150px}
.fatto span{font:900 36px/1.15 Lato}
.urlo{margin-top:120px;max-width:590px;text-shadow:0 4px 24px rgba(0,0,0,.45)}
.urlo .min{display:inline-block;padding:10px 26px;border-radius:999px;background:#4B06FC;font:400 56px/1 Anton;text-shadow:none}
.urlo h1{font:400 290px/.86 Anton;color:#D9F51F;margin-top:10px;text-shadow:12px 12px 0 #4B06FC}
.urlo h2,.tab h2{font:400 92px/1 Anton;text-transform:uppercase;margin-top:18px}
.sq{display:flex;align-items:center;gap:20px;margin-top:20px;font:900 40px Lato}
.tab{margin-top:200px;text-align:center;text-shadow:0 4px 24px rgba(0,0,0,.5)}
.lampo{display:inline-block;padding:16px 40px;border-radius:999px;background:#D9F51F;color:#0A0A0C;font:400 64px/1 Anton;transform:rotate(-3deg);box-shadow:8px 8px 0 #4B06FC;text-shadow:none}
.squadre{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;margin-top:60px}
.squadre div{display:flex;flex-direction:column;align-items:center;gap:20px;font:900 38px Lato}
.num{font:400 200px/1 Anton}.num i{font-style:normal;color:#D9F51F}
.scheda{margin-top:auto;display:flex;flex-direction:column;gap:0}
.occhio{display:inline-block;align-self:flex-start;padding:10px 26px;border-radius:999px;background:#D9F51F;color:#0A0A0C;font:400 52px/1 Anton;letter-spacing:.03em}
.nome{font:400 140px/.92 Anton;text-transform:uppercase;margin-top:18px;text-shadow:0 6px 30px rgba(0,0,0,.6)}
.griglia{display:flex;flex-direction:column;gap:36px;margin:40px 0 40px}
.colore{margin-top:600px;padding:34px 40px 44px;border-radius:50px;background:var(--c);color:var(--t);text-align:center;box-shadow:14px 14px 0 #D9F51F}
.colore h1{font:400 170px/.9 Anton}.colore h2{font:400 84px/1 Anton;text-transform:uppercase}
.min2{display:inline-block;margin-top:20px;padding:10px 30px;border-radius:999px;background:#04173B;color:#D9F51F;font:400 56px/1 Anton}
.piede{text-align:center;font:700 30px Lato;opacity:.9;text-shadow:0 2px 10px rgba(0,0,0,.6)}.piede b{color:#D9F51F}.piede small{display:block;margin-top:10px;font:400 22px Lato;opacity:.75}
</style></head><body><img class="sfondo" src="${radice}/social/gol/sfondi/${sfondo}.jpg" alt="">${tinta}<div class="velo"></div>${figura}
<div class="wrap">${testa}${corpo}${piede}</div>${RIDIPINGI}</body></html>`;
}

/**
 * I chip della storia con la foto (Alex, 13/12): al massimo tre dati grandi,
 * nell'ordine in cui contano. Primo, pieno in lime, il fatto piu' raro del
 * marcatore (tripletta, capocannoniere, 2° gol in campionato); poi il dato di
 * Fantatitano (quante squadre lo hanno in rosa); poi il momento della partita.
 * I numeri della squadra (classifica, media, gol di squadra, precedente)
 * vanno nel recap, non qui.
 */
export function chipDelGol(storia) {
  const di = (k) => storia.fatti.filter((x) => x.chiave === k).sort((a, b) => b.peso - a.peso)[0];
  const testo = (x) => {
    if (!x) return null;
    switch (x.chiave) {
      case 'match': return x.valore;
      case 'marcatori': return `${x.valore}° GOL · CAPOCANNONIERE`;
      case 'stagione': return x.valore === '1°' ? 'PRIMO GOL IN CAMPIONATO' : `${x.valore}° GOL IN CAMPIONATO`;
      case 'fanta': return `${x.valore} SQUADRE IN ROSA`;
      case 'assist': return `ASSIST DI ${x.testo}`.toUpperCase();
      case 'minuto': return x.testo.startsWith('il gol piu') ? 'GOL PIÙ VELOCE DELLA STAGIONE' : x.testo.toUpperCase();
      case 'momento':
        if (x.valore === 'VANTAGGIO' || x.valore === 'PAREGGIO') return x.valore;
        if (x.valore.startsWith('+')) return `ALLUNGO ${x.valore}`;
        return x.testo.toUpperCase();
      default: return null;
    }
  };
  // la doppietta e la tripletta sono gia' il titolo: il primo chip dice altro
  const giocatore = ['marcatori', 'stagione'].map(di).filter(Boolean).sort((a, b) => b.peso - a.peso)[0];
  const veloce = storia.fatti.find((x) => x.chiave === 'minuto' && x.testo.startsWith('il gol piu'));
  const ordine = [giocatore || veloce, di('fanta'), di('momento'), veloce, di('assist'), di('minuto')];
  const out = [];
  for (const x of ordine) { const t = testo(x); if (t && !out.includes(t) && out.length < 3) out.push(t); }
  return out;
}

/**
 * LA STORIA CON LA FOTO, rifatta il 13/12 (Alex: «il protagonista e' il
 * marcatore, non la squadra»). Si legge in un secondo: chi ha segnato, per
 * chi, il risultato, cosa cambia nel fantacalcio.
 *   - in alto a sinistra il marchio piccolo e «13ª GIORNATA · 9'»;
 *   - GOL! in lime, il COGNOME enorme in bianco, la squadra sotto;
 *   - la barra del risultato, poi al massimo tre chip (chipDelGol);
 *   - il credito su una riga e «Controlla la tua rosa» in fondo.
 * Il giocatore sta a destra, nitido e libero dalle scritte (Alex 13/12: le scritte in 640px a sinistra), sopra la stessa foto sfocata e
 * scurita. Con la foto della squadra (non e' lui) niente ritaglio grande: la foto
 * di gruppo intera, cosi' nessun compagno sembra il marcatore (con pochi giocatori,
 * «sfocata»: solo lo sfondo sfocato, Baldazzi 13/12) (Alex, 13/12:
 * niente stemma davanti). Il velo scuro solo dove serve: a sinistra sotto
 * il testo e in fondo, il resto e' foto.
 * Zone di Instagram: 250px liberi in alto (profilo, chiusura) e 320 in basso
 * (risposta, icone); tutto il testo sta fra 262 e 1600.
 *
 * foto: { file (percorso o indirizzo), credito, centro (0-1, dove tagliare),
 *         tipo ('giocatore' | 'squadra') }
 */
export function htmlFoto(storia, foto, radice = '../..') {
  RADICE = radice;
  const [gc, go] = storia.punteggio;
  const chip = chipDelGol(storia);
  const match = storia.fatti.find((x) => x.chiave === 'match');
  const urlo = storia.autogol ? 'GOL!' : match ? `${match.valore}!` : 'GOL!';
  // il cognome: «S. Calp» -> CALP; gli omonimi hanno il nome intero (sigla)
  const cognome = storia.sigla.replace(/^\p{Lu}\.\s+/u, '');
  const grande = storia.autogol ? storia.squadra.name : cognome;
  const sotto = storia.autogol ? `Autogol di ${storia.sigla}` : storia.squadra.name;
  const credito = String(foto.credito).replace(/^©FSGC\/\s*/, '©FSGC / ');
  const src = /^https?:/.test(foto.file) ? foto.file : new URL(foto.file, 'file:///').href;
  const centro = Math.round((foto.centro ?? 0.5) * 100);
  const lui = foto.tipo !== 'squadra' && !storia.autogol;
    return `<!doctype html><html lang="it"><head><meta charset="utf-8"><style>
@font-face{font-family:Anton;src:url(${radice}/media/font/anton-400-latin.woff2)}
@font-face{font-family:Lato;font-weight:700;src:url(${radice}/media/font/lato-700-latin.woff2)}
@font-face{font-family:Lato;font-weight:900;src:url(${radice}/media/font/lato-900-latin.woff2)}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1080px;height:1920px;overflow:hidden}
body{font-family:Lato,sans-serif;color:#fff;background:#0E0A24;position:relative}
.fondo{position:absolute;inset:-40px;width:1160px;height:2000px;object-fit:cover;object-position:${centro}% 30%;filter:blur(${foto.sfocata ? 36 : 14}px) brightness(.62) saturate(.9)}
.intera{position:absolute;inset:0;width:1080px;height:1920px;object-fit:cover;object-position:${centro}% 30%;filter:brightness(.85)}
.eroe{position:absolute;inset:0;overflow:hidden;-webkit-mask-image:linear-gradient(90deg,transparent 300px,#000 600px);mask-image:linear-gradient(90deg,transparent 300px,#000 600px)}
.eroe img{position:absolute;left:300px;top:140px;width:780px;height:1780px;object-fit:cover;object-position:${centro}% 22%;-webkit-mask-image:linear-gradient(180deg,transparent 0,#000 120px,#000 88%,transparent 100%);mask-image:linear-gradient(180deg,transparent 0,#000 120px,#000 88%,transparent 100%)}
.velo{position:absolute;inset:0;background:linear-gradient(90deg,rgba(14,10,36,.78) 0,rgba(14,10,36,.35) 40%,rgba(14,10,36,0) 60%),linear-gradient(180deg,rgba(14,10,36,.35) 0,rgba(14,10,36,0) 14%,rgba(14,10,36,0) 72%,rgba(14,10,36,.6) 86%,rgba(14,10,36,.85) 100%)}
.su{position:absolute;left:64px;right:64px;top:262px;display:flex;flex-direction:column;align-items:flex-start}
.marchio{display:flex;align-items:center;gap:12px;font:400 50px/1 Anton;letter-spacing:.01em}
.marchio img{width:58px;filter:brightness(0) saturate(100%) invert(91%) sepia(62%) saturate(758%) hue-rotate(20deg)}
.marchio i{font-style:normal;color:#D9F51F}
.eti{margin-top:40px;background:#D9F51F;color:#0E0A24;font:900 34px/1 Lato;letter-spacing:.02em;padding:15px 24px;border-radius:12px;text-transform:uppercase}
h1{font:400 168px/.86 Anton;color:#D9F51F;margin-top:30px;text-shadow:0 6px 30px rgba(0,0,0,.4)}
h2{width:640px;font:400 230px/.9 Anton;margin-top:6px;white-space:nowrap;text-transform:uppercase;text-shadow:0 8px 40px rgba(0,0,0,.55)}
h2.due{white-space:normal}
.chi{font:700 50px/1.15 Lato;color:#DCD8EE;margin-top:14px;text-shadow:0 2px 14px rgba(0,0,0,.6)}
.ris{margin-top:44px;display:inline-flex;align-items:center;gap:18px;background:rgba(14,10,36,.86);border:2px solid rgba(255,255,255,.12);border-radius:999px;padding:14px 26px;font:900 34px/1 Lato;text-transform:uppercase;white-space:nowrap}
.ris b{background:#0E0A24;color:#D9F51F;font:400 50px/1 Anton;padding:8px 18px;border-radius:12px}
.stemma.pic{width:54px;height:58px;object-fit:contain}
.chips{margin-top:46px;display:flex;flex-direction:column;align-items:flex-start;gap:22px}
.chip{min-width:460px;max-width:640px;height:114px;display:flex;align-items:center;justify-content:center;padding:0 46px;border-radius:999px;font:400 66px/1 Anton;white-space:nowrap;border:4px solid #D9F51F;background:rgba(14,10,36,.9);color:#D9F51F}
.chip:first-child{background:#D9F51F;color:#0E0A24}
.giu{position:absolute;left:64px;right:64px;bottom:250px;display:flex;flex-direction:column;align-items:center;gap:26px}
.credito{align-self:flex-start;font:700 28px/1 Lato;color:#E4E1F0;text-shadow:0 1px 8px rgba(0,0,0,.8)}
.credito small{font:400 22px Lato;color:#C9C5DA}
.cta{background:#D9F51F;color:#0E0A24;border-radius:999px;padding:0 60px;height:120px;display:flex;align-items:center;font:400 68px/1 Anton;white-space:nowrap}
</style></head><body><img class="fondo" src="${esc(src)}" alt="">
${lui ? `<div class="eroe"><img src="${esc(src)}" alt=""></div>` : foto.sfocata ? '' : `<img class="intera" src="${esc(src)}" alt="">`}
<div class="velo"></div>
<div class="su"><div class="marchio"><img src="${radice}/media/logo-mask.png" alt=""><span>FANTA<i>TITANO</i></span></div>
<div class="eti">${storia.g}ª giornata · ${storia.minuto}'</div>
<h1>${esc(urlo)}</h1><h2>${esc(grande)}</h2><div class="chi">${esc(sotto)}</div>
<div class="ris">${stemma(storia.casa, 'pic')}<span>${esc(storia.casa.name)}</span><b>${gc}-${go}</b><span>${esc(storia.ospite.name)}</span>${stemma(storia.ospite, 'pic')}</div>
<div class="chips">${chip.map((t) => `<div class="chip">${esc(t)}</div>`).join('')}</div></div>
<div class="giu"><div class="credito">Foto ${esc(credito)} <small>· dati dai referti ufficiali</small></div><div class="cta">CONTROLLA LA TUA ROSA</div></div>
<script>(async()=>{await Promise.all(['400 100px Anton','700 40px Lato','900 40px Lato'].map((f)=>document.fonts.load(f).catch(()=>{})));await document.fonts.ready;await Promise.all([...document.images].map((i)=>i.decode().catch(()=>{})));
// il cognome sta nella colonna di sinistra (640px), la destra e' del giocatore (Alex 13/12): si stringe fino a 110px, poi va su due righe
const h=document.querySelector('h2');let f=230;while(h.scrollWidth>640&&f>110){f-=6;h.style.fontSize=f+'px'}if(h.scrollWidth>640)h.classList.add('due');
document.querySelectorAll('.chip').forEach((c)=>{let g=66;while(c.scrollWidth>c.clientWidth+1&&g>36){g-=2;c.style.fontSize=g+'px'}});
// Alex 13/12: il giocatore si deve vedere. Le scritte stanno nella colonna di
// sinistra (640px); il punto «centro» va a x 880 e il viso (15% della foto se
// verticale, 28% se orizzontale) a y 500, nella colonna libera di destra.
const e=document.querySelector('.eroe img');if(e&&e.naturalWidth){const r=e.naturalWidth/e.naturalHeight,fy=r<1?.15:.28,Y=500,H=Math.max(780/r,1300),W=H*r,L=Math.max(1080-W,880-${centro}/100*W);Object.assign(e.style,{left:L+'px',top:(Y-fy*H)+'px',width:W+'px',height:H+'px'});
// 19/12: prima L restava al massimo 300 e nelle foto verticali il viso finiva sotto il cognome (Ghiggini, Dolcini): ora il punto «centro» va davvero a x 880, e la sfumatura parte dal bordo della foto
if(L>300){const m='linear-gradient(90deg,transparent '+L+'px,#000 '+(L+300)+'px)';Object.assign(e.parentElement.style,{webkitMaskImage:m,maskImage:m})}}
document.body.dataset.pronto='1';})();<\/script>
</body></html>`;
}

/** Tutte le storie di una giornata gia' giocata, nell'ordine dei gol. */
export function storieDellaGiornata(g, dati) {
  return REFERTI.filter((r) => r.g === g).flatMap((r) => golDelReferto(r).map((_, k) => fattiDelGol(r, k, dati)))
    .map((s, n) => ({ ...s, n }));
}

/**
 * La storia col POSTER del marcatore (Alex, 20/12): l'immagine ha gia' nome,
 * numero, squadra e credito; qui si riempie la fascia lasciata vuota (x60
 * y1462, 960x124) con minuto, gol e presenze, e sotto il credito la partita
 * col risultato in quel momento. Niente fantavoto.
 * foto: { file, testo, accento, sotto, targa } da social/gol/poster-gol.json:
 * sotto e' il colore delle righe della partita quando quello della fascia non
 * si legge; targa le mette su una base scura (sfondo strappato o misto).
 */
export function htmlPoster(storia, foto, radice = '../..') {
  RADICE = radice;
  const { gol, presenze } = storia.numeri;
  const [gc, go] = storia.punteggio;
  const scuro = inchiostro(foto.testo) === '#FFFFFF';      // testo scuro = poster chiaro
  // un fatto solo, e solo se e' raro: la tripletta, il primo gol, la testa dei marcatori
  const raro = storia.fatti.filter((x) => ['match', 'marcatori', 'stagione'].includes(x.chiave) && x.peso >= 7).sort((a, b) => b.peso - a.peso)[0];
  const nota = !raro ? '' : raro.chiave === 'match' ? raro.valore : raro.chiave === 'marcatori' ? 'Capocannoniere' : 'Primo gol in campionato';
  const numero = (n, una, tante) => `<div class="n"><b>${n}</b><span>${n === 1 ? una : tante}</span></div>`;
  return `<!doctype html><html lang="it"><head><meta charset="utf-8"><style>
@font-face{font-family:Anton;src:url(${radice}/media/font/anton-400-latin.woff2)}
@font-face{font-family:Lato;font-weight:700;src:url(${radice}/media/font/lato-700-latin.woff2)}
@font-face{font-family:Lato;font-weight:900;src:url(${radice}/media/font/lato-900-latin.woff2)}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1080px;height:1920px;overflow:hidden}
body{font-family:Lato,sans-serif;color:${foto.testo};position:relative;background:#04173B}
.poster{position:absolute;inset:0;width:1080px;height:1920px}
.fascia{position:absolute;left:60px;top:1462px;width:960px;height:124px;display:flex;border-radius:24px;overflow:hidden;
  background:${scuro ? 'rgba(10,10,12,.08)' : 'rgba(255,255,255,.14)'};box-shadow:inset 0 0 0 2px ${scuro ? 'rgba(10,10,12,.16)' : 'rgba(255,255,255,.22)'}}
.min{width:236px;display:grid;place-items:center;background:${foto.accento};color:${inchiostro(foto.accento)};font:400 78px/1 Anton}
.n{flex:1;display:flex;align-items:center;justify-content:center;gap:20px}
.n+.n{border-left:2px solid ${scuro ? 'rgba(10,10,12,.16)' : 'rgba(255,255,255,.22)'}}
.n b{font:400 74px/1 Anton}.n span{font:900 26px/1.1 Lato;letter-spacing:.04em;text-transform:uppercase;max-width:165px}
.gara{position:absolute;left:60px;right:60px;top:1652px;height:96px;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:26px;font:400 42px/1 Anton;text-transform:uppercase}
.gara div{display:flex;align-items:center;gap:20px}.gara div:first-child{justify-content:flex-end;text-align:right}
.gara .stemma{height:88px;width:auto}
.gara>b{font:400 70px/1 Anton;padding:0 10px;white-space:nowrap}
.gara,.sotto{color:${foto.sotto || foto.testo};z-index:1}
.targa{position:absolute;left:60px;top:1638px;width:960px;height:184px;border-radius:24px;background:#0A0A0C}
.sotto{position:absolute;left:0;right:0;top:1772px;text-align:center;font:900 28px/1 Lato;letter-spacing:.08em;text-transform:uppercase}
.sotto em{font-style:normal;margin-right:18px;padding:9px 20px;border-radius:999px;background:${foto.accento};color:${inchiostro(foto.accento)}}
</style></head><body><img class="poster" src="${foto.file}" alt="">
<div class="fascia"><div class="min">${storia.minuto}'</div>${numero(gol, 'gol in campionato', 'gol in campionato')}${numero(presenze, 'presenza', 'presenze')}</div>
${foto.targa ? '<div class="targa"></div>' : ''}
<div class="gara"><div>${esc(storia.casa.name)}${stemma(storia.casa)}</div><b>${gc} – ${go}</b><div>${stemma(storia.ospite)}${esc(storia.ospite.name)}</div></div>
<div class="sotto">${nota ? `<em>${esc(nota)}</em>` : ''}${storia.g}ª giornata</div>${RIDIPINGI}</body></html>`;
}
