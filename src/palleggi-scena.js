/**
 * PALLEGGI CON TITO: la vita sullo sfondo (Alex, 02/12/2026 sera: «una renna
 * con la slitta di Babbo Natale che passa ogni tanto, la luna, e ogni tanto
 * qualcosa di divertente che succede sullo sfondo»).
 *
 *  - la luna sta nel cielo dietro al Titano (luna(), dentro il fondo che si
 *    disegna una volta sola);
 *  - la slitta di Babbo Natale con le renne attraversa il cielo all'altezza
 *    delle lucine ogni 20-35 secondi, lasciando polvere d'oro;
 *  - ogni 10-18 secondi una scenetta a caso: l'UFO che si porta via l'albero
 *    di Natale, il pupazzo di neve che spunta da dietro il campo e saluta, il
 *    pinguino col cappello che scivola sul parquet, una stella cadente.
 *
 * È solo grafica: il motore (src/palleggi.js) non la vede e il caso qui è
 * Math.random. Sta dietro al pallone e ai regali, quindi non copre mai il
 * gioco. Con «riduci movimento» del telefono resta solo la luna.
 * Le immagini sono in media/natale/palleggi/ (generate con Figma il 02/12).
 */

const IMMAGINI = ['slitta', 'ufo', 'pupazzo', 'pinguino'];
const img = {};
function immagine(nome) {
  if (!img[nome] && typeof Image === 'function') { img[nome] = new Image(); img[nome].src = `./media/natale/palleggi/${nome}.webp`; }
  const i = img[nome];
  return i && i.complete && i.naturalWidth ? i : null;
}
/** Le immagini si caricano subito, così la prima comparsa non salta. */
export function caricaScena() { IMMAGINI.forEach(immagine); }

/** La luna piena, con l'alone: si disegna una volta nel fondo, dietro al Titano. */
export function luna(cx, w) {
  const x = w * 0.2, y = w * 0.74, r = w * 0.07;   // a sinistra, sopra le montagne: lontana dal punteggio
  const alone = cx.createRadialGradient(x, y, r * 0.8, x, y, r * 3.2);
  alone.addColorStop(0, 'rgba(255,246,210,.38)'); alone.addColorStop(1, 'rgba(255,246,210,0)');
  cx.fillStyle = alone; cx.beginPath(); cx.arc(x, y, r * 3.2, 0, Math.PI * 2); cx.fill();
  const g = cx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, '#FFFBEA'); g.addColorStop(1, '#F1E2B0');
  cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, r, 0, Math.PI * 2); cx.fill();
  cx.fillStyle = 'rgba(190,170,120,.35)';   // i crateri
  for (const [a, b, c] of [[-0.3, -0.2, 0.22], [0.32, 0.1, 0.16], [-0.05, 0.42, 0.13], [0.25, -0.45, 0.1]]) {
    cx.beginPath(); cx.arc(x + a * r, y + b * r, c * r, 0, Math.PI * 2); cx.fill();
  }
}

const quieto = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const tra = (a, b) => a + Math.random() * (b - a);

let slitta = null;        // { da }  quando è partita
let prossimaSlitta = 0;
let evento = null;        // { tipo, da, ... }
let prossimoEvento = 0;
const SLITTA_MS = 7500;
const DURATA = { ufo: 6500, pupazzo: 3800, pinguino: 4200, stella: 900 };

/** C'è qualcosa che si muove? (il ciclo dei fotogrammi va a piena velocità) */
export const scenaViva = (now) => !!(slitta && now - slitta.da < SLITTA_MS) || !!(evento && now - evento.da < DURATA[evento.tipo]);

/**
 * Un fotogramma della scena: dopo il fondo e le lucine, prima di linea,
 * regalo e pallone. terra: la y (in px) della riga rossa del campo.
 */
export function scena(cx, w, h, terra, now) {
  if (quieto()) return;
  if (!prossimaSlitta) { prossimaSlitta = now + 4000; prossimoEvento = now + 9000; }
  if (!slitta && now >= prossimaSlitta) slitta = { da: now };
  if (!evento && now >= prossimoEvento) {
    const tipo = ['ufo', 'pupazzo', 'pinguino', 'stella'][Math.floor(Math.random() * 4)];
    evento = { tipo, da: now, x: tra(0.15, 0.85), dir: Math.random() < 0.5 ? 1 : -1 };
  }
  if (evento) {
    const v = (now - evento.da) / DURATA[evento.tipo];
    if (v >= 1) { evento = null; prossimoEvento = now + tra(10000, 18000); }
    else ({ ufo, pupazzo, pinguino, stella })[evento.tipo](cx, w, h, terra, v, evento, now);
  }
  if (slitta) {
    const v = (now - slitta.da) / SLITTA_MS;
    if (v >= 1) { slitta = null; prossimaSlitta = now + tra(20000, 35000); }
    else disegnaSlitta(cx, w, h, v, now);
  }
}

/** Da destra a sinistra, ondeggiando sopra le lucine, con la scia d'oro. */
function disegnaSlitta(cx, w, h, v, now) {
  const i = immagine('slitta');
  if (!i) return;
  const lw = w * 0.4, lh = lw * (i.naturalHeight / i.naturalWidth);
  const x = w + 10 - v * (w + lw + 20 + w * 0.35);
  const y = h * 0.012 + Math.sin(v * Math.PI * 3) * h * 0.008;
  // la polvere d'oro dietro la slitta (a destra: va verso sinistra)
  for (let k = 0; k < 14; k++) {
    const d = k * w * 0.025;
    cx.globalAlpha = (1 - k / 14) * (0.55 + 0.45 * Math.sin(now / 90 + k * 1.9));
    cx.fillStyle = k % 2 ? '#FFE08A' : '#fff';
    cx.beginPath(); cx.arc(x + lw * 0.92 + d, y + lh * 0.62 + Math.sin(k * 1.3 + now / 200) * 4, 1.1 + (k % 3) * 0.6, 0, Math.PI * 2); cx.fill();
  }
  cx.globalAlpha = 1;
  cx.drawImage(i, x, y, lw, lh);
}

/** L'UFO arriva da un lato, si ferma sopra il Titano con l'albero nel raggio, e scappa in alto. */
function ufo(cx, w, h, terra, v, e) {
  const i = immagine('ufo');
  if (!i) return;
  const lw = w * 0.26, lh = lw * (i.naturalHeight / i.naturalWidth);
  const fermo = { x: w * 0.5 - lw / 2, y: terra - h * 0.42 };
  let x = fermo.x, y = fermo.y, a = 1;
  if (v < 0.3) { const f = 1 - v / 0.3; x += e.dir * f * f * (w * 0.75); y -= f * h * 0.08; }
  else if (v > 0.75) { const f = (v - 0.75) / 0.25; x -= e.dir * f * w * 0.3; y -= f * f * h * 0.6; a = 1 - f * 0.3; }
  y += Math.sin(v * 40) * 2;
  cx.globalAlpha = a; cx.drawImage(i, x, y, lw, lh); cx.globalAlpha = 1;
}

/** Il pupazzo di neve spunta da dietro il campo, saluta e torna giù. */
function pupazzo(cx, w, h, terra, v, e) {
  const i = immagine('pupazzo');
  if (!i) return;
  const lw = w * 0.24, lh = lw * (i.naturalHeight / i.naturalWidth);
  const su = v < 0.2 ? v / 0.2 : v > 0.8 ? (1 - v) / 0.2 : 1;
  const x = (e.dir > 0 ? w * 0.06 : w * 0.38);   // mai dove sta Tito, in basso a destra
  cx.save();
  cx.beginPath(); cx.rect(0, 0, w, terra - 1); cx.clip();
  cx.translate(x + lw / 2, terra + lh * 0.1 - su * lh * 0.85);
  cx.rotate(Math.sin(v * Math.PI * 8) * 0.06 * su);
  cx.drawImage(i, -lw / 2, 0, lw, lh);
  cx.restore();
}

/** Il pinguino col cappello scivola sul parquet da sinistra a destra. */
function pinguino(cx, w, h, terra, v) {
  const i = immagine('pinguino');
  if (!i) return;
  const lw = w * 0.24, lh = lw * (i.naturalHeight / i.naturalWidth);
  const x = -lw + v * (w + lw * 2);
  const y = terra + (h - terra) * 0.35 - lh / 2 + Math.abs(Math.sin(v * Math.PI * 6)) * -3;
  cx.drawImage(i, x, y, lw, lh);
}

/** Una stella cadente nel cielo, in diagonale. */
function stella(cx, w, h, terra, v, e) {
  const x0 = w * e.x, y0 = h * 0.12, lun = w * 0.5;
  const x = x0 + e.dir * v * lun, y = y0 + v * lun * 0.45;
  const g = cx.createLinearGradient(x, y, x - e.dir * w * 0.18, y - w * 0.08);
  g.addColorStop(0, `rgba(255,255,255,${1 - v})`); g.addColorStop(1, 'rgba(255,255,255,0)');
  cx.strokeStyle = g; cx.lineWidth = 2.2; cx.lineCap = 'round';
  cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x - e.dir * w * 0.18, y - w * 0.08); cx.stroke();
  cx.fillStyle = `rgba(255,255,255,${1 - v})`; cx.beginPath(); cx.arc(x, y, 2, 0, Math.PI * 2); cx.fill();
}

/** Per le prove: la prossima scena parte subito (tipo: 'slitta' o un evento). */
export function scenaSubito(tipo, now) {
  if (tipo === 'slitta') { slitta = { da: now }; return; }
  evento = { tipo, da: now, x: 0.3, dir: 1 };
}
