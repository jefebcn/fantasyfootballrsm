/**
 * PALLEGGI CON TITO (#/futsal/natale/palleggi): la 4ª sfida di Natale, dal 21
 * al 24 dicembre (migrazione 087). Alex, 02/12/2026.
 *
 * Il pallone cade: lo tocchi e torna su, e se lo prendi di lato va di
 * traverso. Ogni 5 palleggi tutto va più veloce. Partite illimitate, conta il
 * record; a pari record vince chi l'ha fatto prima. Classifica dal vivo.
 *
 * Il gioco gira col motore di src/palleggi.js, lo stesso del server: il via
 * (seme) lo dà il database, a fine partita i tocchi vanno alla funzione Edge
 * «palleggi», che rifà la partita e salva i palleggi contati da lei.
 *
 * Fino al 21/12 la pagina non dice niente del gioco («Sfida a sorpresa»).
 * Chi amministra l'app può rivedere le partite record dalla classifica.
 */
import * as S from '../state.js';
import * as remote from '../backend.js';
import { esc, sec, dateIt, timeIt } from '../ui.js';
import { SFIDE, PALLEGGI, palleggiScoperti, pacco } from '../natale.js';
import * as P from '../palleggi.js';

const uid = () => S.currentUser()?.id || null;
const ora = () => S.now().getTime();
const chiusa = () => ora() >= Date.parse(PALLEGGI.chiude);
const PREMIO = SFIDE[3].premio;
const CONTO_MS = 2400;

let st = { per: null, caricato: false, errore: null, classifica: [] };
let caricando = false;
/**
 * La partita in corso (o l'ultima), fuori dal render: il ciclo dei fotogrammi
 * la legge e disegna sul canvas, senza rifare la pagina.
 * fase: pronto | attesa | conto | gioco | invio | fine | errore | rivedi
 */
let pt = { fase: 'pronto' };
let ciclo = 0;
let aggiorna = 0;
const anelli = [];             // i cerchi dei tocchi, per vederli

const mio = () => st.classifica.find((r) => r.mio) || null;

async function carica(ctx, forza = false) {
  const io = uid();
  if (!io || caricando || (!forza && st.caricato && st.per === io)) return;
  caricando = true;
  try {
    st = { per: io, caricato: true, errore: null, classifica: await remote.palleggiClassifica() };
  } catch (e) {
    st = { ...st, per: io, caricato: true, errore: e.message };
  }
  caricando = false;
  if (!['conto', 'gioco', 'rivedi'].includes(pt.fase)) ctx.render();
}

/* ---------------------------------------------------------------- disegno */

const NOTTE = '#111111', CARTA = '#F2F0E9', ROSSO = '#FF4B2B', ORO = '#E8B931', VERDE = '#3DDC84', AZZURRO = '#4FA3FF';
/** Il campo sotto il pallone, in unità: y=0 del motore è la sua riga rossa. */
export const CAMPO = 16;
const LUCI = [ROSSO, ORO, VERDE, AZZURRO, '#fff'];

/** Gli effetti: solo grafica, il motore non li vede. */
const fx = { particelle: [], scritte: [], schiaccia: 0, scossa: { at: 0, forza: 0 }, scia: [] };
let titano = null;   // il Titano di notte, caricato al primo disegno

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

function cielo(cx, w, h, terra, now) {
  const g = cx.createLinearGradient(0, 0, 0, terra);
  g.addColorStop(0, '#07072A'); g.addColorStop(0.55, '#14125A'); g.addColorStop(1, '#3A1590');
  cx.fillStyle = g; cx.fillRect(0, 0, w, terra);
  if (!titano) { titano = new Image(); titano.src = './media/sfondo-titano-notte.jpg'; }
  if (titano.complete && titano.naturalWidth) {
    const lw = w * 1.75, lh = lw * (titano.naturalHeight / titano.naturalWidth);
    // la parte alta della foto è cielo: si scioglie nel cielo disegnato
    cx.drawImage(titano, (w - lw) / 2, terra - lh + 2, lw, lh);
    const s = cx.createLinearGradient(0, terra - lh, 0, terra - lh * 0.55);
    s.addColorStop(0, '#14125A'); s.addColorStop(1, 'rgba(20,18,90,0)');
    cx.fillStyle = s; cx.fillRect(0, terra - lh, w, lh * 0.45 + 1);
  }
  // le luci di Natale appese in alto
  const n = 11;
  cx.strokeStyle = 'rgba(0,0,0,.55)'; cx.lineWidth = 1.5;
  cx.beginPath();
  for (let i = 0; i <= 40; i++) { const x = (i / 40) * w; const y = h * 0.03 + Math.sin((i / 40) * Math.PI * 3) * h * 0.012 + h * 0.012; cx[i ? 'lineTo' : 'moveTo'](x, y); }
  cx.stroke();
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n) * w; const y = h * 0.03 + Math.sin(((i + 0.5) / n) * Math.PI * 3) * h * 0.012 + h * 0.012 + 5;
    const acceso = 0.55 + 0.45 * Math.sin(now / 380 + i * 1.7);
    cx.globalAlpha = 0.35 * acceso; cx.fillStyle = LUCI[i % LUCI.length];
    cx.beginPath(); cx.arc(x, y, 9, 0, Math.PI * 2); cx.fill();
    cx.globalAlpha = 0.6 + 0.4 * acceso; cx.beginPath(); cx.ellipse(x, y, 3, 4.2, 0, 0, Math.PI * 2); cx.fill();
  }
  cx.globalAlpha = 1;
  // la neve
  cx.fillStyle = '#fff';
  for (let i = 0; i < 42; i++) {
    const x = ((i * 37.7) % 100) / 100 * w + Math.sin(now / 1400 + i) * 7;
    const y = ((i * 53.3 + now / (26 + (i % 5) * 9)) % (terra + 20)) - 10;
    cx.globalAlpha = 0.25 + (i % 4) * 0.12; cx.beginPath(); cx.arc(x, y, 1 + (i % 3) * 0.8, 0, Math.PI * 2); cx.fill();
  }
  cx.globalAlpha = 1;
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

function disegna(cv, now) {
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
  const sx = vs < 1 ? (Math.random() - 0.5) * fx.scossa.forza * (1 - vs) : 0;
  const sh = vs < 1 ? (Math.random() - 0.5) * fx.scossa.forza * (1 - vs) : 0;
  cx.setTransform(dpr, 0, 0, dpr, dpr * sx, dpr * sh);
  cielo(cx, w, h, terra, now);
  campo(cx, w, h, terra);

  // dov'è il pallone
  let s = pt.s, t = 0;
  if (!s) s = P.nuova(0);
  if (pt.fase === 'gioco' || pt.fase === 'rivedi') t = Math.min(now - pt.start, P.caduta(s));
  else if (pt.fase === 'invio' || pt.fase === 'fine' || pt.fase === 'errore' || pt.fase === 'rivisto') t = P.caduta(s);
  const fermo = pt.fase === 'pronto' || pt.fase === 'attesa' || pt.fase === 'conto' || !pt.s;
  const p = fermo ? { x: P.L / 2, y: P.PARTENZA + Math.sin(now / 420) * 1.5 } : P.posizione(s, t);
  const y = Math.max(p.y, 0);
  const n = pt.s && !fermo ? pt.s.n : 0;

  // l'ombra sul campo: più piccola e chiara quando il pallone è alto
  const alto = Math.min(1, y / P.A);
  cx.fillStyle = `rgba(40,20,10,${0.32 - alto * 0.22})`;
  cx.beginPath(); cx.ellipse(p.x * k, terra + 5, P.RAGGIO * k * (1.15 - alto * 0.6), 3.5, 0, 0, Math.PI * 2); cx.fill();

  // la scia quando va veloce
  fx.scia.push({ x: p.x * k, y: sy(y) }); if (fx.scia.length > 7) fx.scia.shift();
  if (n >= 10 && !fermo) {
    fx.scia.forEach((q, i) => { cx.globalAlpha = (i / fx.scia.length) * 0.22; cx.fillStyle = n >= 30 ? ROSSO : ORO; cx.beginPath(); cx.arc(q.x, q.y, P.RAGGIO * k * (0.5 + i / 14), 0, Math.PI * 2); cx.fill(); });
    cx.globalAlpha = 1;
  }

  const vsch = (now - fx.schiaccia) / 120;
  pallone(cx, p.x * k, sy(y), P.RAGGIO * k, (p.x / P.RAGGIO) * 0.9 + n * 0.7 + (fermo ? 0 : t / 260), vsch < 1 ? 1 - vsch : 0);

  // i cerchi dei tocchi
  for (let i = anelli.length - 1; i >= 0; i--) {
    const a = anelli[i]; const v = (now - a.at) / 320;
    if (v >= 1) { anelli.splice(i, 1); continue; }
    cx.globalAlpha = 1 - v; cx.lineWidth = 3; cx.strokeStyle = a.preso ? ORO : 'rgba(255,255,255,.6)';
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
  cx.shadowColor = 'rgba(0,0,0,.5)'; cx.shadowBlur = 12;
  if (pt.fase === 'conto') {
    const resta = Math.ceil((CONTO_MS - (now - pt.contoDa)) / (CONTO_MS / 3));
    cx.fillStyle = ORO; cx.font = `600 ${Math.round(w * 0.42)}px Teko, 'Bebas Neue', sans-serif`;
    cx.fillText(String(Math.max(1, resta)), w / 2, h * 0.42);
  } else if (pt.s && pt.fase !== 'pronto' && pt.fase !== 'attesa') {
    const liv = Math.floor(n / 5) + 1;
    cx.fillStyle = n >= 50 ? ROSSO : n >= 20 ? ORO : '#fff';
    cx.font = `600 ${Math.round(w * 0.24)}px Teko, 'Bebas Neue', sans-serif`;
    cx.fillText(String(n), w / 2, w * 0.3);
    if (n >= 5) { cx.font = `600 ${Math.round(w * 0.06)}px Teko, sans-serif`; cx.fillStyle = 'rgba(255,255,255,.8)'; cx.fillText(`LIVELLO ${liv}`, w / 2, w * 0.37); }
  }
  // le scritte che salgono (livello, traguardi, record)
  for (let i = fx.scritte.length - 1; i >= 0; i--) {
    const q = fx.scritte[i]; const v = (now - q.at) / 1100;
    if (v >= 1) { fx.scritte.splice(i, 1); continue; }
    cx.globalAlpha = v < 0.7 ? 1 : (1 - v) / 0.3; cx.fillStyle = q.c;
    cx.font = `600 ${Math.round(w * (q.grande ? 0.16 : 0.09) * (1 + Math.min(v, 0.15)))}px Teko, sans-serif`;
    cx.fillText(q.testo, w / 2, h * 0.5 - v * h * 0.12);
  }
  cx.globalAlpha = 1; cx.shadowBlur = 0;
}

/* ---------------------------------------------------------------- suoni */

let audio = null;
let muto = (() => { try { return localStorage.getItem('fcs:palleggi:muto') === '1'; } catch { return false; } })();
function nota(f, da, dura, tipo = 'triangle', vol = 0.25) {
  const o = audio.createOscillator(), g = audio.createGain();
  o.type = tipo; o.frequency.setValueAtTime(f, da);
  g.gain.setValueAtTime(vol, da); g.gain.exponentialRampToValueAtTime(0.001, da + dura);
  o.connect(g).connect(audio.destination); o.start(da); o.stop(da + dura + 0.02);
  return o;
}
function suono(tipo, n = 0) {
  if (muto) return;
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const t = audio.currentTime;
    if (tipo === 'toc') { const o = nota(300 + Math.min(n, 60) * 7, t, 0.12, 'triangle', 0.35); o.frequency.exponentialRampToValueAtTime(130, t + 0.1); }
    else if (tipo === 'livello') [523, 659, 784].forEach((f, i) => nota(f, t + i * 0.07, 0.14, 'square', 0.08));
    else if (tipo === 'record') [523, 659, 784, 1047, 1319].forEach((f, i) => nota(f, t + i * 0.08, 0.2, 'square', 0.09));
    else if (tipo === 'fischio') { for (const d of [0, 0.22]) { const o = nota(2600, t + d, 0.16, 'square', 0.06); o.frequency.setValueAtTime(2900, t + d + 0.05); } }
  } catch { /* niente audio: si gioca lo stesso */ }
}

/** Tito cambia posa senza rifare la pagina. */
function posa(nome, salta = false) {
  const img = document.querySelector('.pl-tito');
  if (!img) return;
  const src = `./media/tito/palleggi/${nome}.webp`;
  if (!img.src.endsWith(src.slice(1))) img.src = src;
  if (salta) { img.classList.remove('salta'); void img.offsetWidth; img.classList.add('salta'); }
}

/* ---------------------------------------------------------------- partita */

function avviaCiclo(ctx) {
  if (ciclo) return;
  const passo = () => {
    ciclo = 0;
    const cv = document.getElementById('pl-campo');
    if (!cv) return;                                   // si è cambiata pagina
    const now = performance.now();
    if (pt.fase === 'conto' && now - pt.contoDa >= CONTO_MS) { pt.fase = 'gioco'; pt.start = pt.contoDa + CONTO_MS; ctx.render(); }
    if (pt.fase === 'rivedi') {
      while (pt.prossimo < pt.tocchi.length && now - pt.start >= pt.tocchi[pt.prossimo][0]) {
        const [t, dx, dy] = pt.tocchi[pt.prossimo++];
        const dopo = P.tocca(pt.s, t, dx, dy);
        if (dopo) { pt.s = dopo; anelli.push({ x: dx / 10, y: dy / 10, at: now, preso: true }); fx.schiaccia = now; posa(dopo.y0 > 75 ? 'testa' : 'ginocchio', true); }
      }
    }
    if ((pt.fase === 'gioco' || pt.fase === 'rivedi') && now - pt.start >= P.caduta(pt.s)) {
      if (pt.fase === 'gioco') finePartita(ctx); else { pt.fase = 'rivisto'; ctx.render(); }
    }
    disegna(cv, now);
    const vivo = ['attesa', 'conto', 'gioco', 'rivedi'].includes(pt.fase) || anelli.length || fx.particelle.length || fx.scritte.length || performance.now() - fx.scossa.at < 400;
    // da fermo basta qualche fotogramma al secondo per la neve
    ciclo = vivo ? requestAnimationFrame(passo) : setTimeout(() => { ciclo = requestAnimationFrame(passo); }, 120);
  };
  ciclo = requestAnimationFrame(passo);
}

async function via(ctx) {
  if (!['pronto', 'fine', 'errore', 'rivisto'].includes(pt.fase)) return;
  pt = { fase: 'attesa' }; ctx.render();
  try {
    const v = await remote.palleggiVia();
    if (!v) throw new Error('Il via non è arrivato, riprova');
    pt = { fase: 'conto', id: v.id, s: P.nuova(Number(v.seme)), tocchi: [], contoDa: performance.now(), prima: mio()?.record || 0 };
    suono('livello');
  } catch (e) {
    pt = { fase: 'pronto' }; ctx.toast(e.message);
  }
  ctx.render();
  // il campo tutto sullo schermo prima del via
  if (pt.fase === 'conto') document.getElementById('pl-gioco')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

function tocco(e, ctx) {
  if (pt.fase !== 'gioco') return;
  e.preventDefault();
  const cv = e.currentTarget; const r = cv.getBoundingClientRect();
  const k = r.width / P.L;
  const now = performance.now();
  const t = Math.round(now - pt.start);
  const dx = Math.round(((e.clientX - r.left) / k) * 10);
  const dy = Math.round((P.A - (e.clientY - r.top) / k) * 10);
  const dopo = P.tocca(pt.s, t, dx, dy);
  anelli.push({ x: dx / 10, y: dy / 10, at: now, preso: !!dopo });
  if (dopo) { pt.s = dopo; pt.tocchi.push([t, dx, dy]); festeggia(dopo, now); }
  avviaCiclo(ctx);
}

/** Gli effetti di un palleggio: neve, schiacciata, suono, traguardi, la posa di Tito. */
function festeggia(s, now) {
  const n = s.n;
  fx.schiaccia = now;
  for (let i = 0; i < 9; i++) fx.particelle.push({ x: s.x0, y: s.y0 - P.RAGGIO * 0.6, vx: (Math.random() - 0.5) * 70, vy: Math.random() * 40 - 10, r: 1.5 + Math.random() * 2.2, c: i % 3 ? '#fff' : ORO, at: now });
  suono('toc', n);
  try { navigator.vibrate?.(12); } catch { /* niente vibrazione */ }
  posa(s.y0 > 75 ? 'testa' : 'ginocchio', true);
  if (pt.prima > 0 && n === pt.prima + 1) { fx.scritte.push({ testo: 'RECORD!', c: ORO, grande: true, at: now }); fx.scossa = { at: now, forza: 8 }; suono('record'); }
  else if (n % 50 === 0 || n === 25) { fx.scritte.push({ testo: `${n}!`, c: ROSSO, grande: true, at: now }); fx.scossa = { at: now, forza: 10 }; suono('record'); }
  else if (n % 5 === 0) { fx.scritte.push({ testo: `LIVELLO ${n / 5 + 1}`, c: '#fff', at: now }); suono('livello'); }
}

async function finePartita(ctx) {
  suono('fischio');
  fx.scossa = { at: performance.now(), forza: 6 };
  pt.fase = 'invio'; ctx.render();
  await invia(ctx);
}

async function invia(ctx) {
  try {
    const esito = await remote.palleggiFine(pt.id, pt.tocchi);
    pt.fase = 'fine'; pt.esito = esito;
    await carica(ctx, true);
  } catch (e) {
    pt.fase = 'errore'; pt.errore = e.message;
  }
  ctx.render();
}

async function rivedi(ctx, id, nome) {
  if (['attesa', 'conto', 'gioco', 'invio'].includes(pt.fase)) return;
  try {
    const r = await remote.palleggiTocchi(id);
    if (!r?.tocchi) throw new Error('Tocchi non trovati');
    pt = { fase: 'rivedi', s: P.nuova(Number(r.seme)), tocchi: r.tocchi, prossimo: 0, start: performance.now() + 600, chi: nome, quanti: r.palleggi };
    ctx.render();
    document.getElementById('pl-gioco')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  } catch (e) { ctx.toast(e.message); }
}

/* ---------------------------------------------------------------- card */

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
  cx.fillStyle = '#fff'; cx.font = '600 90px Teko, "Bebas Neue", sans-serif'; cx.fillText(record === 1 ? 'PALLEGGIO' : 'PALLEGGI', W / 2, 1150);
  if (nome) { cx.fillStyle = '#D9D5C8'; cx.font = '600 44px Montserrat, sans-serif'; cx.fillText(nome.length > 28 ? `${nome.slice(0, 27)}…` : nome, W / 2, 1230); }
  cx.fillStyle = CARTA; cx.fillRect(0, H - 120, W, 120); cx.fillStyle = ROSSO; cx.fillRect(0, H - 132, W, 12);
  // Tito coi piedi sulla fascia chiara: la sua ombra cade lì
  if (tito) { const h = 560, w = h * (tito.naturalWidth / tito.naturalHeight); cx.drawImage(tito, W - w - 30, H - h - 30, w, h); }
  cx.fillStyle = NOTTE; cx.font = '600 40px Montserrat, sans-serif'; cx.textAlign = 'left'; cx.fillText('Riesci a battermi?', 60, H - 46);
  return new Promise((ok) => cv.toBlob(ok, 'image/png'));
}

async function condividi(ctx) {
  const r = mio();
  if (!r) return;
  const nome = `palleggi-con-tito-${r.record}.png`;
  try {
    const blob = await cardRecord(r.record, r.nome);
    const file = typeof File === 'function' ? new File([blob], nome, { type: 'image/png' }) : null;
    if (file && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); } catch (e) { if (e?.name !== 'AbortError') ctx.toast('Condivisione non riuscita'); }
      return;
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  } catch { ctx.toast('Non sono riuscito a preparare l\'immagine'); }
}

/* ---------------------------------------------------------------- pagina */

function sovrapposto() {
  const r = mio();
  const tasto = (t) => (chiusa() ? '<p class="pl-nota">La sfida è chiusa.</p>' : `<button class="pl-via" type="button" data-via>${t}</button>`);
  switch (pt.fase) {
    case 'pronto': return `<div class="pl-sopra"><b>Tieni il pallone in aria</b><span>Toccalo per rimandarlo su. Se lo prendi di lato va di traverso.</span>${r ? `<span class="pl-rec">Il tuo record: ${r.record}</span>` : ''}${tasto('Gioca')}</div>`;
    case 'attesa': return '<div class="pl-sopra"><span>Si parte…</span></div>';
    case 'invio': return `<div class="pl-sopra"><b>${pt.s.n} ${pt.s.n === 1 ? 'palleggio' : 'palleggi'}</b><span>Controllo la partita…</span></div>`;
    case 'errore': return `<div class="pl-sopra"><b>${pt.s.n} ${pt.s.n === 1 ? 'palleggio' : 'palleggi'}</b><span>Non sono riuscito a mandarla: ${esc(pt.errore || '')}</span><button class="pl-via" type="button" data-reinvia>Riprova a mandarla</button></div>`;
    case 'fine': {
      const e = pt.esito || {};
      if (e.stato !== 'valida') return `<div class="pl-sopra"><b>Partita non valida</b><span>${esc(e.motivo || '')}</span>${tasto('Rigioca')}</div>`;
      const nuovo = e.palleggi > (pt.prima || 0) && e.palleggi > 0;
      return `<div class="pl-sopra${nuovo ? ' festa' : ''}"><small>${nuovo ? 'Nuovo record!' : `Record: ${r?.record ?? 0}`}</small><b>${e.palleggi} ${e.palleggi === 1 ? 'palleggio' : 'palleggi'}</b>
        ${tasto('Rigioca')}${r ? '<button class="pl-cond" type="button" data-condividi>Condividi il record</button>' : ''}</div>`;
    }
    case 'rivisto': return `<div class="pl-sopra"><b>${esc(pt.chi || '')}: ${pt.s.n}</b><span>Rivista dai tocchi salvati (record in classifica: ${pt.quanti ?? '–'}).</span><button class="pl-via" type="button" data-chiudi-rivedi>Chiudi</button></div>`;
    default: return '';
  }
}

function classifica() {
  if (!st.caricato || st.errore) return '';
  const righe = st.classifica;
  const fine = chiusa();
  if (!righe.length) return `${sec('Classifica', 'dal vivo')}<div class="a-card nt-card"><p class="small muted" style="margin:0">Ancora nessun record: il primo è tuo.</p></div>`;
  const io = righe.findIndex((r) => r.mio);
  const mostra = righe.slice(0, 20);
  if (io >= 20) mostra.push(righe[io]);
  return `${sec('Classifica', fine ? 'finale' : `dal vivo · ${righe.length} in gara`)}
    <div class="a-card nt-card nt-class">${mostra.map((r) => {
      const pos = righe.indexOf(r) + 1;
      return `<div class="nt-riga${r.mio ? ' mio' : ''}"><span class="nt-pos">${pos === 1 && fine ? '🎁' : `${pos}º`}</span><span class="nt-nome"><b>${esc(r.nome)}</b><small>${r.partite} ${r.partite === 1 ? 'partita valida' : 'partite valide'} · record del ${dateIt(r.fatto_at)} alle ${timeIt(r.fatto_at)}</small></span>${r.partita ? `<button class="pl-rivedi" type="button" data-rivedi="${r.partita}" data-chi="${esc(r.nome)}">Rivedi</button>` : ''}<span class="nt-tot">${r.record}</span></div>`;
    }).join('')}</div>`;
}

function regole() {
  return `${sec('Come si gioca')}
    <div class="a-card nt-card nt-regole">
      <p><b>1.</b> Tocca il pallone per rimandarlo su. Se lo prendi di lato va di traverso e rimbalza sui bordi.</p>
      <p><b>2.</b> Ogni 5 palleggi il pallone va più veloce. Se tocca terra la partita è finita.</p>
      <p><b>3.</b> Partite illimitate dal 21 al 24 dicembre: conta il tuo record. A pari record vince chi l'ha fatto prima.</p>
      <p><b>4.</b> Ogni partita la controlla il server dai tocchi: niente trucchi. Premio: ${esc(PREMIO)}.</p>
      <p class="small muted">Gratis, basta un account. Si chiude il 24 dicembre alle 21.</p>
    </div>`;
}

export const futsalPalleggi = {
  title: 'Natale', appbar: 'futsal',
  sub: () => 'Le sfide di Natale',
  render() {
    const io = uid();
    if (st.per !== io) st = { per: null, caricato: false, errore: null, classifica: [] };
    // prima del 21/12 la sfida è una sorpresa: niente nome, niente gioco
    if (!palleggiScoperti()) {
      return `<main class="a-body fs natale palleggi"><section class="nt-testa"><i class="nt-neve" aria-hidden="true"></i>
        <small>Sfida 4 di 4</small><h1>Sfida a sorpresa</h1><p>Si scopre il 21 dicembre.</p><span class="nt-premio">In palio ${esc(PREMIO)}</span></section>
        <a class="a-btn sec" href="#/futsal/natale">Le sfide di Natale</a></main>`;
    }
    const gioco = io && st.caricato && !st.errore;
    const record = pt.s && pt.s.n > (pt.prima || 0) && pt.s.n > 0;
    const tito = { gioco: 'ginocchio', rivedi: 'ginocchio', invio: record ? 'esulta' : 'deluso', errore: 'deluso', rivisto: 'esulta',
      fine: pt.esito?.stato === 'valida' && record ? 'esulta' : 'deluso' }[pt.fase] || 'pronto';
    return `<main class="a-body fs natale palleggi">
      <section class="nt-testa"><i class="nt-neve" aria-hidden="true"></i>
        <small>Sfida 4 di 4 · Minigioco</small>
        <h1>Palleggi con Tito</h1>
        <p>Tieni il pallone in aria più a lungo che puoi. Conta il record dal 21 al 24 dicembre.</p>
        <span class="nt-premio">In palio ${esc(PREMIO)}</span>
      </section>
      ${!io ? '<div class="a-card nt-card"><p style="margin:0 0 10px">Per giocare serve un account, gratis.</p><a class="a-btn" href="#/login">Entra</a></div>' : ''}
      ${io && st.errore ? `<div class="a-card nt-card"><p class="small" style="margin:0">Non riesco a caricare la sfida: ${esc(st.errore)}</p><button class="a-btn sec" type="button" data-riprova style="margin-top:10px">Riprova</button></div>` : ''}
      ${io && !st.caricato ? '<div class="a-card nt-card"><p class="small muted" style="margin:0">Carico la sfida…</p></div>' : ''}
      ${gioco ? `<div class="pl-gioco" id="pl-gioco">
        <canvas id="pl-campo" class="pl-campo" aria-label="Il campo: tocca il pallone"></canvas>
        <img class="pl-tito" src="./media/tito/palleggi/${tito}.webp" alt="" width="132" height="152" decoding="async">
        <button class="pl-audio" type="button" data-audio aria-label="${muto ? 'Accendi i suoni' : 'Spegni i suoni'}">${muto ? '🔇' : '🔊'}</button>
        ${sovrapposto()}
      </div>` : ''}
      ${classifica()}
      ${regole()}
      <a class="nt-torna" href="#/futsal/natale">${pacco('nt-torna-pacco')}<span>Tutte le sfide di Natale</span></a>
    </main>`;
  },
  mount(root, ctx) {
    carica(ctx);
    root.querySelector('[data-riprova]')?.addEventListener('click', () => carica(ctx, true));
    const cv = root.querySelector('#pl-campo');
    if (cv) {
      cv.addEventListener('pointerdown', (e) => tocco(e, ctx));
      cv.addEventListener('touchstart', (e) => { if (pt.fase === 'gioco') e.preventDefault(); }, { passive: false });
      avviaCiclo(ctx);
    }
    root.querySelector('[data-via]')?.addEventListener('click', () => via(ctx));
    root.querySelector('[data-reinvia]')?.addEventListener('click', () => { pt.fase = 'invio'; ctx.render(); invia(ctx); });
    root.querySelector('[data-condividi]')?.addEventListener('click', () => condividi(ctx));
    root.querySelector('[data-audio]')?.addEventListener('click', (e) => {
      muto = !muto;
      try { localStorage.setItem('fcs:palleggi:muto', muto ? '1' : '0'); } catch { /* niente storage */ }
      e.currentTarget.textContent = muto ? '🔇' : '🔊';
      e.currentTarget.setAttribute('aria-label', muto ? 'Accendi i suoni' : 'Spegni i suoni');
    });
    root.querySelector('[data-chiudi-rivedi]')?.addEventListener('click', () => { pt = { fase: 'pronto' }; ctx.render(); });
    root.querySelectorAll('[data-rivedi]').forEach((b) => b.addEventListener('click', () => rivedi(ctx, Number(b.dataset.rivedi), b.dataset.chi)));
    // la classifica dal vivo: ogni 30 secondi, finché si resta sulla pagina e non si gioca
    clearInterval(aggiorna);
    aggiorna = setInterval(() => {
      if (!document.querySelector('.palleggi')) { clearInterval(aggiorna); return; }
      if (['pronto', 'fine', 'rivisto'].includes(pt.fase)) carica(ctx, true);
    }, 30000);
  },
};

/** Per le prove: si riparte da zero. */
export function azzera() { st = { per: null, caricato: false, errore: null, classifica: [] }; pt = { fase: 'pronto' }; caricando = false; anelli.length = 0; fx.particelle.length = 0; fx.scritte.length = 0; }
/** Per le prove: la partita come la vede il gioco. */
export const statoPartita = () => pt;
