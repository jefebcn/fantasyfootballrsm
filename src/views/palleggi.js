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
 *
 * MONDI E CARTE (Alex, 03/12): ogni P.OGNI_MONDO palleggi cambia il
 * panorama e il gioco si ferma (fase «scelta»): escono 3 carte abilità e se
 * ne tocca una. La scelta va nei tocchi come [indice] e il server la rifà.
 * Durante la scelta il tempo della partita è fermo: pt.start si sposta in
 * avanti di quanto è durata la pausa.
 *
 * Dal tasto Gioca il campo va a tutto schermo (pt.pieno), senza testata né
 * menu, e ci resta anche a partita finita per rigiocare subito; «Torna alla
 * classifica» lo rimette nella pagina (Alex, 02/12 sera). Le vibrazioni
 * passano da src/nativo.js: nell'app iPhone vibra anche l'iPhone.
 */
import * as S from '../state.js';
import * as remote from '../backend.js';
import { esc, sec, dateIt, timeIt } from '../ui.js';
import { SFIDE, PALLEGGI, palleggiScoperti, pacco, ricordaPalleggi } from '../natale.js';
import * as P from '../palleggi.js';
import { vibra } from '../nativo.js';
import { caricaScena } from '../palleggi-scena.js';
import { fx, disegna, effettiVivi, azzeraEffetti, effettiTocco, effettoRegalo, effettoRecord, effettoScudo, effettoMondo, caricaMondi, MONDI, quale, suono, muto, cambiaMuto, musicaVia, musicaStop, cardRecord } from '../palleggi-grafica.js';

export { cardRecord };

const uid = () => S.currentUser()?.id || null;
const ora = () => S.now().getTime();
const chiusa = () => ora() >= Date.parse(PALLEGGI.chiude);
const PREMIO = SFIDE[3].premio;
const CONTO_MS = 2400;
/** Tutto schermo: la pagina sotto non scorre. */
const bloccaPagina = (si) => document.documentElement.classList.toggle('pl-pieno', si);

let st = { per: null, caricato: false, errore: null, classifica: [] };
let caricando = false;
/**
 * La partita in corso (o l'ultima), fuori dal render: il ciclo dei fotogrammi
 * la legge e disegna sul canvas, senza rifare la pagina.
 * fase: pronto | attesa | conto | gioco | scelta | invio | fine | errore | rivedi
 */
let pt = { fase: 'pronto' };
let ciclo = 0, sveglia = 0;   // il fotogramma che aspetta, e da fermo il controllo che lo richiede
let aggiorna = 0;

const mio = () => st.classifica.find((r) => r.mio) || null;
const puntiTesto = (n) => `${n} ${n === 1 ? 'punto' : 'punti'}`;
const dettaglio = (v) => (v ? `${v.n} ${v.n === 1 ? 'palleggio' : 'palleggi'} · ${v.regali} ${v.regali === 1 ? 'regalo' : 'regali'}` : '');

async function carica(ctx, forza = false) {
  const io = uid();
  if (!io || caricando || (!forza && st.caricato && st.per === io)) return;
  caricando = true;
  try {
    st = { per: io, caricato: true, errore: null, classifica: await remote.palleggiClassifica() };
    ricordaPalleggi(io, st.classifica);
  } catch (e) {
    st = { ...st, per: io, caricato: true, errore: e.message };
  }
  caricando = false;
  if (!['conto', 'gioco', 'rivedi'].includes(pt.fase)) ctx.render();
}

/* ---------------------------------------------------------------- partita */

/** Tito cambia posa senza rifare la pagina (salta: il saltello del palleggio). */
function posa(nome, salta = false) {
  const img = document.querySelector('.pl-tito');
  if (!img) return;
  const src = `./media/tito/palleggi/${nome}.webp`;
  if (!img.src.endsWith(src.slice(1))) img.src = src;
  // il saltello con le Web Animations: nessun ricalcolo della pagina a ogni tocco
  if (salta && img.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    img.animate([{ transform: 'translateY(0) scale(1,1)' }, { transform: 'translateY(-7%) scale(.97,1.04)', offset: 0.35 }, { transform: 'translateY(0) scale(1,1)' }], { duration: 280, easing: 'ease-out' });
  }
}
/** Le pose di Tito si caricano subito, così il cambio durante il gioco è istantaneo. */
let posePronte = false;
function caricaPose() {
  if (posePronte) return; posePronte = true;
  caricaScena(); caricaMondi(0);
  for (const n of ['pronto', 'ginocchio', 'testa', 'esulta', 'deluso']) { const i = new Image(); i.src = `./media/tito/palleggi/${n}.webp`; }
}

/**
 * Da fermo il campo non si ridisegna: un fotogramma sul canvas nuovo e poi solo
 * un controllo ogni mezzo secondo (prima, 8 fotogrammi al secondo di panorama e
 * neve rendevano lenta tutta la pagina sui telefoni).
 */
let ultimoCampo = null;
function avviaCiclo(ctx) {
  if (sveglia) { clearTimeout(sveglia); sveglia = 0; }   // da fermo si riparte subito
  if (ciclo) return;
  const passo = () => {
    ciclo = 0;
    const cv = document.getElementById('pl-campo');
    if (!cv) { musicaStop(0.3); pt.pieno = false; bloccaPagina(false); return; }   // si è cambiata pagina
    const now = performance.now();
    // il via: niente render (rifarebbe il campo proprio al primo fotogramma), solo Tito cambia posa
    if (pt.fase === 'conto' && now - pt.contoDa >= CONTO_MS) { pt.fase = 'gioco'; pt.start = pt.contoDa + CONTO_MS; posa('ginocchio'); }
    if (pt.fase === 'rivedi') {
      while (pt.prossimo < pt.tocchi.length && (pt.tocchi[pt.prossimo].length === 1 || now - pt.start >= pt.tocchi[pt.prossimo][0])) {
        if (pt.tocchi[pt.prossimo].length === 1) {   // la carta scelta: nel rivedi niente pausa
          const i = pt.tocchi[pt.prossimo++][0];
          const carta = P.ABILITA.find((a) => a.id === pt.s.carte?.[i]);
          const dopo = P.scegli(pt.s, i);
          if (dopo) { pt.s = dopo; pt.v = dopo; effettoMondo(dopo, carta, now); }
          continue;
        }
        const [t, dx, dy] = pt.tocchi[pt.prossimo++];
        const dopo = P.tocca(pt.s, t, dx, dy);
        if (dopo) { pt.s = dopo; pt.v = dopo; fx.anelli.push({ x: dx / 10, y: dy / 10, at: now, preso: true }); effettiTocco(dopo, now, false); posa(dopo.y0 > 75 ? 'testa' : 'ginocchio', true); }
      }
    }
    if (pt.fase === 'gioco' || pt.fase === 'rivedi') {
      pt.ultimo = now;
      guarda(now, now - pt.start);
      if (now - pt.start >= P.caduta(pt.v)) {   // pt.v: dopo gli scudi di neve usati
        if (pt.fase === 'gioco') finePartita(ctx); else { pt.fase = 'rivisto'; ctx.render(); }
      }
    }
    const vivo = ['attesa', 'conto', 'gioco', 'scelta', 'rivedi'].includes(pt.fase) || effettiVivi(now);
    if (pt.fase !== 'pronto' && (vivo || cv !== ultimoCampo)) { disegna(cv, now, pt, CONTO_MS); ultimoCampo = cv; }
    if (vivo) ciclo = requestAnimationFrame(passo);
    else sveglia = setTimeout(() => { sveglia = 0; if (!ciclo) ciclo = requestAnimationFrame(passo); }, 500);
  };
  ciclo = requestAnimationFrame(passo);
}

async function via(ctx) {
  if (!['pronto', 'fine', 'errore', 'rivisto'].includes(pt.fase)) return;
  pt = { fase: 'attesa', pieno: true };
  caricaPose();   // panorami, scenette e pose: solo adesso, non sulla schermata prima del via
  musicaVia();   // subito, dentro il tocco sul tasto: dopo l'attesa il telefono non la farebbe partire
  ctx.render();
  try {
    const v = await remote.palleggiVia();
    if (!v) throw new Error('Il via non è arrivato, riprova');
    const s = P.nuova(Number(v.seme));
    pt = { fase: 'conto', pieno: true, id: v.id, s, v: s, regaliVisti: 0, salvatiVisti: 0, tocchi: [], contoDa: performance.now(), prima: mio()?.record || 0, recordDetto: false };
    suono('livello');
  } catch (e) {
    pt = { fase: 'pronto' }; musicaStop(0.3); ctx.toast(e.message);
  }
  ctx.render();
  // sotto il tutto schermo la pagina si mette sul campo: a partita finita lo si ritrova lì
  if (pt.fase === 'conto') document.getElementById('pl-gioco')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

function tocco(e, ctx) {
  if (pt.fase !== 'gioco') return;
  e.preventDefault();
  const cv = e.currentTarget; const r = cv.getBoundingClientRect();
  const k = r.width / P.L;
  // l'ora del tocco è quella del dito, ma mai prima dell'ultimo fotogramma
  // disegnato: i regali che si sono visti prendere restano presi anche per il server
  const adesso = performance.now();
  const dito = e.timeStamp > 0 && Math.abs(adesso - e.timeStamp) < 500 ? e.timeStamp : adesso;
  const t = Math.ceil(Math.max(dito, pt.ultimo || 0) - pt.start);
  const dx = Math.round(((e.clientX - r.left) / k) * 10);
  const dy = Math.round((P.A - (e.clientY - r.top) / k) * 10);
  const dopo = P.tocca(pt.s, t, dx, dy);
  fx.anelli.push({ x: dx / 10, y: dy / 10, at: adesso, preso: !!dopo });
  if (dopo) {
    pt.s = dopo; pt.tocchi.push([t, dx, dy]);
    guarda(adesso, t);
    effettiTocco(dopo, adesso);
    posa(dopo.y0 > 75 ? 'testa' : 'ginocchio', true);
    if (dopo.carte) { pt.fase = 'scelta'; pt.pausaDa = adesso; ctx.render(); }   // mondo nuovo: si sceglie la carta
  }
  avviaCiclo(ctx);
}

/** La carta toccata: l'abilità entra in gioco e il pallone riparte da dov'era. */
function scegliCarta(i, ctx) {
  if (pt.fase !== 'scelta') return;
  const carta = P.ABILITA.find((a) => a.id === pt.s.carte[i]);
  const dopo = P.scegli(pt.s, i);
  if (!dopo) return;
  const now = performance.now();
  pt.s = dopo; pt.v = dopo; pt.tocchi.push([i]);
  pt.start += now - pt.pausaDa;   // il tempo della partita era fermo
  pt.ultimo = now;
  pt.fase = 'gioco';
  effettoMondo(dopo, carta, now);
  vibra('media');
  ctx.render();
}

/**
 * La partita come si vede adesso: i regali presi dall'ultimo tocco fino a t
 * (P.avanza), coi loro effetti, e il «RECORD!» appena si supera il record.
 */
function guarda(now, t) {
  const prima = pt.v || pt.s;
  pt.v = P.avanza(pt.s, t);
  if (pt.v.regali > (pt.regaliVisti || 0)) {
    pt.regaliVisti = pt.v.regali;
    effettoRegalo(prima.rx, prima.ry, now, pt.fase === 'gioco', P.valoreRegalo(prima));   // dove stava il regalo preso
  }
  if (pt.v.salvati > (pt.salvatiVisti || 0)) {
    pt.salvatiVisti = pt.v.salvati;
    effettoScudo(pt.v.x0, now, pt.fase === 'gioco');
  }
  if (!pt.recordDetto && pt.prima > 0 && P.punti(pt.v) > pt.prima) { pt.recordDetto = true; effettoRecord(now); }
}

async function finePartita(ctx) {
  suono('fischio');
  vibra('errore');
  musicaStop();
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
    // le partite di prima del 21/12 hanno un mondo ogni 15 palleggi: si rivedono con la loro regola
    const s = P.nuova(Number(r.seme), P.rifai(Number(r.seme), r.tocchi).om);
    pt = { fase: 'rivedi', pieno: true, s, v: s, regaliVisti: 0, salvatiVisti: 0, tocchi: r.tocchi, prossimo: 0, start: performance.now() + 600, chi: nome, quanti: r.palleggi, recordDetto: true };
    ctx.render();
    document.getElementById('pl-gioco')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  } catch (e) { ctx.toast(e.message); }
}

/* ---------------------------------------------------------------- card */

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
  const esci = pt.pieno ? '<button class="pl-cond" type="button" data-esci>Torna alla classifica</button>' : '';
  const tasto = (t) => (chiusa() ? '<p class="pl-nota">La sfida è chiusa.</p>' : `<button class="pl-via" type="button" data-via>${t}</button>`);
  switch (pt.fase) {
    case 'pronto': return `<div class="pl-sopra"><b>Tieni il pallone in aria</b><span>Toccalo mentre scende, sotto la linea. Prendilo di lato per mandarlo sui regali 🎁 (+${P.REGALO}). Ogni ${P.OGNI_MONDO} palleggi cambi mondo e scegli un'abilità.</span>${r ? `<span class="pl-rec">Il tuo record: ${puntiTesto(r.record)}</span>` : ''}${tasto('Gioca')}</div>`;
    case 'attesa': return '<div class="pl-sopra"><span>Si parte…</span></div>';
    case 'scelta': {
      const mo = MONDI[quale(pt.s)];
      return `<div class="pl-sopra pl-scelta"><small>Mondo ${P.mondoDi(pt.s) + 1} · ${esc(mo.nome)}</small><b>Scegli un'abilità</b>
        <div class="pl-carte">${pt.s.carte.map((id, i) => {
          const a = P.ABILITA.find((x) => x.id === id);
          const ce = pt.s.ab[id] ? `<em>hai già ${id === 'doppi' ? `${pt.s.ab[id]} palleggi` : `×${pt.s.ab[id]}`}</em>` : '';
          return `<button class="pl-carta" type="button" data-carta="${i}"><i aria-hidden="true">${a.emoji}</i><b>${esc(a.nome)}</b><span>${esc(a.testo)}</span>${ce}</button>`;
        }).join('')}</div><span class="pl-pausa">Il gioco è in pausa</span></div>`;
    }
    case 'invio': return `<div class="pl-sopra"><b>${puntiTesto(P.punti(pt.v))}</b><span>${dettaglio(pt.v)} · controllo la partita…</span></div>`;
    case 'errore': return `<div class="pl-sopra"><b>${puntiTesto(P.punti(pt.v))}</b><span>Non sono riuscito a mandarla: ${esc(pt.errore || '')}</span><button class="pl-via" type="button" data-reinvia>Riprova a mandarla</button>${esci}</div>`;
    case 'fine': {
      const e = pt.esito || {};
      if (e.stato !== 'valida') return `<div class="pl-sopra"><b>Partita non valida</b><span>${esc(e.motivo || '')}</span>${tasto('Rigioca')}${esci}</div>`;
      const nuovo = e.palleggi > (pt.prima || 0) && e.palleggi > 0;
      return `<div class="pl-sopra${nuovo ? ' festa' : ''}"><small>${nuovo ? 'Nuovo record!' : `Record: ${r?.record ?? 0}`}</small><b>${puntiTesto(e.palleggi)}</b><span>${dettaglio(pt.v)}</span>
        ${tasto('Rigioca')}${r ? '<button class="pl-cond" type="button" data-condividi>Condividi il record</button>' : ''}${esci}</div>`;
    }
    case 'rivisto': return `<div class="pl-sopra"><b>${esc(pt.chi || '')}: ${P.punti(pt.v)}</b><span>Rivista dai tocchi salvati (record in classifica: ${pt.quanti ?? '–'}).</span><button class="pl-via" type="button" data-chiudi-rivedi>Chiudi</button></div>`;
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
      <p><b>1.</b> Tocca il pallone mentre scende, sotto la linea tratteggiata, per rimandarlo su. Se lo prendi di lato va di traverso e rimbalza sui bordi.</p>
      <p><b>2.</b> Ogni palleggio vale 1 punto. Se il pallone passa su un regalo 🎁 sono ${P.REGALO} punti in più; un regalo non preso dopo ${P.VITA_REGALO} palleggi si sposta.</p>
      <p><b>3.</b> Ogni 5 palleggi il pallone va più veloce e dopo ${P.VENTO_DA} palleggi soffia il vento di neve, che cambia verso. Se il pallone tocca terra la partita è finita.</p>
      <p><b>4.</b> Ogni ${P.OGNI_MONDO} palleggi cambi mondo (Titano, Borgo, bosco innevato, aurora, villaggio di Babbo Natale) e il gioco si ferma: escono 3 abilità e ne scegli una. Le abilità si sommano: pallone grande, gravità lunare, regali d'oro, calamita, scudo di neve, antivento, linea più alta, punti doppi.</p>
      <p><b>5.</b> Partite illimitate dal 21 al 24 dicembre: conta il tuo record in punti. A pari record vince chi l'ha fatto prima.</p>
      <p><b>6.</b> Ogni partita la controlla il server dai tocchi: niente trucchi. Premio: ${esc(PREMIO)}.</p>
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
    // chi amministra l'app la prova anche prima (088): le sue partite non contano
    const diProva = !palleggiScoperti() && S.isAdmin();
    if (!palleggiScoperti() && !diProva) {
      return `<main class="a-body fs natale palleggi"><section class="nt-testa"><i class="nt-neve" aria-hidden="true"></i>
        <small>Sfida 4 di 4</small><h1>Sfida a sorpresa</h1><p>Si scopre il 21 dicembre.</p><span class="nt-premio">In palio ${esc(PREMIO)}</span></section>
        <a class="a-btn sec" href="#/futsal/natale">Le sfide di Natale</a></main>`;
    }
    const gioco = io && st.caricato && !st.errore;
    const pieno = gioco && pt.pieno && pt.fase !== 'pronto';
    const record = pt.v && P.punti(pt.v) > (pt.prima || 0) && P.punti(pt.v) > 0;
    const tito = { gioco: 'ginocchio', scelta: 'esulta', rivedi: 'ginocchio', invio: record ? 'esulta' : 'deluso', errore: 'deluso', rivisto: 'esulta',
      fine: pt.esito?.stato === 'valida' && record ? 'esulta' : 'deluso' }[pt.fase] || 'pronto';
    return `<main class="a-body fs natale palleggi${pieno ? ' pieno' : ''}">
      <section class="nt-testa"><i class="nt-neve" aria-hidden="true"></i>
        <small>Sfida 4 di 4 · Minigioco</small>
        <h1>Palleggi con Tito</h1>
        <p>Tieni il pallone in aria, attraversa i mondi, scegli le abilità. Conta il record dal 21 al 24 dicembre.</p>
        <span class="nt-premio">In palio ${esc(PREMIO)}</span>
      </section>
      ${diProva ? '<div class="a-card nt-card pl-prova"><p class="small" style="margin:0"><b>Apertura di prova.</b> La vedi solo tu, che amministri l\'app: per gli altri fino al 21/12 è «Sfida a sorpresa». Le tue partite di prova non contano e dal 21/12 spariscono dalla classifica.</p></div>' : ''}
      ${!io ? '<div class="a-card nt-card"><p style="margin:0 0 10px">Per giocare serve un account, gratis.</p><a class="a-btn" href="#/login">Entra</a></div>' : ''}
      ${io && st.errore ? `<div class="a-card nt-card"><p class="small" style="margin:0">Non riesco a caricare la sfida: ${esc(st.errore)}</p><button class="a-btn sec" type="button" data-riprova style="margin-top:10px">Riprova</button></div>` : ''}
      ${io && !st.caricato ? '<div class="a-card nt-card"><p class="small muted" style="margin:0">Carico la sfida…</p></div>' : ''}
      ${gioco ? `<div class="pl-fondo" aria-hidden="true"><span class="pl-gira">Meglio col telefono in verticale</span></div>
      <div class="pl-gioco${pt.fase === 'pronto' ? ' fermo' : ''}" id="pl-gioco">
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
    bloccaPagina(!!root.querySelector('.palleggi.pieno'));
    root.querySelector('[data-riprova]')?.addEventListener('click', () => carica(ctx, true));
    const cv = root.querySelector('#pl-campo');
    if (cv) {
      if (pt.fase !== 'pronto') caricaPose();
      cv.addEventListener('pointerdown', (e) => tocco(e, ctx));
      cv.addEventListener('touchstart', (e) => { if (pt.fase === 'gioco') e.preventDefault(); }, { passive: false });
      avviaCiclo(ctx);
    }
    root.querySelector('[data-via]')?.addEventListener('click', () => via(ctx));
    root.querySelectorAll('[data-carta]').forEach((b) => b.addEventListener('click', () => scegliCarta(Number(b.dataset.carta), ctx)));
    root.querySelector('[data-reinvia]')?.addEventListener('click', () => { pt.fase = 'invio'; ctx.render(); invia(ctx); });
    root.querySelector('[data-condividi]')?.addEventListener('click', () => condividi(ctx));
    root.querySelector('[data-audio]')?.addEventListener('click', (e) => {
      const zitto = cambiaMuto();
      if (!zitto && ['attesa', 'conto', 'gioco'].includes(pt.fase)) musicaVia();
      e.currentTarget.textContent = zitto ? '🔇' : '🔊';
      e.currentTarget.setAttribute('aria-label', zitto ? 'Accendi i suoni' : 'Spegni i suoni');
    });
    root.querySelector('[data-esci]')?.addEventListener('click', () => { pt.pieno = false; ctx.render(); });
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
export function azzera() { st = { per: null, caricato: false, errore: null, classifica: [] }; pt = { fase: 'pronto' }; caricando = false; azzeraEffetti(); bloccaPagina(false); }
/** Per le prove: la partita come la vede il gioco. */
export const statoPartita = () => pt;
