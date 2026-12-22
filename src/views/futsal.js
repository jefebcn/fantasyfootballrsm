/**
 * La sezione Futsal (FUTSAL.md). Per ora vive solo sul ramo `futsal` ed e'
 * nascosta: si apre con ?futsal=1 nell'indirizzo, si richiude con ?futsal=0
 * (vedi futsalAttivo).
 *
 * Dal 29/10/2026 e' costruita sul modello di FUTSAL.md § 13: una
 * rosa comprata con i crediti, quotazioni che si muovono dopo ogni giornata,
 * il campo con schema, sesto uomo e panchina, le statistiche dei giocatori
 * con il loro profilo, i campionati principali in home e il regolamento a
 * capitoli. Senza il server futsal la squadra si salva sul telefono.
 */
import { CLUBS } from '../data.js';
import * as Stato from '../state.js';
import { esc, fmt, icon, sec, tile, dateIt, timeIt, empty, crest } from '../ui.js';
import * as F from '../futsal.js';
import * as FS from '../futsal-server.js';
import * as V from '../futsal-valori.js';
import { magliaFs, logoFs, caricaFs, personaggioFs } from '../futsal-grafica.js';
import * as FB from './futsal-benvenuto.js';
import { futsalPerTutti } from '../lancio-futsal.js';
import { chiediDopoIlSalvataggio } from './chiedi-avvisi.js';
import { cornice, contaCornice } from '../sponsor-cornice.js';
import { filaPartner, contaFila } from '../sponsor-partner.js';
import { riquadroNatale } from '../natale.js';
import { ricordaPersonaggio, PERSONAGGI_FUTSAL_DA, RUOLI_STAFF } from './personaggio.js';
import { PERSONAGGI_URL, esempiPersonaggi, staffDelClub } from '../config.js';

/**
 * Lo stemma di una squadra del FantaFutsal. Con l'AURA DEL TITANO (3 amici
 * portati al futsal con la squadra in campo, futsal-15; Alex 01/12: «qualcosa
 * che splende, che si veda in tutte le leghe») ha un alone d'oro che gira e
 * una scintilla: ovunque compaia la squadra, home, classifiche, leghe, coppa.
 */
const stemmaSq = (s, cls = '') => {
  const c = crest({ color: s?.colore, initials: s?.iniziali }, cls);
  return FS.aura(s?.user_id) ? `<span class="fs-aura" title="Aura del Titano: ha portato 3 amici al FantaFutsal">${c}<i class="fs-scintilla" aria-hidden="true"></i></span>` : c;
};
import { controllaFormazione, punteggioFormazione, REGOLE_FUTSAL as R } from '../futsal-engine.js';
import { classificaSomma, classificaScontri, calendarioTesta, coppa, formatoCoppa, COPPA, SERIE, giornateSerie } from '../futsal-gare.js';

const CHIAVE = 'fcs:futsal';
const LOCALI = 'fcs:futsal:squadre';

/**
 * L'interruttore che tiene nascosta la sezione a chi non la deve vedere.
 *
 * PRIMA DEL LANCIO la vede solo il proprietario dell'app (Alex, 21/11: «lo
 * deve vedere solo lui»), che la prova dal vivo su fantatitano.site: non gli
 * altri amministratori, non gli utenti. ?futsal=1 non apre niente a nessun
 * altro; ?futsal=0 la spegne anche al proprietario. Le prove col server finto
 * (prove/futsal*.cjs) la accendono con window.__PROVA_FUTSAL__ e ?futsal=1.
 *
 * AL LANCIO (Alex, 26/11: 1° dicembre alle 8, ora italiana) si apre da sola a
 * tutti, senza un aggiornamento quel giorno: la data sta in src/lancio-futsal.js
 * (futsalPerTutti). ?futsal=0 la spegne comunque.
 */
export function futsalAttivo() {
  let v = null;
  try { v = localStorage.getItem(CHIAVE); } catch { /* senza storage decide il profilo */ }
  if (v === '0') return false;
  if (futsalPerTutti()) return true;
  if (Stato.isOwner()) return true;
  return v === '1' && typeof window !== 'undefined' && window.__PROVA_FUTSAL__ === true;
}
/** ?futsal=1 accende, ?futsal=0 spegne: da chiamare all'avvio. */
export function leggiInterruttore() {
  const m = /[?&#]futsal=([01])\b/.exec(`${location.search}&${location.hash}`);
  if (!m) return;
  try { localStorage.setItem(CHIAVE, m[1]); } catch { /* senza storage resta come dice il profilo */ }
}

/** Le icone disegnate per il futsal (media/icone/futsal), colorate dalla CSS come quelle del calcio. */
export const maskFs = (name, cls = '') => `<i class="mi ${cls}" style="--m:url(/media/icone/futsal/${name}.svg)"></i>`;

/** Calcio | Futsal, in cima alle due home. Per il proprietario e i tester della beta in mezzo c'e' anche il gioco
 *  (Alex, 16/12), che dal 17/12 si chiama TITAN DECK: sotto /gioco/ (repository fantatitano-gioco), che controlla
 *  da se' chi entra. Chi entra nella beta con un invito lo vede alla prossima apertura dell'app. */
const theGame = () => (Stato.vedeTreTorri() ? `<a role="tab" class="sport-gioco" href="/gioco/nuova/">TITAN DECK</a>` : '');
export const selettore = (sport) => `<div class="seg seg-cls sport-sw" role="tablist" aria-label="Sport">
  <a role="tab" class="${sport === 'calcio' ? 'on' : ''}" href="#/">Calcio</a>${theGame()}
  <a role="tab" class="${sport === 'futsal' ? 'on' : ''}" href="#/futsal">${maskFs('pallone')}Futsal</a></div>`;

/** Il colore della barra del telefono dentro il futsal (styles/futsal-tema.css). */
export const COLORE_BARRA = '#111111';

// ---------------------------------------------------------------- piccoli pezzi
const colore = new Map(CLUBS.map((c) => [c.id, c]));
const nomeSq = (id) => F.squadra.get(id)?.nome || id;
// Lo stemma Fantatitano della squadra (di fantasia, lo stesso del calcio: media/stemmi);
// il tondo con la sigla resta per chi non ha uno stemma.
const CON_STEMMA = new Set(F.SQUADRE.map((s) => s.id));
const stemma = (id, cls = 'fs-crest') => {
  if (CON_STEMMA.has(id)) return `<img class="fs-stemma ${cls}" src="./media/stemmi/${encodeURIComponent(id)}-mini.webp" alt="" width="31" height="34" decoding="async">`;
  const c = colore.get(id); return crest({ color: c?.color, initials: c?.shortName || String(id).slice(0, 3).toUpperCase() }, cls);
};
const nomeG = (g) => F.nomeBreve(g);
const ruoloChip = (r) => `<span class="rl rl-${r === 'P' ? 'p' : r === 'D' ? 'd' : 'a'}">${r}</span>`;
// Nelle liste la maglia della squadra (Alex, 21/11: «al posto della lettera»), col ruolo piccolo nell'angolo.
const magliaRiga = (club, num, r, id = '') => `<span class="fs-mgr">${maglietta(club, r === 'P' ? 'P' : num, '', '', r === 'P' ? '' : id)}${ruoloChip(r)}</span>`;
const RUOLI = { P: 'Porta', D: 'Difensore', A: 'Attaccante' };
const PLURALE = { D: 'Difensori', A: 'Attaccanti' };
const cr = (x) => fmt(x, 1);
const piu = (x) => (x > 0 ? `+${fmt(x, 1)}` : x < 0 ? `−${fmt(-x, 1)}` : '0,0');
/** Il colore del punteggio, a fasce. */
const fascia = (p) => (p == null ? 'fp-n' : p < 6 ? 'fp-r' : p < 9 ? 'fp-g' : 'fp-v');
const punti = (p, extra = '') => `<span class="fp ${fascia(p)}${extra}">${p == null ? '–' : fmt(p)}</span>`;
const nomeId = (id) => (V.ePorta(id) ? `Porta ${nomeSq(id.slice(2))}` : nomeG(F.giocatore(id)));
const clubId = (id) => (V.ePorta(id) ? id.slice(2) : F.giocatore(id)?.club);
/** I cognomi dei portieri di una squadra, per la sua Porta: «Di Gilio, Zavoli». */
const nomiPortieri = (club) => F.portieri(club).map((g) => g.cognome).join(', ');
const profilo = (id) => `#/futsal/giocatore/${encodeURIComponent(id)}`;

/** «tra 9 ore», «tra 2 giorni», «tra 25 minuti». */
function traQuanto(d) {
  const m = Math.round((d.getTime() - Date.now()) / 60000);
  if (m < 60) { const k = Math.max(1, m); return `tra ${k} ${k === 1 ? 'minuto' : 'minuti'}`; }
  const h = Math.round(m / 60);
  if (h < 36) return `tra ${h} ${h === 1 ? 'ora' : 'ore'}`;
  return `tra ${Math.round(h / 24)} giorni`;
}
const quando = (d) => `${dateIt(d.toISOString())} alle ${timeIt(d.toISOString())}`;

/** La giornata da preparare: la prima che si chiude nel futuro. */
function daPreparare() {
  for (let n = 1; n <= F.GIORNATE; n++) { const c = F.chiusura(n); if (c && c.getTime() > Date.now()) return n; }
  return null;
}
/** Lo stato del mercato per la giornata n (§ 13.7). */
function mercato(n) {
  const c = F.chiusura(n);
  if (!c) return { aperto: false, stato: 'chiuso', testo: 'Date non ancora fissate' };
  const provvisoria = F.chiusuraProvvisoria(n);
  // una chiusura provvisoria passata senza date vere: non si sta giocando, la FSGC è in ritardo
  if (c.getTime() <= Date.now()) {
    // dopo l'ultima giornata non c'è più niente da giocare: lo si dice, invece di «si gioca»
    if (n >= F.GIORNATE && F.conclusa(n)) return { aperto: false, stato: 'chiuso', fine: true, testo: 'Stagione finita: ci vediamo alla prossima' };
    return { aperto: false, stato: 'chiuso', testo: provvisoria ? 'Date non ancora fissate' : `Chiuso ${quando(c)}: ${n >= F.GIORNATE ? 'ultima giornata' : 'si gioca'}` };
  }
  if (!V.quotazioniPronte(n)) {
    // la prima rosa si compra sempre, ai prezzi di oggi (Alex, 25/11: dal lancio
    // arriva gente nuova tutti i giorni). Chi ha già una squadra aspetta i referti.
    if (!inVigore(n - 1)) return { aperto: true, stato: 'aperto', provvisorio: true, testo: `Si chiude ${traQuanto(c)} · prezzi provvisori fino ai referti della ${n - 1}ª` };
    return { aperto: false, stato: 'attesa', testo: `Riapre con i referti della ${n - 1}ª${quandoReferti(n - 1) ? `, di solito ${quandoReferti(n - 1)} nel pomeriggio` : ''}` };
  }
  return { aperto: true, stato: 'aperto', testo: `Si chiude ${traQuanto(c)}${provvisoria ? ' (data provvisoria: le partite non hanno ancora una data ufficiale)' : ''}` };
}

/**
 * Il giorno in cui di solito arrivano i referti della giornata g: il pomeriggio
 * dopo la sua ultima partita (misurato: da 11 a 22 ore dopo, 18 per
 * Juvenes–Folgore dell'11ª). «ven 27/11», o '' se le date non ci sono.
 */
function quandoReferti(g) {
  const fine = F.ultimaPartita(g);
  return fine ? dateIt(new Date(fine.getTime() + 86400e3).toISOString()) : '';
}
/**
 * Un voto che non c'è ancora, a giornata in corso: chi riposa prende la media
 * solo a giornata finita, e chi gioca più tardi aspetta il referto. Per tutti
 * e due il motore dice «la squadra non gioca» e 0 punti, che letto a metà
 * giornata sembrava un senza voto vero (Alex, 26/11). Ritorna null se il voto
 * c'è, o se è un senza voto vero (non convocato, giornata finita).
 */
function attesa(n, riga) {
  if (!n || !riga?.voto?.sv || riga.voto.motivo !== 'la squadra non gioca' || F.conclusa(n)) return null;
  const club = riga.club || F.giocatore(riga.id)?.club;
  if (F.riposa(n).includes(club)) return { breve: 'R', testo: 'riposa · a fine giornata prende la media' };
  const p = F.PARTITE.find((x) => x.g === n && (x.casa === club || x.ospite === club));
  if (p?.quando && new Date(p.quando).getTime() > Date.now()) return { breve: timeIt(p.quando), testo: `gioca ${dateIt(p.quando)} alle ${timeIt(p.quando)} · voto col referto` };
  return { breve: '…', testo: 'voto in arrivo col referto ufficiale' };
}
/** Quante partite della giornata n aspettano ancora il referto. */
const senzaReferto = (n) => F.PARTITE.filter((p) => p.g === n && !F.referto(n, p.casa)).length;

/** Chi fa la prima rosa mentre la giornata prima si gioca ancora: compra ai prezzi di oggi. */
function primaGiornata(n, m) {
  if (!m.provvisorio) return '';
  const giorno = quandoReferti(n - 1);
  return `<div class="a-card fs-hero"><h3>La tua prima giornata è la ${n}ª</h3><p class="small muted">La ${n - 1}ª si sta ancora giocando: compri ai prezzi di oggi. Coi referti ufficiali, di solito il pomeriggio del giorno dopo l'ultima partita${giorno ? ` (${giorno})` : ''}, i prezzi cambiano; fino alla chiusura la prima rosa si rifà gratis quante volte vuoi.</p></div>`;
}

// ---------------------------------------------------------------- la squadra, sul server o sul telefono
function locali() { try { return JSON.parse(localStorage.getItem(LOCALI)) || {}; } catch { return {}; } }
function scriviLocale(n, f) { const t = locali(); t[n] = f; try { localStorage.setItem(LOCALI, JSON.stringify(t)); } catch { /* niente */ } }
const sulServer = () => FS.stato().attivo;
/** La squadra in vigore alla giornata k (l'ultima salvata fino a k). */
function inVigore(k) {
  if (sulServer()) return FS.inVigore(k);
  const t = locali();
  for (let i = k; i >= 1; i--) if (t[i]?.D) return t[i];
  return null;
}
const salvataIn = (k) => (sulServer() ? FS.formazioneDi(k) : locali()[k] || null);
const bilancioOra = (n, bozza) => V.bilancio(inVigore, n, bozza);
function risultatoDi(k) {
  if (sulServer()) return FS.risultato(k);
  const f = inVigore(k);
  if (!f || !F.giocate().includes(k)) return null;
  const v = F.votiGiornata(k);
  return punteggioFormazione(FS.perMotore(f), { porta: v.porta.get(f.porta), giocatori: v.giocatori }, { malus: bilancioOra(k).malus });
}

/** Il riquadro d'iscrizione: nome della squadra e squadra del cuore. */
const iscrizione = (titolo = 'Crea la tua squadra') => `<div class="a-card fs-iscriviti">
  <span class="chip">FantaFutsal 2026/27 · gratis · stesso account del calcio</span>
  <h3>${titolo}</h3>
  <p class="small muted">Il nome lo vedranno gli altri in classifica. La squadra del cuore ti mette nel suo campionato dei tifosi.</p>
  <input class="field-input" id="fs-squadra" placeholder="Nome della tua squadra" maxlength="30" autocomplete="off">
  <select class="select" id="fs-cuore" aria-label="Squadra del cuore"><option value="">Squadra del cuore (facoltativa)</option>${F.SQUADRE.map((s) => `<option value="${s.id}">${esc(s.nome)}</option>`).join('')}</select>
  <button class="a-btn big" id="fs-iscriviti">Iscriviti e crea la squadra</button></div>`;
// I colori delle squadre: chi si iscrive ne riceve uno dal nome (prima tutte uguali), e lo cambia quando vuole.
const COLORI = ['#1B84C6', '#D7263D', '#2E933C', '#F4A300', '#6A4C93', '#0B3C5D', '#E85D04', '#00A6A6', '#8B5E34', '#C2185B', '#4E7D1E', '#111111'];
const coloreDi = (nome) => COLORI[[...String(nome)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % COLORI.length];

/** Il foglio «La tua squadra»: nome e colore. */
function foglioSquadra(ctx) {
  const io = FS.io(); if (!io) return;
  let scelto = io.colore;
  const disegna = () => ctx.sheet(`<div class="fs-modale"><h3>La tua squadra</h3>
    <p class="sheet-sub">Il nome e il colore li vedono tutti in classifica e nelle leghe.</p>
    <input class="field-input" id="fs-nuovo-nome" maxlength="30" value="${esc(io.squadra)}" autocomplete="off" aria-label="Nome della squadra">
    <div class="fs-colori" role="radiogroup" aria-label="Colore">${COLORI.map((c) => `<button type="button" role="radio" aria-checked="${c === scelto}" aria-label="Colore ${c}" data-colore="${c}" class="${c === scelto ? 'on' : ''}" style="background:${c}"></button>`).join('')}</div>
    <button class="a-btn big" id="fs-salva-squadra">Salva</button></div>`);
  disegna();
  const sh = document.getElementById('sheet');
  sh.onclick = async (e) => {
    const c = e.target.closest('[data-colore]');
    if (c) { const nome = sh.querySelector('#fs-nuovo-nome').value; scelto = c.dataset.colore; disegna(); sh.querySelector('#fs-nuovo-nome').value = nome; return; }
    if (!e.target.closest('#fs-salva-squadra')) return;
    const nome = sh.querySelector('#fs-nuovo-nome').value.trim();
    if (nome.length < 2) { ctx.toast('Scrivi il nome della squadra'); return; }
    e.target.disabled = true;
    try { await FS.aggiornaSquadra(nome, scelto); ctx.sheet(null); ctx.toast('Squadra aggiornata'); ctx.render(); }
    catch (err) { ctx.toast(err.message); e.target.disabled = false; }
  };
}

function montaIscrizione(root, ctx) {
  root.querySelector('#fs-iscriviti')?.addEventListener('click', async (e) => {
    const nome = root.querySelector('#fs-squadra').value.trim();
    if (nome.length < 2) { ctx.toast('Scrivi il nome della squadra'); return; }
    e.target.disabled = true;
    try { await FS.iscriviti(nome, coloreDi(nome), root.querySelector('#fs-cuore').value || null); { const k = daPreparare() || F.giornataCorrente(); ctx.toast(mercato(k).aperto ? 'Iscritto: ora compra la tua rosa' : `Iscritto: la tua prima giornata è la ${k}ª`); } ctx.go('futsal/squadra'); } catch (err) { ctx.toast(err.message); e.target.disabled = false; }
  });
}

/** Il gioco in quattro passi, come schermate di benvenuto. */
const comeSiGioca = () => `<div class="fs-intro">
  ${[['shirt', 'Crea la tua squadra', `${R.budget} crediti per comprare la Porta di una squadra e 8 giocatori veri del futsal di San Marino: 4 difensori e 4 attaccanti.`],
    ['users', 'Sfida gli altri', 'Classifica generale, campionato dei tifosi, le tre Serie, la Coppa FantaFutsal e le leghe con gli amici: tutte con la stessa squadra.'],
    ['edit', 'Gestisci la rosa', 'Ogni giornata scegli schema, chi va in campo, sesto uomo e capitano. Tra una giornata e l\'altra compri e vendi.'],
    ['votes', 'Punti dai referti', 'I punti arrivano dai referti ufficiali: convocazioni, risultato, gol e cartellini. Le quotazioni salgono e scendono con le prestazioni.']]
    .map(([ic, t, d], i) => `<div class="fs-passo"><i>${i + 1}</i>${icon(ic)}<b>${t}</b><p>${d}</p></div>`).join('')}
  <a class="fs-link" href="#/futsal/regolamento">Il regolamento completo ${icon('chev', 'ic sm')}</a></div>`;

/** Per il menu laterale (app.js): chi sei nel futsal. */
export function menuFutsal() {
  const io = FS.io();
  return { iscritto: !!io, squadra: io?.squadra || '', stemma: io ? stemmaSq(io, 'md') : '' };
}
/** Per la barra in basso: un iscritto senza squadra, con il mercato aperto. */
export function formazioneMancante() {
  if (!FS.stato().attivo || !FS.io()) return false;
  const n = daPreparare();
  return !!n && mercato(n).aperto && !inVigore(n);
}

/** Carica i dati del server la prima volta e ridisegna, se si e' ancora li'. */
let ctxAttivo = null;
// dopo una ricarica automatica si ridisegna la schermata del futsal aperta, se non si sta scrivendo
FS.quandoRicarica(() => {
  if (!ctxAttivo || !location.hash.startsWith('#/futsal')) return;
  const a = document.activeElement;
  if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
  if (document.getElementById('sheet')?.classList.contains('on')) return;
  if (document.querySelector('.fsb')) return; // il benvenuto aperto non si ridisegna a metà
  ctxAttivo.render();
});
function caricaE(ctx) {
  ctxAttivo = ctx;
  if (FS.stato().caricato) return;
  const h = location.hash;
  // si ridisegna solo a dati arrivati: se carica() torna senza aver caricato
  // (niente sessione, niente server) il render rifarebbe il mount e di nuovo questo, senza fine
  FS.carica().then(() => { if (location.hash === h && FS.stato().caricato) ctx.render(); });
}

// ---------------------------------------------------------------- statistiche di comodo
const st = () => F.statistiche();
const sp = () => F.statistichePorte();
/** Media punti e presenze di un id (giocatore o Porta). */
function numeri(id) {
  if (V.ePorta(id)) { const x = sp().get(id.slice(2)); return { media: x?.media || 0, presenze: x?.partite || 0, punti: x?.punti || 0, trend: x?.trend || [] }; }
  const x = st().get(id); return { media: x?.media || 0, presenze: x?.presenze || 0, punti: x?.punti || 0, trend: x?.trend || [], ...x };
}
/** «In forma»: nelle ultime tre giocate ha fatto meglio della sua media di prima. */
function inForma(id) {
  const t = numeri(id).trend.filter((x) => x.punti != null && !x.riposo).map((x) => x.punti);
  if (t.length < 4) return false;
  const ultime = t.slice(-3), prima = t.slice(0, -3);
  const m = (a) => a.reduce((s, x) => s + x, 0) / a.length;
  return m(ultime) >= m(prima) + 1.5;
}
/** La partita del club nella giornata n: «vs Folgore», «@ Murata», «riposa». */
function avversario(club, n) {
  const p = F.PARTITE.find((x) => x.g === n && (x.casa === club || x.ospite === club));
  if (!p) return 'riposa';
  return p.casa === club ? `vs ${nomeSq(p.ospite)}` : `@ ${nomeSq(p.casa)}`;
}

// ---------------------------------------------------------------- home
/**
 * «Il tuo personaggio, ora anche nel futsal» (Alex, 15/12): da martedì 15/12
 * («già da oggi»), sotto il Natale. Sparisce con «Non gioco» o quando da questo
 * telefono la richiesta e' partita (come il banner della Home del calcio).
 */
const NO_PG_FS = 'ft.pg-futsal-no';
function invitoPersonaggioFs(ora = Date.now()) {
  if (ora < PERSONAGGI_FUTSAL_DA || ricordaPersonaggio()) return '';
  try { if (localStorage.getItem(NO_PG_FS)) return ''; } catch { /* niente */ }
  const e = esempiPersonaggi()[0];
  return `<div class="a-card invito-pg fs-invito-pg">
    ${e ? `<i class="cp-ico pg-mini"><img src="${esc(PERSONAGGI_URL + e.file)}" alt="" width="56" height="64" decoding="async"></i>` : ''}
    <div class="cp-txt"><b>Il tuo personaggio, ora anche nel futsal</b>
      <span>Giochi nel futsal di San Marino? Ti disegniamo un personaggio che ti somiglia, con la maglia della tua squadra. Compare accanto al tuo nome nel FantaFutsal.</span>
      <div class="cp-btn"><a class="a-btn" href="#/personaggio">Lo voglio</a><button class="a-btn sec" type="button" data-pg-fs-no>Non gioco</button></div>
    </div>
  </div>`;
}
// dopo il benvenuto («Crea la tua squadra») la home si apre sull'iscrizione
let versoIscrizione = false;
/** Il benvenuto rivisto dal Regolamento, o da chi ha già la squadra. */
export const futsalBenvenuto = {
  title: 'Benvenuto nel FantaFutsal', appbar: 'none', nav: false,
  render() { return `<main class="a-body fs">${FB.benvenutoHtml({ fine: FS.io() ? 'Vai al FantaFutsal' : 'Crea la tua squadra' })}</main>`; },
  mount(root, ctx) { FB.montaBenvenuto(root, (finito) => { if (finito && !FS.io()) versoIscrizione = true; ctx.go('futsal'); }); },
};
export const futsalHome = {
  title: 'Futsal', appbar: 'futsal', sub: () => 'Futsal di San Marino',
  render() {
    const srv = FS.stato();
    const io = FS.io();
    const nuovo = srv.attivo && srv.caricato && !io;
    const n = daPreparare() || F.giornataCorrente();
    const m = mercato(n);
    const ultima = F.giocate().at(-1);
    const ids = srv.iscritti.map((x) => x.user_id);
    const giocate = F.giocate();
    const posto = (lista, gg) => { const r = classificaSomma(lista, gg, FS.punti).find((x) => x.id === io?.user_id); return r ? `${r.posto}º su ${lista.length}` : `${lista.length} squadre`; };
    const serieOra = SERIE.find((s) => n <= s.a) || SERIE.at(-1);
    const cuore = io?.club_cuore;
    const tifosi = cuore ? srv.iscritti.filter((x) => x.club_cuore === cuore).map((x) => x.user_id) : [];
    const mia = io ? inVigore(n) : (srv.attivo ? null : inVigore(n));
    const b = mia ? bilancioOra(n) : null;
    const rUltima = ultima && (io || !srv.attivo) ? risultatoDi(ultima) : null;
    return `<main class="a-body fs">
      ${nuovo && !FB.visto() ? FB.benvenutoHtml() : ''}
      ${selettore('futsal')}
      ${riquadroNatale()}
      ${invitoPersonaggioFs()}
      ${srv.attivo && F.conclusa(F.GIORNATE) ? fineStagione(ids) : ''}
      ${nuovo ? `<div class="fs-benvenuto">${logoFs('grande')}<p>Il fanta del futsal di San Marino</p></div>${comeSiGioca()}${iscrizione()}` : ''}
      ${io || !srv.attivo ? `<div class="fs-banda">
        <a class="fs-banda-top" href="#/futsal/squadra">${io ? stemmaSq(io) : stemma('cailungo')}<div><b>${esc(io?.squadra || 'La mia squadra')}</b><span>${io ? 'rosa e formazione' : 'sul telefono'}</span></div>${icon('chev', 'ic sm')}</a>
        ${io && srv.attivo ? bandaLeghe(srv, posto(ids, giocate)) : ''}</div>
        ${rUltima ? bloccoUltima(ultima, rUltima, io ? ids : []) : ''}
        ${bloccoProssima(n, m, mia, b)}` : ''}
      ${!nuovo ? sec('Campionati principali') : ''}
      ${!nuovo ? `<div class="a-card fs-list fs-camp">
        <a class="vr" href="#/futsal/classifica/generale">${icon('globe')}<span class="nm"><b>Generale</b><span>tutte le squadre · dalla 1ª</span></span><span class="ev">${srv.attivo ? posto(ids, giocate) : ''}</span>${icon('chev', 'ic sm')}</a>
        ${cuore ? `<a class="vr" href="#/futsal/classifica/tifosi-${cuore}">${stemma(cuore)}<span class="nm"><b>Tifosi ${esc(nomeSq(cuore))}</b><span>chi ha la tua squadra del cuore</span></span><span class="ev">${posto(tifosi, giocate)}</span>${icon('chev', 'ic sm')}</a>` : ''}
        <a class="vr" href="#/futsal/classifica/${serieOra.id}">${icon('flag')}<span class="nm"><b>${serieOra.nome}</b><span>giornate ${serieOra.da}–${serieOra.a} · classifica a parte</span></span><span class="ev">${srv.attivo ? posto(ids, giornateSerie(serieOra).filter((g) => giocate.includes(g))) : ''}</span>${icon('chev', 'ic sm')}</a>
        <a class="vr" href="#/futsal/coppa">${icon('cup')}<span class="nm"><b>Coppa FantaFutsal</b><span>gironi dalla ${COPPA.preliminari[0]}ª, finale alla ${COPPA.finale}ª</span></span><span class="ev"></span>${icon('chev', 'ic sm')}</a>
      </div>
      ${sec('I miei campionati')}
      ${FS.invitoInSospeso() ? `<a class="a-card fs-hero fs-invitato" href="#/futsal/leghe" style="text-decoration:none;color:inherit"><h3>Hai un invito in una lega</h3><p class="small muted">Tocca per entrare con la tua squadra.</p></a>` : ''}
      ${srv.leghe.length ? `<div class="a-card fs-list">${srv.leghe.map(rigaLega).join('')}</div>` : ''}
      <div class="a-card fs-crea"><b>Entra in una lega pubblica o creane una con gli amici</b><div><a class="a-btn" href="#/futsal/leghe" data-vai-leghe="pubbliche">Pubbliche</a><a class="a-btn sec" href="#/futsal/leghe" data-vai-leghe="private">Con gli amici</a></div></div>
      ${io && srv.attivo ? cartaInviti(io) : ''}` : ''}
      ${filaPartner('fila_futsal')}
      ${ultima ? leader(ultima) : ''}
      ${sec('Le partite', `${n}ª giornata`)}
      <div class="a-card fs-list">${F.PARTITE.filter((p) => p.g === n).map((p) => `<div class="fs-match">${stemma(p.casa)}<b>${esc(nomeSq(p.casa))}</b>${centroPartita(p)}<b class="r">${esc(nomeSq(p.ospite))}</b>${stemma(p.ospite)}</div>`).join('')}
        <p class="small muted" style="padding:8px 12px;margin:0">Riposa: ${esc(F.riposa(n).map(nomeSq).join(', '))}</p></div>
      ${io ? '<button class="a-btn sec fs-modifica" id="fs-modifica-squadra" type="button">Nome e colore della squadra</button>' : ''}
      ${nuovo ? '' : comeSiGioca()}
    </main>`;
  },
  mount(root, ctx) {
    caricaE(ctx); montaIscrizione(root, ctx);
    contaFila(root);   // i partner (101)
    const ioFs = FS.io()?.user_id;
    if (tragDi !== ioFs) { tragFs = undefined; tragDi = ioFs; }
    if (tragFs === undefined && ioFs && FS.stato().attivo) { tragFs = null; FS.traguardoInviti().then((x) => { if (x && tragDi === ioFs) { tragFs = x; ctx.render(); } }); }
    root.querySelector('#fs-inv-condividi')?.addEventListener('click', async () => {
      const text = testoInvito();
      if (navigator.share) { try { await navigator.share({ title: 'FantaFutsal', text }); } catch { /* annullato */ } return; }
      try { await navigator.clipboard.writeText(text); ctx.toast('Link copiato: incollalo dove vuoi'); } catch { ctx.toast(FS.linkAmici()); }
    });
    FB.montaBenvenuto(root, (finito) => { if (finito) versoIscrizione = true; ctx.render(); });
    if (versoIscrizione && root.querySelector('#fs-squadra')) {
      versoIscrizione = false;
      const c = root.querySelector('.fs-iscriviti'); c?.scrollIntoView({ block: 'center' });
      setTimeout(() => root.querySelector('#fs-squadra')?.focus({ preventScroll: true }), 300);
    }
    root.querySelector('#fs-modifica-squadra')?.addEventListener('click', (e) => { e.preventDefault(); foglioSquadra(ctx); });
    root.querySelectorAll('[data-vai-leghe]').forEach((a) => a.addEventListener('click', () => { vistaLeghe = a.dataset.vaiLeghe; }));
    root.querySelector('[data-pg-fs-no]')?.addEventListener('click', () => { try { localStorage.setItem(NO_PG_FS, '1'); } catch { /* niente */ } ctx.render(); });
  },
};

/** Le leghe in cui sei (il server manda già solo quelle, ma meglio non fidarsi). */
const mieLeghe = (srv) => srv.leghe.filter((l) => FS.membriDi(l.id).includes(FS.io()?.user_id));

/** La tua posizione in una lega: somma dei punti dalla sua giornata, o scontri diretti. */
function postoLega(l) {
  const me = FS.io()?.user_id;
  const membri = FS.membriDi(l.id);
  if (l.tipo === 'testa') {
    if (!l.avvio_giornata) { const pt = partenzaTesta(l); return `${membri.length} squadre · ${pt ? `parte dalla ${pt.g}ª` : 'da avviare'}`; }
    const { classifica } = classificaScontri(l.membri_avvio, calendarioTesta(l.membri_avvio, l.avvio_giornata), FS.punti, { mediaAlRiposo: true });
    const r = classifica.find((x) => x.id === me);
    return r ? `${r.posto}º su ${classifica.length}` : `${classifica.length} squadre`;
  }
  const gg = F.giocate().filter((g) => g >= dalla(l));
  if (!gg.length) return `${membri.length} squadre · dalla ${dalla(l)}ª`;
  const r = classificaSomma(membri, gg, FS.punti).find((x) => x.id === me);
  return r ? `${r.posto}º su ${membri.length}` : `${membri.length} squadre`;
}

/**
 * Sotto il nome della squadra: la classifica generale, dove ci sono tutti e
 * dove vanno i premi, e le leghe fra amici in cui sei, con la tua posizione.
 * Niente lega pubblica qui (Alex, 01/12: «lasciamo la classifica generale»).
 */
/**
 * IL TRAGUARDO INVITI DEL FUTSAL (futsal-15, Alex 01/12: «un premio per chi
 * invita amici che iniziano a giocare, link da mandare su WhatsApp e un
 * contatore; 3 amici attivi con una squadra»). Il link personale ricorda chi
 * l'ha mandato fino all'iscrizione; vale l'amico che ha la squadra in campo in
 * almeno una giornata chiusa. Il premio lo consegna Alex dall'elenco in console.
 */
export const PREMIO_MAGLIETTA = 'la maglietta Fantatitano x SanderBV';
let tragFs, tragDi;     // tragFs: undefined = da chiedere, null = il database non lo sa ancora; tragDi: di chi è (cambio di account)
const testoInvito = () => `Gioca con me al FantaFutsal, il fanta gratis del futsal di San Marino: fai la tua squadra con 70 crediti e sfidiamoci 👉 ${FS.linkAmici()}`;
function cartaInviti(io) {
  const { amici = 0, attivi = 0, aura = 3, maglietta = 10 } = tragFs || {};
  const conAura = attivi >= aura, conMaglia = attivi >= maglietta;
  const meta = conAura ? maglietta : aura, n = Math.min(attivi, meta), fermi = amici - attivi;
  // l'anteprima: il proprio stemma con l'aura, spento finché non si arriva a 3
  const anteprima = `<span class="fs-aura${conAura ? '' : ' spenta'}">${crest({ color: io.colore, initials: io.iniziali }, 'fs-crest')}<i class="fs-scintilla" aria-hidden="true"></i></span>`;
  return `<div class="a-card fs-inviti${conAura ? ' fatto' : ''}">
    <div class="fs-inv-testa">${icon('userplus')}<b>Porta i tuoi amici al FantaFutsal</b><span class="num">${n} su ${meta}</span></div>
    <div class="fs-inv-barra" role="progressbar" aria-valuemin="0" aria-valuemax="${meta}" aria-valuenow="${n}" aria-label="Amici attivi" style="grid-template-columns:repeat(${meta},1fr)">${Array.from({ length: meta }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div>
    <div class="fs-inv-premi">
      <div class="fs-inv-premio${conAura ? ' preso' : ''}">${anteprima}<div><b>${aura} amici · Aura del Titano</b><span>${conAura ? 'Ce l\'hai: il tuo stemma splende d\'oro' : 'Il tuo stemma splende d\'oro'} in tutte le classifiche e le leghe del futsal.</span></div></div>
      <div class="fs-inv-premio${conMaglia ? ' preso' : ''}"><span class="fs-inv-maglia">${icon('shirt')}</span><div><b>${maglietta} amici · Maglietta</b><span>${conMaglia ? 'Traguardo raggiunto: ti contattiamo noi per la consegna.' : `${PREMIO_MAGLIETTA.replace(/^./, (c) => c.toUpperCase())}, a casa tua.`}</span></div></div>
    </div>
    <p class="small muted">Vale un amico che si iscrive dal tuo link e ha la squadra in campo in almeno una giornata.${amici ? ` Arrivati dal tuo link: <b>${amici}</b>.` : ''}${fermi > 0 ? ` ${fermi === 1 ? 'Uno non ha ancora la squadra in campo' : `${fermi} non hanno ancora la squadra in campo`}: ricordaglielo.` : ''}</p>
    <div class="fs-inv-btn"><a class="a-btn fs-wa" href="https://wa.me/?text=${encodeURIComponent(testoInvito())}" target="_blank" rel="noopener">${icon('chat', 'ic sm')}WhatsApp</a><button class="a-btn sec" id="fs-inv-condividi" type="button">${icon('share', 'ic sm')}Altro</button></div>
  </div>`;
}

function bandaLeghe(srv, generale) {
  const riga = (href, ic, nome, ev) => `<a class="fs-banda-riga" href="${href}">${icon(ic, 'ic sm')}<span>${esc(nome)}</span><b>${esc(ev)}</b></a>`;
  const leghe = mieLeghe(srv).filter((l) => !l.pubblica);
  return `<div class="fs-banda-leghe">
    ${riga('#/futsal/classifica/generale', 'globe', 'Classifica generale', generale)}
    ${leghe.map((l) => riga(`#/futsal/lega/${l.id}`, l.tipo === 'testa' ? 'users' : 'cup', l.nome, postoLega(l))).join('')}
  </div>`;
}

/**
 * La home, dopo la testata della squadra (Alex, 25/11): prima com'è andata
 * l'ultima giornata, poi cosa c'è da fare nella prossima e dove giocano i
 * tuoi. Nome e colore della squadra scendono in fondo.
 */
function bloccoUltima(g, r, ids) {
  const contano = r.righe.filter((x) => x.peso > 0 && !x.voto.sv);
  const chi = (x) => (x.posto === 'P' ? `Porta ${nomeSq(x.club)}` : nomeId(x.entrato?.id || x.id));
  const top = [...contano].sort((a, b) => b.punti - a.punti)[0];
  const cap = r.righe.find((x) => x.capitano);
  const mancano = senzaReferto(g);
  const classe = ids.length > 1 ? classificaSomma(ids, [g], FS.punti) : [];
  const mio = classe.find((x) => x.id === FS.io()?.user_id);
  const voci = [
    mio ? `<span><b>${mio.posto}º</b>di giornata su ${classe.length}</span>` : '',
    top ? `<span><b>${fmt(top.punti)}</b>${esc(chi(top))} · ${top === cap ? 'migliore e capitano' : 'il migliore'}</span>` : '',
    cap && cap !== top ? `<span><b>${fmt(cap.punti)}</b>${esc(chi(cap))} · capitano</span>` : '',
  ].filter(Boolean).join('');
  return `<a class="a-card fs-ultima" href="#/futsal/squadra/${g}">
    <div class="fs-ult-top"><span><b>${g}ª giornata</b>${mancano ? `<em class="fs-incorso">in corso · ${mancano === 1 ? 'manca <mark>1 partita</mark>' : `mancano <mark>${mancano} partite</mark>`}</em>` : 'i tuoi punti'}</span><strong>${fmt(r.totale)}<small>pt</small></strong>${icon('chev', 'ic sm')}</div>
    ${voci ? `<div class="fs-ult-voci">${voci}</div>` : ''}
  </a>`;
}

/** I tuoi nella giornata n: per ogni partita in cui gioca qualcuno della rosa, chi. */
function tuePartite(n, f) {
  const miei = new Map();
  const metti = (club, nome) => { if (club) miei.set(club, [...(miei.get(club) || []), nome]); };
  metti(f.porta, 'Porta');
  for (const id of [...(f.D || []), ...(f.A || [])].map((x) => (typeof x === 'string' ? x : x?.id)).filter(Boolean)) metti(clubId(id), F.giocatore(id)?.cognome || id);
  const partite = F.PARTITE.filter((p) => p.g === n && (miei.has(p.casa) || miei.has(p.ospite)))
    .sort((a, b) => String(a.quando || '9').localeCompare(String(b.quando || '9')));
  const riposano = F.riposa(n).filter((c) => miei.has(c));
  if (!partite.length && !riposano.length) return '';
  return `<div class="fs-tue">${partite.map((p) => `<div class="fs-tua">
      <div class="fs-match">${stemma(p.casa)}<b>${esc(nomeSq(p.casa))}</b>${centroPartita(p)}<b class="r">${esc(nomeSq(p.ospite))}</b>${stemma(p.ospite)}</div>
      <p>${[p.casa, p.ospite].filter((c) => miei.has(c)).map((c) => esc(miei.get(c).join(', '))).join(' · ')}</p></div>`).join('')}
    ${riposano.length ? `<p class="small muted fs-tue-riposo">Riposano: ${esc(riposano.map((c) => `${miei.get(c).join(', ')} (${nomeSq(c)})`).join(' · '))}</p>` : ''}</div>`;
}

function bloccoProssima(n, m, mia, b) {
  const stato = m.fine ? 'Finita' : { aperto: 'Aperto', attesa: 'In attesa', chiuso: 'Chiuso' }[m.stato];
  const c = F.chiusura(n);
  const tasto = m.stato === 'chiuso' ? '' : mia
    ? `<a class="a-btn" href="#/futsal/squadra/${n}">Prepara la formazione</a>`
    : m.aperto ? `<a class="a-btn" href="#/futsal/squadra/${n}">Compra la tua rosa</a>` : '';
  return `<div class="a-card fs-prossima">
    <div class="fs-pr-top"><span><b>${n}ª giornata</b>${c && m.stato !== 'chiuso' ? `chiude ${dateIt(c.toISOString())} alle ${timeIt(c.toISOString())}` : m.stato === 'chiuso' ? 'si gioca' : ''}</span><span class="fs-merc ${m.stato}">${stato}<small>mercato</small></span></div>
    <div class="fs-pr-num"><span><b>${b ? cr(b.residui) : cr(R.budget)}</b>crediti</span><span><b>${b && b.primo !== null && b.primo < n ? `${b.cambi}` : '∞'}</b>cambi</span></div>
    <p class="small muted fs-pr-testo">${mia ? esc(m.testo) : m.aperto ? 'Non hai ancora una squadra: compra la tua rosa' : esc(m.testo)}</p>
    ${mia ? `<p class="fs-pr-sez">Dove giocano i tuoi</p>${tuePartite(n, mia) || '<p class="small muted">Nessuno dei tuoi gioca in questa giornata.</p>'}` : ''}
    ${tasto}
  </div>`;
}

/**
 * A stagione finita (30ª conclusa): l'albo d'oro in cima alla home. Campione
 * della classifica Generale, vincitore della Coppa Titano e delle tre Serie.
 */
function fineStagione(ids) {
  if (!ids.length) return '';
  const tutte = Array.from({ length: F.GIORNATE }, (_, i) => i + 1);
  const primo = (gg) => classificaSomma(ids, gg, FS.punti)[0];
  const generale = primo(tutte);
  const coppaV = coppa(ids.filter((id) => FS.inVigore(COPPA.preliminari[0], id)), (g, id) => (F.conclusa(g) ? FS.punti(g, id) : null)).campione;
  const riga = (titolo, id, nota = '') => (id ? `<div class="vr">${stemmaSq(squadraDi(id), 'fs-crest')}<span class="nm"><b>${esc(squadraDi(id).squadra)}</b><span>${titolo}${nota}</span></span></div>` : '');
  return `<div class="a-card fs-hero fs-albo"><span class="chip">Stagione finita</span><h3>L'albo d'oro del FantaFutsal</h3></div>
    <div class="a-card fs-list">${riga('Campione · classifica Generale', generale?.id, generale ? ` · ${fmt(generale.totale)} punti` : '')}${riga('Coppa FantaFutsal', coppaV)}${SERIE.map((x) => riga(x.nome, primo(giornateSerie(x))?.id)).join('')}</div>`;
}

/** I leader della giornata: i migliori per punti e per plusvalenza. */
function leader(n) {
  const v = F.votiGiornata(n).giocatori;
  const top = [...v].filter(([, x]) => !x.sv && !x.riposo).sort((a, b) => b[1].totale - a[1].totale).slice(0, 3);
  const pl = V.migliorPlus(n, 3);
  const riga = (id, destra) => `<a class="fs-lead" href="${profilo(id)}">${maglietta(clubId(id), F.giocatore(id)?.numero, '', '', id)}<b>${esc(nomeId(id))}</b><small>${esc(nomeSq(clubId(id)))}</small>${destra}</a>`;
  return `${sec(`Leader della ${n}ª`, '<a href="#/futsal/statistiche">Statistiche</a>')}
    <div class="fs-leader"><p>Fantapunti</p><div>${top.map(([id, x]) => riga(id, punti(x.totale))).join('')}</div>
    ${pl.length ? `<p>Plusvalenza</p><div>${pl.map((x) => riga(x.id, `<span class="fp fp-plus">${piu(x.plus)}</span>`)).join('')}</div>` : ''}</div>`;
}

/** La maglia disegnata del futsal (src/futsal-grafica.js); col cognome sulle spalle dove c'e' spazio. */
// Il giocatore che ha detto si' (adesioni_giocatori, come nel calcio) si vede col suo personaggio;
// la maglia resta sotto e torna se il disegno non si carica (personaggioFs).
// La Porta si veste col personaggio del suo portiere (Alex, 16/12): se ce l'hanno
// in due, quello con piu' presenze in distinta; nessuno, resta la maglia P.
const pgPorta = (club) => {
  const con = F.portieri(club).filter((g) => personaggioFs(g.id));
  if (con.length < 2) return con[0]?.id || '';
  const st = F.statistichePortieri();
  return con.sort((a, b) => (st.get(b.id)?.presenze || 0) - (st.get(a.id)?.presenze || 0))[0].id;
};
// Nella scheda della Porta si dice di chi e' il personaggio (Alex, 16/12: «non trovo
// come inserire la persona di quella porta»): si sceglie da solo, non a mano.
const voltoPorta = (club) => {
  const g = F.giocatore(pgPorta(club));
  return `<p class="fs-mod-volto">${g ? `In campo la Porta veste il personaggio di <b>${esc(g.nome)} ${esc(g.cognome)}</b>, il suo portiere.` : 'Nessun portiere di questa squadra ha ancora il suo personaggio: appena uno lo crea, la Porta lo indossa da sola.'}</p>`;
};
const maglietta = (club, num = '', cls = '', nome = '', id = '') => {
  const maglia = magliaFs({ colore: colore.get(club)?.color, numero: num, nome, porta: num === 'P' });
  const pg = personaggioFs(num === 'P' ? pgPorta(club) : id);
  return `<span class="fs-mg ${cls}${pg ? ' fs-conpg' : ''}">${pg}${maglia}</span>`;
};

// ---------------------------------------------------------------- la squadra (il campo)
// Bozza: { porta, D: [id|null ×4], A: [id|null ×4], schema, sesto, capitano, vice }.
// La rosa e' posizionale: i primi s.D difensori e i primi s.A attaccanti sono
// in campo, gli altri in panchina. Cambiare schema sposta i giocatori da soli.
let bozza = null, bozzaDi = null, tentato = false;
// L'ultima mossa di mercato, per animarla al prossimo disegno: il posto
// appena comprato «entra» in campo e i crediti scorrono dal valore di prima.
let mossa = null;
const vuota = () => ({ porta: null, D: [null, null, null, null], A: [null, null, null, null], schema: '2-2', sesto: null, capitano: null, vice: null });
const S = (b) => R.schemi[b.schema];
const titolariB = (b) => [...b.D.slice(0, S(b).D), ...b.A.slice(0, S(b).A)];
const panchinaB = (b) => [...b.D.slice(S(b).D), ...b.A.slice(S(b).A)];
/** Dal formato salvato alla bozza: i titolari davanti. */
function daSalvata(f) {
  const t = new Set(f.titolari || []);
  const ordina = (a) => [...a.filter((x) => t.has(x)), ...a.filter((x) => !t.has(x))];
  return { porta: f.porta, D: ordina(f.D), A: ordina(f.A), schema: f.schema, sesto: f.sesto, capitano: f.capitano, vice: f.vice };
}
const perSalvare = (b) => ({ schema: b.schema, porta: b.porta, D: b.D, A: b.A, titolari: titolariB(b), sesto: b.sesto, capitano: b.capitano, vice: b.vice });
function sistema(b) {
  const tit = titolariB(b).filter(Boolean), pan = panchinaB(b).filter(Boolean);
  if (!pan.includes(b.sesto)) b.sesto = pan[0] || null;
  if (!tit.includes(b.capitano)) b.capitano = null;
  if (!tit.includes(b.vice) || b.vice === b.capitano) b.vice = null;
  return b;
}
const stessaRosa = (a, b) => { const x = V.elementi(a), y = V.elementi(b); return x.length === y.length && x.every((id) => y.includes(id)); };

/** Di quanto si e' mosso il valore dopo la giornata g, in un chip: '' finche' non si sa. */
function plusChip(vid, g) {
  if (g <= V.VALORI.base || !F.conclusa(g)) return '';
  const p = V.plus(vid, g);
  return `<small class="fs-plus ${p > 0 ? 'su' : p < 0 ? 'giu' : 'zero'}" title="Quotazione dopo la ${g}ª">${p ? piu(p) : '0'}</small>`;
}

/** Una maglia sul campo o in panchina, con quotazione e avversario (o punti a giornata chiusa). */
function cartellino(slot, id, n, { porta = false, fasciaC = '', riga = null, peso = null, modificabile = true, sesto = false } = {}) {
  const ruolo = slot[0];
  if (!id) {
    const corpo = `<span class="fs-vuota">+</span><b>${RUOLI[ruolo]}</b><small>${sesto ? 'sesto uomo' : 'tocca per comprare'}</small>`;
    return modificabile ? `<button class="fs-carta vuoto" data-slot="${slot}">${corpo}</button>` : `<div class="fs-carta vuoto">${corpo}</div>`;
  }
  const club = porta ? id : F.giocatore(id)?.club;
  const vid = porta ? V.idPorta(id) : id;
  const num = porta ? 'P' : F.giocatore(id)?.numero ?? '';
  // la plusvalenza in piccolo, verde, rossa o grigia (Alex, 27/11): a giornata
  // chiusa quella della giornata, prima quella dell'ultima giornata conclusa
  const sotto = riga
    ? `<span class="fs-dati"><small class="fs-pti ${fascia(riga.voto.sv ? null : riga.voto.totale)}">${riga.voto.sv ? (attesa(n, riga)?.breve || 'S.V.') : riga.voto.riposo ? `${fmt(riga.punti)} R` : `${fmt(riga.punti)}<i>FM</i>`}</small>${plusChip(vid, n)}</span>`
    : `<span class="fs-dati"><small><em>${cr(V.quotazione(vid, n))}</em> CR · ${esc(avversario(club, n))}</small>${plusChip(vid, n - 1)}</span>`;
  const corpo = `${maglietta(club, num, '', '', porta ? '' : id)}${fasciaC ? `<i class="fs-cap">${fasciaC}</i>` : ''}${peso != null ? `<i class="fs-peso">${peso}</i>` : ''}<b>${esc(porta ? `Porta ${nomeSq(id)}` : nomeG(F.giocatore(id)))}</b>${sotto}`;
  return `<button class="fs-carta${sesto ? ' sesto' : ''}${mossa?.slot === slot && mossa.compra ? ' arrivo' : ''}" data-slot="${slot}" data-id="${esc(id)}">${corpo}</button>`;
}

/** Il campo da futsal: 40x20, righe bianche. viewBox 100x150, la Porta in basso. */
const CAMPO = `<svg class="fs-righe" viewBox="0 0 100 150" preserveAspectRatio="none" aria-hidden="true">
  <rect x="3" y="3" width="94" height="144" rx="1.5"/><path d="M3 75h94"/>
  <circle cx="50" cy="75" r="13"/><circle cx="50" cy="75" r="1.2" class="pieno"/>
  <path d="M28 3v4a22 18 0 0 0 44 0v-4"/><path d="M28 147v-4a22 18 0 0 1 44 0v4"/>
  <rect x="42" y="0.5" width="16" height="2.5"/><rect x="42" y="147" width="16" height="2.5"/>
  <circle cx="50" cy="30" r="1" class="pieno"/><circle cx="50" cy="120" r="1" class="pieno"/>
</svg>`;

/**
 * La regola dei cambi, ben visibile mentre il mercato è aperto (Alex, 15/12:
 * un giocatore chiedeva un limite ai cambi, che c'era già ma stava in grigio).
 */
const nCambi = (k) => (k === 1 ? 'un cambio' : `${k} cambi`);
function regolaCambi(bil, n) {
  const g = R.cambiGratis, pt = (k) => `${k} punt${k === 1 ? 'o' : 'i'}`;
  const resto = g - bil.cambi;
  const ora = bil.malus
    ? `Hai fatto ${nCambi(bil.cambi)}: ${nCambi(bil.cambi - g)} oltre ${g === 1 ? 'quello gratis' : 'quelli gratis'}, <b>−${pt(bil.malus)}</b> sulla ${n}ª giornata.`
    : resto > 0 ? `Ti ${resto === 1 ? 'resta' : 'restano'} <b>${nCambi(resto)} gratis</b> per la ${n}ª giornata.`
      : `Hai usato ${g === 1 ? 'il cambio gratis' : 'i cambi gratis'}: il prossimo ti toglie ${pt(R.malusCambio)}.`;
  return `<div class="a-card fs-cambi${bil.malus ? ' meno' : ''}"><b>${g === 1 ? '1 cambio gratis' : `${g} cambi gratis`} a giornata · ogni altro −${pt(R.malusCambio)}</b><span>${ora}</span></div>`;
}

export const futsalSquadra = {
  title: 'La mia squadra', appbar: 'futsal', sub: (ctx) => `La mia squadra · ${Number(ctx.params.n) || daPreparare() || F.giornataCorrente()}ª giornata`,
  render(ctx) {
    const srv = FS.stato();
    if (srv.attivo && !srv.caricato) return `<main class="a-body fs">${caricaFs('Carico la tua squadra…')}</main>`;
    const n = Number(ctx.params.n) || daPreparare() || F.giornataCorrente();
    const m = mercato(n);
    const chiusa = m.stato === 'chiuso';
    const devoIscrivermi = srv.attivo && !FS.io();
    if (devoIscrivermi) return `<main class="a-body fs">${comeSiGioca()}${iscrizione()}</main>`;
    if (bozzaDi !== n) { bozza = null; bozzaDi = n; tentato = false; }
    const salvata = salvataIn(n);
    const prima = inVigore(n - 1);
    bozza ||= salvata?.D ? daSalvata(salvata) : prima ? daSalvata(prima) : vuota();
    if (chiusa) return risultati(n);
    const b = bozza;
    const sal = perSalvare(b);
    const bil = bilancioOra(n, sal);
    const errori = controllaFormazione(FS.perMotore(sal));
    const modifiche = !salvata?.D || JSON.stringify(perSalvare(daSalvata(salvata))) !== JSON.stringify(sal);
    const cambiaRosa = prima && !stessaRosa(sal, prima);
    const fasc = (id) => (id && b.capitano === id ? 'C' : id && b.vice === id ? 'V' : '');
    const s = S(b);
    const linea = (r, k) => Array.from({ length: k }, (_, i) => cartellino(`${r}:${i}`, b[r][i], n, { fasciaC: fasc(b[r][i]) })).join('');
    const pan = [];
    ['D', 'A'].forEach((r) => b[r].forEach((id, i) => { if (i >= s[r]) pan.push({ slot: `${r}:${i}`, id }); }));
    const comprati = V.elementi(sal).length;
    return `<main class="a-body fs">
      <div class="fs-cruscotto">
        <span><b>${n}ª</b>giornata</span>
        <span class="fs-merc ${m.stato}"><b>${m.fine ? 'Finita' : { aperto: 'Aperto', attesa: 'In attesa', chiuso: 'Chiuso' }[m.stato]}</b>${m.fine ? 'stagione' : 'mercato'}</span>
        <span class="${bil.residui < 0 ? 'neg' : ''}"><b>${cr(bil.residui)}</b>di ${cr(bil.patrimonio)} crediti</span>
        <span class="${bil.malus ? 'neg' : ''}"><b>${bil.primo !== null && bil.primo < n ? bil.cambi : '∞'}</b>${bil.primo !== null && bil.primo < n ? `cambi${bil.malus ? ` · −${bil.malus} pt` : ''}` : 'cambi'}</span>
      </div>
      ${!prima ? primaGiornata(n, m) : ''}
      ${m.aperto && bil.primo !== null && bil.primo < n ? regolaCambi(bil, n) : ''}
      <p class="small muted fs-nota">${esc(m.testo)}.${m.aperto ? (bil.primo !== null && bil.primo < n ? '' : ' Prima rosa: cambi illimitati e gratis.') : ' Puoi cambiare schema, chi va in campo, sesto uomo e capitano, ma non comprare o vendere.'}</p>
      <div class="seg seg-cls fs-schemi" role="tablist" aria-label="Schema">${Object.keys(R.schemi).map((k) => `<button data-schema="${k}" class="${b.schema === k ? 'on' : ''}">${k}${k === R.bonusDifesa.schema ? ' bonus' : ''}</button>`).join('')}</div>
      ${cornice(`<div class="fs-campo">${CAMPO}
        <div class="fs-linea">${linea('A', s.A)}</div>
        <div class="fs-linea">${linea('D', s.D)}</div>
        <div class="fs-linea">${cartellino('P:0', b.porta, n, { porta: true })}</div>
      </div>`, Stato.sponsorCornice({ futsal: true }), 'futsal')}
      <div class="fs-panca">
        <p><span>Sesto uomo · 100%</span><span>Panchina · ${fmt(R.panchina * 100, 0)}%</span></p>
        <div>${pan.map(({ slot, id }) => cartellino(slot, id, n, { sesto: id && id === b.sesto, peso: id ? (id === b.sesto ? '6°' : '½') : null })).join('')}</div>
      </div>
      <div class="fs-conta"><b>Rosa ${comprati} su 9</b><span>${b.capitano ? 'capitano ✓' : 'capitano –'} · ${b.vice ? 'vice ✓' : 'vice –'} · ${b.sesto ? 'sesto uomo ✓' : 'sesto uomo –'}</span></div>
      <p class="small muted fs-nota">Tocca una maglia per capitano, vice, sostituzioni o per venderla; tocca un «+» per comprare. Al massimo ${R.perClub} giocatori della stessa squadra, Porta compresa.</p>
      ${tentato && errori.length ? `<div class="a-card fs-err">${errori.map((e) => `<p>${icon('warn', 'ic sm')}${esc(e)}</p>`).join('')}</div>` : ''}
      ${tentato && cambiaRosa && !m.aperto ? `<div class="a-card fs-err"><p>${icon('warn', 'ic sm')}Il mercato è chiuso: rimetti la rosa della ${n - 1}ª o aspetta i referti.</p></div>` : ''}
      ${bil.residui < 0 && (cambiaRosa || !prima) ? `<div class="a-card fs-err"><p>${icon('warn', 'ic sm')}Ti mancano ${cr(-bil.residui)} crediti: vendi qualcuno o compra giocatori meno cari.</p></div>` : ''}
      <button class="a-btn big" id="fs-salva" ${modifiche ? '' : 'disabled'}>${modifiche ? `Salva la squadra per la ${n}ª` : `${icon('check', 'ic sm')}Squadra salvata`}</button>
      <p class="small muted" style="text-align:center">${salvata?.D ? `Salvata ${dateIt(FS.consegnataAlle(n) || new Date().toISOString())}. Vale anche per le giornate dopo, finché non la cambi.` : prima ? `È la squadra della ${n - 1}ª: se non la tocchi gioca così.` : 'La squadra resta da una giornata all\'altra: la fai una volta e poi la aggiusti.'}${srv.attivo ? '' : ' Server futsal non ancora attivo: si salva solo su questo telefono.'}</p>
      ${prova(sal, errori)}
    </main>`;
  },
  mount(root, ctx) {
    caricaE(ctx);
    montaIscrizione(root, ctx);
    contaCornice(root);   // lo sponsor intorno al campo (081), se c'e'
    const main = root.querySelector('main');
    const n = Number(ctx.params.n) || daPreparare() || F.giornataCorrente();
    if (mossa) { scorriCrediti(root, mossa.da); mossa = null; }
    main.addEventListener('click', async (e) => {
      const sc = e.target.closest('[data-schema]');
      if (sc) { bozza.schema = sc.dataset.schema; sistema(bozza); ctx.render(); return; }
      const sl = e.target.closest('[data-slot]');
      if (sl) { if (mercato(n).stato === 'chiuso') { if (sl.dataset.id) ctx.go(`futsal/giocatore/${encodeURIComponent(sl.dataset.slot[0] === 'P' ? V.idPorta(sl.dataset.id) : sl.dataset.id)}`); return; } apri(sl.dataset.slot, n, ctx); return; }
      const pv = e.target.closest('#fs-prova'); if (pv) return;
      const b = e.target.closest('#fs-salva');
      if (!b) return;
      const sal = perSalvare(bozza);
      const prima = inVigore(n - 1);
      const m = mercato(n);
      const errori = controllaFormazione(FS.perMotore(sal));
      const cambia = !prima || !stessaRosa(sal, prima);
      const bil = bilancioOra(n, sal);
      // a giornata chiusa non si salva niente, nemmeno schema o capitano: il server rifiuterebbe
      const c = F.chiusura(n);
      if (c && c.getTime() <= Date.now()) { ctx.toast(`La ${n}ª è chiusa: si gioca`); ctx.render(); return; }
      if (errori.length || (cambia && !m.aperto) || (cambia && bil.residui < 0)) { tentato = true; ctx.toast(errori.length ? 'Mancano ancora delle scelte' : !m.aperto ? 'Mercato chiuso' : 'Crediti insufficienti'); ctx.render(); return; }
      // cambi oltre quelli gratis: lo si dice prima, non lo si scopre in classifica
      const giaSalvata = salvataIn(n)?.D ? bilancioOra(n, perSalvare(daSalvata(salvataIn(n)))).malus : 0;
      if (bil.malus > giaSalvata && cambia && !confirm(`Con questi cambi perdi ${bil.malus} punt${bil.malus === 1 ? 'o' : 'i'} nella ${n}ª giornata (${nCambi(R.cambiGratis)} gratis, poi −${R.malusCambio} a cambio). Salvi lo stesso?`)) return;
      if (!sulServer()) { scriviLocale(n, sal); timbro('Squadra salvata', 'sul telefono'); ctx.render(); return; }
      b.disabled = true;
      try { await FS.consegna(n, sal); timbro('Squadra salvata', `${n}ª giornata`); ctx.render(); } catch (err) { ctx.toast(err.message); b.disabled = false; return; }
      // appena inviata la squadra, la richiesta delle notifiche (Alex, 01/12): dopo il
      // timbro, e solo se si è ancora qui (chi è già andato altrove non se la trova addosso)
      const qui = location.hash;
      setTimeout(() => { if (location.hash === qui && !document.querySelector('#sheet-scrim.on')) chiediDopoIlSalvataggio(ctx, { gioco: 'futsal' }); }, 1600);
    });
    root.querySelector('#fs-prova')?.addEventListener('change', (e) => { provaSu = Number(e.target.value); ctx.render(); });
  },
};
export const futsalFormazione = futsalSquadra;

const fermo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** I crediti scorrono dal valore di prima a quello nuovo, e la differenza vola via. */
function scorriCrediti(root, da) {
  const b = root.querySelector('.fs-cruscotto span:nth-child(3) b');
  if (!b) return;
  const a = Number(b.textContent.replace(',', '.'));
  if (!Number.isFinite(a) || Math.abs(a - da) < 0.05) return;
  const d = Math.round((a - da) * 10) / 10;
  const volo = document.createElement('i');
  volo.className = `fs-volo ${d < 0 ? 'giu' : 'su'}`;
  volo.textContent = `${d > 0 ? '+' : '−'}${cr(Math.abs(d))}`;
  b.parentElement.appendChild(volo);
  setTimeout(() => volo.remove(), 1100);
  if (fermo()) return;
  const t0 = performance.now();
  const passo = (t) => {
    const k = Math.min(1, (t - t0) / 600);
    b.textContent = cr(Math.round((da + (a - da) * (1 - (1 - k) ** 3)) * 10) / 10);
    if (k < 1) requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
}
/** Il timbro sopra lo schermo: la squadra e' salvata (o altro da dire forte). */
function timbro(testo, sotto = '') {
  const t = document.createElement('div');
  t.className = 'fs-timbro'; t.setAttribute('role', 'status');
  t.innerHTML = `<div><b>${esc(testo)}</b>${sotto ? `<small>${esc(sotto)}</small>` : ''}</div>`;
  document.body.appendChild(t);
  navigator.vibrate?.(25);
  setTimeout(() => t.remove(), 1500);
}

let provaSu = null;
/** Quanto avrebbe fatto questa squadra in una giornata gia' giocata: per capire i punti prima di giocare. */
function prova(sal, errori) {
  const giocate = F.giocate();
  if (errori.length || !giocate.length) return '';
  provaSu ||= giocate.at(-1);
  const v = F.votiGiornata(provaSu);
  const r = punteggioFormazione(FS.perMotore(sal), { porta: v.porta.get(sal.porta), giocatori: v.giocatori });
  return `${sec('Prova su una giornata già giocata', `<select id="fs-prova" class="select">${giocate.map((g) => `<option value="${g}" ${g === provaSu ? 'selected' : ''}>${g}ª giornata</option>`).join('')}</select>`)}
    <p class="small muted fs-nota">Quanti punti avrebbe fatto questa squadra nella ${provaSu}ª. È solo una prova: non conta in classifica.</p>${tabellaPunti(r, provaSu)}`;
}

/** A giornata chiusa: il campo con i punti di ognuno, il totale e il dettaglio. */
function risultati(n) {
  const f = inVigore(n);
  const prossima = daPreparare();
  const vai = prossima && prossima !== n ? tile({ href: `#/futsal/squadra/${prossima}`, lead: icon('edit'), title: `Prepara la ${prossima}ª giornata`, sub: mercato(prossima).testo }) : '';
  if (!f) return `<main class="a-body fs">${empty(`Nella ${n}ª giornata non avevi una squadra.`)}${vai}</main>`;
  const b = daSalvata(f);
  const r = risultatoDi(n);
  const riga = (id) => r?.righe.find((x) => x.id === id && x.posto !== 'B' && x.posto !== 'S') || r?.righe.find((x) => x.id === id);
  const s = S(b);
  const mancano = r ? senzaReferto(n) : 0;
  const linea = (ruolo, k) => Array.from({ length: k }, (_, i) => { const id = b[ruolo][i]; const x = riga(id); return cartellino(`${ruolo}:${i}`, x?.entrato?.id || id, n, { fasciaC: x?.capitano ? 'C' : '', riga: x, modificabile: false }); }).join('');
  const pan = panchinaB(b).map((id) => { const x = r?.righe.find((y) => y.id === id && (y.posto === 'S' || y.posto === 'B')); return cartellino(`${F.giocatore(id)?.ruolo}:x`, id, n, { sesto: id === b.sesto, peso: id === b.sesto ? '6°' : x?.usato ? '↑' : '½', riga: x, modificabile: false }); }).join('');
  return `<main class="a-body fs">
    <div class="fs-cruscotto"><span><b>${n}ª</b>giornata</span><span class="fs-merc chiuso"><b>Chiuso</b>mercato</span><span><b>${r ? fmt(r.totale) : '–'}</b>${mancano ? 'parziali' : 'fantapunti'}</span><span><b>${b.schema}</b>schema</span></div>
    <p class="small muted fs-nota">${r ? `${mancano ? `Punti parziali: ${mancano === 1 ? 'manca 1 partita' : `mancano ${mancano} partite`}. ` : ''}I punti dai referti ufficiali. R = riposa, prende la media${mancano ? ' a fine giornata' : ''}.` : 'La giornata è chiusa: i punti arrivano con i referti ufficiali, di solito il giorno dopo.'}</p>
    ${cornice(`<div class="fs-campo">${CAMPO}
      <div class="fs-linea">${linea('A', s.A)}</div><div class="fs-linea">${linea('D', s.D)}</div>
      <div class="fs-linea">${cartellino('P:0', b.porta, n, { porta: true, riga: r?.righe[0], modificabile: false })}</div></div>`, Stato.sponsorCornice({ futsal: true }), 'futsal')}
    <div class="fs-panca"><p><span>Sesto uomo · 100%</span><span>Panchina · ${fmt(R.panchina * 100, 0)}%</span></p><div>${pan}</div></div>
    ${r ? tabellaPunti(r, n) : ''}
    ${vai}
  </main>`;
}

/**
 * I bonus e i malus di un voto, coi numeri (Alex, 27/11: «se c'e' un surplus o
 * un malus dev'essere scritto anche nella formazione»): «Sconfitta −0,5 ·
 * Ammonizione −0,5». Il 6 di partenza non si ripete; l'esito solo se pesa.
 */
const conSegno = (x) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${fmt(Math.abs(x))}`;
function bonusMalus(voto) {
  if (voto.riposo) return voto.voci.map((v) => v.etichetta).join(' · ');
  return voto.voci.slice(1).filter((v) => v.valore)
    .map((v) => `${v.etichetta.replace(/^Esito · (.)/, (_, c) => c.toUpperCase())} ${conSegno(v.valore)}`).join(' · ');
}

function tabellaPunti(r, n) {
  const prima = (x) => attesa(n, { id: x.id, club: x.club, voto: F.votiGiornata(n).giocatori.get(x.id) });
  const nota = (x) => (x.entrato ? (n && prima(x) ? `${prima(x).testo} · per ora entra ${nomeG(F.giocatore(x.entrato.id))}` : `non convocato: entra ${nomeG(F.giocatore(x.entrato.id))}${bonusMalus(x.voto) ? ` · ${bonusMalus(x.voto)}` : ''}`) : x.voto.sv ? (attesa(n, x)?.testo || x.voto.motivo) : x.usato ? `in campo al posto di ${nomeG(F.giocatore(r.righe.find((y) => y.entrato?.id === x.id)?.id)) || 'un titolare'}` : bonusMalus(x.voto) || 'nessun evento');
  // la riga resta del titolare (Alex, 27/11: prima c'era scritto il nome di chi entra, due volte): chi entra e' nella nota
  const nome = (x) => (x.posto === 'P' ? `Porta ${nomeSq(x.club)}` : nomeG(F.giocatore(x.id)));
  const peso = (x) => (x.posto === 'S' ? 'sesto' : x.posto === 'B' ? (x.usato ? '' : '50%') : x.capitano ? `×${fmt(R.capitano)}` : '');
  return `<div class="a-card fs-list">${r.righe.map((x) => `<div class="vr">${magliaRiga(F.giocatore(x.id)?.club || x.club, F.giocatore(x.id)?.numero, x.posto === 'S' || x.posto === 'B' ? x.ruolo : x.posto, x.id)}<span class="nm"><b>${esc(nome(x))}${peso(x) ? ` <small class="fs-w">${peso(x)}</small>` : ''}</b><span>${esc(nota(x))}</span></span><span class="ev"></span>${x.usato ? '<span class="fv sv">↑</span>' : x.voto.sv ? `<span class="fv sv">${attesa(n, x) ? '–' : '0'}</span>` : `<span class="fv${x.capitano ? ' cap' : ''}">${fmt(x.punti)}</span>`}</div>`).join('')}
  ${r.bonusDifesa ? `<div class="vr"><span></span><span class="nm"><b>Bonus difesa</b><span>media ${fmt(r.bonusDifesa.media)} su ${fmt(R.bonusDifesa.soglia)}</span></span><span class="ev"></span><span class="fv">${r.bonusDifesa.punti ? `+${fmt(r.bonusDifesa.punti, 0)}` : '0'}</span></div>` : ''}
  ${r.malus ? `<div class="vr"><span></span><span class="nm"><b>Cambi di mercato</b><span>oltre quelli gratis</span></span><span class="ev"></span><span class="fv">−${fmt(r.malus, 0)}</span></div>` : ''}
  <div class="vr fs-tot"><span></span><span class="nm"><b>${n && senzaReferto(n) ? 'Parziale' : 'Totale'}</b>${n && senzaReferto(n) ? `<span>${senzaReferto(n) === 1 ? 'manca 1 partita' : `mancano ${senzaReferto(n)} partite`}</span>` : ''}</span><span class="ev"></span><span class="fv">${fmt(r.totale)}</span></div></div>`;
}

/** Tocca un posto: se e' vuoto si compra, se e' pieno si apre la scheda del giocatore. */
function apri(slot, n, ctx) {
  const [r, i] = slot.split(':'); const idx = Number(i);
  const id = r === 'P' ? bozza.porta : bozza[r][idx];
  if (!id) { listino(r, idx, n, ctx); return; }
  scheda(r, idx, id, n, ctx);
}

/**
 * La squadra di un altro a giornata chiusa: la sua formazione con i punti di
 * ognuno. Le formazioni altrui si leggono solo dopo la chiusura (RLS), quindi
 * si mostra l'ultima giornata con i referti in cui aveva una squadra.
 */
function foglioAvversario(uid, ctx) {
  const chi = squadraDi(uid);
  const giornate = F.giocate().filter((g) => FS.risultato(g, uid)).reverse();
  if (!giornate.length) { ctx.toast(`${chi.squadra}: la formazione si vede dopo la chiusura della prima giornata giocata`); return; }
  let g = giornate[0];
  const disegna = () => {
    const r = FS.risultato(g, uid);
    ctx.sheet(`<div class="fs-modale"><h3>${esc(chi.squadra)}</h3>
      <p class="sheet-sub">${giornate.length > 1 ? `<select class="select" id="fs-avv-g" aria-label="Giornata">${giornate.map((x) => `<option value="${x}" ${x === g ? 'selected' : ''}>${x}ª giornata</option>`).join('')}</select>` : `${g}ª giornata`} · <b>${fmt(r.totale)}</b> punti${r.malus ? ` (−${r.malus} di cambi)` : ''}</p>
      ${tabellaPunti(r, g)}</div>`);
    document.getElementById('fs-avv-g')?.addEventListener('change', (e) => { g = Number(e.target.value); disegna(); });
  };
  disegna();
}
/** Toccando una riga di classifica si apre la squadra (in ogni schermata con .fs-tocca). */
function montaAvversari(root, ctx) {
  const apri = (e) => { const r = e.target.closest('.fs-tocca[data-chi]'); if (r && (e.type === 'click' || e.key === 'Enter')) foglioAvversario(r.dataset.chi, ctx); };
  root.querySelector('main')?.addEventListener('click', apri);
  root.querySelector('main')?.addEventListener('keydown', apri);
}
/** In panchina, il primo dello stesso ruolo che sta davanti a idx (non il sesto uomo): -1 se idx è già il primo. */
function primoDavanti(r, idx) {
  if (r === 'P') return -1;
  const da = S(bozza)[r];
  for (let j = da; j < idx; j++) if (bozza[r][j] && bozza[r][j] !== bozza.sesto) return j;
  return -1;
}
/** La scheda del giocatore: numeri e azioni su un giocatore della rosa. */
function scheda(r, idx, id, n, ctx) {
  const vid = r === 'P' ? V.idPorta(id) : id;
  const club = clubId(vid);
  const x = numeri(vid);
  const pop = FS.stato().attivo ? FS.popolarita(Math.max(1, n - 1)) : null;
  const inCampo = r !== 'P' && idx < S(bozza)[r];
  const mAperto = mercato(n).aperto;
  const tit = titolariB(bozza).filter(Boolean);
  const pan = panchinaB(bozza).filter(Boolean);
  const azioni = [];
  if (inCampo) {
    azioni.push(`<button data-az="capitano" class="${bozza.capitano === id ? 'on' : ''}"><i>C</i>Capitano</button>`);
    azioni.push(`<button data-az="vice" class="${bozza.vice === id ? 'on' : ''}"><i>V</i>Vice</button>`);
    if (pan.length) azioni.push(`<button data-az="sost">${icon('undo')}Sostituisci</button>`);
  } else if (r !== 'P') {
    if (bozza.sesto !== id) azioni.push(`<button data-az="sesto"><i>6</i>Sesto uomo</button>`);
    if (tit.length) azioni.push(`<button data-az="sost">${icon('up')}In campo</button>`);
    // l'ordine della panchina conta: se un titolare non è convocato entra il PRIMO del suo ruolo
    if (bozza.sesto !== id && primoDavanti(r, idx) >= 0) azioni.push(`<button data-az="primo">${icon('up')}Primo in panchina</button>`);
  }
  azioni.push(`<button data-az="vendi" ${mAperto ? '' : 'disabled'}>${icon('trash')}${r === 'P' ? 'Cambia' : 'Vendi'}</button>`);
  ctx.sheet(`<div class="fs-modale">
    <div class="fs-mod-top">${maglietta(club, r === 'P' ? 'P' : F.giocatore(id)?.numero, 'grande', r === 'P' ? '' : F.giocatore(id)?.cognome, r === 'P' ? '' : id)}<div><small>${r === 'P' ? 'Porta' : esc(F.giocatore(id)?.nome || '')}</small><b>${esc(r === 'P' ? nomeSq(id) : F.giocatore(id)?.cognome || '')}</b><span>${RUOLI[r]}${r === 'P' ? '' : ` · ${esc(F.giocatore(id)?.ruoloFsgc || '')}`} · ${esc(nomeSq(club))}</span></div></div>
    ${r === 'P' ? voltoPorta(club) : ''}
    <div class="fs-mod-num"><span><b>${cr(V.quotazione(vid, n))}</b>crediti</span><span><b>${fmt(x.media)}</b>media</span><span><b>${piu(V.plusTotale(vid, n))}</b>plus</span><span><b>${pop && pop.squadre ? `${Math.round(pop.di(vid) * 100)}%` : '–'}</b>pop</span></div>
    <div class="fs-mod-az">${azioni.join('')}</div>
    <a class="a-btn sec fs-mod-prof" href="${profilo(vid)}">Profilo completo</a>
    <div id="fs-mod-sost"></div></div>`);
  const sh = document.getElementById('sheet');
  sh.onclick = (e) => {
    const a = e.target.closest('[data-az]');
    const sw = e.target.closest('[data-swap]');
    if (sw) { scambia(id, sw.dataset.swap, ctx); return; }
    if (!a || a.disabled) return;
    const az = a.dataset.az;
    if (az === 'capitano' || az === 'vice') { const altro = az === 'capitano' ? 'vice' : 'capitano'; bozza[az] = id; if (bozza[altro] === id) bozza[altro] = null; ctx.sheet(null); ctx.render(); return; }
    if (az === 'sesto') { bozza.sesto = id; ctx.sheet(null); ctx.render(); return; }
    if (az === 'primo') { const j = primoDavanti(r, idx); if (j >= 0) [bozza[r][j], bozza[r][idx]] = [bozza[r][idx], bozza[r][j]]; ctx.sheet(null); ctx.render(); ctx.toast('Ora entra per primo se serve un cambio'); return; }
    if (az === 'vendi') {
      mossa = { da: bilancioOra(n, perSalvare(bozza)).residui };
      if (r === 'P') bozza.porta = null; else bozza[r][idx] = null;
      sistema(bozza); ctx.sheet(null); ctx.render(); if (r === 'P') listino('P', 0, n, ctx); return;
    }
    if (az === 'sost') {
      const altri = inCampo ? pan : tit;
      // Due gruppi (Alex, 05/12: «nel 3-1 mi fa selezionare chiunque»): chi ha
      // lo stesso ruolo lascia lo schema com'è, chi ha l'altro lo cambia, e lo
      // si dice prima del tocco. Se lo schema non esiste (0-4, 4-0) non si può.
      const ora = bozza.schema, bonus = R.bonusDifesa.schema;
      const riga = (o, ok = true) => { const g = F.giocatore(o); return `<button class="vr" data-swap="${o}" ${ok ? '' : 'disabled'}>${magliaRiga(g.club, g.numero, g.ruolo, o)}<span class="nm"><b>${esc(nomeG(g))}</b><span>${esc(nomeSq(g.club))} · ${esc(avversario(g.club, n))}</span></span><span class="ev"></span>${punti(numeri(o).media)}</button>`; };
      const stesso = altri.filter((o) => F.giocatore(o).ruolo === r), diversi = altri.filter((o) => F.giocatore(o).ruolo !== r);
      const nuovo = diversi.length ? schemaDopo(inCampo ? id : diversi[0], inCampo ? diversi[0] : id) : null;
      const valido = !!R.schemi[nuovo];
      const testa = (t) => `<div class="fs-scelta-testa">${t}</div>`;
      sh.querySelector('#fs-mod-sost').innerHTML = `<p class="sheet-sub">${inCampo ? 'Chi entra al suo posto' : 'Al posto di chi'}:</p>
        <div class="fs-scelta">${stesso.length ? testa(`${PLURALE[r]} · resta il ${ora}${ora === bonus ? ' con il bonus' : ''}`) + stesso.map((o) => riga(o)).join('') : ''}
        ${diversi.length ? testa(valido ? `${PLURALE[r === 'D' ? 'A' : 'D']} · lo schema diventa <b>${nuovo}</b>${ora === bonus ? ', senza bonus difesa' : nuovo === bonus ? ', con il bonus difesa' : ''}` : `${PLURALE[r === 'D' ? 'A' : 'D']} · non si può: in campo serve almeno un difensore e un attaccante`) + diversi.map((o) => riga(o, valido)).join('') : ''}</div>`;
    }
  };
}

/** Lo schema dopo che il titolare t lascia il posto al panchinaro p (uguale se hanno lo stesso ruolo). */
function schemaDopo(t, p) {
  const s = S(bozza), rt = F.giocatore(t).ruolo, rp = F.giocatore(p).ruolo;
  if (rt === rp) return bozza.schema;
  return rt === 'D' ? `${s.D - 1}-${s.A + 1}` : `${s.D + 1}-${s.A - 1}`;
}
/** Scambia un giocatore in campo con uno in panchina (in un verso o nell'altro). */
function scambia(a, b, ctx) {
  const s = S(bozza);
  const inCampo = (id) => { const r = F.giocatore(id).ruolo; return bozza[r].indexOf(id) < s[r]; };
  const [t, p] = inCampo(a) ? [a, b] : [b, a];
  const rt = F.giocatore(t).ruolo, rp = F.giocatore(p).ruolo;
  if (rt === rp) {
    const arr = bozza[rt], i = arr.indexOf(t), j = arr.indexOf(p);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  } else {
    const dt = bozza.D.slice(0, s.D), db = bozza.D.slice(s.D), at = bozza.A.slice(0, s.A), ab = bozza.A.slice(s.A);
    const via = (arr, x) => arr.filter((y) => y !== x);
    const nuovo = schemaDopo(t, p);
    let nD, nA;
    if (rt === 'D') { nD = [...via(dt, t), t, ...db]; nA = [...at, p, ...via(ab, p)]; } else { nA = [...via(at, t), t, ...ab]; nD = [...dt, p, ...via(db, p)]; }
    if (!R.schemi[nuovo]) { ctx.toast('In campo serve almeno un difensore e un attaccante'); return; }
    // il nuovo arrivato si mette in fondo alla sua linea, chi esce in testa alla panchina
    bozza.D = nD; bozza.A = nA; bozza.schema = nuovo;
  }
  if (bozza.capitano === t) bozza.capitano = p; else if (bozza.vice === t) bozza.vice = p;
  if (bozza.sesto === p) bozza.sesto = t;
  sistema(bozza); ctx.sheet(null); ctx.render();
}

let ordine = 'cr';
/** Il mercato di un posto: chi si puo' comprare, con prezzo, media e prossima partita. */
function listino(r, idx, n, ctx) {
  const m = mercato(n);
  if (!m.aperto) { ctx.toast(`Mercato chiuso: ${m.testo.toLowerCase()}`); return; }
  const sal = perSalvare(bozza);
  const attuale = r === 'P' ? (bozza.porta ? V.idPorta(bozza.porta) : null) : bozza[r][idx];
  const bil = bilancioOra(n, sal);
  const disponibili = bil.residui + (attuale ? V.quotazione(attuale, n) : 0);
  const club = new Map();
  for (const id of V.elementi(sal)) if (id !== attuale) { const c = clubId(id); club.set(c, (club.get(c) || 0) + 1); }
  const rosa = new Set(V.elementi(sal));
  const ids = r === 'P' ? F.SQUADRE.map((q) => V.idPorta(q.id)) : F.GIOCATORI_FUTSAL.filter((g) => g.ruolo === r).map((g) => g.id);
  const chiave = { cr: (id) => V.quotazione(id, n), mpf: (id) => numeri(id).media, plus: (id) => V.plusTotale(id, n) }[ordine];
  const righe = ids.sort((a, b) => chiave(b) - chiave(a)).map((id) => {
    const c = clubId(id), prezzo = V.quotazione(id, n);
    const perche = rosa.has(id) && id !== attuale ? 'già in rosa' : (club.get(c) || 0) >= R.perClub ? `già ${R.perClub} del ${nomeSq(c)}` : prezzo > disponibili + 1e-9 ? 'crediti insufficienti' : '';
    return `<button class="vr fs-compra" data-compra="${esc(id)}" data-nome="${esc(`${nomeId(id)} ${nomeSq(c)}${V.ePorta(id) ? ` ${nomiPortieri(c)}` : ''}`.toLowerCase())}" ${perche ? 'disabled' : ''}>${stemma(c)}<span class="nm"><b>${esc(nomeId(id))}${inForma(id) ? ' <i class="fs-fuoco" title="in forma">in forma</i>' : ''}</b><span>${esc(V.ePorta(id) && nomiPortieri(c) ? nomiPortieri(c) : nomeSq(c))} · ${esc(avversario(c, n))}${perche ? ` · ${perche}` : ''}</span></span>${punti(numeri(id).presenze ? numeri(id).media : null)}<span class="fs-prezzo">${cr(prezzo)}</span></button>`;
  }).join('');
  ctx.sheet(`<h3>${r === 'P' ? 'Compra una Porta' : `Compra un ${RUOLI[r].toLowerCase()}`}</h3>
    <p class="sheet-sub">Hai <b>${cr(disponibili)} crediti</b>.${r === 'P' ? ' La Porta prende i gol subiti e gli eventi di tutti i portieri della squadra.' : ''}</p>
    <input class="field-input" id="fs-cerca" placeholder="Cerca per nome o squadra" autocomplete="off">
    <div class="chips fs-ordina">${[['cr', 'Prezzo'], ['mpf', 'Media'], ['plus', 'Plus']].map(([k, l]) => `<button class="chip${ordine === k ? ' on' : ''}" data-ord="${k}">${l}</button>`).join('')}</div>
    <div class="fs-scelta"><div class="fs-compra-testa" aria-hidden="true"><span>${r === 'P' ? 'Porta' : RUOLI[r]}</span><span>Media punti</span><span>Prezzo</span></div>${righe}</div>`);
  const sh = document.getElementById('sheet');
  sh.querySelector('#fs-cerca').oninput = (e) => { const q = e.target.value.trim().toLowerCase(); sh.querySelectorAll('[data-compra]').forEach((x) => { x.hidden = q && !x.dataset.nome.includes(q); }); };
  sh.onclick = (e) => {
    const o = e.target.closest('[data-ord]'); if (o) { ordine = o.dataset.ord; listino(r, idx, n, ctx); return; }
    const b = e.target.closest('[data-compra]'); if (!b || b.disabled) return;
    const id = b.dataset.compra;
    const prima = bilancioOra(n, perSalvare(bozza)).residui;
    if (r === 'P') bozza.porta = id.slice(2); else bozza[r][idx] = id;
    mossa = { slot: r === 'P' ? 'P:0' : `${r}:${idx}`, da: prima, compra: true };
    sistema(bozza); ctx.sheet(null); ctx.render();
  };
}

// ---------------------------------------------------------------- staff
/**
 * L'allenatore e lo staff col personaggio di una squadra (STAFF_ATTIVI con
 * sport 'futsal', Alex 22/12): nella pagina della Porta, che e' la pagina
 * della squadra, e nelle statistiche filtrate per squadra. Se non c'e' nessuno, niente.
 */
function staffFutsal(club) {
  const chi = staffDelClub(club, RUOLI_STAFF, 'futsal'); if (!chi.length) return '';
  return `${sec(chi.length === 1 && chi[0].ruolo === 'Allenatore' ? 'L\'allenatore' : 'Lo staff')}<div class="li-staff fs-staff" aria-label="Lo staff">${chi.map((x) => `<figure><img src="${esc(PERSONAGGI_URL + x.file)}" alt="Il personaggio di ${esc(x.nome)}" width="64" height="78" loading="lazy" decoding="async"><figcaption><b>${esc(x.nome)}</b><span>${esc(x.ruolo)}</span></figcaption></figure>`).join('')}</div>`;
}

// ---------------------------------------------------------------- portieri
/** I portieri della Porta di una squadra, con i loro numeri: dalla pagina della Porta. */
function elencoPortieri(club) {
  const ps = F.portieri(club);
  if (!ps.length) return '';
  const sp2 = F.statistichePortieri();
  return `${sec('I portieri')}<div class="a-card fs-list">${ps.map((g) => {
    const x = sp2.get(g.id);
    const ev = [x.gol && `${x.gol} gol`, x.amm && `${x.amm} amm.`, x.esp && `${x.esp} esp.`].filter(Boolean).join(' · ');
    return `<a class="vr fs-dist fs-portiere" href="${profilo(g.id)}"><span class="fs-dist-n">${esc(g.numero ?? '')}</span><span class="nm"><b>${esc(g.cognome)} ${esc(g.nome)}</b><span>${x.presenze} ${x.presenze === 1 ? 'presenza' : 'presenze'} in distinta${ev ? ` · ${ev}` : ''}</span></span><span class="ev"></span><span class="fv sv">›</span></a>`;
  }).join('')}</div><p class="small muted fs-nota">Il referto ufficiale non dice chi era in porta: i punti vanno alla Porta, i gol e i cartellini di ogni portiere contano per la Porta.</p>`;
}

/** La pagina di un portiere: non si compra da solo (fa parte della Porta), ma ha le sue partite. */
function profiloPortiere(g) {
  const club = g.club;
  const x = F.statistichePortieri().get(g.id) || { presenze: 0, gol: 0, amm: 0, esp: 0, autogol: 0, rs: 0, trend: [] };
  const n = daPreparare() || F.giornataCorrente();
  const prossime = F.prossime(club, n);
  const segni = (e) => {
    const c = (t) => e.filter((y) => y[2] === t).length;
    const gol = c('goal');
    return `${gol ? `<i class="fs-ev gol">${gol > 1 ? `${gol}×` : ''}gol</i>` : ''}${c('own_goal') ? '<i class="fs-ev ag">AG</i>' : ''}${c('yellow') ? '<i class="fs-ev amm"></i>' : ''}${c('red') ? '<i class="fs-ev esp"></i>' : ''}${c('pen_missed') ? '<i class="fs-ev rs">RS</i>' : ''}`;
  };
  const log = [...x.trend].reverse().map((t) => {
    if (!t.ref) return `<div class="vr"><span class="fs-gg">${t.g}ª</span><span class="nm"><b>riposa</b><span>la squadra non gioca</span></span><span class="ev"></span><span class="fv sv">–</span></div>`;
    const io = t.lato === 0 ? t.ref.casa : t.ref.ospite, altro = t.lato === 0 ? t.ref.ospite : t.ref.casa;
    const p = F.PARTITE.find((q) => q.g === t.g && q.casa === t.ref.casa);
    const ris = p && p.gc != null ? ` ${p.gc}–${p.go}` : '';
    const contro = `${t.lato === 0 ? 'vs' : '@'} ${nomeSq(altro)}${io !== club ? ` (con ${nomeSq(io)})` : ''}`;
    return `<button class="vr" data-partita="${t.g}|${t.ref.casa}"><span class="fs-gg">${t.g}ª</span><span class="nm"><b>${esc(contro)}${ris}</b><span>${t.inDistinta ? 'in distinta' : 'non in distinta'}</span></span><span class="ev">${segni(t.eventi)}</span><span class="fv sv">${t.inDistinta ? '✓' : '–'}</span></button>`;
  }).join('');
  return `<main class="a-body fs">
      <div class="fs-modale fs-prof">
        <div class="fs-mod-top">${maglietta(club, g.numero, 'grande', g.cognome, g.id)}<div><small>${esc(g.nome)}</small><b>${esc(g.cognome)}</b><span>Portiere · ${esc(nomeSq(club))}</span></div></div>
        <div class="fs-mod-num"><span><b>${x.presenze}</b>presenze</span><span><b>${x.gol}</b>gol</span><span><b>${x.amm}</b>amm.</span><span><b>${x.esp}</b>esp.</span></div>
      </div>
      <a class="a-card fs-porta-link" href="${profilo(V.idPorta(club))}">${maglietta(club, 'P')}<span><b>Fa parte della Porta ${esc(nomeSq(club))}</b><small>Nel FantaFutsal si compra la Porta della squadra: prende i gol subiti e anche i gol e i cartellini di ${esc(nomiPortieri(club))}. Il referto ufficiale non dice chi era in porta.</small></span><i>›</i></a>
      ${sec('Prossime partite', `<a href="#/futsal/giornata">Calendario</a>`)}
      <div class="a-card fs-prossime">${prossime.map((p) => { const casa = p.casa === club; const o = casa ? p.ospite : p.casa; return `<div><small>${p.quando ? `${dateIt(p.quando)}` : `${p.g}ª`}</small><small>${p.quando ? timeIt(p.quando) : ''}</small>${stemma(o)}<b>${casa ? 'vs' : '@'} ${esc(nomeSq(o))}</b></div>`; }).join('') || '<p class="small muted">Nessuna partita in calendario.</p>'}</div>
      ${sec('Partite')}
      <p class="small muted fs-nota">Tocca una partita per vedere le due distinte del referto ufficiale.</p>
      <div class="a-card fs-list fs-log">${log || '<p class="small muted" style="padding:12px">Nessuna partita.</p>'}</div>
    </main>`;
}

// ---------------------------------------------------------------- profilo giocatore
let schedaProf = 'info';
export const futsalGiocatore = {
  title: 'Giocatore futsal', appbar: 'futsal', sub: (ctx) => nomeId(ctx.params.id),
  render(ctx) {
    const id = ctx.params.id;
    const porta = V.ePorta(id);
    const g = porta ? null : F.giocatore(id);
    if (!porta && !g) return `<main class="a-body fs">${empty('Giocatore non trovato.')}</main>`;
    if (g?.ruolo === 'P') return profiloPortiere(g);
    const club = clubId(id);
    const n = daPreparare() || F.giornataCorrente();
    const x = numeri(id);
    const pop = FS.stato().attivo ? FS.popolarita(Math.max(1, n - 1)) : null;
    const giocate = x.trend.filter((t) => t.punti != null && !t.riposo).map((t) => t.punti);
    const media = (a) => (a.length ? a.reduce((s, y) => s + y, 0) / a.length : null);
    const max = Math.max(10, ...x.trend.map((t) => t.punti || 0));
    const votoDi = (k) => (porta ? F.votiGiornata(k).porta.get(club) : F.votiGiornata(k).giocatori.get(id));
    const trend = `<div class="fs-trend">${x.trend.map((t) => `<span class="${t.riposo ? 'fp-n' : fascia(t.punti)}" style="--h:${t.punti == null ? 4 : Math.max(4, (t.punti / max) * 100)}%"><i>${t.punti == null ? (attesa(t.g, { club, voto: votoDi(t.g) }) ? '–' : 'SV') : fmt(t.punti)}</i><b>${t.g}ª</b></span>`).join('')}</div>`;
    const fino = V.ultimaPronta();
    const valori = Array.from({ length: fino }, (_, i) => V.quotazione(id, i + 1));
    const lo = Math.min(...valori) - 0.5, hi = Math.max(...valori) + 0.5;
    const punto = (v, i) => `${(i / Math.max(1, valori.length - 1)) * 100},${40 - ((v - lo) / (hi - lo)) * 36 - 2}`;
    const linea = `<svg class="fs-valore" viewBox="0 0 100 40" preserveAspectRatio="none"><polyline points="${valori.map(punto).join(' ')}"/></svg><div class="fs-valore-l"><span>${cr(valori[0])} alla 1ª</span><span>${cr(valori.at(-1))} alla ${fino}ª</span></div>`;
    const prossime = F.prossime(club, n);
    const log = [...x.trend].reverse().map((t) => {
      const v = votoDi(t.g);
      const p = F.PARTITE.find((q) => q.g === t.g && (q.casa === club || q.ospite === club));
      const contro = p ? (p.casa === club ? `vs ${nomeSq(p.ospite)}` : `@ ${nomeSq(p.casa)}`) : 'riposa';
      const ris = p && p.gc != null ? ` ${p.gc}–${p.go}` : '';
      const a = attesa(t.g, { club, voto: v });
      const motivo = a ? a.testo : v.motivo === 'non in distinta' ? 'non convocato: non è nella distinta ufficiale' : v.motivo;
      const voci = v.sv ? motivo : v.voci.map((y) => `${y.etichetta} ${y.valore > 0 ? '+' : ''}${fmt(y.valore)}`).join(' · ');
      const pl = t.g > V.VALORI.base ? V.plus(id, t.g) : null;
      const apri = p && F.referto(t.g, p.casa) ? ` data-partita="${t.g}|${p.casa}"` : '';
      return `<${apri ? 'button' : 'div'} class="vr"${apri}><span class="fs-gg">${t.g}ª</span><span class="nm"><b>${esc(contro)}${ris}</b><span>${esc(voci)}</span></span><span class="ev">${pl ? `<small class="fs-pl ${pl > 0 ? 'su' : 'giu'}">${piu(pl)}</small>` : ''}</span>${v.sv ? `<span class="fv sv">${a ? '–' : 'S.V.'}</span>` : punti(v.totale)}</${apri ? 'button' : 'div'}>`;
    }).join('');
    return `<main class="a-body fs">
      <div class="fs-modale fs-prof">
        <div class="fs-mod-top">${maglietta(club, porta ? 'P' : g.numero, 'grande', porta ? '' : g.cognome, porta ? '' : id)}<div><small>${porta ? 'Porta' : esc(g.nome)}</small><b>${esc(porta ? nomeSq(club) : g.cognome)}</b><span>${porta ? esc(nomiPortieri(club) || 'tutti i portieri della squadra') : `${esc(g.ruoloFsgc)} · ${RUOLI[g.ruolo]} · ${esc(nomeSq(club))}`}</span></div>${inForma(id) ? '<i class="fs-fuoco">in forma</i>' : ''}</div>
        <div class="fs-mod-num"><span><b>${cr(V.quotazione(id, n))}</b>crediti</span><span><b>${fmt(x.media)}</b>media</span><span><b>${piu(V.plusTotale(id, n))}</b>plus</span><span><b>${pop && pop.squadre ? `${Math.round(pop.di(id) * 100)}%` : '–'}</b>pop</span></div>
      </div>
      <div class="seg seg-cls" role="tablist"><button data-tab="info" class="${schedaProf === 'info' ? 'on' : ''}">Info</button><button data-tab="partite" class="${schedaProf === 'partite' ? 'on' : ''}">Partite</button></div>
      ${schedaProf === 'info' ? `
      ${sec('Prossime partite', `<a href="#/futsal/giornata">Calendario</a>`)}
      <div class="a-card fs-prossime">${prossime.map((p) => { const casa = p.casa === club; const o = casa ? p.ospite : p.casa; return `<div><small>${p.quando ? `${dateIt(p.quando)}` : `${p.g}ª`}</small><small>${p.quando ? timeIt(p.quando) : ''}</small>${stemma(o)}<b>${casa ? 'vs' : '@'} ${esc(nomeSq(o))}</b></div>`; }).join('') || '<p class="small muted">Nessuna partita in calendario.</p>'}</div>
      ${sec('Forma')}
      <div class="a-card fs-forma"><span><b>${media(giocate.slice(-3)) == null ? '–' : fmt(media(giocate.slice(-3)))}</b>media ultime 3</span><span><b>${media(giocate.slice(-5)) == null ? '–' : fmt(media(giocate.slice(-5)))}</b>media ultime 5</span><span><b>${x.presenze}</b>${porta ? 'partite' : 'presenze'}</span></div>
      ${sec('Punti per giornata')}<div class="a-card">${trend}<p class="small muted" style="margin:8px 0 0">Rosso sotto il 6, giallo fino a 9, verde da 9 in su. Grigio: riposo o partita non giocata.</p></div>
      ${sec('Quotazione')}<div class="a-card">${linea}<p class="small muted" style="margin:6px 0 0">Si muove dopo ogni giornata: sale se fa più punti di quanti ne promette il suo prezzo, scende se ne fa meno.</p></div>
      ${porta ? (() => { const q = sp().get(club); return `${staffFutsal(club)}${sec('Numeri')}<div class="a-card fs-forma"><span><b>${q.subiti}</b>gol subiti</span><span><b>${q.inviolate}</b>inviolate</span><span><b>${q.v}-${q.n}-${q.p}</b>V-N-P</span></div>${elencoPortieri(club)}`; })()
    : `${sec('Numeri')}<div class="a-card fs-forma"><span><b>${x.gol}</b>gol</span><span><b>${x.amm}</b>ammonizioni</span><span><b>${x.esp}</b>espulsioni</span><span><b>${x.autogol + x.rs}</b>autogol e rigori sbagliati</span></div>`}`
    : `<p class="small muted fs-nota">Tocca una partita per vedere le due distinte del referto ufficiale.</p><div class="a-card fs-list fs-log">${log || '<p class="small muted" style="padding:12px">Nessuna partita.</p>'}</div>`}
    </main>`;
  },
  mount(root, ctx) {
    caricaE(ctx);
    root.querySelector('main').addEventListener('click', (e) => {
      const t = e.target.closest('[data-tab]'); if (t) { schedaProf = t.dataset.tab; ctx.render(); return; }
      const pa = e.target.closest('[data-partita]');
      if (pa) { const [g, casa] = pa.dataset.partita.split('|'); apriPartita(Number(g), casa, V.ePorta(ctx.params.id) ? null : ctx.params.id, ctx); }
    });
  },
};

// ---------------------------------------------------------------- statistiche
let vistaStat = 'giocatori', ordStat = { col: 'pf', verso: -1 }, filtroStat = { ruolo: '', club: '', q: '' };
const COLONNE_G = [['cr', 'CR', 'crediti'], ['plus', 'PLUS', 'plusvalenza'], ['pf', 'PF', 'fantapunti totali'], ['mpf', 'MPF', 'media fantapunti'], ['pg', 'PG', 'presenze'], ['gol', 'G', 'gol'], ['amm', 'AMM', 'ammonizioni'], ['esp', 'ESP', 'espulsioni'], ['ag', 'AG', 'autogol'], ['rs', 'RS', 'rigori sbagliati']];
const COLONNE_P = [['cr', 'CR', 'crediti'], ['plus', 'PLUS', 'plusvalenza'], ['pf', 'PF', 'fantapunti totali'], ['mpf', 'MPF', 'media'], ['pg', 'PG', 'partite'], ['gs', 'GS', 'gol subiti'], ['inv', 'INV', 'porte inviolate'], ['vnp', 'V-N-P', 'vinte, pari, perse']];
export const futsalStatistiche = {
  title: 'Statistiche futsal', appbar: 'futsal', sub: () => 'Statistiche',
  render() {
    const n = daPreparare() || F.giornataCorrente();
    const tabs = [['giocatori', 'Giocatori'], ['porte', 'Porte'], ['squadre', 'Squadre'], ['leader', 'Leader']];
    let corpo = '';
    if (vistaStat === 'giocatori' || vistaStat === 'porte') {
      const porte = vistaStat === 'porte';
      const q = filtroStat.q.toLowerCase();
      let righe = porte
        ? F.SQUADRE.map((s) => { const x = sp().get(s.id), id = V.idPorta(s.id); return { id, club: s.id, nome: `Porta ${s.nome}`, r: 'P', cr: V.quotazione(id, n), plus: V.plusTotale(id, n), pf: x.punti, mpf: x.media, pg: x.partite, gs: x.subiti, inv: x.inviolate, vnp: x.v * 100 + x.n, vnpT: `${x.v}-${x.n}-${x.p}` }; })
        : F.GIOCATORI_FUTSAL.filter((g) => g.ruolo !== 'P').map((g) => { const x = st().get(g.id) || {}; return { id: g.id, club: g.club, nome: nomeG(g), r: g.ruolo, cr: V.quotazione(g.id, n), plus: V.plusTotale(g.id, n), pf: x.punti || 0, mpf: x.media || 0, pg: x.presenze || 0, gol: x.gol || 0, amm: x.amm || 0, esp: x.esp || 0, ag: x.autogol || 0, rs: x.rs || 0 }; });
      righe = righe.filter((x) => (!filtroStat.ruolo || porte || x.r === filtroStat.ruolo) && (!filtroStat.club || x.club === filtroStat.club) && (!q || `${x.nome} ${nomeSq(x.club)}`.toLowerCase().includes(q)));
      const col = (porte ? COLONNE_P : COLONNE_G).some(([k]) => k === ordStat.col) ? ordStat.col : 'pf';
      righe.sort((a, b) => ordStat.verso * ((a[col] ?? 0) - (b[col] ?? 0)) || a.nome.localeCompare(b.nome));
      const cols = porte ? COLONNE_P : COLONNE_G;
      corpo = `<div class="fs-filtri">${porte ? '' : `<div class="chips">${[['', 'Tutti'], ['D', 'Difensori'], ['A', 'Attaccanti']].map(([r, l]) => `<button class="chip${filtroStat.ruolo === r ? ' on' : ''}" data-fr="${r}">${l}</button>`).join('')}</div>`}
        <div class="fs-filtri-r"><input class="field-input" id="fs-sq" placeholder="Cerca" value="${esc(filtroStat.q)}" autocomplete="off"><select id="fs-sclub" class="select" aria-label="Squadra"><option value="">Tutte le squadre</option>${F.SQUADRE.map((s) => `<option value="${s.id}" ${filtroStat.club === s.id ? 'selected' : ''}>${esc(s.nome)}</option>`).join('')}</select></div></div>
        ${filtroStat.club ? staffFutsal(filtroStat.club) : ''}
        <div class="fs-tab-wrap"><table class="fs-tab"><thead><tr><th class="fs-tab-n">#</th><th class="fs-tab-g">${porte ? 'Porta' : 'Giocatore'}</th>${cols.map(([k, l, t]) => `<th data-col="${k}" title="${t}" class="${col === k ? (ordStat.verso < 0 ? 'giu' : 'su') : ''}">${l}</th>`).join('')}</tr></thead>
        <tbody>${righe.map((x, i) => `<tr><td class="fs-tab-n">${i + 1}</td><td class="fs-tab-g"><a href="${profilo(x.id)}">${magliaRiga(x.club, F.giocatore(x.id)?.numero, x.r, x.id)}<span><b>${esc(x.nome)}</b><small>${esc(nomeSq(x.club))}</small></span></a></td>${cols.map(([k]) => `<td class="${col === k ? 'on' : ''}${k === 'plus' ? (x.plus > 0 ? ' su' : x.plus < 0 ? ' giu' : '') : ''}">${k === 'vnp' ? x.vnpT : k === 'plus' ? piu(x.plus) : k === 'cr' || k === 'mpf' || k === 'pf' ? fmt(x[k], k === 'cr' ? 1 : 1) : x[k]}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
        <p class="small muted fs-nota">Tocca un'intestazione per ordinare. ${cols.map(([, l, t]) => `<b>${l}</b> ${t}`).join(' · ')}.</p>`;
    } else if (vistaStat === 'squadre') {
      const cl = F.classificaReale();
      corpo = `<div class="fs-tab-wrap"><table class="fs-tab"><thead><tr><th class="fs-tab-n">#</th><th class="fs-tab-g">Squadra</th><th>PT</th><th>G</th><th>V</th><th>N</th><th>P</th><th>GF</th><th>GS</th><th>DR</th><th title="fantapunti a partita lasciati ai difensori avversari">vs D</th><th title="fantapunti a partita lasciati agli attaccanti avversari">vs A</th></tr></thead>
        <tbody>${cl.map((x, i) => `<tr><td class="fs-tab-n">${i + 1}</td><td class="fs-tab-g"><a href="${profilo(V.idPorta(x.id))}">${stemma(x.id)}<span><b>${esc(nomeSq(x.id))}</b></span></a></td><td class="on">${x.punti}</td><td>${x.g}</td><td>${x.v}</td><td>${x.n}</td><td>${x.p}</td><td>${x.gf}</td><td>${x.gs}</td><td>${x.dr > 0 ? '+' : ''}${x.dr}</td><td>${fmt(x.controD)}</td><td>${fmt(x.controA)}</td></tr>`).join('')}</tbody></table></div>
        <p class="small muted fs-nota">La classifica vera del campionato. <b>vs D</b> e <b>vs A</b>: quanti fantapunti a partita fanno contro questa squadra i difensori e gli attaccanti avversari. Più è alto, più conviene schierare chi la affronta.</p>`;
    } else {
      const giocate = F.giocate();
      const ult = giocate.at(-1);
      const tutti = F.GIOCATORI_FUTSAL.filter((g) => g.ruolo !== 'P');
      const lista = (titolo, arr, val) => `${sec(titolo)}<div class="a-card fs-list fs-rank">${arr.map((x, i) => `<a class="vr" href="${profilo(x.id)}"><span class="fs-pos">${i + 1}</span>${stemma(clubId(x.id))}<span class="nm"><b>${esc(nomeId(x.id))}</b><span>${esc(nomeSq(clubId(x.id)))}</span></span>${val(x)}</a>`).join('') || '<p class="small muted" style="padding:12px">Ancora nessuno.</p>'}</div>`;
      corpo = `${ult ? lista(`Fantapunti della ${ult}ª`, [...F.votiGiornata(ult).giocatori].filter(([, v]) => !v.sv && !v.riposo).sort((a, b) => b[1].totale - a[1].totale).slice(0, 5).map(([id, v]) => ({ id, v: v.totale })), (x) => punti(x.v)) : ''}
        ${lista('Media stagione (almeno 3 presenze)', tutti.filter((g) => (st().get(g.id)?.presenze || 0) >= 3).sort((a, b) => st().get(b.id).media - st().get(a.id).media).slice(0, 5).map((g) => ({ id: g.id })), (x) => punti(st().get(x.id).media))}
        ${lista('Plusvalenza totale', V.QUOTATI().map((id) => ({ id, p: V.plusTotale(id, n) })).filter((x) => x.p > 0).sort((a, b) => b.p - a.p).slice(0, 5), (x) => `<span class="fp fp-plus">${piu(x.p)}</span>`)}
        ${lista('In forma', tutti.filter((g) => inForma(g.id)).sort((a, b) => st().get(b.id).media - st().get(a.id).media).slice(0, 5).map((g) => ({ id: g.id })), () => '<i class="fs-fuoco">in forma</i>')}
        ${lista('Capocannonieri', tutti.filter((g) => (st().get(g.id)?.gol || 0) > 0).sort((a, b) => st().get(b.id).gol - st().get(a.id).gol).slice(0, 5).map((g) => ({ id: g.id })), (x) => `<span class="fv">${st().get(x.id).gol}</span>`)}
        ${lista('Porte con più inviolate', F.SQUADRE.map((s) => ({ id: V.idPorta(s.id), i: sp().get(s.id).inviolate })).sort((a, b) => b.i - a.i).slice(0, 3), (x) => `<span class="fv">${x.i}</span>`)}`;
    }
    return `<main class="a-body fs">
      <div class="seg seg-cls fs-stab" role="tablist">${tabs.map(([k, l]) => `<button data-vista="${k}" class="${vistaStat === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      ${corpo}
    </main>`;
  },
  mount(root, ctx) {
    const main = root.querySelector('main');
    main.addEventListener('click', (e) => {
      const v = e.target.closest('[data-vista]'); if (v) { vistaStat = v.dataset.vista; ctx.render(); return; }
      const c = e.target.closest('[data-col]'); if (c) { ordStat = c.dataset.col === ordStat.col ? { col: ordStat.col, verso: -ordStat.verso } : { col: c.dataset.col, verso: -1 }; ctx.render(); return; }
      const r = e.target.closest('[data-fr]'); if (r) { filtroStat.ruolo = r.dataset.fr; ctx.render(); }
    });
    root.querySelector('#fs-sclub')?.addEventListener('change', (e) => { filtroStat.club = e.target.value; ctx.render(); });
    const q = root.querySelector('#fs-sq');
    if (q) q.onchange = () => { filtroStat.q = q.value.trim(); ctx.render(); };
  },
};
export const futsalListone = futsalStatistiche;

// ---------------------------------------------------------------- calendario e voti
/**
 * Le due distinte di una partita, come le pubblica la FSGC: tutti i
 * convocati in ordine di numero, col ruolo, gli eventi del referto e il voto.
 * evid: un giocatore da evidenziare (chi apre la partita dal suo profilo).
 */
function distinte(n, casa, evid = null) {
  const p = F.PARTITE.find((x) => x.g === n && x.casa === casa);
  const ref = F.referto(n, casa);
  if (!p || !ref) return '<p class="small muted" style="padding:12px">Il referto di questa partita non c\'è ancora.</p>';
  const voti = F.votiGiornata(n);
  const voto = (v) => (!v || v.sv ? '<span class="fv sv">S.V.</span>' : punti(v.totale));
  const segni = (id) => {
    const e = ref.eventi.filter((x) => x[0] === id), c = (t) => e.filter((x) => x[2] === t).length;
    const g = c('goal'), ag = c('own_goal'), am = c('yellow'), es = c('red'), rs = c('pen_missed');
    return `${g ? `<i class="fs-ev gol">${g > 1 ? `${g}×` : ''}gol</i>` : ''}${ag ? '<i class="fs-ev ag">AG</i>' : ''}${am ? '<i class="fs-ev amm"></i>' : ''}${es ? '<i class="fs-ev esp"></i>' : ''}${rs ? '<i class="fs-ev rs">RS</i>' : ''}`;
  };
  const lato = (club, i) => {
    const ids = [...(ref.distinte[i] || [])].sort((a, b) => (Number(F.giocatore(a)?.numero) || 99) - (Number(F.giocatore(b)?.numero) || 99));
    const porta = voti.porta.get(club);
    return `<div class="fs-dist-testa">${stemma(club)}<b>${esc(nomeSq(club))}</b><span>${ids.length} in distinta</span></div>
      <a class="vr fs-dist" href="${profilo(V.idPorta(club))}"><span class="fs-dist-n">P</span><span class="nm"><b>Porta ${esc(nomeSq(club))}</b><span>${esc((porta.sv ? '' : bonusMalus(porta)) || ids.filter((x) => F.giocatore(x)?.ruolo === 'P').map((x) => F.giocatore(x).cognome).join(', ') || 'tutti i portieri')}</span></span><span class="ev"></span>${voto(porta)}</a>
      ${ids.map((id) => { const g = F.giocatore(id); if (!g) return ''; return `<a class="vr fs-dist${id === evid ? ' fs-evid' : ''}" href="${profilo(id)}"><span class="fs-dist-n">${esc(g.numero ?? '')}</span><span class="nm"><b>${esc(g.cognome)} ${esc(g.nome)}</b><span>${esc(g.ruoloFsgc)}</span></span><span class="ev">${segni(id)}</span>${g.ruolo === 'P' ? '<span class="fv sv">–</span>' : voto(voti.giocatori.get(id))}</a>`; }).join('')}`;
  };
  return `${lato(p.casa, 0)}<div class="fs-div"></div>${lato(p.ospite, 1)}`;
}
/** La partita in un foglio, con le due distinte: dal profilo di un giocatore. */
function apriPartita(n, casa, evid, ctx) {
  const p = F.PARTITE.find((x) => x.g === n && x.casa === casa);
  if (!p) return;
  const dentro = evid && F.referto(n, casa)?.distinte.some((d) => d.includes(evid));
  ctx.sheet(`<h3>${n}ª giornata · ${esc(nomeSq(p.casa))} ${p.gc ?? ''}–${p.go ?? ''} ${esc(nomeSq(p.ospite))}</h3>
    <p class="sheet-sub">${p.quando ? `${dateIt(p.quando)} alle ${timeIt(p.quando)} · ` : ''}le distinte del referto ufficiale.${evid && !dentro ? ` <b>${esc(nomeId(evid))} non è in nessuna delle due: non era convocato.</b>` : ''}</p>
    <div class="fs-list fs-distinte">${distinte(n, casa, evid)}</div>`);
}

/**
 * Il centro della riga di una partita: il risultato col referto, quello
 * provvisorio della FSGC («voti in arrivo») appena la partita è conclusa,
 * altrimenti ora e data.
 */
function centroPartita(p) {
  if (p.gc != null && F.referto(p.g, p.casa)) return `<span class="fs-ris">${p.gc} – ${p.go}</span>`;
  // prima la FSGC, poi il risultato scritto a mano dai social delle società (futsal-12)
  const pv = F.provvisorio(p), am = FS.aMano(p);
  const ris = pv?.length === 2 ? pv : am ? [am.gc, am.go] : null;
  if (ris) return `<span class="fs-ris fs-provv">${ris[0]} – ${ris[1]}<small>voti in arrivo</small></span>`;
  if (pv) return '<span class="fs-ora">Finita<small>risultato in arrivo</small></span>';
  return `<span class="fs-ora">${p.quando ? timeIt(p.quando) : '–'}<small>${p.quando ? dateIt(p.quando) : 'da fissare'}</small></span>`;
}

export const futsalGiornata = {
  title: 'Calendario futsal', appbar: 'futsal', sub: (ctx) => `Calendario · ${ctx.params.n || F.ultimaConRisultati() || 1}ª giornata`,
  render(ctx) {
    const n = Number(ctx.params.n) || F.ultimaConRisultati() || 1;
    const partite = F.PARTITE.filter((p) => p.g === n);
    const tutte = [...new Set(F.PARTITE.map((p) => p.g))].sort((a, b) => a - b);
    return `<main class="a-body fs">
      <div class="chips fs-gchips">${tutte.map((g) => `<a class="chip${g === n ? ' on' : ''}${g <= F.ultimaConRisultati() ? '' : ' futura'}" href="#/futsal/giornata/${g}">${g}ª</a>`).join('')}</div>
      <div class="a-card fs-spiega"><b>Come nasce il voto</b><p class="small muted">${fmt(R.voto, 0)} a ogni convocato (anche se non entra in campo), +0,5 se la squadra vince e −0,5 se perde, poi gol, autogol e cartellini. La Porta perde 0,5 per ogni gol subito, +3 se resta inviolata. <b>Tocca una partita</b> per le due distinte complete, con numeri, eventi e voti; tocca un giocatore per il suo profilo.</p></div>
      ${partite.map((p) => {
    const ref = F.referto(n, p.casa);
    if (!ref) return `<div class="a-card fs-list"><div class="fs-match">${stemma(p.casa)}<b>${esc(nomeSq(p.casa))}</b>${centroPartita(p)}<b class="r">${esc(nomeSq(p.ospite))}</b>${stemma(p.ospite)}</div>${scriviRisultato(p)}</div>`;
    return `<details class="a-card fs-list fs-partita"><summary>${stemma(p.casa)}<b>${esc(nomeSq(p.casa))}</b><span class="fs-ris">${p.gc} – ${p.go}</span><b class="r">${esc(nomeSq(p.ospite))}</b>${stemma(p.ospite)}</summary>
          ${distinte(n, p.casa)}</details>`;
  }).join('')}
      <p class="small muted" style="text-align:center">Riposa: ${esc(F.riposa(n).map(nomeSq).join(', '))}${F.conclusa(n) ? ' · chi riposa prende la sua media' : ''}</p>
    </main>`;
  },
  mount(root, ctx) {
    caricaE(ctx);
    root.querySelectorAll('[data-a-mano]').forEach((b) => b.addEventListener('click', () => {
      const [g, casa] = b.dataset.aMano.split(':');
      const p = F.PARTITE.find((x) => x.g === Number(g) && x.casa === casa);
      if (p) foglioRisultato(p, ctx);
    }));
  },
};

/**
 * Per l'amministratore, sotto una partita cominciata e senza referto: il
 * risultato a mano, preso dai social delle società la sera stessa.
 */
function scriviRisultato(p) {
  if (!Stato.isAdmin() || !FS.stato().attivo || !p.quando || new Date(p.quando).getTime() > Date.now()) return '';
  return `<button class="fs-a-mano" data-a-mano="${p.g}:${esc(p.casa)}">${icon('edit', 'ic sm')}${FS.aMano(p) ? 'Correggi il risultato a mano' : 'Scrivi il risultato a mano'}</button>`;
}
function foglioRisultato(p, ctx) {
  const am = FS.aMano(p);
  const campo = (id, sq, v) => `<label><span>${esc(nomeSq(sq))}</span><input class="field-input" id="${id}" type="number" inputmode="numeric" min="0" max="99" value="${v ?? ''}"></label>`;
  ctx.sheet(`<div class="fs-modale"><h3>${p.g}ª giornata · risultato a mano</h3>
    <p class="sheet-sub">Il finale pubblicato dalle società. Lo vedono tutti con «voti in arrivo» finché non arriva il referto ufficiale; i punti arrivano solo dal referto.</p>
    <div class="fs-a-mano-ris">${campo('fs-am-gc', p.casa, am?.gc)}<b>–</b>${campo('fs-am-go', p.ospite, am?.go)}</div>
    <button class="a-btn big" id="fs-am-salva">Salva</button>${am ? '<button class="a-btn sec" id="fs-am-togli">Togli il risultato</button>' : ''}</div>`);
  const sh = document.getElementById('sheet');
  sh.querySelector('#fs-am-gc')?.focus();
  sh.onclick = async (e) => {
    const salva = e.target.closest('#fs-am-salva'), togli = e.target.closest('#fs-am-togli');
    if (!salva && !togli) return;
    const n = (id) => { const t = sh.querySelector(id).value.trim(); return /^\d{1,2}$/.test(t) ? Number(t) : null; };
    const gc = n('#fs-am-gc'), go = n('#fs-am-go');
    if (salva && (gc === null || go === null)) { ctx.toast('Scrivi i gol delle due squadre'); return; }
    e.target.disabled = true;
    try {
      if (salva) await FS.salvaAMano(p, gc, go); else await FS.togliAMano(p);
      ctx.sheet(null); ctx.toast(salva ? 'Risultato salvato' : 'Risultato tolto'); ctx.render();
    } catch (err) { ctx.toast(err.message); e.target.disabled = false; }
  };
}

// ---------------------------------------------------------------- regolamento (a capitoli)
const mini = (k) => { const s = R.schemi[k]; const fila = (r, q) => `<div>${Array.from({ length: q }, () => `<i class="${r}"></i>`).join('')}</div>`; return `<div class="fs-mini"><div class="fs-mini-c">${fila('a', s.A)}${fila('d', s.D)}${fila('p', 1)}</div><b>${k}</b><small>${s.D} D · ${s.A} A${k === R.bonusDifesa.schema ? ' · bonus difesa' : ''}</small></div>`; };
export const futsalRegolamento = {
  title: 'Regolamento futsal', appbar: 'futsal', sub: () => 'Regolamento',
  render() {
    const row = (k, v) => `<tr><td>${k}</td><td class="num" style="text-align:right">${v}</td></tr>`;
    const s = (x) => (x > 0 ? `+${fmt(x)}` : fmt(x));
    const cap = (titolo, corpo, aperto = false) => `<details class="a-card fs-cap-r"${aperto ? ' open' : ''}><summary>${titolo}</summary><div>${corpo}</div></details>`;
    return `<main class="a-body rules fs">
      <div class="fs-benvenuto">${logoFs('grande')}<p>Regolamento 2026/27</p></div>
      <a class="a-card fs-rivedi" href="#/futsal/benvenuto">${icon('play')}<span><b>Rivedi il benvenuto</b><span class="small muted">come si gioca, in sei schermate</span></span>${icon('chev', 'ic sm')}</a>
      <div class="a-card"><p class="rule-art">IN BREVE</p>
        <p>Il FantaFutsal è il fanta del <b>futsal di San Marino</b>: compri una rosa di giocatori veri con i crediti, ogni giornata scegli chi va in campo e fai punti con quello che dicono i <b>referti ufficiali</b>.</p>
        <p>Funziona così: quotazioni che salgono e scendono, mercato tra una giornata e l'altra, sesto uomo e panchina che contano, campionati principali per tutti e leghe con gli amici.</p></div>
      ${cap('1 · Creazione della squadra', `<p>Con un account (lo stesso del calcio) hai una squadra. Hai <b>${R.budget} crediti</b> per comprare:</p>
        <table>${row('1 Porta', 'la porta di una squadra')}${row('4 Difensori', 'Centrali e Laterali')}${row('4 Attaccanti', 'Pivot e Universali')}</table>
        <p>Al massimo <b>${R.perClub} della stessa squadra</b>, Porta compresa.</p>
        <p><b>Perché la Porta e non il portiere.</b> Ogni squadra porta due o tre portieri e il referto non dice chi ha giocato: compri la porta di una squadra, che prende i gol subiti e gli eventi di tutti i suoi portieri. Fa la parte dell'allenatore.</p>`, true)}
      ${cap('2 · Schemi', `<p>Ogni giornata vanno in campo la Porta e quattro giocatori, secondo uno schema:</p><div class="fs-minis">${Object.keys(R.schemi).map(mini).join('')}</div>
        <p>Con il <b>${R.bonusDifesa.schema}</b>, se Porta e tre difensori fanno in media almeno ${fmt(R.bonusDifesa.soglia)}, la squadra prende <b>${s(R.bonusDifesa.punti)}</b>.</p>`)}
      ${cap('3 · Gestione della squadra', `<p>Dei quattro rimasti fuori, uno è il <b>sesto uomo</b> e conta al 100%; gli altri tre stanno in <b>panchina e contano al ${fmt(R.panchina * 100, 0)}%</b>.</p>
        <table>${row('In campo e Porta', '100%')}${row('Sesto uomo', '100%')}${row('Panchina', `${fmt(R.panchina * 100, 0)}%`)}${row('Capitano', `×${fmt(R.capitano)}`)}</table>
        <p><b>Capitano e vice</b> si scelgono fra i quattro in campo: il capitano moltiplica per ${fmt(R.capitano)} i suoi punti. Se non è convocato la fascia passa al vice.</p>
        <p><b>Cambio automatico.</b> Se uno in campo non è convocato, entra al 100% il primo della panchina del suo ruolo che ha giocato (il sesto uomo conta già per intero). La giornata si chiude tutta insieme, quindi i cambi li fa l'app. L'ordine della panchina lo scegli tu: tocca un panchinaro e «Primo in panchina».</p>
        <p>La squadra si cambia fino a <b>10 minuti prima della prima partita</b> della giornata. <b>Resta da una giornata all'altra</b>: se non tocchi niente gioca quella di prima.</p>`)}
      ${cap('4 · Punteggio dei giocatori', `<table><tr><th>Evento</th><th></th></tr>${row('Convocato (in distinta)', fmt(R.voto))}${row('La sua squadra vince / perde', `${s(R.esito.vittoria)} / ${fmt(R.esito.sconfitta)}`)}${row('Gol (anche su rigore)', s(R.gol))}${row('Autogol', fmt(R.autogol))}${row('Ammonizione', fmt(R.ammonizione))}${row('Espulsione', fmt(R.espulsione))}${row('Rigore sbagliato', fmt(R.rigoreSbagliato))}</table>
        <p><b>Convocato</b> vuol dire nell'elenco della partita sul referto. Il referto non registra chi entra in campo né i cambi, quindi il voto lo prende ogni convocato. Assist e rigori parati non contano: il referto non li riporta.</p>`)}
      ${cap('5 · Punteggio della Porta', `<table>${row('Voto', fmt(R.voto))}${row('La squadra vince / perde', `${s(R.esito.vittoria)} / ${fmt(R.esito.sconfitta)}`)}${row('Ogni gol subito', fmt(R.golSubito))}${row('Nessun gol subito', s(R.portaInviolata))}${row('Eventi dei suoi portieri', 'come i giocatori')}</table>`)}
      ${cap('6 · Mercato', `<p>Il mercato è <b>aperto tra una giornata e l'altra</b>: apre quando arrivano i referti dell'ultima partita della giornata (di solito il pomeriggio del giorno dopo) e chiude 10 minuti prima della prima partita della successiva. Mentre aspetta i referti puoi cambiare schema, titolari e capitano, ma non comprare o vendere. Chi fa la <b>prima rosa</b> invece compra sempre, fino alla chiusura, ai prezzi del momento.</p>
        <table>${row('Prima rosa', 'cambi illimitati e gratis')}${row('Cambi gratis a giornata', R.cambiGratis)}${row('Ogni cambio in più', `−${R.malusCambio} punto`)}</table>
        <p>Un cambio è un giocatore (o una Porta) che entra in rosa rispetto alla giornata prima.</p>`)}
      ${cap('7 · Quotazioni e plusvalenze', `<p>Ogni giocatore ha un valore in crediti. Quello di partenza viene dalle prime ${V.VALORI.base} giornate: media punti e presenze. Da lì <b>cambia dopo ogni giornata</b>:</p>
        <ul><li>sale se fa più punti di quanti ne promette il suo prezzo, scende se ne fa meno;</li><li>a parità di punti guadagna di più chi costa meno;</li><li>al massimo ${fmt(V.VALORI.variazioneMax)} crediti a giornata, fra ${V.VALORI.min} e ${V.VALORI.max};</li><li>chi non è convocato fa 0 e scende, chi riposa resta fermo.</li></ul>
        <p>Le plusvalenze e minusvalenze dei giocatori che hai in rosa <b>si sommano ai tuoi crediti</b>: comprare bene prima che salgano ti dà spazio per comprare meglio.</p>`)}
      ${cap('8 · Riposo e partite rinviate', `<p>Ogni giornata una squadra riposa. I suoi giocatori e la sua Porta prendono la <b>loro media</b> delle giornate giocate, senza fascia da capitano e senza variazione di quotazione. Lo stesso per una partita rinviata o senza referto dopo tre giorni.</p>`)}
      ${cap('9 · Campionati', `<p>Con la stessa squadra giochi in tutti, senza fare niente:</p>
        <table>${row('Generale', 'somma dei punti di tutte le giornate')}${row('Tifosi', 'chi ha la stessa squadra del cuore')}${SERIE.map((x) => row(x.nome, `giornate ${x.da}–${x.a}`)).join('')}${row('Coppa FantaFutsal', `gironi e tabellone, ${COPPA.preliminari[0]}ª–${COPPA.finale}ª`)}</table>
        <p>Le <b>Serie</b> sono campionati a tappe: ognuna ha la sua classifica, che riparte da zero. A parità conta la media per giornata, poi la giornata migliore.</p>
        <p><b>Coppa FantaFutsal.</b> Il sorteggio si fa alla chiusura della ${COPPA.preliminari[0]}ª: entra chi ha una squadra, servono almeno 8 iscritti. Gironi con 3 punti a vittoria e 1 a testa in parità; a parità di punti conta la differenza fra fantapunti fatti e subiti, poi i fantapunti fatti. Poi eliminazione diretta con andata e ritorno (passa chi fa più fantapunti in totale) e finale secca. Da 24 iscritti in su prima ci sono i preliminari: due gironi, 4 sfide ciascuno, passano i primi 8 di ogni girone (i primi 16 da 50 iscritti in su).</p>
        <p><b>Leghe con gli amici.</b> Una lega è un gruppo con la sua classifica: <b>a somma</b> (conta dalla giornata in cui nasce la lega) o <b>testa a testa</b> (ogni giornata contro un altro del gruppo, 3 punti a chi fa di più). Con un numero dispari, chi resta fuori affronta la media del gruppo. Si entra col codice o col link «Invita».</p>
        <p><b>Leghe pubbliche.</b> Aperte a tutti, senza codice: si entra dall'elenco con la squadra che hai già e vince chi fa più punti dalla giornata in cui la lega è nata.</p>`)}
      ${cap('10 · Arrivare a stagione iniziata', `<p>Ci si iscrive quando si vuole: si parte con ${R.budget} crediti e alle quotazioni del momento. Le giornate già giocate valgono 0 punti in classifica generale, ma le Serie e le leghe nuove ripartono da zero.</p>`)}
    </main>`;
  },
};

// ---------------------------------------------------------------- classifiche
const squadraDi = (id) => FS.iscritto(id) || { squadra: '—', colore: '#5B6B7C', iniziali: '?' };
const rigaSquadra = (id, destra, sotto = '') => { const s = squadraDi(id); return `<div class="vr${id === FS.io()?.user_id ? ' fs-mia' : ''}">${stemmaSq(s, 'fs-crest')}<span class="nm"><b>${esc(s.squadra)}</b>${sotto ? `<span>${sotto}</span>` : ''}</span><span class="ev"></span>${destra}</div>`; };
const nonAttivo = () => `<main class="a-body fs">${empty('Il server del FantaFutsal non è ancora attivo: classifiche, coppa e leghe partono quando lo sarà.')}</main>`;

let classTot = true, classG = null, classQ = '';
/**
 * I premi di ogni classifica (Alex, 01/12): quelli scritti nella lega
 * pubblica, altrimenti «Premi in arrivo a breve». Per la generale, le Serie e
 * la Coppa li scrive chi amministra dalla console (futsal-17, Alex 10/12),
 * con chi li offre.
 */
function sezPremi(premi = [], { podio = false } = {}) {
  let lista = (premi || []).filter((x) => x && String(x.premio || '').trim()).sort((a, b) => Number(a.posto) - Number(b.posto));
  // le classifiche del gioco mostrano sempre il podio (Alex, 11/12): i posti 1-3 ancora senza premio dicono «in arrivo»
  if (podio && lista.length) lista = [...lista, ...[1, 2, 3].filter((n) => !lista.some((x) => Number(x.posto) === n)).map((n) => ({ posto: n }))].sort((a, b) => Number(a.posto) - Number(b.posto));
  return `<div class="a-card fs-premi"><div class="fs-premi-top">${icon('cup', 'ic sm')}<b>Premi</b></div>
    ${lista.length ? lista.map((x) => `<p${podio && x.posto <= 3 ? ` class="fs-pp${x.posto}"` : ''}><b>${Number(x.posto) || 1}º posto</b>${x.premio ? `<span>${esc(x.premio)}${String(x.offerto_da || '').trim() ? `<small>offerto da ${esc(x.offerto_da.trim())}</small>` : ''}</span>` : '<span class="fs-premi-presto">Premio in arrivo</span>'}</p>`).join('') : '<p class="fs-premi-presto">Premi in arrivo a breve</p>'}</div>`;
}
/** Oro, argento e bronzo ai primi tre di una classifica (Alex, 11/12), appena c'è qualche punto. */
const classePodio = (r) => (r.posto <= 3 && (r.totale ?? r.punti) > 0 ? ` fs-podio fs-p${r.posto}` : '');
/** I premi di una classifica del futsal: 'generale', l'id di una Serie o 'coppa'. */
const premiDi = (classifica) => (FS.stato().premi || []).filter((x) => x.classifica === classifica);

export const futsalClassifica = {
  title: 'Classifiche futsal', appbar: 'futsal', sub: (ctx) => { const v = ctx.params.vista || 'generale'; return SERIE.find((x) => x.id === v)?.nome || (v.startsWith('tifosi-') ? `Tifosi ${nomeSq(v.slice(7))}` : 'Classifica generale'); },
  render(ctx) {
    const srv = FS.stato();
    if (!srv.caricato) return `<main class="a-body fs">${caricaFs('Carico la classifica…')}</main>`;
    if (!srv.attivo) return nonAttivo();
    const vista = ctx.params.vista || 'generale';
    const serie = SERIE.find((x) => x.id === vista);
    const giocate = F.giocate();
    let ids = srv.iscritti.map((x) => x.user_id);
    if (vista.startsWith('tifosi-')) ids = srv.iscritti.filter((x) => x.club_cuore === vista.slice(7)).map((x) => x.user_id);
    const blocco = serie ? giornateSerie(serie).filter((g) => giocate.includes(g)) : giocate;
    classG = blocco.includes(classG) ? classG : blocco.at(-1) ?? null;
    const righe = classificaSomma(ids, classTot || classG == null ? blocco : [classG], FS.punti);
    const mia = righe.find((r) => r.id === FS.io()?.user_id);
    const q = classQ.toLowerCase();
    const viste = [['generale', 'Generale'], ...SERIE.map((x) => [x.id, x.nome.replace('Serie ', '')]), ...(FS.io()?.club_cuore ? [[`tifosi-${FS.io().club_cuore}`, 'Tifosi']] : [])];
    return `<main class="a-body fs">
      <div class="chips">${viste.map(([k, l]) => `<a class="chip${k === vista ? ' on' : ''}" href="#/futsal/classifica/${k}">${l}</a>`).join('')}</div>
      <div class="a-card fs-posto"><span><small>Posizione</small><b>${mia ? `${mia.posto}/${righe.length}` : `–/${righe.length}`}</b></span><span><small>${classTot ? 'Punti totali' : `Punti ${classG}ª`}</small><b>${mia ? fmt(mia.totale) : '–'}</b></span></div>
      ${vista.startsWith('tifosi-') ? '' : sezPremi(premiDi(serie ? serie.id : 'generale'), { podio: true })}
      ${serie && !blocco.length ? `<p class="small muted fs-nota">La ${serie.nome} si gioca dalla ${serie.da}ª alla ${serie.a}ª giornata: la classifica parte con la ${serie.da}ª.</p>` : ''}
      <div class="seg seg-cls"><button data-tot="1" class="${classTot ? 'on' : ''}">Totale</button><button data-tot="0" class="${classTot ? '' : 'on'}">Giornata</button></div>
      ${classTot ? '' : `<select id="fs-cg" class="select">${blocco.map((g) => `<option value="${g}" ${g === classG ? 'selected' : ''}>${g}ª giornata</option>`).join('')}</select>`}
      <input class="field-input" id="fs-cq" placeholder="Cerca una squadra" value="${esc(classQ)}" autocomplete="off" style="margin-top:8px">
      <div class="a-card fs-list fs-classifica">${righe.filter((r) => !q || squadraDi(r.id).squadra.toLowerCase().includes(q)).map((r) => `<div class="vr fs-tocca${r.id === FS.io()?.user_id ? ' fs-mia' : ''}${classePodio(r)}" data-chi="${esc(r.id)}" role="button" tabindex="0"><span class="fs-pos">${r.posto}</span>${stemmaSq(squadraDi(r.id), 'fs-crest')}<span class="nm"><b>${esc(squadraDi(r.id).squadra)}</b><span>${squadraDi(r.id).club_cuore ? `tifa ${esc(nomeSq(squadraDi(r.id).club_cuore))} · ` : ''}media ${fmt(r.media)}</span></span><span class="fv">${fmt(r.totale)}</span></div>`).join('') || '<p class="small muted" style="padding:12px">Nessuna squadra.</p>'}</div>
    </main>`;
  },
  mount(root, ctx) {
    caricaE(ctx); montaAvversari(root, ctx);
    root.querySelector('main').addEventListener('click', (e) => { const t = e.target.closest('[data-tot]'); if (t) { classTot = t.dataset.tot === '1'; ctx.render(); } });
    root.querySelector('#fs-cg')?.addEventListener('change', (e) => { classG = Number(e.target.value); ctx.render(); });
    const q = root.querySelector('#fs-cq'); if (q) q.onchange = () => { classQ = q.value.trim(); ctx.render(); };
  },
};

// ---------------------------------------------------------------- coppa
// Con 100 iscritti i preliminari sono due gironi da 50: si mostrano chi passa
// e la propria squadra, il resto a richiesta. In cima «La tua coppa» dice a
// che punto è chi guarda, senza cercarsi in mezzo a centinaia di righe.
const coppaAperti = new Set();   // gironi dei preliminari mostrati per intero
const mioId = () => FS.io()?.user_id || null;
const nomeH = (id) => esc(squadraDi(id).squadra);
const PASSATO = { Ottavi: 'gli ottavi', Quarti: 'i quarti', Semifinali: 'la semifinale' };
const FUORI = { Ottavi: 'agli ottavi', Quarti: 'ai quarti', Semifinali: 'in semifinale', Finale: 'in finale' };
const SPAREGGI = 'a parità di punti conta la differenza fra fantapunti fatti e subiti, poi i fantapunti fatti';

function sfidaHtml(s, { vince, sotto = '', evidenzia = true } = {}) {
  const me = mioId();
  // nei gironi vince chi fa di più quella giornata; nel tabellone lo dice chi chiama (somma di andata e ritorno)
  if (vince === undefined) vince = s.pa != null && s.pb != null && s.pa !== s.pb ? (s.pa > s.pb ? s.a : s.b) : null;
  const cl = (id) => `${id && id === vince ? ' vince' : ''}${id && id === me ? ' io' : ''}`;
  const destra = s.b ? nomeH(s.b) : s.media ? 'media del girone' : 'riposa';
  return `<div class="fs-sfida${evidenzia && me && (s.a === me || s.b === me) ? ' fs-mia' : ''}"><span class="${cl(s.a).trim()}">${nomeH(s.a)}</span><b>${s.pa == null ? '–' : fmt(s.pa)}</b><i>–</i><b>${s.pb == null ? '–' : fmt(s.pb)}</b><span class="r${cl(s.b)}">${destra}</span>${sotto ? `<small>${sotto}</small>` : ''}</div>`;
}
const rigaGirone = (r) => { const s = squadraDi(r.id); return `<div class="vr${r.id === mioId() ? ' fs-mia' : ''}"><span class="fs-pos">${r.posto}</span>${stemmaSq(s, 'fs-crest')}<span class="nm"><b>${esc(s.squadra)}</b><span>${r.vinte}V ${r.pari}N ${r.perse}P · ${fmt(r.fatti)} fatti</span></span><span class="fv">${r.punti}</span></div>`; };

/** La classifica di un girone, con la linea di chi passa; limite: quante righe mostrare da chiusa (più la propria). */
function tabellaGirone(g, { passano = 0, etichetta = '', limite = 0, chiave = '' } = {}) {
  const me = mioId(), tutte = g.classifica;
  const aperto = !limite || coppaAperti.has(chiave) || tutte.length <= limite + 2;
  const viste = aperto ? tutte : tutte.filter((r) => r.posto <= limite || r.id === me);
  let html = '', prima = 0;
  for (const r of viste) {
    if (prima && r.posto > prima + 1) html += '<div class="fs-taglio puntini">…</div>';
    if (passano && prima <= passano && r.posto > passano) html += `<div class="fs-taglio">${etichetta || `passano i primi ${passano}`}</div>`;
    html += rigaGirone(r); prima = r.posto;
  }
  const bottone = limite && tutte.length > limite + 2
    ? `<button class="a-btn sec fs-tutti" data-tutti="${esc(chiave)}">${aperto ? `Mostra solo i primi ${limite}` : `Mostra tutte le ${tutte.length} squadre`}</button>` : '';
  return `<div class="a-card fs-list fs-classifica">${html}</div>${bottone}`;
}
/** Il turno da mostrare di un girone: il primo non ancora concluso, se no l'ultimo. */
const turnoDa = (g) => g.partite.find((p) => p.sfide.some((s) => s.pa == null && s.a)) || g.partite.at(-1);

/** Chi passa dai gironi, detto come si legge: dipende da quanti posti ha il tabellone. */
function passanoGironi(c) {
  const n = c.gironi.length, p = c.posti;
  if (p >= 2 * n) return { passano: 2, etichetta: 'passano le prime due', nota: '' };
  if (p <= n) return { passano: 1, etichetta: 'passa la prima', nota: '' };
  return { passano: 1, etichetta: 'passa la prima', nota: `Passano anche le ${p - n} migliori seconde di tutti i gironi.` };
}

/** «La tua coppa»: dove sei, contro chi giochi, o dove ti sei fermato. */
function miaCoppa(c, ammessi) {
  const me = mioId(); if (!me) return '';
  const carta = (chip, titolo, testo = '', righe = '') => `<div class="a-card fs-hero fs-mia-coppa"><span class="chip">${chip}</span><h3>${titolo}</h3>${testo ? `<p class="small muted">${testo}</p>` : ''}${righe ? `<div class="fs-list">${righe}</div>` : ''}</div>`;
  if (!ammessi.includes(me)) return carta('La tua coppa', 'Quest\'anno non sei in coppa', `Il sorteggio si è fatto alla chiusura della ${COPPA.preliminari[0]}ª: entrano le squadre iscritte e con la rosa in quel momento. Restano la classifica generale, le tre Serie e le leghe con gli amici.`);
  if (c.campione === me) return carta('La tua coppa', 'Hai vinto la Coppa FantaFutsal!', 'Il tuo nome resta nell\'albo d\'oro della stagione.');
  const mie = (partite) => partite.flatMap((p) => p.sfide.filter((s) => s.a === me || s.b === me).map((s) => ({ ...s, giornata: p.giornata })));
  const righe = (lista) => lista.map((s) => sfidaHtml(s, { sotto: `${s.giornata}ª giornata`, evidenzia: false })).join('');
  const avversario = (s) => (s.a === me ? s.b : s.a);
  // tabellone
  for (let k = c.tabellone.length - 1; k >= 0; k--) {
    const t = c.tabellone[k], s = t.sfide.find((x) => x.a === me || x.b === me);
    if (!s) continue;
    const io = s.a === me ? 0 : 1, gare = s.gare.map((x) => (io ? [x[1], x[0]] : x));
    const fatte = gare.filter((x) => x[0] != null && x[1] != null);
    const parziale = fatte.length ? `. ${fatte.map((x, k) => `${t.giornate.length > 1 ? (k ? 'Ritorno' : 'Andata') : 'Finale'}: ${fmt(x[0])} a ${fmt(x[1])}`).join(' · ')}` : '';
    if (!s.vincente) return carta('La tua coppa', `${t.nome}: contro ${nomeH(avversario(s))}`, `${t.giornate.map((g) => `${g}ª`).join(' e ')} giornata${t.giornate.length > 1 ? ', conta la somma dei fantapunti' : ', partita secca'}${parziale}.`);
    if (s.vincente === me) return carta('La tua coppa', `Hai passato ${PASSATO[t.nome] || 'il turno'}`, `Contro ${nomeH(avversario(s))}${parziale}. Il prossimo avversario esce quando finiscono le altre sfide.`);
    return carta('La tua coppa', `Fuori ${FUORI[t.nome] || 'nel tabellone'}`, `Ti ha battuto ${nomeH(avversario(s))}${parziale}.`);
  }
  // gironi
  if (c.gironi) {
    const g = c.gironi.find((x) => x.classifica.some((r) => r.id === me));
    if (g) {
      const r = g.classifica.find((x) => x.id === me), prossima = mie(g.partite).find((s) => s.pa == null);
      if (c.tabellone.length) return carta('La tua coppa', `Fuori ai gironi: ${r.posto}° nel girone ${g.nome}`, `${r.punti} punti in 6 sfide. ${SPAREGGI[0].toUpperCase()}${SPAREGGI.slice(1)}.`);
      const pg = passanoGironi(c), regola = `${pg.etichetta[0].toUpperCase()}${pg.etichetta.slice(1)}${pg.nota ? `; ${pg.nota[0].toLowerCase()}${pg.nota.slice(1)}` : '.'}`;
      return carta('La tua coppa', `Girone ${g.nome}: sei ${r.posto}° con ${r.punti} punti`, `${prossima ? `Prossima sfida alla ${prossima.giornata}ª contro ${nomeH(avversario(prossima))}.` : 'Le tue sfide del girone sono finite.'} ${regola}`, righe(mie(g.partite)));
    }
  }
  // preliminari
  if (c.preliminari) {
    const g = c.preliminari.find((x) => x.classifica.some((r) => r.id === me));
    if (g) {
      const r = g.classifica.find((x) => x.id === me), n = c.formato.passanoPerGirone;
      if (c.gironi) return carta('La tua coppa', `Fuori ai preliminari: ${r.posto}° nel girone ${g.nome}`, `Passavano i primi ${n} su ${g.classifica.length}; ${SPAREGGI}.`, righe(mie(g.partite)));
      const prossima = mie(g.partite).find((s) => s.pa == null);
      return carta('La tua coppa', `Preliminari, girone ${g.nome}: sei ${r.posto}° su ${g.classifica.length}`, `Passano i primi ${n}.${prossima ? ` Prossima sfida alla ${prossima.giornata}ª contro ${prossima.b || prossima.a !== me ? nomeH(avversario(prossima)) : 'la media del girone'}.` : ''}`, righe(mie(g.partite)));
    }
  }
  return '';
}

export const futsalCoppa = {
  title: 'Coppa futsal', appbar: 'futsal', sub: () => 'Coppa FantaFutsal',
  render() {
    const srv = FS.stato();
    if (!srv.caricato) return `<main class="a-body fs">${caricaFs('Carico la coppa…')}</main>`;
    if (!srv.attivo) return nonAttivo();
    const inizio = F.chiusura(COPPA.preliminari[0]);
    const prima = !inizio || inizio.getTime() > Date.now();
    // entra chi era iscritto alla chiusura della prima giornata di coppa E aveva una squadra in quella
    // giornata (le formazioni altrui si vedono solo a giornata chiusa: prima si contano gli iscritti)
    const ammessi = srv.iscritti.filter((x) => !inizio || new Date(x.created_at) <= inizio)
      .filter((x) => prima || FS.inVigore(COPPA.preliminari[0], x.user_id)).map((x) => x.user_id);
    const formato = formatoCoppa(ammessi.length);
    const descr = { completo: 'preliminari in due gironi, poi 8 gironi da quattro e gli ottavi', medio: 'preliminari in due gironi, poi 4 gironi da quattro e i quarti', ridotto: 'gironi da quattro (o cinque), poi il tabellone' };
    if (prima) {
      return `<main class="a-body fs">
        ${sezPremi(premiDi('coppa'), { podio: true })}
        <div class="a-card fs-hero"><span class="chip">Coppa FantaFutsal · si parte con la ${COPPA.preliminari[0]}ª</span>
          <h3>${formato ? `Con ${ammessi.length} iscritti: ${descr[formato.nome]}` : `Servono almeno 8 iscritti: ora sono ${ammessi.length}`}</h3>
          <p class="small muted">Il sorteggio si fa alla chiusura della ${COPPA.preliminari[0]}ª giornata${inizio ? ` (${quando(inizio)})` : ''}: partecipa chi è iscritto in quel momento. Nessuna squadra in più: conta quella della giornata. Finale alla ${COPPA.finale}ª.</p></div>
        ${sec('Le fasi')}
        <div class="a-card fs-fasi"><p><b>1 · Preliminari</b> giornate ${COPPA.preliminari.join('–')}, da 24 iscritti in su: due gironi, 4 sfide ciascuno, passano i primi 8 (i primi 16 da 50 iscritti)</p><p><b>2 · Gironi</b> giornate ${COPPA.gironi.join('–')}, da quattro, andata e ritorno</p><p><b>3 · Tabellone</b> andata e ritorno fino alla finale secca della ${COPPA.finale}ª</p><p class="small muted">Ogni sfida: 3 punti a chi fa più fantapunti, 1 a testa in parità; ${SPAREGGI}.</p></div>
      </main>`;
    }
    // la coppa decide qualificati e passaggi del turno solo a giornata conclusa: con i primi referti cambierebbero dopo
    const c = coppa(ammessi, (g, id) => (F.conclusa(g) ? FS.punti(g, id) : null));
    if (!c.formato) return `<main class="a-body fs">${empty(`La coppa non si gioca: alla chiusura della ${COPPA.preliminari[0]}ª gli iscritti con una squadra erano ${ammessi.length}, ne servivano 8.`)}</main>`;
    const me = mioId();
    const mioPrima = (lista) => [...lista].sort((a, b) => (b.classifica.some((r) => r.id === me) ? 1 : 0) - (a.classifica.some((r) => r.id === me) ? 1 : 0));
    const finale = c.tabellone.find((t) => t.nome === 'Finale')?.sfide[0];
    const campione = c.campione ? (() => { const s = squadraDi(c.campione), f = finale; const vinto = f && (f.a === c.campione ? [f.gare[0][0], f.gare[0][1], f.b] : [f.gare[0][1], f.gare[0][0], f.a]);
      return `<div class="a-card fs-hero fs-campione"><span class="chip">${icon('cup', 'ic sm')} Campione della Coppa FantaFutsal</span><div class="fs-campione-sq">${stemmaSq(s, 'fs-crest')}<h3>${esc(s.squadra)}</h3></div>${vinto ? `<p class="small muted">In finale ha battuto ${nomeH(vinto[2])}, ${fmt(vinto[0])} a ${fmt(vinto[1])}.</p>` : ''}</div>`; })() : '';
    const tabellone = c.tabellone.length ? `${sec('Tabellone')}${c.tabellone.map((t) => `${sec(t.nome, t.giornate.map((g) => `${g}ª`).join(' e '))}<div class="a-card fs-list">${t.sfide.map((s) => {
      const somma = (i) => (s.gare.every((x) => x[i] != null) ? s.gare.reduce((x, y) => x + y[i], 0) : null);
      const due = s.gare.length > 1 && s.gare.some((x) => x[0] != null);
      const sotto = due ? s.gare.map((x, k) => `${k ? 'ritorno' : 'andata'} ${x[0] == null ? '–' : fmt(x[0])}–${x[1] == null ? '–' : fmt(x[1])}`).join(' · ') : '';
      return sfidaHtml({ a: s.a, b: s.b, pa: somma(0), pb: somma(1) }, { vince: s.vincente, sotto });
    }).join('')}</div>`).join('')}` : '';
    const pg = c.gironi && passanoGironi(c);
    const gironi = c.gironi ? `${sec('Gironi', `${COPPA.gironi.join('–')}ª`)}${pg.nota ? `<p class="small muted fs-nota">${pg.nota}</p>` : ''}${mioPrima(c.gironi).map((g) => { const t = turnoDa(g); const finito = !t.sfide.some((s) => s.pa == null && s.a);
      return `${sec(`Girone ${g.nome}${g.classifica.some((r) => r.id === me) ? ' · il tuo' : ''}`)}${tabellaGirone(g, pg)}<p class="small muted fs-turno">${finito ? 'Ultimo turno' : 'Prossimo turno'} · ${t.giornata}ª giornata</p><div class="a-card fs-list">${t.sfide.map((s) => sfidaHtml(s)).join('')}</div>`; }).join('')}` : '';
    const prelim = c.preliminari ? `${sec('Preliminari', `${COPPA.preliminari.join('–')}ª`)}<p class="small muted fs-nota">Due gironi, 4 sfide ciascuno: passano i primi ${c.formato.passanoPerGirone}; ${SPAREGGI}.</p>${mioPrima(c.preliminari).map((g) => `${sec(`Girone ${g.nome}${g.classifica.some((r) => r.id === me) ? ' · il tuo' : ''}`, `${g.classifica.length} squadre`)}${tabellaGirone(g, { passano: c.formato.passanoPerGirone, limite: c.formato.passanoPerGirone, chiave: g.nome })}`).join('')}` : '';
    // a coppa finita in cima il campione; durante, prima la fase in corso
    return `<main class="a-body fs">
      ${campione}${miaCoppa(c, ammessi)}${sezPremi(premiDi('coppa'), { podio: true })}
      ${tabellone}${gironi}${prelim}
    </main>`;
  },
  mount(root, ctx) {
    caricaE(ctx);
    root.querySelector('main').addEventListener('click', (e) => {
      const b = e.target.closest('[data-tutti]'); if (!b) return;
      const k = b.dataset.tutti; if (coppaAperti.has(k)) coppaAperti.delete(k); else coppaAperti.add(k);
      ctx.render();
    });
  },
};

// ---------------------------------------------------------------- leghe: pubbliche, con gli amici, admin
//
// Come nel calcio (src/views/leghe.js): tre schede. Le PUBBLICHE le apre solo
// chi amministra l'app e ci entra chiunque dall'elenco, senza codice; le
// PRIVATE si creano e si entrano col codice; ADMIN (solo amministratori) ha
// il modulo per aprire una pubblica. Nel futsal la rosa è già di ognuno, quindi
// una lega è solo un gruppo con la sua classifica (futsal-06).
let vistaLeghe = null;       // scheda scelta a mano; null = la sceglie la schermata
let pubblicheFs = null;      // elenco dal server: null = non ancora chiesto
let chiedoPubbliche = false;
const tipoLega = (l) => (l.pubblica ? 'lega pubblica' : l.tipo === 'testa' ? 'testa a testa' : 'a somma di punti');
const premioDi = (l) => (l.premi || []).find((p) => Number(p.posto) === 1)?.premio || '';
const dalla = (l) => l.dalla_giornata || 1;
/**
 * Quando parte da sola una testa a testa non ancora avviata (futsal-16): alla
 * chiusura della prima giornata, da quella da cui conta, che non ha ancora chiuso.
 * Il server la avvia entro 5 minuti dalla chiusura, se ha almeno due squadre.
 */
function partenzaTesta(l) {
  for (let g = dalla(l); g < dalla(l) + 40; g++) {
    const c = F.chiusura(g);
    if (!c) return null;
    if (c.getTime() > Date.now()) return { g, quando: c };
  }
  return null;
}
const rigaLega = (l) => `<a class="vr" href="#/futsal/lega/${l.id}">${icon(l.pubblica ? 'globe' : l.tipo === 'testa' ? 'users' : 'cup')}<span class="nm"><b>${esc(l.nome)}</b><span>${tipoLega(l)} · ${FS.membriDi(l.id).length} squadre</span></span><span class="ev"></span>${icon('chev', 'ic sm')}</a>`;

function schedaPubbliche(inv) {
  if (pubblicheFs === null) return `<p class="small muted fs-nota">Sto guardando quali leghe pubbliche ci sono…</p>`;
  // senza leghe pubbliche la lega di tutti è la classifica generale (Alex, 01/12)
  if (!pubblicheFs.length) return `<div class="a-card fs-hero fs-generale-pub"><h3>La classifica generale è già la lega pubblica</h3><p class="small muted">Ci sei dentro da solo appena fai la squadra, senza codice: sfidi tutti i giocatori del FantaFutsal e qui andranno i premi.</p><a class="a-btn" href="#/futsal/classifica/generale" style="text-decoration:none">Apri la classifica generale</a><button class="a-btn sec" data-vleghe="private">Gioca anche con gli amici</button></div>`;
  const carta = (l) => {
    const pieno = l.membri >= l.max_membri, premio = premioDi(l);
    return `<div class="a-card fs-pub${inv?.pubblica === l.id ? ' fs-invitato' : ''}">
      <div class="fs-stato"><div><b>${esc(l.nome)}</b><span>${l.membri}/${l.max_membri} squadre · punti dalla ${dalla(l)}ª giornata</span></div>${icon('globe')}</div>
      ${premio ? `<p class="fs-premio">${icon('cup', 'ic sm')}<span><b>1° posto:</b> ${esc(premio)}</span></p>` : ''}
      ${l.dentro ? `<a class="a-btn sec" href="#/futsal/lega/${l.id}" style="text-decoration:none">Sei dentro · apri la classifica</a>`
        : `<button class="a-btn" data-entra-pub="${l.id}" ${pieno ? 'disabled' : ''}>${pieno ? 'Al completo' : 'Entra nella lega'}</button>`}</div>`;
  };
  return `${sec('Leghe aperte a tutti', String(pubblicheFs.length))}${pubblicheFs.map(carta).join('')}
    <p class="small muted fs-nota">Nelle leghe pubbliche non serve il codice: entri con la squadra che hai già, e vince chi fa più punti dalla giornata in cui la lega è nata.</p>`;
}

function schedaPrivate(srv, inv) {
  const mie = srv.leghe.filter((l) => !l.pubblica);
  return `${inv?.codice ? `<div class="a-card fs-hero fs-invitato"><h3>Ti hanno invitato in una lega</h3><p class="small muted">Codice <b class="fs-codice">${esc(inv.codice)}</b>: tocca per entrare con la tua squadra.</p><button class="a-btn" id="fs-invito-entra">Entra nella lega</button></div>` : ''}
    ${mie.length ? `${sec('Le mie leghe con gli amici')}<div class="a-card fs-list">${mie.map(rigaLega).join('')}</div>` : ''}
    ${sec('Crea una lega con gli amici')}
    <div class="a-card fs-form"><input class="field-input" id="fs-lnome" placeholder="Nome della lega" maxlength="40" autocomplete="off">
      <div class="seg seg-cls" id="fs-ltipo"><button data-tipo="somma" class="on">A somma</button><button data-tipo="testa">Testa a testa</button></div>
      <p class="small muted">A somma: vince chi fa più punti dalla giornata in cui nasce la lega. Testa a testa: ogni giornata contro un altro del gruppo, 3 punti a chi fa di più; il calendario si fissa da solo quando chiude la prima giornata (o prima, se la avvii tu), e da lì non entra più nessuno.</p>
      <button class="a-btn" id="fs-crea">Crea</button></div>
    ${sec('Unisciti con un codice')}
    <div class="a-card fs-form"><input class="field-input" id="fs-codice" placeholder="Codice (es. F3A9C1)" maxlength="8" autocomplete="off" style="text-transform:uppercase" value="${esc(inv?.codice || '')}"><button class="a-btn sec" id="fs-entra">Unisciti</button></div>`;
}

function schedaAdmin(srv) {
  const mie = srv.leghe.filter((l) => l.pubblica && l.creata_da === FS.io()?.user_id);
  return `${mie.length ? `${sec('Le pubbliche che hai aperto')}<div class="a-card fs-list">${mie.map(rigaLega).join('')}</div>` : ''}
    ${sec('Apri una lega pubblica')}
    <div class="a-card fs-form">
      <p class="small muted" style="margin:0"><b>Come funziona.</b> Ci entra chiunque, senza codice, con la squadra che ha già. Va a somma di punti dalla prossima giornata: niente scontri diretti, vince chi fa di più. I premi sono una promessa fra persone: l'app li mostra, non li gestisce.</p>
      <label class="lbl" for="fs-pnome">Nome della lega</label><input class="field-input" id="fs-pnome" placeholder="es. Titano Futsal Open" maxlength="40" autocomplete="off">
      <label class="lbl" for="fs-pmax">Massimo partecipanti</label><input class="field-input" id="fs-pmax" type="number" value="200" min="2" max="1000" inputmode="numeric">
      <label class="lbl" for="fs-ppremio">Premio per il primo <span class="muted">(facoltativo)</span></label><input class="field-input" id="fs-ppremio" placeholder="es. una cena offerta" maxlength="120" autocomplete="off">
      <button class="a-btn" id="fs-crea-pub">Apri la lega pubblica</button></div>`;
}

export const futsalLeghe = {
  title: 'Leghe futsal', appbar: 'futsal', sub: () => 'Leghe pubbliche e con gli amici',
  render() {
    const srv = FS.stato();
    if (!srv.caricato) return `<main class="a-body fs">${caricaFs('Carico le leghe…')}</main>`;
    if (!srv.attivo) return nonAttivo();
    if (!FS.io()) return `<main class="a-body fs">${iscrizione('Per creare o entrare in una lega, crea la tua squadra')}<p class="small muted fs-nota">Una lega è un gruppo con la sua classifica, con la stessa squadra della classifica generale: pubblica e aperta a tutti, o fra amici con un codice.</p></main>`;
    const inv = FS.invitoInSospeso();
    const admin = Stato.isAdmin();
    const libere = Array.isArray(pubblicheFs) && pubblicheFs.some((l) => !l.dentro && l.membri < l.max_membri);
    let vista = vistaLeghe || (inv?.pubblica ? 'pubbliche' : inv?.codice ? 'private' : srv.leghe.some((l) => !l.pubblica) || (Array.isArray(pubblicheFs) && !libere && !pubblicheFs.some((l) => l.dentro)) ? 'private' : 'pubbliche');
    if (vista === 'admin' && !admin) vista = 'private';
    const tab = (k, t) => `<button data-vleghe="${k}" class="${vista === k ? 'on' : ''}">${t}</button>`;
    return `<main class="a-body fs">
      <div class="seg seg-cls fs-tabs-leghe" role="tablist">${tab('pubbliche', 'Pubbliche')}${tab('private', 'Private')}${admin ? tab('admin', 'Admin') : ''}</div>
      ${vista === 'pubbliche' ? schedaPubbliche(inv) : vista === 'admin' ? schedaAdmin(srv) : schedaPrivate(srv, inv)}
    </main>`;
  },
  mount(root, ctx) {
    caricaE(ctx);
    montaIscrizione(root, ctx);
    if (FS.stato().caricato && FS.io() && pubblicheFs === null && !chiedoPubbliche) {
      chiedoPubbliche = true;
      FS.leghePubbliche().then((l) => { pubblicheFs = l; }).catch(() => { pubblicheFs = []; })
        .finally(() => { chiedoPubbliche = false; if (location.hash === '#/futsal/leghe') ctx.render(); });
    }
    const vaiInLega = (id) => { pubblicheFs = null; vistaLeghe = null; ctx.go(`futsal/lega/${id}`); };
    root.querySelectorAll('[data-vleghe]').forEach((b) => b.addEventListener('click', () => { vistaLeghe = b.dataset.vleghe; ctx.render(); }));
    root.querySelectorAll('[data-entra-pub]').forEach((b) => b.addEventListener('click', async () => {
      b.disabled = true;
      try { const id = await FS.entraLegaPubblica(b.dataset.entraPub); if (FS.invitoInSospeso()?.pubblica === id) FS.dimenticaInvito(); ctx.toast('Sei dentro'); vaiInLega(id); } catch (err) { ctx.toast(err.message); b.disabled = false; }
    }));
    let tipo = 'somma';
    root.querySelector('#fs-ltipo')?.addEventListener('click', (e) => { const b = e.target.closest('[data-tipo]'); if (!b) return; tipo = b.dataset.tipo; root.querySelectorAll('#fs-ltipo button').forEach((x) => x.classList.toggle('on', x === b)); });
    root.querySelector('#fs-crea')?.addEventListener('click', async () => {
      const nome = root.querySelector('#fs-lnome').value.trim(); if (nome.length < 2) { ctx.toast('Scrivi il nome della lega'); return; }
      try { const l = await FS.creaLega(nome, tipo); vaiInLega(l.id); } catch (err) { ctx.toast(err.message); }
    });
    const entraCodice = async (codice) => {
      try { const id = await FS.entraLega(codice); if (FS.invitoInSospeso()?.codice) FS.dimenticaInvito(); vaiInLega(id); } catch (err) { if (FS.invitoInSospeso()?.codice === String(codice).trim().toUpperCase()) FS.dimenticaInvito(); ctx.toast(err.message); }
    };
    root.querySelector('#fs-entra')?.addEventListener('click', () => entraCodice(root.querySelector('#fs-codice').value));
    root.querySelector('#fs-invito-entra')?.addEventListener('click', () => entraCodice(FS.invitoInSospeso()?.codice || ''));
    root.querySelector('#fs-crea-pub')?.addEventListener('click', async () => {
      const nome = root.querySelector('#fs-pnome').value.trim(); if (nome.length < 2) { ctx.toast('Scrivi il nome della lega'); return; }
      const max = Number(root.querySelector('#fs-pmax').value) || 200;
      try { const l = await FS.creaLegaPubblica(nome, max, root.querySelector('#fs-ppremio').value); ctx.toast('Lega pubblica aperta'); vaiInLega(l.id); } catch (err) { ctx.toast(err.message); }
    });
  },
};

export const futsalLega = {
  title: 'Lega futsal', appbar: 'futsal', sub: (ctx) => FS.stato().leghe.find((l) => l.id === ctx.params.id)?.nome || 'Lega',
  render(ctx) {
    const srv = FS.stato();
    if (!srv.caricato) return `<main class="a-body fs">${caricaFs('Carico la lega…')}</main>`;
    const l = srv.leghe.find((x) => x.id === ctx.params.id);
    if (!l) return `<main class="a-body fs">${empty('Lega non trovata.', '<a class="a-btn" href="#/futsal/leghe" style="text-decoration:none">Le tue leghe</a>')}</main>`;
    const membri = FS.membriDi(l.id);
    const mia = l.creata_da === FS.io()?.user_id;
    const premio = premioDi(l);
    let corpo;
    if (l.tipo === 'somma') {
      const giornate = F.giocate().filter((g) => g >= dalla(l));
      corpo = `${!giornate.length ? `<p class="small muted fs-nota">La classifica parte dalla ${dalla(l)}ª giornata: i punti arrivano con i referti.</p>` : ''}
        <div class="a-card fs-list fs-classifica">${classificaSomma(membri, giornate, FS.punti).map((r) => `<div class="vr fs-tocca${r.id === FS.io()?.user_id ? ' fs-mia' : ''}${classePodio(r)}" data-chi="${esc(r.id)}" role="button" tabindex="0"><span class="fs-pos">${r.posto}</span>${stemmaSq(squadraDi(r.id), 'fs-crest')}<span class="nm"><b>${esc(squadraDi(r.id).squadra)}</b><span>media ${fmt(r.media)}</span></span><span class="fv">${fmt(r.totale)}</span></div>`).join('')}</div>`;
    } else if (!l.avvio_giornata) {
      const pt = partenzaTesta(l);
      const due = membri.length < 2 ? ' Servono almeno due squadre: con una sola aspetta la giornata dopo.' : '';
      corpo = `<div class="a-card fs-hero"><h3>${pt ? `Parte da sola alla ${pt.g}ª giornata` : 'Il calendario non è ancora fissato'}</h3><p class="small muted">${pt ? `Il calendario degli scontri si fissa ${dateIt(pt.quando.toISOString())} alle ${timeIt(pt.quando.toISOString())}, quando chiude la ${pt.g}ª: dentro chi c'è in quel momento, poi non entra più nessuno.${due}` : 'Gli scontri partono dalla prossima giornata aperta e chi arriva dopo non entra più.'}${mia ? ' Se ci sono già tutti, puoi avviarla adesso.' : ''}</p>${mia ? '<button class="a-btn sec" id="fs-avvia">Avvia adesso</button>' : ''}</div>
        <div class="a-card fs-list">${membri.map((id) => rigaSquadra(id, '')).join('')}</div>`;
    } else {
      const turni = calendarioTesta(l.membri_avvio, l.avvio_giornata);
      const { classifica, partite } = classificaScontri(l.membri_avvio, turni, FS.punti, { mediaAlRiposo: true });
      const prossima = partite.find((p) => p.sfide.some((s) => s.pa == null)) || partite.at(-1);
      corpo = `<div class="a-card fs-list fs-classifica">${classifica.map((r) => `<div class="vr fs-tocca${r.id === FS.io()?.user_id ? ' fs-mia' : ''}${classePodio(r)}" data-chi="${esc(r.id)}" role="button" tabindex="0"><span class="fs-pos">${r.posto}</span>${stemmaSq(squadraDi(r.id), 'fs-crest')}<span class="nm"><b>${esc(squadraDi(r.id).squadra)}</b><span>${r.vinte}V ${r.pari}N ${r.perse}P · ${fmt(r.fatti)} fatti</span></span><span class="fv">${r.punti}</span></div>`).join('')}</div>
        ${prossima ? `${sec(`${prossima.giornata}ª giornata`)}<div class="a-card fs-list">${prossima.sfide.map((x) => sfidaHtml(x)).join('')}</div>` : ''}`;
    }
    // si invita finché si può entrare: una testa a testa avviata è chiusa
    const invitabile = !(l.tipo === 'testa' && l.avvio_giornata);
    const quante = l.pubblica ? `${membri.length}/${l.max_membri} squadre` : `${membri.length} squadre`;
    const quando = l.tipo === 'somma' ? ` · punti dalla ${dalla(l)}ª` : l.avvio_giornata ? ` · dalla ${l.avvio_giornata}ª` : '';
    return `<main class="a-body fs">
      <div class="a-card fs-stato fs-stato-lega"><div><b>${esc(l.nome)}</b><span>${tipoLega(l)} · ${quante}${quando}</span></div>
        ${l.pubblica ? `<span class="small muted">Aperta a tutti</span>` : `<span class="fs-codice">${esc(l.codice)}</span>`}</div>
      ${l.pubblica ? sezPremi(l.premi) : premio ? `<p class="fs-premio">${icon('cup', 'ic sm')}<span><b>1° posto:</b> ${esc(premio)}</span></p>` : ''}
      ${invitabile ? `<button class="a-btn sec" id="fs-invita">${icon('share', 'ic sm')}Invita ${l.pubblica ? 'nella lega' : 'con il codice'}</button>` : ''}
      ${corpo}
      <button class="a-btn ghost" id="fs-esci">Esci dalla lega</button>
    </main>`;
  },
  mount(root, ctx) {
    caricaE(ctx); montaAvversari(root, ctx);
    root.querySelector('#fs-avvia')?.addEventListener('click', async () => { try { const g = await FS.avviaLega(ctx.params.id); ctx.toast(`Si parte dalla ${g}ª giornata`); ctx.render(); } catch (err) { ctx.toast(err.message); } });
    root.querySelector('#fs-esci')?.addEventListener('click', async () => { if (!confirm('Esci dalla lega?')) return; try { await FS.esciLega(ctx.params.id); pubblicheFs = null; ctx.go('futsal/leghe'); } catch (err) { ctx.toast(err.message); } });
    root.querySelector('#fs-invita')?.addEventListener('click', async () => {
      const l = FS.stato().leghe.find((x) => x.id === ctx.params.id); if (!l) return;
      const link = FS.linkInvito(l);
      const text = l.pubblica
        ? `Entra con me nella lega pubblica "${l.nome}" del FantaFutsal, il fanta del futsal di San Marino: è aperta a tutti, ti basta iscriverti — ${link}`
        : `Entra nella mia lega "${l.nome}" del FantaFutsal con il codice ${l.codice} — ${link}`;
      if (navigator.share) { try { await navigator.share({ text }); } catch { /* annullato */ } } else { try { await navigator.clipboard?.writeText(text); ctx.toast('Invito copiato: incollalo dove vuoi'); } catch { ctx.toast(text); } }
    });
  },
};

