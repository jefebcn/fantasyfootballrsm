/**
 * PALLEGGI CON TITO: la grafica e i suoni del minigioco (sfida di Natale 4).
 *
 * Qui solo cose che si vedono e si sentono: il motore (src/palleggi.js) non
 * sa niente di tutto questo, e la pagina (src/views/palleggi.js) decide solo
 * quando giocare e cosa mandare al server.
 *
 * FLUIDITÀ. Ogni fotogramma ridisegna solo quello che si muove (luci, neve,
 * pallone, effetti, numero). Il cielo, il Titano e il campo si disegnano una
 * volta in un canvas nascosto (fondo) e si ricopiano: scalare la foto del
 * Titano a ogni fotogramma era la parte più cara. Niente ombre sfocate
 * (shadowBlur): sui telefoni lenti fanno perdere fotogrammi.
 */
import * as P from './palleggi.js';
import { vibra } from './nativo.js';
import { luna, scena, scenaViva } from './palleggi-scena.js';   // nell'app iPhone vibra l'iPhone, altrove dove il browser la sa fare

export const NOTTE = '#111111', CARTA = '#F2F0E9', ROSSO = '#FF4B2B', ORO = '#E8B931';
const VERDE = '#3DDC84', AZZURRO = '#4FA3FF';
/** Il campo sotto il pallone, in unità: y=0 del motore è la sua riga rossa. */
export const CAMPO = 16;
const LUCI = [ROSSO, ORO, VERDE, AZZURRO, '#fff'];

/** Gli effetti: solo grafica, il motore non li vede. */
export const fx = { particelle: [], scritte: [], anelli: [], schiaccia: 0, scossa: { at: 0, forza: 0 }, scia: [] };
export const effettiVivi = (now) => fx.anelli.length > 0 || fx.particelle.length > 0 || fx.scritte.length > 0 || now - fx.scossa.at < 400 || scenaViva(now);
export function azzeraEffetti() { fx.particelle.length = 0; fx.scritte.length = 0; fx.anelli.length = 0; fx.scia.length = 0; }

/* ---------------------------------------------------------------- il fondo */

let titano = null;
let fondo = null;   // { cv, chiave }

function caricaTitano() {
  if (!titano && typeof Image === 'function') { titano = new Image(); titano.src = './media/sfondo-titano-notte.jpg'; }
  return titano && titano.complete && titano.naturalWidth ? titano : null;
}

/** Cielo, Titano e campo, disegnati una volta per misura del campo. */
function fondoPronto(w, h, dpr, terra) {
  const foto = caricaTitano();
  const chiave = `${w}x${h}@${dpr}:${foto ? 1 : 0}`;
  if (fondo?.chiave === chiave) return fondo.cv;
  const cv = document.createElement('canvas');
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  const cx = cv.getContext('2d'); cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const g = cx.createLinearGradient(0, 0, 0, terra);
  g.addColorStop(0, '#07072A'); g.addColorStop(0.55, '#14125A'); g.addColorStop(1, '#3A1590');
  cx.fillStyle = g; cx.fillRect(0, 0, w, terra);
  luna(cx, w);   // dietro al Titano
  if (foto) {
    const lw = w * 1.75, lh = lw * (foto.naturalHeight / foto.naturalWidth);
    cx.drawImage(foto, (w - lw) / 2, terra - lh + 2, lw, lh);
    // la parte alta della foto è cielo: si scioglie nel cielo disegnato
    const s = cx.createLinearGradient(0, terra - lh, 0, terra - lh * 0.55);
    s.addColorStop(0, '#14125A'); s.addColorStop(1, 'rgba(20,18,90,0)');
    cx.fillStyle = s; cx.fillRect(0, terra - lh, w, lh * 0.45 + 1);
  }
  campo(cx, w, h, terra);
  fondo = { cv, chiave };
  return cv;
}

function campo(cx, w, h, terra) {
  // il parquet chiaro del futsal, in prospettiva
  const g = cx.createLinearGradient(0, terra, 0, h);
  g.addColorStop(0, '#E9DFC8'); g.addColorStop(1, CARTA);
  cx.fillStyle = g; cx.fillRect(0, terra, w, h - terra);
  cx.strokeStyle = 'rgba(150,120,80,.18)'; cx.lineWidth = 1;
  for (let i = 1; i < 5; i++) { const y = terra + (h - terra) * (i / 5) ** 1.4; cx.beginPath(); cx.moveTo(0, y); cx.lineTo(w, y); cx.stroke(); }
  for (let i = -6; i <= 6; i++) { cx.beginPath(); cx.moveTo(w / 2 + i * w * 0.09, terra); cx.lineTo(w / 2 + i * w * 0.2, h); cx.stroke(); }
  cx.strokeStyle = ROSSO; cx.lineWidth = 2;
  cx.beginPath(); cx.ellipse(w / 2, terra + (h - terra) * 0.62, w * 0.2, (h - terra) * 0.32, 0, Math.PI, 0); cx.stroke();
  cx.fillStyle = ROSSO; cx.fillRect(0, terra - 1, w, 4);
}

/** Le luci di Natale appese in alto e la neve che scende: si muovono, quindi a ogni fotogramma. */
function luciENeve(cx, w, h, terra, now, ax = 0) {
  const filo = (f) => h * 0.03 + Math.sin(f * Math.PI * 3) * h * 0.012 + h * 0.012;
  cx.strokeStyle = 'rgba(0,0,0,.55)'; cx.lineWidth = 1.5;
  cx.beginPath();
  for (let i = 0; i <= 40; i++) cx[i ? 'lineTo' : 'moveTo']((i / 40) * w, filo(i / 40));
  cx.stroke();
  const n = 11;
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n) * w; const y = filo((i + 0.5) / n) + 5;
    const acceso = 0.55 + 0.45 * Math.sin(now / 380 + i * 1.7);
    cx.fillStyle = LUCI[i % LUCI.length];
    cx.globalAlpha = 0.35 * acceso; cx.beginPath(); cx.arc(x, y, 9, 0, Math.PI * 2); cx.fill();
    cx.globalAlpha = 0.6 + 0.4 * acceso; cx.beginPath(); cx.ellipse(x, y, 3, 4.2, 0, 0, Math.PI * 2); cx.fill();
  }
  cx.fillStyle = '#fff';
  for (let i = 0; i < 42; i++) {
    const deriva = ((((now / 1000) * ax * 0.35 * (1 + (i % 3) * 0.3)) % w) + w) % w;
    const x = (((((i * 37.7) % 100) / 100) * w + Math.sin(now / 1400 + i) * 7 + deriva) % w);
    const y = ((i * 53.3 + now / (26 + (i % 5) * 9)) % (terra + 20)) - 10;
    cx.globalAlpha = 0.25 + (i % 4) * 0.12; cx.beginPath(); cx.arc(x, y, 1 + (i % 3) * 0.8, 0, Math.PI * 2); cx.fill();
  }
  cx.globalAlpha = 1;
}

/* ---------------------------------------------------------------- linea, regalo, vento */

/** La linea tratteggiata: sopra non si tocca. */
function linea(cx, w, y) {
  cx.save();
  cx.setLineDash([6, 6]); cx.lineWidth = 1.5; cx.strokeStyle = 'rgba(255,255,255,.28)';
  cx.beginPath(); cx.moveTo(0, y); cx.lineTo(w, y); cx.stroke();
  cx.restore();
}

/** Il regalo in cielo: pacco rosso col nastro d'oro, che dondola e luccica. */
function regaloInCielo(cx, x, y, r, now) {
  const d = Math.sin(now / 300) * r * 0.12;
  cx.save(); cx.translate(x, y + d); cx.rotate(Math.sin(now / 520) * 0.12);
  const lato = r * 1.6;
  cx.globalAlpha = 0.28 + 0.18 * Math.sin(now / 200); cx.fillStyle = ORO;
  cx.beginPath(); cx.arc(0, 0, r * 1.5, 0, Math.PI * 2); cx.fill();
  cx.globalAlpha = 1;
  cx.fillStyle = ROSSO; cx.fillRect(-lato / 2, -lato / 2 + r * 0.25, lato, lato * 0.8);
  cx.fillRect(-lato * 0.56, -lato / 2, lato * 1.12, r * 0.4);
  cx.fillStyle = ORO; cx.fillRect(-r * 0.15, -lato / 2, r * 0.3, lato * 0.95);
  cx.beginPath(); cx.ellipse(-r * 0.32, -lato / 2 - r * 0.12, r * 0.32, r * 0.2, -0.5, 0, Math.PI * 2); cx.ellipse(r * 0.32, -lato / 2 - r * 0.12, r * 0.32, r * 0.2, 0.5, 0, Math.PI * 2); cx.fill();
  cx.lineWidth = 1.5; cx.strokeStyle = '#111'; cx.strokeRect(-lato / 2, -lato / 2 + r * 0.25, lato, lato * 0.8);
  cx.restore();
}

/** Il segno del vento: freccia e scritta in alto, dal lato verso cui soffia. */
function ventoSegno(cx, w, h, ax, now) {
  const dx = ax > 0 ? 1 : -1;
  const forte = Math.min(1, Math.abs(ax) / 160);
  const y = w * 0.2, x = w * 0.15;   // in alto a sinistra, lontano dal numero dei punti
  cx.save();
  cx.globalAlpha = 0.85; cx.fillStyle = AZZURRO; cx.strokeStyle = AZZURRO; cx.lineWidth = 3; cx.lineCap = 'round';
  const lung = w * (0.08 + forte * 0.08), sp = Math.sin(now / 160) * 3 * dx;
  for (let i = 0; i < 3; i++) {
    const yy = y + (i - 1) * 7, ll = lung * (i === 1 ? 1 : 0.7);
    cx.beginPath(); cx.moveTo(x - (dx * ll) / 2 + sp, yy); cx.lineTo(x + (dx * ll) / 2 + sp, yy); cx.stroke();
  }
  cx.beginPath(); cx.moveTo(x + (dx * lung) / 2 + sp + dx * 8, y); cx.lineTo(x + (dx * lung) / 2 + sp - dx * 2, y - 8); cx.lineTo(x + (dx * lung) / 2 + sp - dx * 2, y + 8); cx.closePath(); cx.fill();
  cx.font = `600 ${Math.round(w * 0.05)}px Teko, sans-serif`; cx.textAlign = 'center';
  cx.fillText('VENTO', x, y + 22);
  cx.restore();
}

/* ---------------------------------------------------------------- il pallone */

function pallone(cx, x, y, r, giro, schiaccia) {
  cx.save();
  cx.translate(x, y);
  if (schiaccia) cx.scale(1 + 0.14 * schiaccia, 1 - 0.16 * schiaccia);
  cx.save(); cx.rotate(giro);
  cx.beginPath(); cx.arc(0, 0, r, 0, Math.PI * 2); cx.fillStyle = '#fff'; cx.fill();
  cx.clip();
  // un pentagono al centro e cinque intorno, come un pallone da futsal
  const penta = (px, py, rr, rot) => {
    cx.beginPath();
    for (let i = 0; i < 5; i++) { const a = rot + (i * 2 * Math.PI) / 5 - Math.PI / 2; cx[i ? 'lineTo' : 'moveTo'](px + rr * Math.cos(a), py + rr * Math.sin(a)); }
    cx.closePath(); cx.fill();
  };
  cx.fillStyle = '#1a1a1a';
  penta(0, 0, r * 0.34, 0);
  for (let i = 0; i < 5; i++) { const a = (i * 2 * Math.PI) / 5 - Math.PI / 2; penta(Math.cos(a) * r * 1.02, Math.sin(a) * r * 1.02, r * 0.3, Math.PI / 5); }
  cx.restore();
  // luce in alto a sinistra, ombra in basso a destra: sembra tondo
  const g = cx.createRadialGradient(-r * 0.4, -r * 0.45, r * 0.05, 0, 0, r * 1.05);
  g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(0.35, 'rgba(255,255,255,0)'); g.addColorStop(0.8, 'rgba(0,0,30,.18)'); g.addColorStop(1, 'rgba(0,0,30,.45)');
  cx.beginPath(); cx.arc(0, 0, r, 0, Math.PI * 2); cx.fillStyle = g; cx.fill();
  cx.lineWidth = Math.max(1.5, r * 0.08); cx.strokeStyle = '#111'; cx.stroke();
  cx.restore();
}

/** Un testo con un'ombra netta sotto (più leggera di shadowBlur). */
function scritta(cx, testo, x, y, colore) {
  cx.fillStyle = 'rgba(0,0,0,.45)'; cx.fillText(testo, x + 2, y + 3);
  cx.fillStyle = colore; cx.fillText(testo, x, y);
}

/**
 * Un fotogramma. pt è la partita della pagina (fase, s, start, contoDa);
 * contoMs la durata del conto alla rovescia.
 */
export function disegna(cv, now, pt, contoMs) {
  const cx = cv.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = cv.clientWidth, h = cv.clientHeight;
  if (!w || !h) return;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const k = w / P.L;
  const terra = P.A * k;
  const sy = (y) => (P.A - y) * k;

  // lo scossone dei traguardi
  const vs = (now - fx.scossa.at) / 380;
  const ox = vs < 1 ? (Math.random() - 0.5) * fx.scossa.forza * (1 - vs) : 0;
  const oy = vs < 1 ? (Math.random() - 0.5) * fx.scossa.forza * (1 - vs) : 0;
  cx.setTransform(1, 0, 0, 1, 0, 0);
  if (vs < 1) { cx.fillStyle = NOTTE; cx.fillRect(0, 0, cv.width, cv.height); }
  cx.drawImage(fondoPronto(w, h, dpr, terra), Math.round(ox * dpr), Math.round(oy * dpr));
  cx.setTransform(dpr, 0, 0, dpr, dpr * ox, dpr * oy);
  const vista = pt.v || pt.s;
  luciENeve(cx, w, h, terra, now, pt.s && pt.fase !== 'pronto' ? pt.s.ax : 0);
  scena(cx, w, h, terra, now);   // slitta e scenette: dietro a regalo e pallone
  if (pt.s && pt.fase !== 'pronto' && pt.fase !== 'attesa') {
    linea(cx, w, sy(P.TETTO));
    regaloInCielo(cx, vista.rx * k, sy(vista.ry), P.RAGGIO_REGALO * k, now);
    if (pt.s.ax) ventoSegno(cx, w, h, pt.s.ax, now);
  }

  // dov'è il pallone
  const fermo = pt.fase === 'pronto' || pt.fase === 'attesa' || pt.fase === 'conto' || !pt.s;
  let t = 0;
  if (pt.fase === 'gioco' || pt.fase === 'rivedi') t = Math.min(now - pt.start, P.caduta(pt.s));
  else if (!fermo) t = P.caduta(pt.s);
  const p = fermo ? { x: P.L / 2, y: P.PARTENZA + Math.sin(now / 420) * 1.5 } : P.posizione(pt.s, t);
  const y = Math.max(p.y, 0);
  const n = fermo ? 0 : pt.s.n;
  const punti = fermo ? 0 : P.punti(vista);

  // l'ombra sul campo: più piccola e chiara quando il pallone è alto
  const alto = Math.min(1, y / P.A);
  cx.fillStyle = `rgba(40,20,10,${0.32 - alto * 0.22})`;
  cx.beginPath(); cx.ellipse(p.x * k, terra + 5, P.RAGGIO * k * (1.15 - alto * 0.6), 3.5, 0, 0, Math.PI * 2); cx.fill();

  // la scia quando va veloce
  fx.scia.push(p.x * k, sy(y)); if (fx.scia.length > 14) fx.scia.splice(0, 2);
  if (n >= 10) {
    cx.fillStyle = n >= 30 ? ROSSO : ORO;
    for (let i = 0; i < fx.scia.length; i += 2) {
      const f = i / fx.scia.length;
      cx.globalAlpha = f * 0.22; cx.beginPath(); cx.arc(fx.scia[i], fx.scia[i + 1], P.RAGGIO * k * (0.5 + f * 0.5), 0, Math.PI * 2); cx.fill();
    }
    cx.globalAlpha = 1;
  }

  const vsch = (now - fx.schiaccia) / 120;
  pallone(cx, p.x * k, sy(y), P.RAGGIO * k, (p.x / P.RAGGIO) * 0.9 + n * 0.7 + (fermo ? 0 : t / 260), vsch < 1 ? 1 - vsch : 0);

  // i cerchi dei tocchi
  cx.lineWidth = 3;
  for (let i = fx.anelli.length - 1; i >= 0; i--) {
    const a = fx.anelli[i]; const v = (now - a.at) / 320;
    if (v >= 1) { fx.anelli.splice(i, 1); continue; }
    cx.globalAlpha = 1 - v; cx.strokeStyle = a.preso ? ORO : 'rgba(255,255,255,.6)';
    cx.beginPath(); cx.arc(a.x * k, sy(a.y), (a.preso ? P.RAGGIO * 1.2 : P.RAGGIO * 0.7) * k * (1 + v * 0.8), 0, Math.PI * 2); cx.stroke();
  }
  // gli sbuffi di neve
  for (let i = fx.particelle.length - 1; i >= 0; i--) {
    const q = fx.particelle[i]; const v = (now - q.at) / 600;
    if (v >= 1) { fx.particelle.splice(i, 1); continue; }
    const dt = (now - q.at) / 1000;
    cx.globalAlpha = 1 - v; cx.fillStyle = q.c;
    cx.beginPath(); cx.arc((q.x + q.vx * dt) * k, sy(q.y + q.vy * dt - 90 * dt * dt), q.r, 0, Math.PI * 2); cx.fill();
  }
  cx.globalAlpha = 1;

  // il numero grande col livello, o il conto alla rovescia
  cx.textAlign = 'center'; cx.textBaseline = 'alphabetic';
  if (pt.fase === 'conto') {
    const resta = Math.ceil((contoMs - (now - pt.contoDa)) / (contoMs / 3));
    cx.font = `600 ${Math.round(w * 0.42)}px Teko, 'Bebas Neue', sans-serif`;
    scritta(cx, String(Math.max(1, resta)), w / 2, h * 0.42, ORO);
  } else if (!fermo) {
    cx.font = `600 ${Math.round(w * 0.24)}px Teko, 'Bebas Neue', sans-serif`;
    scritta(cx, String(punti), w / 2, w * 0.3, punti >= 80 ? ROSSO : punti >= 30 ? ORO : '#fff');
    cx.font = `600 ${Math.round(w * 0.06)}px Teko, sans-serif`;
    scritta(cx, `LIVELLO ${Math.floor(n / 5) + 1} · ${n} PALLEGGI · ${vista.regali} 🎁`, w / 2, w * 0.37, 'rgba(255,255,255,.85)');
  }
  // le scritte che salgono (livello, traguardi, record)
  for (let i = fx.scritte.length - 1; i >= 0; i--) {
    const q = fx.scritte[i]; const v = (now - q.at) / 1100;
    if (v >= 1) { fx.scritte.splice(i, 1); continue; }
    cx.globalAlpha = v < 0.7 ? 1 : (1 - v) / 0.3;
    cx.font = `600 ${Math.round(w * (q.grande ? 0.16 : 0.09) * (1 + Math.min(v, 0.15)))}px Teko, sans-serif`;
    scritta(cx, q.testo, w / 2, h * 0.5 - v * h * 0.12, q.c);
  }
  cx.globalAlpha = 1;
}

/* ---------------------------------------------------------------- suoni */

let audio = null;
export let muto = (() => { try { return localStorage.getItem('fcs:palleggi:muto') === '1'; } catch { return false; } })();
function nota(f, da, dura, tipo = 'triangle', vol = 0.25) {
  const o = audio.createOscillator(), g = audio.createGain();
  o.type = tipo; o.frequency.setValueAtTime(f, da);
  g.gain.setValueAtTime(vol, da); g.gain.exponentialRampToValueAtTime(0.001, da + dura);
  o.connect(g).connect(audio.destination); o.start(da); o.stop(da + dura + 0.02);
  return o;
}
/** Il contesto audio: nasce al primo tocco (i telefoni lo vogliono da un gesto). */
function contesto() {
  audio ||= new (window.AudioContext || window.webkitAudioContext)();
  if (audio.state === 'suspended') audio.resume();
  return audio;
}

export function suono(tipo, n = 0) {
  if (muto) return;
  try {
    contesto();
    const t = audio.currentTime;
    if (tipo === 'toc') { const o = nota(300 + Math.min(n, 60) * 7, t, 0.12, 'triangle', 0.35); o.frequency.exponentialRampToValueAtTime(130, t + 0.1); }
    else if (tipo === 'livello') [523, 659, 784].forEach((f, i) => nota(f, t + i * 0.07, 0.14, 'square', 0.08));
    else if (tipo === 'regalo') [1568, 1319, 1568, 2093].forEach((f, i) => nota(f, t + i * 0.06, 0.18, 'sine', 0.16));
    else if (tipo === 'record') [523, 659, 784, 1047, 1319].forEach((f, i) => nota(f, t + i * 0.08, 0.2, 'square', 0.09));
    else if (tipo === 'fischio') { for (const d of [0, 0.22]) { const o = nota(2600, t + d, 0.16, 'square', 0.06); o.frequency.setValueAtTime(2900, t + d + 0.05); } }
  } catch { /* niente audio: si gioca lo stesso */ }
}

/**
 * LA MUSICA: «Keepy-Uppy Christmas» (Alex, 02/12), in sottofondo mentre si
 * gioca. Parte dal tasto Gioca (un gesto: i telefoni non fanno partire
 * l'audio da soli), gira in tondo, si abbassa piano a fine partita e la
 * partita dopo riprende da dove era rimasta. Passa dal contesto audio con un
 * volume suo: su iPhone il volume di un <audio> non si può cambiare.
 * Il tasto dei suoni spegne anche lei.
 */
const MUSICA = './media/audio/keepy-uppy-christmas.mp3';
const VOLUME_MUSICA = 0.45;
let musica = null;   // { el, gain }

function preparaMusica() {
  if (musica) return musica;
  const el = document.createElement('audio'); el.src = MUSICA;
  el.loop = true; el.preload = 'auto';
  let gain = null;
  try {
    const cx = contesto();
    gain = cx.createGain(); gain.gain.value = 0;
    cx.createMediaElementSource(el).connect(gain).connect(cx.destination);
  } catch { el.volume = VOLUME_MUSICA; }   // senza contesto audio: il volume dell'elemento
  musica = { el, gain };
  return musica;
}

function sfuma(a, secondi) {
  const { gain } = musica;
  if (!gain) return;
  const t = audio.currentTime;
  gain.gain.cancelScheduledValues(t);
  gain.gain.setValueAtTime(gain.gain.value, t);
  gain.gain.linearRampToValueAtTime(a, t + secondi);
}

/** Dal tasto Gioca: la musica parte (o riprende) e sale piano. */
export function musicaVia() {
  if (muto) return;
  try {
    const m = preparaMusica();
    clearTimeout(m.ferma);
    const p = m.el.play();
    if (p?.catch) p.catch(() => {});   // il telefono può dire di no: si gioca lo stesso
    sfuma(VOLUME_MUSICA, 0.8);
  } catch { /* niente musica */ }
}

/** A fine partita (o lasciando la pagina): scende piano e si ferma. */
export function musicaStop(secondi = 1.4) {
  if (!musica) return;
  try {
    sfuma(0, secondi);
    clearTimeout(musica.ferma);
    musica.ferma = setTimeout(() => musica.el.pause(), secondi * 1000 + 50);
  } catch { /* niente */ }
}

/** Per le prove: la musica c'è e sta suonando? */
export const statoMusica = () => (musica ? { suona: !musica.el.paused, t: musica.el.currentTime } : { suona: false, t: 0 });

// cambiando app o scheda la musica si ferma (il gioco intanto si ferma da solo)
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden) musicaStop(0.2); });

export function cambiaMuto() {
  muto = !muto;
  try { localStorage.setItem('fcs:palleggi:muto', muto ? '1' : '0'); } catch { /* niente storage */ }
  if (muto) musicaStop(0.3);
  return muto;
}

/**
 * Gli effetti di un palleggio: neve, schiacciata, suono, vibrazione e i
 * traguardi (record, 25, ogni 50, ogni livello). prima: il record di prima.
 */
export function effettiTocco(s, now, conSuoni = true) {
  const n = s.n;
  fx.schiaccia = now;
  for (let i = 0; i < 9; i++) fx.particelle.push({ x: s.x0, y: s.y0 - P.RAGGIO * 0.6, vx: (Math.random() - 0.5) * 70, vy: Math.random() * 40 - 10, r: 1.5 + Math.random() * 2.2, c: i % 3 ? '#fff' : ORO, at: now });
  if (!conSuoni) return;
  suono('toc', n);
  vibra('leggera');
  if (n % 50 === 0 || n === 25) { fx.scritte.push({ testo: `${n} PALLEGGI!`, c: ROSSO, grande: true, at: now }); fx.scossa = { at: now, forza: 10 }; suono('record'); }
  else if (n === P.VENTO_DA) { fx.scritte.push({ testo: 'ARRIVA IL VENTO!', c: AZZURRO, at: now }); suono('livello'); }
  else if (n % 5 === 0) { fx.scritte.push({ testo: `LIVELLO ${n / 5 + 1}`, c: '#fff', at: now }); suono('livello'); }
}

/** Un regalo preso: esplode in coriandoli d'oro e rossi, +REGALO punti. */
export function effettoRegalo(x, y, now, conSuoni = true) {
  for (let i = 0; i < 16; i++) fx.particelle.push({ x, y, vx: (Math.random() - 0.5) * 120, vy: Math.random() * 90 - 20, r: 2 + Math.random() * 2.5, c: i % 2 ? ORO : ROSSO, at: now });
  fx.scritte.push({ testo: `+${P.REGALO} 🎁`, c: ORO, grande: true, at: now });
  if (conSuoni) { suono('regalo'); vibra('media'); }
}

/** Il record superato durante la partita. */
export function effettoRecord(now) {
  fx.scritte.push({ testo: 'RECORD!', c: ORO, grande: true, at: now + 350 });
  fx.scossa = { at: now, forza: 8 };
  suono('record');
}

/* ---------------------------------------------------------------- la card */


const immagine = async (src) => { try { const i = new Image(); i.src = src; await i.decode(); return i; } catch { return null; } };

/** La card del record per le storie: notte, neve, il marchio, Tito e il numero. */
export async function cardRecord(record, nome) {
  const W = 1080, H = 1920;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const cx = cv.getContext('2d');
  if (document.fonts?.load) await Promise.all(['100px Anton', '600 100px Teko', '600 40px Montserrat'].map((f) => document.fonts.load(f).catch(() => null)));
  const [corona, tito, monte] = await Promise.all([immagine('media/email/corona.png'), immagine('media/tito/palleggi/esulta.webp'), immagine('media/sfondo-titano-notte.jpg')]);
  // il cielo e il Titano di notte, come nel gioco
  const cielo = cx.createLinearGradient(0, 0, 0, H - 132);
  cielo.addColorStop(0, '#07072A'); cielo.addColorStop(0.6, '#14125A'); cielo.addColorStop(1, '#3A1590');
  cx.fillStyle = cielo; cx.fillRect(0, 0, W, H);
  if (monte) {
    const lw = W * 1.7, lh = lw * (monte.naturalHeight / monte.naturalWidth);
    cx.drawImage(monte, (W - lw) / 2, H - 132 - lh + 4, lw, lh);
    const s = cx.createLinearGradient(0, H - 132 - lh, 0, H - 132 - lh * 0.5);
    s.addColorStop(0, '#14125A'); s.addColorStop(1, 'rgba(20,18,90,0)');
    cx.fillStyle = s; cx.fillRect(0, H - 132 - lh, W, lh * 0.5);
  }
  let seme = 11; const caso = () => { seme = (seme * 16807) % 2147483647; return seme / 2147483647; };
  cx.fillStyle = '#fff';
  for (let i = 0; i < 90; i++) { cx.globalAlpha = 0.15 + caso() * 0.45; cx.beginPath(); cx.arc(caso() * W, caso() * H, 2 + caso() * 5, 0, Math.PI * 2); cx.fill(); }
  cx.globalAlpha = 1;
  // il marchio: corona e FANTATITANO in Anton, alti uguali e attaccati
  const alto = 92, y0 = 150;
  cx.font = `${alto * 1.32}px Anton, Impact, sans-serif`; cx.textBaseline = 'alphabetic';
  const fanta = cx.measureText('FANTA').width, titano = cx.measureText('TITANO').width;
  const lc = corona ? alto * (corona.naturalWidth / corona.naturalHeight) : 0;
  let x = (W - (lc + 10 + fanta + titano)) / 2;
  if (corona) { cx.drawImage(corona, x, y0 - alto * 0.1, lc * 1.1, alto * 1.1); x += lc * 1.1 + 10; }
  cx.fillStyle = '#fff'; cx.fillText('FANTA', x, y0 + alto); cx.fillStyle = '#D9F51F'; cx.fillText('TITANO', x + fanta, y0 + alto);
  // il titolo
  cx.textAlign = 'center';
  cx.fillStyle = ORO; cx.font = '600 44px Montserrat, sans-serif'; cx.fillText('LE SFIDE DI NATALE', W / 2, 400);
  cx.fillStyle = '#fff'; cx.font = '600 150px Teko, "Bebas Neue", sans-serif'; cx.fillText('PALLEGGI CON TITO', W / 2, 540);
  // il numero
  cx.fillStyle = ROSSO; cx.font = `600 ${record >= 1000 ? 420 : 520}px Teko, "Bebas Neue", sans-serif`; cx.fillText(String(record), W / 2, 1060);
  cx.fillStyle = '#fff'; cx.font = '600 90px Teko, "Bebas Neue", sans-serif'; cx.fillText(record === 1 ? 'PUNTO' : 'PUNTI', W / 2, 1150);
  if (nome) { cx.fillStyle = '#D9D5C8'; cx.font = '600 44px Montserrat, sans-serif'; cx.fillText(nome.length > 28 ? `${nome.slice(0, 27)}…` : nome, W / 2, 1230); }
  cx.fillStyle = CARTA; cx.fillRect(0, H - 120, W, 120); cx.fillStyle = ROSSO; cx.fillRect(0, H - 132, W, 12);
  // Tito coi piedi sulla fascia chiara: la sua ombra cade lì
  if (tito) { const h = 560, w = h * (tito.naturalWidth / tito.naturalHeight); cx.drawImage(tito, W - w - 30, H - h - 30, w, h); }
  cx.fillStyle = NOTTE; cx.font = '600 40px Montserrat, sans-serif'; cx.textAlign = 'left'; cx.fillText('Riesci a battermi?', 60, H - 46);
  return new Promise((ok) => cv.toBlob(ok, 'image/png'));
}

