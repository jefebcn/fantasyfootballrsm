/**
 * SFIDA DI NATALE 2, IL COLPO (#/natale/colpo, migrazione 099).
 * Alex, 09/12/2026. È del calcio a 11: colori del calcio (blu notte, viola,
 * lime, Anton), non quelli del futsal della sfida 1 (classe .nt-cc).
 *
 * Calcio, 13ª giornata. Usa le tabelle e le funzioni della sfida 1 (085):
 *
 *  - un solo pacco (reparto 'A' di natale_pacchi) con 3 giocatori a sorpresa,
 *    estratti dal database fra i 30 migliori delle squadre in campo nella 13ª
 *    (natale_apri); riaprire la pagina ridà gli stessi 3;
 *  - se ne tiene uno, e la scelta non si cambia (natale_scegli);
 *  - contano i fantapunti della 13ª, calcolati qui con il motore del gioco
 *    dai referti ufficiali (S.base + computeRating); un senza voto vale 0;
 *  - vince chi ha il giocatore con più punti, a pari punti chi ha scelto prima.
 *
 * Basta un account. La classifica con nomi e giocatori degli altri si vede
 * solo quando il pacco si chiude, con la formazione della 13ª.
 */
import * as S from '../state.js';
import * as remote from '../backend.js';
import * as E from '../engine.js';
import { CLUBS } from '../data.js';
import { esc, fmt, sec, dateIt, timeIt } from '../ui.js';
import { SFIDE, COLPO, pacco, sfideOra } from '../natale.js';
import { clubNella } from '../trasferiti.js';

const SFIDA = 2;
const GIORNATA = 13;
const R = 'A'; // il pacco unico sta nel reparto 'A'
const RUOLO = { P: 'Porta', D: 'Difesa', C: 'Centrocampo', A: 'Attacco' };
const club = new Map(CLUBS.map((c) => [c.id, c]));
const nomeSq = (id) => club.get(id)?.name || id;
const uid = () => S.currentUser()?.id || null;
const premio = SFIDE[1].premio;

let st = { per: null, caricato: false, errore: null, sfida: null, pacco: null, classifica: null };
let aprendo = false;
let tocco = null;          // la carta toccata, non ancora confermata
let appenaAperto = false;  // per l'animazione, una volta
let caricando = false;

const chiude = () => Date.parse(st.sfida?.chiude_at || COLPO.chiude);
const chiusa = () => S.now().getTime() >= chiude();
const aperta = () => !chiusa() && (!st.sfida || S.now().getTime() >= Date.parse(st.sfida.apre_at));

const giocatori = () => new Map(S.base.players.map((p) => [p.id, p]));
const partita13 = (clubId) => S.base.matches.find((m) => m.matchday === GIORNATA && (m.homeClubId === clubId || m.awayClubId === clubId));

function avversario(clubId) {
  const m = partita13(clubId);
  if (!m) return 'riposa';
  return `${m.homeClubId === clubId ? 'vs' : '@'} ${nomeSq(m.homeClubId === clubId ? m.awayClubId : m.homeClubId)}`;
}

/** Il voto di un giocatore in una partita: null se senza voto. */
function voto(p, m) {
  const app = S.base.appearances.find((a) => a.matchId === m.id && a.playerId === p.id);
  const r = E.computeRating({ player: p, appearance: app, events: S.base.events.filter((e) => e.matchId === m.id), match: m, rules: E.DEFAULT_RULES });
  return r.isSV ? null : r.fantaVote;
}

/**
 * I fantapunti di un giocatore in una giornata: null finché la sua partita
 * non è giocata, 0 se senza voto. Lo usa anche la Coppia di Natale (14ª).
 */
export function puntiIn(g, id) {
  const p = giocatori().get(id);
  const m = p && S.base.matches.find((x) => x.matchday === g && [x.homeClubId, x.awayClubId].includes(clubNella(p, g)));
  if (!m) return p ? 0 : null;
  if (E.SV_STATUSES.has(m.status)) return 0;
  if (m.status !== 'played') return null;
  return voto(p, m) ?? 0;
}
/** I fantapunti nella 13ª. */
export const puntiColpo = (id) => puntiIn(GIORNATA, id);

/** Media e gol della stagione prima della giornata g, per la carta. */
const numeri = new Map();
export function stagioneFino(g, id) {
  if (!numeri.has(g)) {
    const n = new Map();
    const P = giocatori();
    for (const m of S.base.matches.filter((x) => x.matchday < g && x.status === 'played')) {
      for (const a of S.base.appearances.filter((x) => x.matchId === m.id)) {
        const p = P.get(a.playerId); if (!p) continue;
        const v = voto(p, m); if (v == null) continue;
        const s = n.get(p.id) || n.set(p.id, { n: 0, tot: 0, gol: 0 }).get(p.id);
        s.n++; s.tot += v;
      }
    }
    const fatte = new Set(S.base.matches.filter((x) => x.matchday < g).map((x) => x.id));
    for (const e of S.base.events) if (e.type === 'goal' && fatte.has(e.matchId) && n.has(e.playerId)) n.get(e.playerId).gol++;
    numeri.set(g, n);
  }
  return numeri.get(g).get(id) || { n: 0, tot: 0, gol: 0 };
}
const stagione = (id) => stagioneFino(GIORNATA, id);

/** La classifica: più punti, poi chi ha scelto prima. */
export function ordina(righe) {
  return righe.map((r) => ({ ...r, punti: puntiColpo(r.attacco) ?? 0 }))
    .sort((a, b) => b.punti - a.punti || Date.parse(a.finito_at) - Date.parse(b.finito_at));
}

const giocata = () => S.base.matches.some((m) => m.matchday === GIORNATA && m.status === 'played');
const finita = () => S.base.matches.filter((m) => m.matchday === GIORNATA).every((m) => m.status !== 'scheduled');
const nome = (id) => giocatori().get(id)?.name || id;

async function carica(ctx, forza = false) {
  const io = uid();
  if (!io || caricando || (!forza && st.caricato && st.per === io)) return;
  caricando = true;
  try {
    const [sfida, miei, classifica] = await Promise.all([remote.nataleSfida(SFIDA), remote.nataleMiei(SFIDA), remote.nataleClassifica(SFIDA)]);
    st = { per: io, caricato: true, errore: null, sfida, pacco: miei.find((p) => p.reparto === R) || null, classifica };
  } catch (e) {
    st = { ...st, per: io, caricato: true, errore: e.message };
  }
  caricando = false;
  ctx.render();
}

/** Una carta: stemma, ruolo, nome, squadra e avversario, i numeri della stagione. */
function carta(id, { on = false, tocca = false, spenta = false, i = 0 } = {}) {
  const p = giocatori().get(id) || { id, name: id, clubId: '', role: 'A' };
  const s = stagione(id);
  const pt = puntiColpo(id);
  const tag = tocca ? 'button' : 'div';
  return `<${tag} class="nt-carta${on ? ' on' : ''}${spenta ? ' off' : ''}${appenaAperto ? ' entra' : ''}" style="--i:${i}"${tocca ? ` type="button" data-carta="${esc(id)}" aria-pressed="${on}"` : ''}>
    <small class="nt-ruolo">${esc(RUOLO[p.role] || '')}</small>
    <img class="nt-stemma" src="./media/stemmi/${encodeURIComponent(p.clubId)}-mini.webp" alt="" width="62" height="68" decoding="async">
    <b>${esc(p.name)}</b><span class="nt-club">${esc(nomeSq(clubNella(p, GIORNATA)))} · ${esc(avversario(clubNella(p, GIORNATA)))}</span>
    <span class="nt-num"><span><b>${s.n ? fmt(s.tot / s.n, 1) : '–'}</b>media</span><span><b>${s.gol}</b>gol</span></span>
    ${pt != null && on ? `<span class="nt-punti">${fmt(pt)} pt</span>` : ''}
  </${tag}>`;
}

function bloccoPacco() {
  const p = st.pacco;
  if (!p) {
    const puo = aperta() && st.caricato && !st.errore;
    return `<div class="nt-blocco chiuso">
      <button class="nt-apri${aprendo ? ' scarta' : ''}" type="button" data-apri ${puo && !aprendo ? '' : 'disabled'} aria-label="Apri il pacco">
        ${pacco('', 'Il Colpo', 'calcio')}<span class="nt-apri-t">${chiusa() ? 'Pacco chiuso' : aprendo ? 'Lo scarto…' : 'Tocca per scartare'}</span>
      </button></div>`;
  }
  if (p.scelta) {
    const pt = puntiColpo(p.scelta);
    return `<div class="nt-blocco fatto"><h3>Il tuo colpo <span>tenuto</span></h3>
      <div class="nt-carte uno">${carta(p.scelta, { on: true })}</div>
      <p class="nt-altre small">Gli altri due: ${p.carte.filter((c) => c !== p.scelta).map((c) => esc(nome(c))).join(' · ')}</p>
      <p class="nt-nota small">${pt != null ? (finita() ? `${fmt(pt)} punti nella 13ª` : `${fmt(pt)} punti, la sua partita è finita`) : `Si gioca dall'11 al 13 dicembre: i punti arrivano con i referti della 13ª.`}</p></div>`;
  }
  const puo = !chiusa();
  return `<div class="nt-blocco aperto"><h3>Il pacco <span>scegline uno</span></h3>
    <div class="nt-carte">${p.carte.map((c, i) => carta(c, { on: tocco === c, tocca: puo, spenta: !!tocco && tocco !== c, i })).join('')}</div>
    ${puo ? `<button class="nt-tieni" type="button" data-tieni ${tocco ? '' : 'disabled'}>${tocco ? `Tengo ${esc(nome(tocco))}` : 'Tocca un giocatore'}</button>
      <p class="nt-nota small">La scelta non si cambia.</p>` : '<p class="nt-nota small">Il pacco si è chiuso senza una scelta.</p>'}</div>`;
}

function classifica() {
  if (!st.caricato || st.errore) return '';
  const quando = st.sfida?.chiude_at || COLPO.chiude;
  if (!chiusa()) return `${sec('Classifica')}<div class="a-card nt-card"><p class="small muted" style="margin:0">Si vede quando il pacco si chiude, ${dateIt(quando)} alle ${timeIt(quando)}: prima nessuno vede i colpi degli altri.</p></div>`;
  const righe = ordina(st.classifica || []);
  if (!righe.length) return `${sec('Classifica')}<div class="a-card nt-card"><p class="small muted" style="margin:0">Nessun colpo scelto.</p></div>`;
  const conPunti = giocata();
  const io = righe.findIndex((r) => r.mio);
  const mostra = righe.slice(0, 20);
  if (io >= 20) mostra.push(righe[io]);
  return `${sec('Classifica', conPunti ? (finita() ? 'finale' : 'provvisoria') : `${righe.length} colpi`)}
    <div class="a-card nt-card nt-class">${mostra.map((r) => {
      const pos = righe.indexOf(r) + 1;
      const p = giocatori().get(r.attacco);
      return `<div class="nt-riga${r.mio ? ' mio' : ''}"><span class="nt-pos">${pos === 1 && conPunti ? '🎁' : `${pos}º`}</span><span class="nt-nome"><b>${esc(r.nome)}</b><small>${esc(nome(r.attacco))}${p ? ` · ${esc(nomeSq(p.clubId))}` : ''}</small></span><span class="nt-tot">${conPunti && puntiColpo(r.attacco) != null ? fmt(r.punti) : '–'}</span></div>`;
    }).join('')}</div>`;
}

export function calendario() {
  const oggi = S.now().getTime();
  return `${sec('Le 4 sfide')}
    <div class="nt-cal">${sfideOra(oggi).map((s) => {
      const ora = oggi >= Date.parse(`${s.da}T00:00:00+01:00`) && oggi < Date.parse(`${s.a}T23:59:59+01:00`);
      const g = (d) => Number(d.slice(8));
      const tag = s.href ? 'a' : 'div';
      return `<${tag} class="nt-sf${ora ? ' ora' : ''}${s.n === 4 && !s.href ? ' sorpresa' : ''}"${s.href ? ` href="${s.href}"` : ''}><span class="nt-sf-n">${s.n}</span>
        <span class="nt-sf-t"><b>${esc(s.nome)}</b><small>${g(s.da)}–${g(s.a)} dicembre · ${esc(s.sport)}</small></span>
        <span class="nt-sf-p">${esc(s.premio)}</span></${tag}>`;
    }).join('')}</div>
    <p class="nt-nota small">Un vincitore per sfida, due nella Coppia di Natale. I premi li consegniamo tutti alla fine dell'evento.</p>`;
}

function regole() {
  const quando = st.sfida?.chiude_at || COLPO.chiude;
  return `${sec('Come si gioca')}
    <div class="a-card nt-card nt-regole">
      <p><b>1.</b> Scarta il pacco: dentro ci sono 3 giocatori a sorpresa del campionato del Titano, presi fra i migliori delle squadre in campo nella 13ª. Sono gli stessi anche se riapri la pagina.</p>
      <p><b>2.</b> Tienine uno: è il tuo colpo. La scelta non si cambia.</p>
      <p><b>3.</b> Contano i suoi fantapunti nella 13ª giornata (11, 12 e 13 dicembre), dai referti ufficiali. Un senza voto vale 0.</p>
      <p><b>4.</b> Vince chi ha il giocatore con più punti; a pari punti chi ha scelto prima. Premio: ${esc(premio)}.</p>
      <p class="small muted">Gratis, basta un account. Il pacco si chiude ${dateIt(quando)} alle ${timeIt(quando)}, con la formazione della 13ª.</p>
    </div>`;
}

export const colpo = {
  title: 'Il Colpo', appbar: 'back', testata: () => 'Le sfide di Natale',
  render() {
    const io = uid();
    if (st.per !== io) { st = { per: null, caricato: false, errore: null, sfida: null, pacco: null, classifica: null }; tocco = null; }
    const html = `<main class="a-body natale nt-cc">
      <section class="nt-testa"><i class="nt-neve" aria-hidden="true"></i>
        <small><i class="nt-passo">Sfida 2 di 4</i>Calcio a 11</small>
        <h1>Il Colpo</h1>
        <p>Un pacco, tre giocatori a sorpresa. Tienine uno: se fa più punti di tutti nella 13ª giornata, vinci tu.</p>
        <span class="nt-premio">In palio ${esc(premio)}</span>
      </section>
      ${!io ? `<div class="a-card nt-card"><p style="margin:0 0 10px">Per scartare il pacco serve un account, gratis.</p><a class="a-btn" href="#/login">Entra</a></div>` : ''}
      ${io && st.errore ? `<div class="a-card nt-card"><p class="small" style="margin:0">Non riesco a caricare il pacco: ${esc(st.errore)}</p><button class="a-btn sec" type="button" data-riprova style="margin-top:10px">Riprova</button></div>` : ''}
      ${io && !st.caricato ? '<div class="a-card nt-card"><p class="small muted" style="margin:0">Carico il pacco…</p></div>' : ''}
      ${io && st.caricato && !st.errore ? `${sec('Il tuo pacco', st.pacco?.scelta ? 'colpo scelto' : '')}<div class="nt-pacchi">${bloccoPacco()}</div>` : ''}
      ${classifica()}
      ${regole()}
      ${calendario()}
    </main>`;
    appenaAperto = false;
    return html;
  },
  mount(root, ctx) {
    carica(ctx);
    root.querySelector('[data-riprova]')?.addEventListener('click', () => carica(ctx, true));
    root.querySelector('[data-apri]')?.addEventListener('click', async () => {
      if (aprendo) return;
      aprendo = true; ctx.render();
      try {
        const [carte] = await Promise.all([remote.nataleApri(SFIDA, R), new Promise((ok) => setTimeout(ok, 650))]);
        st.pacco = { reparto: R, carte, scelta: null, scelto_at: null };
        appenaAperto = true;
      } catch (e) { ctx.toast(e.message); }
      aprendo = false; ctx.render();
    });
    root.querySelectorAll('[data-carta]').forEach((b) => b.addEventListener('click', () => {
      tocco = tocco === b.dataset.carta ? null : b.dataset.carta;
      ctx.render();
    }));
    root.querySelector('[data-tieni]')?.addEventListener('click', async (ev) => {
      const p = st.pacco; const c = tocco;
      if (!c || !p) return;
      ev.currentTarget.disabled = true;
      try {
        await remote.nataleScegli(SFIDA, R, c);
        st.pacco = { ...p, scelta: c, scelto_at: new Date().toISOString() };
        tocco = null;
        ctx.toast('Colpo fatto!');
        carica(ctx, true);
      } catch (e) { ctx.toast(e.message); carica(ctx, true); }
      ctx.render();
    });
  },
};

/** Per le prove: si riparte da zero. */
export function azzera() { st = { per: null, caricato: false, errore: null, sfida: null, pacco: null, classifica: null }; aprendo = false; tocco = null; appenaAperto = false; caricando = false; numeri.clear(); }
