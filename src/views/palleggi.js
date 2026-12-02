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

const NOTTE = '#111111', CARTA = '#F2F0E9', ROSSO = '#FF4B2B', ORO = '#E8B931';

function pallone(cx, x, y, r, giro) {
  cx.save();
  cx.translate(x, y); cx.rotate(giro);
  cx.beginPath(); cx.arc(0, 0, r, 0, Math.PI * 2); cx.fillStyle = '#fff'; cx.fill();
  cx.clip();
  // un pentagono al centro e cinque mezzi intorno, come un pallone da futsal
  const penta = (cxr, cyr, rr, rot) => {
    cx.beginPath();
    for (let i = 0; i < 5; i++) { const a = rot + (i * 2 * Math.PI) / 5 - Math.PI / 2; cx[i ? 'lineTo' : 'moveTo'](cxr + rr * Math.cos(a), cyr + rr * Math.sin(a)); }
    cx.closePath(); cx.fill();
  };
  cx.fillStyle = '#111';
  penta(0, 0, r * 0.34, 0);
  for (let i = 0; i < 5; i++) { const a = (i * 2 * Math.PI) / 5 - Math.PI / 2; penta(Math.cos(a) * r * 1.02, Math.sin(a) * r * 1.02, r * 0.3, Math.PI / 5); }
  cx.restore();
  cx.beginPath(); cx.arc(x, y, r, 0, Math.PI * 2); cx.lineWidth = Math.max(1.5, r * 0.09); cx.strokeStyle = '#111'; cx.stroke();
}

function disegna(cv, now) {
  const cx = cv.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = cv.clientWidth, h = cv.clientHeight;
  if (!w || !h) return;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const k = w / P.L;
  const sy = (y) => (P.A - y) * k;

  // la notte, la neve che scende, il pavimento
  cx.fillStyle = NOTTE; cx.fillRect(0, 0, w, h);
  cx.fillStyle = '#fff';
  for (let i = 0; i < 38; i++) {
    const x = ((i * 37.7) % 100) / 100 * w + Math.sin(now / 1400 + i) * 6;
    const y = ((i * 53.3 + now / (28 + (i % 5) * 9)) % (h + 20)) - 10;
    cx.globalAlpha = 0.18 + (i % 4) * 0.08; cx.beginPath(); cx.arc(x, y, 1 + (i % 3) * 0.7, 0, Math.PI * 2); cx.fill();
  }
  cx.globalAlpha = 1;
  cx.fillStyle = CARTA; cx.fillRect(0, h - 5, w, 5);
  cx.fillStyle = ROSSO; cx.fillRect(0, h - 8, w, 3);

  // dov'è il pallone
  let s = pt.s, t = 0;
  if (!s) s = P.nuova(0);
  if (pt.fase === 'gioco' || pt.fase === 'rivedi') t = Math.min(now - pt.start, P.caduta(s));
  else if (pt.fase === 'invio' || pt.fase === 'fine' || pt.fase === 'errore') t = P.caduta(s);
  const p = pt.fase === 'pronto' || pt.fase === 'attesa' || pt.fase === 'conto' || !pt.s ? { x: P.L / 2, y: P.PARTENZA } : P.posizione(s, t);
  const y = Math.max(p.y, 0);

  // l'ombra sul pavimento: più piccola quando il pallone è alto
  const alto = Math.min(1, y / P.A);
  cx.fillStyle = 'rgba(255,255,255,.16)';
  cx.beginPath(); cx.ellipse(p.x * k, h - 8, P.RAGGIO * k * (1.1 - alto * 0.6), 3, 0, 0, Math.PI * 2); cx.fill();

  pallone(cx, p.x * k, sy(y), P.RAGGIO * k, (p.x / P.RAGGIO) * 0.9 + (pt.s ? pt.s.n : 0) * 0.7);

  // i cerchi dei tocchi
  for (let i = anelli.length - 1; i >= 0; i--) {
    const a = anelli[i]; const v = (now - a.at) / 320;
    if (v >= 1) { anelli.splice(i, 1); continue; }
    cx.globalAlpha = 1 - v; cx.lineWidth = 3; cx.strokeStyle = a.preso ? ORO : 'rgba(255,255,255,.6)';
    cx.beginPath(); cx.arc(a.x * k, sy(a.y), (a.preso ? P.RAGGIO * 1.2 : P.RAGGIO * 0.7) * k * (1 + v * 0.8), 0, Math.PI * 2); cx.stroke();
  }
  cx.globalAlpha = 1;

  // il numero grande, o il conto alla rovescia
  cx.textAlign = 'center'; cx.textBaseline = 'alphabetic';
  if (pt.fase === 'conto') {
    const resta = Math.ceil((CONTO_MS - (now - pt.contoDa)) / (CONTO_MS / 3));
    cx.fillStyle = ORO; cx.font = `600 ${Math.round(w * 0.42)}px Teko, 'Bebas Neue', sans-serif`;
    cx.fillText(String(Math.max(1, resta)), w / 2, h * 0.42);
  } else if (pt.s && pt.fase !== 'pronto') {
    cx.fillStyle = 'rgba(255,255,255,.92)'; cx.font = `600 ${Math.round(w * 0.24)}px Teko, 'Bebas Neue', sans-serif`;
    cx.fillText(String(pt.s.n), w / 2, w * 0.25);
  }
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
        if (dopo) { pt.s = dopo; anelli.push({ x: dx / 10, y: dy / 10, at: now, preso: true }); }
      }
    }
    if ((pt.fase === 'gioco' || pt.fase === 'rivedi') && now - pt.start >= P.caduta(pt.s)) {
      if (pt.fase === 'gioco') finePartita(ctx); else { pt.fase = 'rivisto'; ctx.render(); }
    }
    disegna(cv, now);
    const vivo = ['attesa', 'conto', 'gioco', 'rivedi'].includes(pt.fase) || anelli.length;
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
    pt = { fase: 'conto', id: v.id, s: P.nuova(Number(v.seme)), tocchi: [], contoDa: performance.now() };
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
  if (dopo) { pt.s = dopo; pt.tocchi.push([t, dx, dy]); }
  avviaCiclo(ctx);
}

async function finePartita(ctx) {
  const record = mio()?.record || 0;
  pt.fase = 'invio'; pt.prima = record; ctx.render();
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
  const [corona, tito] = await Promise.all([immagine('media/email/corona.png'), immagine('media/tito/saluta.webp')]);
  cx.fillStyle = NOTTE; cx.fillRect(0, 0, W, H);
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
  if (tito) { const h = 500, w = h * (tito.naturalWidth / tito.naturalHeight); cx.drawImage(tito, (W - w) / 2, H - h - 140, w, h); }
  cx.fillStyle = CARTA; cx.fillRect(0, H - 120, W, 120); cx.fillStyle = ROSSO; cx.fillRect(0, H - 132, W, 12);
  cx.fillStyle = NOTTE; cx.font = '600 40px Montserrat, sans-serif'; cx.fillText('Riesci a battermi?', W / 2, H - 46);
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
    const tito = pt.fase === 'fine' && pt.esito?.stato === 'valida' && pt.esito.palleggi <= (pt.prima || 0) ? 'braccia' : 'saluta';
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
        <img class="pl-tito" src="./media/tito/${tito}.webp" alt="" width="110" height="152" decoding="async">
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
export function azzera() { st = { per: null, caricato: false, errore: null, classifica: [] }; pt = { fase: 'pronto' }; caricando = false; anelli.length = 0; }
/** Per le prove: la partita come la vede il gioco. */
export const statoPartita = () => pt;
