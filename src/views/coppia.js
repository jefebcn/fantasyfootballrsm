/**
 * SFIDA DI NATALE 3, COPPIA DI NATALE (#/natale/coppia, migrazione 104).
 * Alex, 15/12/2026: «in coppia con un amico». Calcio a 11, colori del calcio
 * come Il Colpo (classe .nt-cc).
 *
 *  - si fa coppia con un amico: uno crea la coppia e manda il link
 *    #/natale/coppia?c=CODICE, l'altro lo apre ed entra (natale_coppia_*);
 *    chi è ancora da solo può lasciare o passare a un'altra coppia, in due no;
 *  - ognuno scarta il suo pacco di 3 giocatori a sorpresa (reparto 'A' di
 *    natale_pacchi, gruppo dei 30 della 14ª) e ne tiene uno, come nel Colpo;
 *  - punti della coppia = fantapunti della 14ª dei due giocatori (motore del
 *    gioco, referti ufficiali; senza voto 0); a pari punti chi ha finito prima;
 *  - vince la coppia con più punti: una maglietta a testa.
 *
 * La classifica con le coppie degli altri si vede quando le coppie si chiudono,
 * con la formazione della 14ª.
 */
import * as S from '../state.js';
import * as remote from '../backend.js';
import { CLUBS } from '../data.js';
import { esc, fmt, sec, dateIt, timeIt } from '../ui.js';
import { COPPIA, pacco, coppiaInSospeso, dimenticaCoppia } from '../natale.js';
import { puntiIn, stagioneFino, calendario } from './colpo.js';
import { clubNella } from '../trasferiti.js';

const SFIDA = 3;
const GIORNATA = 14;
const R = 'A';
const RUOLO = { P: 'Porta', D: 'Difesa', C: 'Centrocampo', A: 'Attacco' };
const club = new Map(CLUBS.map((c) => [c.id, c]));
const nomeSq = (id) => club.get(id)?.name || id;
const uid = () => S.currentUser()?.id || null;

const vuoto = () => ({ preso: 0, per: null, caricato: false, errore: null, sfida: null, pacco: null, coppia: null, invito: null, classifica: null });
let st = vuoto();
let aprendo = false;
let tocco = null;
let appenaAperto = false;
let caricando = false;
let lavoro = false; // un tasto della coppia in corso
let visto = null; let vistoCtx = null; // si ricarica tornando sull'app
let giro = null; // a pagina aperta, finché manca l'amico o la sua scelta (Alex 15/12: «non vedo la scelta dell'amico»)

const chiude = () => Date.parse(st.sfida?.chiude_at || COPPIA.chiude);
const chiusa = () => S.now().getTime() >= chiude();
const aperta = () => !chiusa() && (!st.sfida || S.now().getTime() >= Date.parse(st.sfida.apre_at));

const giocatori = () => new Map(S.base.players.map((p) => [p.id, p]));
const nome = (id) => giocatori().get(id)?.name || id;
const punti = (id) => puntiIn(GIORNATA, id);
const giocata = () => S.base.matches.some((m) => m.matchday === GIORNATA && m.status === 'played');
const finita = () => S.base.matches.filter((m) => m.matchday === GIORNATA).every((m) => m.status !== 'scheduled');

function avversario(clubId) {
  const m = S.base.matches.find((x) => x.matchday === GIORNATA && (x.homeClubId === clubId || x.awayClubId === clubId));
  if (!m) return 'riposa';
  return `${m.homeClubId === clubId ? 'vs' : '@'} ${nomeSq(m.homeClubId === clubId ? m.awayClubId : m.homeClubId)}`;
}

/** La classifica delle coppie: somma dei due, poi chi ha finito prima. */
export function ordinaCoppie(righe) {
  return righe.map((r) => ({ ...r, punti: (punti(r.scelta_a) ?? 0) + (punti(r.scelta_b) ?? 0) }))
    .sort((a, b) => b.punti - a.punti || Date.parse(a.finito_at) - Date.parse(b.finito_at));
}

// fantatitano.site/coppia?c=…&da=…: una pagina vera (coppia.html), perche' le
// app di chat fanno l'anteprima dai meta og: e la parte dopo # non la vedono
const link = (codice) => {
  const u = new URL(S.linkInvito()); u.pathname = '/coppia'; u.hash = '';
  u.searchParams.delete('invito'); u.searchParams.set('c', codice);
  return u.toString();
};

async function carica(ctx, forza = false) {
  const io = uid();
  if (!io || caricando || (!forza && st.caricato && st.per === io)) return;
  caricando = true;
  try {
    const [sfida, miei, coppia, classifica] = await Promise.all([remote.nataleSfida(SFIDA), remote.nataleMiei(SFIDA), remote.nataleCoppiaMia(SFIDA), remote.nataleClassificaCoppie(SFIDA)]);
    // un invito aperto prima di entrare: di chi è, e se c'è ancora posto
    let invito = null;
    const c = coppiaInSospeso();
    if (c && coppia?.codice !== c && !coppia?.compagno) {
      const v = await remote.nataleCoppiaVedi(SFIDA, c).catch(() => null);
      if (v && v.libera && !v.mia) invito = { codice: c, nome: v.nome };
      else dimenticaCoppia();
    } else if (c) dimenticaCoppia();
    st = { preso: Date.now(), per: io, caricato: true, errore: null, sfida, pacco: miei.find((p) => p.reparto === R) || null, coppia, invito, classifica };
  } catch (e) {
    st = { ...st, per: io, caricato: true, errore: e.message };
  }
  caricando = false;
  ctx.render();
}

function carta(id, { on = false, tocca = false, spenta = false, i = 0, mini = false } = {}) {
  const p = giocatori().get(id) || { id, name: id, clubId: '', role: 'A' };
  const s = stagioneFino(GIORNATA, id);
  const pt = punti(id);
  const tag = tocca ? 'button' : 'div';
  return `<${tag} class="nt-carta${on ? ' on' : ''}${spenta ? ' off' : ''}${mini ? ' mini' : ''}${appenaAperto && !mini ? ' entra' : ''}" style="--i:${i}"${tocca ? ` type="button" data-carta="${esc(id)}" aria-pressed="${on}"` : ''}>
    <small class="nt-ruolo">${esc(RUOLO[p.role] || '')}</small>
    <img class="nt-stemma" src="./media/stemmi/${encodeURIComponent(p.clubId)}-mini.webp" alt="" width="62" height="68" decoding="async">
    <b>${esc(p.name)}</b><span class="nt-club">${esc(nomeSq(clubNella(p, GIORNATA)))} · ${esc(avversario(clubNella(p, GIORNATA)))}</span>
    <span class="nt-num"><span><b>${s.n ? fmt(s.tot / s.n, 1) : '–'}</b>media</span><span><b>${s.gol}</b>gol</span></span>
    ${pt != null && on ? `<span class="nt-punti">${fmt(pt)} pt</span>` : ''}
  </${tag}>`;
}

/** Il codice scritto a mano: se il link si perde (per esempio aperto in un altro browser). */
const campoCodice = () => `<form class="nt-campo" data-codice><label for="nt-cod">Hai un codice da un amico?</label>
  <span><input id="nt-cod" name="c" maxlength="6" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="ABC123" required pattern="[A-Za-z0-9]{6}"><button class="a-btn sec" type="submit" ${lavoro ? 'disabled' : ''}>Entra</button></span></form>`;

/** La coppia: da fare, in attesa dell'amico, o fatta. */
function bloccoCoppia() {
  const k = st.coppia; const inv = st.invito;
  const io = S.profileInfo()?.display_name || 'Tu';
  const invitoHtml = inv && !chiusa() ? `<div class="nt-invito"><p><b>${esc(inv.nome)}</b> ti invita nella sua coppia.</p>
    <button class="a-btn" type="button" data-entra="${esc(inv.codice)}" ${lavoro ? 'disabled' : ''}>Entra in coppia con ${esc(inv.nome)}</button></div>` : '';
  if (!k) {
    if (chiusa()) return '<div class="a-card nt-card nt-coppia"><p class="small muted" style="margin:0">Le coppie si sono chiuse: non eri in coppia con nessuno.</p></div>';
    return `<div class="a-card nt-card nt-coppia">${invitoHtml}
      ${inv ? '<p class="small muted nt-oppure">oppure fai coppia con un altro amico</p>' : '<p style="margin:0 0 10px">Si gioca in due: crea la coppia e manda il link a un amico. Se un amico ti ha già mandato il suo, aprilo.</p>'}
      <button class="a-btn${inv ? ' sec' : ''}" type="button" data-crea ${lavoro ? 'disabled' : ''}>Crea la coppia</button>
      ${inv ? '' : campoCodice()}</div>`;
  }
  if (!k.compagno) {
    return `<div class="a-card nt-card nt-coppia">
      <div class="nt-due"><span class="nt-io">${esc(io)}</span><i>+</i><span class="nt-vuoto">?</span></div>
      ${chiusa() ? '<p class="small muted" style="margin:10px 0 0">Le coppie si sono chiuse senza un compagno.</p>' : `
      <p style="margin:12px 0 8px">Manda il link a un amico: quando lo apre ed entra, siete in coppia.</p>
      <div class="nt-codice"><span>Codice</span><b>${esc(k.codice)}</b></div>
      <button class="a-btn" type="button" data-invita="${esc(k.codice)}">Invita un amico</button>
      ${invitoHtml || campoCodice()}
      <button class="nt-lascia" type="button" data-lascia ${lavoro ? 'disabled' : ''}>Lascia la coppia</button>`}</div>`;
  }
  const sua = k.compagno_scelta; const mia = st.pacco?.scelta;
  const riga = (chi, id) => `<li><span>${esc(chi)}</span>${id ? `<b>${esc(nome(id))}${punti(id) != null ? ` · ${fmt(punti(id))} pt` : ''}</b>` : '<em>deve ancora scegliere</em>'}</li>`;
  return `<div class="a-card nt-card nt-coppia fatta">
    <p class="nt-insieme">${k.creatore ? `Hai invitato <b>${esc(k.compagno)}</b>` : `Ti ha invitato <b>${esc(k.compagno)}</b>`}: giocate insieme</p>
    <div class="nt-due"><span class="nt-io">${esc(io)}</span><i>+</i><span class="nt-io">${esc(k.compagno)}</span></div>
    <ul class="nt-scelte">${riga('Tu', mia)}${riga(k.compagno, sua)}</ul>
    ${mia && sua ? '<p class="small muted" style="margin:8px 0 0">Coppia pronta: ora contano i punti della 14ª.</p>' : ''}</div>`;
}

function bloccoPacco() {
  const p = st.pacco;
  if (!p) {
    const puo = aperta() && st.caricato && !st.errore;
    return `<div class="nt-blocco chiuso">
      <button class="nt-apri${aprendo ? ' scarta' : ''}" type="button" data-apri ${puo && !aprendo ? '' : 'disabled'} aria-label="Apri il pacco">
        ${pacco('', COPPIA.nome, 'calcio')}<span class="nt-apri-t">${chiusa() ? 'Pacco chiuso' : aprendo ? 'Lo scarto…' : 'Tocca per scartare'}</span>
      </button></div>`;
  }
  if (p.scelta) {
    const pt = punti(p.scelta);
    return `<div class="nt-blocco fatto"><h3>Il tuo giocatore <span>tenuto</span></h3>
      <div class="nt-carte uno">${carta(p.scelta, { on: true })}</div>
      <p class="nt-altre small">Gli altri due: ${p.carte.filter((c) => c !== p.scelta).map((c) => esc(nome(c))).join(' · ')}</p>
      <p class="nt-nota small">${pt != null ? (finita() ? `${fmt(pt)} punti nella 14ª` : `${fmt(pt)} punti, la sua partita è finita`) : 'Si gioca il 19 e il 20 dicembre: i punti arrivano con i referti della 14ª.'}</p></div>`;
  }
  const puo = !chiusa();
  return `<div class="nt-blocco aperto"><h3>Il pacco <span>scegline uno</span></h3>
    <div class="nt-carte">${p.carte.map((c, i) => carta(c, { on: tocco === c, tocca: puo, spenta: !!tocco && tocco !== c, i })).join('')}</div>
    ${puo ? `<button class="nt-tieni" type="button" data-tieni ${tocco ? '' : 'disabled'}>${tocco ? `Tengo ${esc(nome(tocco))}` : 'Tocca un giocatore'}</button>
      <p class="nt-nota small">La scelta non si cambia.</p>` : '<p class="nt-nota small">Il pacco si è chiuso senza una scelta.</p>'}</div>`;
}

function classifica() {
  if (!st.caricato || st.errore) return '';
  const quando = st.sfida?.chiude_at || COPPIA.chiude;
  if (!chiusa()) return `${sec('Classifica')}<div class="a-card nt-card"><p class="small muted" style="margin:0">Si vede quando le coppie si chiudono, ${dateIt(quando)} alle ${timeIt(quando)}: prima nessuno vede i giocatori degli altri.</p></div>`;
  const righe = ordinaCoppie(st.classifica || []);
  if (!righe.length) return `${sec('Classifica')}<div class="a-card nt-card"><p class="small muted" style="margin:0">Nessuna coppia completa.</p></div>`;
  const conPunti = giocata();
  const io = righe.findIndex((r) => r.mio);
  const mostra = righe.slice(0, 20);
  if (io >= 20) mostra.push(righe[io]);
  return `${sec('Classifica', conPunti ? (finita() ? 'finale' : 'provvisoria') : `${righe.length} coppie`)}
    <div class="a-card nt-card nt-class">${mostra.map((r) => {
      const pos = righe.indexOf(r) + 1;
      return `<div class="nt-riga${r.mio ? ' mio' : ''}"><span class="nt-pos">${pos === 1 && conPunti ? '🎁' : `${pos}º`}</span><span class="nt-nome"><b>${esc(r.nome_a)} + ${esc(r.nome_b)}</b><small>${esc(nome(r.scelta_a))} · ${esc(nome(r.scelta_b))}</small></span><span class="nt-tot">${conPunti ? fmt(r.punti) : '–'}</span></div>`;
    }).join('')}</div>`;
}

function regole() {
  const quando = st.sfida?.chiude_at || COPPIA.chiude;
  return `${sec('Come si gioca')}
    <div class="a-card nt-card nt-regole">
      <p><b>1.</b> Fai coppia con un amico: crea la coppia e mandagli il link, oppure apri il suo. Finché sei da solo puoi cambiare coppia; in due no.</p>
      <p><b>2.</b> Ognuno scarta il suo pacco: 3 giocatori a sorpresa del campionato del Titano, presi fra i migliori della stagione. Tienine uno: la scelta non si cambia.</p>
      <p><b>3.</b> I punti della coppia sono i fantapunti dei vostri due giocatori nella 14ª giornata (19 e 20 dicembre), dai referti ufficiali. Un senza voto vale 0.</p>
      <p><b>4.</b> Vince la coppia con più punti; a pari punti quella che ha finito di scegliere prima. Premio: una maglietta a testa.</p>
      <p class="small muted">Gratis, basta un account a testa. Le coppie e i pacchi si chiudono ${dateIt(quando)} alle ${timeIt(quando)}, con la formazione della 14ª.</p>
    </div>`;
}

export const coppia = {
  title: 'Coppia di Natale', appbar: 'back', testata: () => 'Le sfide di Natale',
  render() {
    const io = uid();
    if (st.per !== io) { st = vuoto(); tocco = null; }
    const k = st.coppia;
    const html = `<main class="a-body natale nt-cc">
      <section class="nt-testa"><i class="nt-neve" aria-hidden="true"></i>
        <small><i class="nt-passo">Sfida 3 di 4</i>Calcio a 11</small>
        <h1>Coppia di Natale</h1>
        <p>Tu e un amico, un giocatore a sorpresa a testa. Sommate i fantapunti della 14ª giornata: la coppia che fa di più vince.</p>
        <span class="nt-premio">In palio 2 magliette, una a testa</span>
      </section>
      ${!io ? `<div class="a-card nt-card"><p style="margin:0 0 10px">${coppiaInSospeso() ? 'Un amico ti ha invitato nella sua coppia: entra' : 'Per fare coppia serve un account'}, gratis.</p><a class="a-btn" href="#/login">Entra</a></div>` : ''}
      ${io && st.errore ? `<div class="a-card nt-card"><p class="small" style="margin:0">Non riesco a caricare la sfida: ${esc(st.errore)}</p><button class="a-btn sec" type="button" data-riprova style="margin-top:10px">Riprova</button></div>` : ''}
      ${io && !st.caricato ? '<div class="a-card nt-card"><p class="small muted" style="margin:0">Carico la coppia…</p></div>' : ''}
      ${io && st.caricato && !st.errore ? `${sec('La tua coppia', k?.compagno ? 'fatta' : k ? 'manca l\'amico' : '')}${bloccoCoppia()}
        ${sec('Il tuo pacco', st.pacco?.scelta ? 'giocatore scelto' : '')}<div class="nt-pacchi">${bloccoPacco()}</div>` : ''}
      ${classifica()}
      ${regole()}
      ${calendario()}
    </main>`;
    appenaAperto = false;
    return html;
  },
  mount(root, ctx) {
    // l'amico può entrare mentre la pagina è aperta: dati di più di 20 secondi si ricaricano
    carica(ctx, !!st.preso && Date.now() - st.preso > 20000);
    if (!visto) {
      visto = () => { if (document.visibilityState === 'visible' && location.hash.startsWith(COPPIA.href) && Date.now() - st.preso > 20000) carica(vistoCtx, true); };
      document.addEventListener('visibilitychange', visto);
    }
    vistoCtx = ctx;
    // l'amico entra o sceglie dal suo telefono mentre questa pagina resta aperta:
    // ogni 15 secondi si ricontrolla, solo finché manca qualcosa e la sfida è aperta
    if (!giro) {
      giro = setInterval(() => {
        if (!location.hash.startsWith(COPPIA.href)) { clearInterval(giro); giro = null; return; }
        const k = st.coppia;
        if (document.visibilityState !== 'visible' || !k || chiusa() || lavoro || aprendo || caricando) return;
        if (st.pacco && !st.pacco.scelta) return; // sta scegliendo: la pagina non si ridisegna sotto il dito
        if (k.compagno && k.compagno_scelta) return;
        if (Date.now() - st.preso >= 15000) carica(vistoCtx, true);
      }, 5000);
    }
    const passo = async (fn, ok) => {
      if (lavoro) return;
      lavoro = true; ctx.render();
      try { await fn(); if (ok) ctx.toast(ok); } catch (e) { ctx.toast(e.message); }
      lavoro = false;
      await carica(ctx, true);
    };
    root.querySelector('[data-riprova]')?.addEventListener('click', () => carica(ctx, true));
    root.querySelector('[data-crea]')?.addEventListener('click', () => passo(() => remote.nataleCoppiaCrea(SFIDA)));
    root.querySelector('[data-entra]')?.addEventListener('click', (ev) => {
      const c = ev.currentTarget.dataset.entra;
      passo(async () => { await remote.nataleCoppiaEntra(SFIDA, c); dimenticaCoppia(); }, 'Siete in coppia!');
    });
    root.querySelector('[data-codice]')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const c = String(new FormData(ev.currentTarget).get('c') || '').trim().toUpperCase();
      if (!/^[A-Z0-9]{6}$/.test(c)) { ctx.toast('Il codice è di 6 lettere o numeri'); return; }
      passo(async () => { await remote.nataleCoppiaEntra(SFIDA, c); dimenticaCoppia(); }, 'Siete in coppia!');
    });
    root.querySelector('[data-lascia]')?.addEventListener('click', () => passo(() => remote.nataleCoppiaLascia(SFIDA), 'Coppia lasciata'));
    root.querySelector('[data-invita]')?.addEventListener('click', async (ev) => {
      const testo = `Facciamo coppia nella Coppia di Natale di Fantatitano? Un giocatore a sorpresa a testa, sommiamo i punti della 14ª: in palio una maglietta a testa. Entra qui: ${link(ev.currentTarget.dataset.invita)} (oppure scrivi il codice ${ev.currentTarget.dataset.invita} nella pagina della Coppia di Natale)`;
      if (navigator.share) { try { await navigator.share({ text: testo }); } catch { /* annullato */ } return; }
      try { await navigator.clipboard.writeText(testo); ctx.toast('Link copiato: mandalo al tuo amico'); } catch { ctx.toast(testo); }
    });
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
        ctx.toast(st.coppia?.compagno ? 'Giocatore tenuto!' : 'Giocatore tenuto: ora manca il tuo amico');
        carica(ctx, true);
      } catch (e) { ctx.toast(e.message); carica(ctx, true); }
      ctx.render();
    });
  },
};

/** Per le prove: si riparte da zero. */
export function azzera() { st = vuoto(); aprendo = false; tocco = null; appenaAperto = false; caricando = false; lavoro = false; }
