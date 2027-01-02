/** Shell applicativa: router hash, app bar, drawer, bottom nav, toast, sheet. */
import { SPRITE } from './sprite.js';
import { AVATAR_SPRITE, impostaMvp } from './avatar.js';
import { esc, icon, marchio, pic, mask, crest, plurale, t } from './ui.js';
import * as S from './state.js';
import * as diagnostica from './diagnostica.js';
import * as views from './views/index.js';
import * as AV from './notifiche.js';
import { legaDallIndirizzo } from './collegamento.js';
import * as scaricaApp from './scarica-app.js';
import * as barraAndroid from './barra-android.js';
import { appAndroid } from './origine.js';
import { VERSIONE } from './versione.js';
import { pronosticiAttivi } from './config.js';
import { apriNuovaPassword, segnaRecupero, recuperoInCorso } from './views/nuova-password.js';
import { futsalAttivo, leggiInterruttore, selettore, menuFutsal, formazioneMancante, maskFs, COLORE_BARRA } from './views/futsal.js';
import { logoFs, caricaFs } from './futsal-grafica.js';
import * as FS from './futsal-server.js';
import { formazioneInSospeso } from './views/formazione.js';
import { iconeLancio } from './lancio-futsal.js';
import { menuSponsor } from './sponsor-partner.js';
import { ricordaCoppia, coppiaInSospeso } from './natale.js';
import { albo } from './views/giocatori-giornata.js';

const root = document.getElementById('app');
const TITOLO_SITO = document.title; // quello di index.html (Malta e Gibilterra hanno il loro)
let current = null; // { view, params }
let drawerOpen = false;
// Titolo e nota a destra non ci stanno sempre sulla stessa riga: «Squadra
// della settimana» + «e gli MVP di ogni partita» diventava «Squadra dell…»,
// e su un telefono da 320px anche «Impostazioni». Si misura all'apertura del
// menu (vale per ogni schermo e lingua): se il titolo e' tagliato la nota va
// sotto, e un titolo senza nota va a capo.
function vociIntere(d) {
  d?.querySelectorAll('.d-item:not(.due)').forEach((v) => {
    const et = v.querySelector(':scope > .et');
    if (!et || et.scrollWidth <= et.clientWidth + 1) return;
    const nota = v.querySelector(':scope > small');
    const testo = document.createElement('span'); testo.className = 'd-testo';
    et.before(testo); testo.append(et); if (nota) testo.append(nota);
    v.classList.add('due');
  });
}

const ROUTES = [
  ['', views.dashboard], ['rosa', views.rosa], ['rosa/formazione', views.formazione],
  ['calendario', views.calendario], ['calendario/:n', views.calendario],
  ['classifica', views.classifica], ['voti', views.voti], ['voti/:n', views.voti],
  ['live/:id', views.live], ['formazione/:id', views.formazioneDi], ['formazione/:id/:n', views.formazioneDi], ['formazioni', views.formazioniTutte], ['formazioni/:n', views.formazioniTutte], ['listone', views.listone], ['negozio', views.negozio], ['giocatore/:id', views.giocatore],
  ['confronto/:a', views.confronto], ['confronto/:a/:b', views.confronto],
  ['video', views.video], ['regolamento', views.regolamento], ['regole', views.regole], ['scheda', views.scheda], ['impostazioni', views.impostazioni], ['impostazioni/avanzate', views.avanzate], ['scambi', views.scambi], ['privacy', views.privacy], ['termini', views.termini], ['archiviazione', views.archiviazione], ['licenze', views.licenze], ['cancella-account', views.cancella], ['giocatori', views.adesione], ['personaggio', views.personaggio], ['fuori', views.fuori], ['consenso/:id', views.attestato],
  ['admin', views.adminGiornata], ['admin/partita/:id', views.adminPartita], ['admin/contestazioni', views.adminContestazioni],
  ['admin/congela', views.adminCongela], ['admin/console', views.adminConsole], ['admin/registro', views.adminRegistro], ['mercato', views.mercato], ['asta', views.asta],
  // Il futsal (FUTSAL.md): nascosto finche' non si accende con ?futsal=1, vedi gate()
  ['futsal', views.futsalHome], ['futsal/squadra', views.futsalSquadra], ['futsal/squadra/:n', views.futsalSquadra],
  ['futsal/formazione', views.futsalFormazione], ['futsal/formazione/:n', views.futsalFormazione], ['futsal/giornata', views.futsalGiornata], ['futsal/giornata/:n', views.futsalGiornata],
  ['futsal/statistiche', views.futsalStatistiche], ['futsal/giocatore/:id', views.futsalGiocatore], ['futsal/listone', views.futsalListone], ['futsal/regolamento', views.futsalRegolamento], ['futsal/benvenuto', views.futsalBenvenuto],
  ['futsal/classifica', views.futsalClassifica], ['futsal/classifica/:vista', views.futsalClassifica], ['futsal/coppa', views.futsalCoppa], ['futsal/leghe', views.futsalLeghe], ['futsal/lega/:id', views.futsalLega],
  // Le 4 sfide di Natale (085): la pagina dell'evento, coi colori del futsal
  ['futsal/natale', views.futsalNatale], ['futsal/natale/palleggi', views.futsalPalleggi],
  ['login', views.login], ['leghe', views.leghe], ['lega', views.lega], ['gestione', views.gestione], ['squadra', views.squadra], ['vice/:code', views.vice], ['setup', views.setup], ['offline', views.offline], ['sospeso', views.sospeso], ['benvenuto', views.onboarding], ['guida', views.guida], ['gioco', views.gioco], ['duello', views.duello], ['shop', views.shop],
  // I nostri sponsor (101): principale e partner
  ['sponsor', views.sponsorPagina],
  // La Coppa Fantatitano (src/views/coppa.js): sulle sole partite della Coppa Titano vera
  ['coppa', views.coppa],
  // I pronostici della giornata (071): anche senza lega
  ['pronostici', views.pronostici],
  // La sfida di Natale 2, Il Colpo (099): calcio a 11, anche senza lega
  ['natale/colpo', views.colpo],
  ['natale/coppia', views.coppia],
  // La squadra della settimana e gli MVP di ogni partita (Alex, 29/11)
  ['settimana', views.settimana], ['settimana/:n', views.settimana],
  // Il giocatore della giornata, scelto col sondaggio delle storie (Alex, 16/12)
  ['giocatori-giornata', views.giocatoriGiornata],
];

function resolve(hash) {
  const path = hash.replace(/^#\/?/, '').split('?')[0].replace(/\/$/, '');
  for (const [pattern, view] of ROUTES) {
    const pp = pattern.split('/'), hp = path.split('/');
    if (pp.length !== hp.length && !(pattern === '' && path === '')) continue;
    const params = {}; let ok = true;
    pp.forEach((seg, i) => { if (seg.startsWith(':')) params[seg.slice(1)] = decodeURIComponent(hp[i]); else if (seg !== hp[i]) ok = false; });
    if (ok) return { view, params, path, pattern };
  }
  return { view: views.dashboard, params: {}, path: '', pattern: '' };
}

export function go(hash) { location.hash = hash.startsWith('#') ? hash : `#/${hash.replace(/^\//, '')}`; }
export function toast(msg) {
  const el = document.getElementById('toast'); el.textContent = msg; el.classList.add('on');
  clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('on'), 2400);
}
/**
 * L'AGGIORNAMENTO ENTRA DA SOLO (Alex, 15/11, con l'app sull'App Store:
 * «eviterei che alle persone compaia la scritta Aggiorna... che gli venga
 * fatto in autonomia»). Quando il codice nuovo e' pronto, la pagina si
 * ricarica in un momento in cui nessuno se ne accorge:
 *  - appena l'app va in secondo piano: al ritorno e' gia' quella nuova;
 *  - al primo cambio di schermata: la schermata nuova arriva col codice nuovo;
 *  - dopo un minuto senza toccare niente.
 * Mai mentre si scrive in un campo, con un foglio aperto o con una
 * formazione modificata e non confermata (quella vive solo in memoria).
 *
 * Il ciclo infinito di una volta (vedi registraServiceWorker): al massimo UNA
 * ricarica automatica ogni 10 minuti, contata in localStorage, che
 * sopravvive alla ricarica. Se il limite scatta si aspetta in silenzio il
 * primo momento tranquillo dopo i 10 minuti; senza memoria non si ricarica
 * e il codice nuovo entra alla prossima apertura. Mai la barra «Aggiorna»
 * (Alex, 21/11: compariva dopo due aggiornamenti ravvicinati).
 */
const RICARICA = 'fcs:ricarica-auto';
const LIMITE_RICARICA = 10 * 60 * 1000;
let daAggiornare = false;
let ultimoTocco = Date.now();
export function momentoTranquillo() {
  const a = document.activeElement;
  if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return false;
  if (document.getElementById('sheet')?.classList.contains('on')) return false;
  try { if (formazioneInSospeso()) return false; } catch { /* formazione non aperta */ }
  return true;
}
export function aggiornaInSilenzio() {
  if (!daAggiornare || !momentoTranquillo()) return false;
  let ultima = 0;
  try { ultima = Number(localStorage.getItem(RICARICA)) || 0; } catch { daAggiornare = false; return false; }
  if (Date.now() - ultima < LIMITE_RICARICA) return false; // troppo presto: resta in attesa
  try { localStorage.setItem(RICARICA, String(Date.now())); } catch { daAggiornare = false; return false; }
  daAggiornare = false;
  location.reload();
  return true;
}
function preparaAggiornamento() {
  daAggiornare = true;
  if (document.hidden) aggiornaInSilenzio();
}
if (typeof window !== 'undefined') {
  for (const ev of ['pointerdown', 'keydown', 'scroll']) addEventListener(ev, () => { ultimoTocco = Date.now(); }, { passive: true, capture: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) aggiornaInSilenzio(); });
  addEventListener('hashchange', () => { if (daAggiornare) aggiornaInSilenzio(); });
  setInterval(() => { if (daAggiornare && Date.now() - ultimoTocco > 60 * 1000) aggiornaInSilenzio(); }, 15 * 1000);
}
/**
 * Il foglio dal basso. `{ chiudi: true }` aggiunge la X in alto a sinistra, che
 * resta in vista anche scorrendo: nei fogli lunghi (i cambi della formazione)
 * per chiudere bisognava risalire o toccare il fondo scuro (Alex, 03/12).
 */
export function sheet(html, { chiudi = false } = {}) {
  const sc = document.getElementById('sheet-scrim'), sh = document.getElementById('sheet');
  if (!html) { sc.classList.remove('on'); sh.classList.remove('on', 'con-x'); sh.innerHTML = ''; return; }
  const x = chiudi ? `<div class="sheet-barra"><button class="sheet-x" data-sheet-chiudi aria-label="${t('Chiudi')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>` : '';
  sh.innerHTML = `${x}<div class="handle"></div>${html}`; sh.classList.toggle('con-x', chiudi); sc.classList.add('on'); sh.classList.add('on');
  // Da nascosto (display:none) il foglio si tiene lo scorrimento del foglio
  // di prima: un foglio nuovo si apriva a meta', senza la sua intestazione.
  sh.scrollTop = 0;
}
// Lo splash: il marchio intero e la barra, niente altro.
//
// Prima erano tre pezzi — la corona, il nome, il sottotitolo — messi in
// colonna dal CSS, con le distanze e i pesi decisi qui e non dal marchio:
// "quella corona e la scritta sembrano separate". Adesso e' il marchio vero,
// in un pezzo solo, col suo motto dentro.
const splash = () => `<div class="splash">${marchio()}<i class="splash-bar"><i></i></i></div>`;

/**
 * ATTENZIONE a chi cerca il tasto del tema con un selettore.
 *
 * Qui data-theme viene scritto sull'<html>, perche' e' l'aggancio che usano i
 * token CSS (:root[data-theme="dark"]). Di conseguenza
 * `e.target.closest('[data-theme]')` risale fino alla radice e trova SEMPRE
 * qualcosa, per qualunque clic nella pagina. Chi deve riconoscere il tasto usi
 * `button[data-theme]`: e' cosi' che in Impostazioni ogni riga era diventata
 * morta con il tema su Chiaro o Scuro, e funzionante su "Sistema" — dove
 * l'attributo non c'e'.
 */
const coloreBarra = (c) => { const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = c; };
export function applyTheme() {
  const tema = S.store.get().theme;
  if (tema === 'system') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', tema);
  coloreBarra(document.documentElement.getAttribute('data-theme') === 'dark' ? '#0A3E60' : '#1B84C6');
}

// Sagome da media/icone/nav, colorate dalla CSS: la barra deve dire dove sei,
// e lo dice col colore. Le icone già a colori non potevano.
const NAV = [['', 'campo', 'Home'], ['rosa', 'maglia-10', 'Rosa'], ['calendario', 'calendario', 'Calendario'],
  ['classifica', 'coppa', 'Classifica'], ['voti', 'grafico', 'Voti']];

function appbar(view, ctx) {
  const league = S.base.league;
  const kind = (typeof view.appbar === 'function' ? view.appbar(ctx) : view.appbar) || 'main';
  if (kind === 'none') return '';
  if (kind === 'futsal') return `<header class="a-appbar"><button class="ib" data-open-drawer aria-label="Menu">${maskFs('menu', 'ib-mi')}</button><div class="t"><b>Fanta<i>futsal</i></b><span>${esc(view.sub?.(ctx) || view.title)}</span></div><a class="fs-regole" href="#/futsal/regolamento">${maskFs('regolamento', 'ib-mi')}<span>Regole</span></a></header>`;
  // Il titolo della schermata si traduce qui, dove entra nella pagina: nelle
  // viste resta la frase italiana (title: 'Classifica').
  if (kind === 'back') return `<header class="a-appbar"><button class="ib flip" data-back aria-label="${t('Indietro')}">${icon('chev')}</button><div class="t"><b>${esc(view.testata?.(ctx) || league.name)}</b><span>${esc(view.sub?.(ctx) || t(view.title))}</span></div>${view.actions ? view.actions(ctx) : ''}</header>`;
  return `<header class="a-appbar"><button class="ib" data-open-drawer aria-label="${t('Menu')}">${icon('menu')}</button>${/* in Home il nome della lega sta gia' nella pillola della copertina: qui una volta sola «Home» */ view.testata ? `<div class="t solo"><b>${esc(view.testata(ctx))}</b></div>` : `<div class="t"><b>${esc(league.name)}</b><span>${esc(view.sub?.(ctx) || t(view.title))}</span></div>`}<button class="ib" data-refresh aria-label="${t('Aggiorna')}">${mask('pallone-scambio', 'ib-mi')}</button><a class="ib" href="#/regolamento" aria-label="${t('Regolamento')}">${mask('fischietto', 'ib-mi')}</a><a class="ib" href="#/admin/contestazioni" aria-label="${t('Contestazioni')}">${icon('bandierina')}${S.contestazioni().some((c) => c.status === 'open') ? '<i class="dot"></i>' : ''}</a></header>`;
}
/**
 * La barra in basso.
 *
 * L'icona sta dentro una pastiglia e l'etichetta sotto: dove sei si vede
 * dalla pastiglia accesa, non solo dal colore del testo. Il colore da solo e'
 * un segno debole — su uno schermo al sole, o per chi non distingue bene i
 * blu, cinque voci grigie e una azzurra si somigliano tutte.
 *
 * La pallina dell'avviso sta DENTRO la pastiglia, non nel riquadro della
 * voce: cosi' resta attaccata all'icona qualunque sia la larghezza della
 * colonna, che cambia col telefono.
 */
// Le voci in basso: la squadra, le statistiche, il
// calendario con i voti e le classifiche (FUTSAL.md § 13.10).
// Le icone sono quelle del futsal (media/icone/futsal), non le sagome del calcio.
const NAV_FUTSAL = [['futsal', 'home', 'Home'], ['futsal/squadra', 'squadra', 'Squadra'], ['futsal/statistiche', 'statistiche', 'Statistiche'],
  ['futsal/giornata', 'calendario', 'Calendario'], ['futsal/classifica', 'classifiche', 'Classifiche']];
function navFutsal(path) {
  const attiva = path.split('/').slice(0, 2).join('/');
  const manca = formazioneMancante();
  return `<nav class="a-nav">${NAV_FUTSAL.map(([p, ic, l]) => `<a href="#/${p}" class="${attiva === p ? 'on' : ''}"><i class="np">${maskFs(ic)}${p === 'futsal/squadra' && manca ? '<i class="dot"></i>' : ''}</i><span>${l}</span></a>`).join('')}</nav>`;
}
function nav(path) {
  if (path.startsWith('futsal')) return navFutsal(path);
  const active = path.split('/')[0];
  const avviso = (p) => (p === 'voti' && S.matchdayStatus(S.currentMatchday()) === 'provisional' ? '<i class="dot"></i>' : '');
  return `<nav class="a-nav">${NAV.map(([p, ic, l]) => `<a href="#/${p}" class="${active === p ? 'on' : ''}"><i class="np">${mask(ic)}${avviso(p)}</i><span>${t(l)}</span></a>`).join('')}</nav>`;
}
/**
 * "Installa l'app": finche' non e' sullo Store, la strada e' la schermata
 * Home del telefono.
 *
 * NON E' LO STESSO BOTTONE SU TUTTI I TELEFONI, e non per capriccio. Su
 * Android e sui browser che lo permettono esiste una richiesta di sistema,
 * e il tocco la apre. Su iPhone quella richiesta NON ESISTE: Apple non la
 * fornisce, e l'unico modo e' Condividi -> Aggiungi alla schermata Home.
 * Un bottone che li' non fa niente sarebbe peggio di nessun bottone, quindi
 * li' si aprono le istruzioni, con i nomi delle voci come le vede chi legge.
 *
 * A app gia' installata la voce sparisce: e' il modo piu' corto di dire che
 * hai finito.
 */
function vociInstalla() {
  if (AV.installata()) return '';
  const ios = AV.suiOS();
  const sub = ios ? t('Aggiungi alla Home') : t('schermo intero');
  return `<div class="d-sec"><span class="chip">${t('App')}</span></div>
    <button class="d-item d-installa" data-installa><i>${icon('down')}</i><span class="et">${t('Installa l\'app')}</span><small>${sub}</small></button>`;
}

function drawer() {
  const me = S.me(); const ph = S.weekPhase(); const u = S.currentUser();
  // icone illustrate dove il soggetto coincide, contorno altrove: stesso riquadro per entrambe
  // L'etichetta va in uno <span> suo: come nodo di testo nudo finiva in una
  // scatola anonima che si allineava per RIGA e non per inchiostro, e la
  // parola cadeva 1,6px sotto il centro del riquadro. Misurato, non a occhio.
  const item = (href, ic, label, small = '') => {
    const illus = typeof ic === 'object';
    const dentro = illus ? pic(ic.m || ic.l, ic.l ? 'lega' : 'menu') : icon(ic);
    return `<a class="d-item" href="${href}"><i class="${illus ? 'illus' : ''}">${dentro}</i><span class="et">${label}</span>${small ? `<small>${small}</small>` : ''}</a>`;
  };
  const leagues = S.myLeagues(); const cur = S.currentLeagueId();
  const nome = me?.owner || S.profileInfo()?.display_name || u?.email || '';

  // LA TESTA, rifatta. Prima erano tre fondi diversi impilati nei primi 220px
  // — sfumatura, banda incassata, superficie — e tre gerarchie che si
  // facevano concorrenza: il nome in oro grande, LOGOUT come pastiglia piena
  // (un'azione che si usa una volta al mese, col peso visivo di un'azione
  // principale) e il nome della lega con un "+" che non diceva cosa fa.
  //
  // Adesso un blocco solo, e dentro tre righe che rispondono a tre domande in
  // ordine: chi sono, in quale lega, cosa faccio. La lega diventa una scheda
  // che si tocca e dice dove porta ("cambia lega") e quanta gente c'e';
  // l'uscita e' un bottone tondo col simbolo, discreto ma nello stesso posto
  // di prima. Il giallo resta solo alla formazione, che e' l'azione vera.
  const stemma = me ? crest(me, 'md')
    : `<span class="crest md" style="background:var(--c-titano-700);color:#fff">${esc((nome[0] || '?').toUpperCase())}</span>`;
  const head = `<div class="d-head">
    <div class="d-io">${stemma}
      <span class="d-chi"><b>${esc(nome)}</b><span>${esc(me?.teamName || u?.email || t('nessuna lega'))}</span></span>
      <button class="d-esci" data-logout aria-label="${t('Esci dall\'account')}" title="${t('Esci')}">${icon('exit')}</button>
    </div>
    ${S.hasLeague() ? `<a class="d-lega" href="#/leghe">
      <i>${icon(S.base.league.pubblica ? 'globe' : 'cup')}</i>
      <span class="d-nl"><b>${esc(S.base.league.name)}</b><small>${plurale(S.base.managers.length, t('partecipante'), t('partecipanti'))} · ${t('cambia lega')}</small></span>
      ${icon('chev', 'ic sm')}
    </a>` : `<a class="d-lega" href="#/leghe"><i>${icon('cup')}</i>
      <span class="d-nl"><b>${t('Nessuna lega')}</b><small>${t('creane una o entra con un codice')}</small></span>${icon('chev', 'ic sm')}</a>`}
  </div>`;
  // Dentro il futsal il menu e' il suo: le voci del calcio (lega, mercato,
  // Giudice Dati) a chi gioca solo a futsal non dicono niente, e facevano
  // pensare di essere finiti nella sezione sbagliata.
  if (location.hash.startsWith('#/futsal')) {
    const fs = menuFutsal();
    // Le voci del futsal con le icone del futsal (media/icone/futsal): il
    // menu deve dire anche lui che si e' in un altro gioco.
    const voce = (href, ic, label, small = '') => `<a class="d-item fs-voce${location.hash === href ? ' on' : ''}" href="${href}"><i>${maskFs(ic)}</i><span class="et">${label}</span>${small ? `<small>${small}</small>` : ''}</a>`;
    return `<div class="a-drawer fs-drawer${drawerOpen ? ' on' : ''}"><div class="scrim" data-close-drawer></div><div class="panel">
    <div class="d-head">${logoFs('menu')}<div class="d-io">${fs.stemma || stemma}
      <span class="d-chi"><b>${esc(nome)}</b><span>${esc(fs.squadra || 'non ancora iscritto al FantaFutsal')}</span></span>
      <button class="d-esci" data-logout aria-label="Esci dall'account" title="Esci">${maskFs('esci')}</button></div></div>
    ${fs.iscritto ? `<div class="d-cta"><a class="a-btn" href="#/futsal/squadra" style="text-decoration:none">${maskFs('squadra')}La mia squadra</a></div>` : `<div class="d-cta"><a class="a-btn" href="#/futsal" style="text-decoration:none">Crea la tua squadra</a></div>`}
    <div class="d-sec"><span class="chip">Il gioco</span></div>
    ${voce('#/futsal', 'home', 'Home futsal')}${voce('#/futsal/squadra', 'squadra', 'La mia squadra', 'rosa, schema e mercato')}${voce('#/futsal/regolamento', 'regolamento', 'Regolamento', 'rosa, schemi, mercato e punti')}
    <div class="d-sec"><span class="chip">Competizioni</span></div>
    ${voce('#/futsal/classifica', 'classifiche', 'Classifiche', 'generale, Serie e tifosi')}${voce('#/futsal/coppa', 'coppa', 'Coppa FantaFutsal')}${voce('#/futsal/leghe', 'amici', 'Campionati con gli amici')}
    <div class="d-sec"><span class="chip">Partite e giocatori</span></div>
    ${voce('#/futsal/giornata', 'calendario', 'Calendario e voti')}${voce('#/futsal/statistiche', 'statistiche', 'Statistiche', 'giocatori, porte e squadre')}
    <div class="d-sec"><span class="chip">Altro</span></div>
    ${voce('#/', 'calcio', 'Torna al calcio', 'Fantatitano')}${voce('#/impostazioni', 'impostazioni', 'Impostazioni', 'account e privacy')}
    ${menuSponsor({ soloApp: true })}
    <button class="d-esci-fondo" data-logout>${maskFs('esci')}Esci dall'account</button>
    <div class="d-foot">Versione ${VERSIONE}<br>FANTATITANO™ Futsal · marchio depositato</div>
  </div></div>`;
  }
  const leagueRow = leagues.length > 1 ? `<div class="d-sec"><span class="chip">${t('Le mie leghe')}</span></div>${leagues.filter((l) => l.id !== cur).map((l) => `<button class="d-item" data-switch="${l.id}"><i>${icon('cup')}</i><span class="et">${esc(l.name)}</span><small>${esc(l.myRole)}</small></button>`).join('')}` : '';
  return `<div class="a-drawer${drawerOpen ? ' on' : ''}"><div class="scrim" data-close-drawer></div><div class="panel">
    ${head}${leagueRow}
    ${S.hasLeague() ? `<div class="d-cta">${(() => {
    // Finche' la giornata in corso non e' finita non si schiera per la
    // prossima: il tasto porterebbe a un avviso. Al suo posto quello che in
    // questo momento c'e' davvero da guardare.
    const b = S.schieramentoBloccato();
    return b
      ? `<a class="a-btn" href="#/voti/${b.inGioco}" style="text-decoration:none">${icon('votes', 'ic sm')}${t('Voti della {n}ª', { n: b.inGioco })}</a>`
      : `<a class="a-btn" href="#/rosa/formazione" style="text-decoration:none">${icon('shirt', 'ic sm')}${t('Schiera la formazione')}</a>`;
  })()}</div>` : ''}
    ${vociInstalla()}
    ${/* La Coppa Fantatitano (Alex, 22/11: «non trovo come accedere»): in cima, non in fondo alla lega */ item('#/coppa', 'coppa', t('Coppa Fantatitano'), t('nuova'))}${pronosticiAttivi() ? item('#/pronostici', 'star', t('Pronostici'), t('1 X 2 della giornata')) : ''}
    ${item('#/gestione', { l: 'impostazioni' }, t('Gestione lega'), t('tutte le sezioni'))}${item('#/squadra', { l: 'la-mia-squadra' }, t('La mia squadra'), t('stemma, maglia e nomi'))}${/* Lo shop (Alex, 12/11) */ item('#/shop', 'cart', t('Shop'), t('il top Fantatitano'))}
    ${/* Le impostazioni erano l'ultima riga del menu, senza icona, sotto due
          schermate di voci: Alex, l'8 ottobre, non le ha trovate. Stanno qui,
          in cima, con la guida di TITO accanto. */
    item('#/impostazioni', 'gear', t('Impostazioni'), t('account e privacy'))}${item('#/guida', 'book', t('Come si gioca'), t('la guida di TITO'))}${/* I Reclutatori (023): l'invito in vista, non sepolto in Profilo lega */
    S.reclutatoriAttivi() && S.base.league.id ? item('#/lega', 'userplus', t('Invita amici'), S.mieiReclutati() ? t('Reclutatore · {n}', { n: S.mieiReclutati() }) : t('diventa Reclutatore')) : ''}
    <div class="d-sec"><span class="chip">${t('La lega')}</span></div>
    ${item('#/lega', { m: 'leghe' }, t('La tua lega'), S.base.league.inviteCode ? t('codice {codice}', { codice: esc(S.base.league.inviteCode) }) : '')}${item('#/lega', { m: 'squadre' }, t('Partecipanti'), String(S.base.managers.length))}${item('#/regolamento', { m: 'guide' }, t('Regole del gioco'))}${item('#/classifica', { m: 'statistiche' }, t('Classifiche'))}
    <div class="d-sec"><span class="chip">${t('In campo')}</span></div>
    ${item('#/settimana', 'star', t('Squadra della settimana'), t('e gli MVP di ogni partita'))}
    ${albo().length ? item('#/giocatori-giornata', 'medal', t('Giocatori della giornata')) : ''}
    ${S.base.league.id ? item('#/formazioni', 'users', t('Formazioni di tutti'), t('dalla chiusura di ogni giornata')) : ''}
    ${S.legaPubblica() ? item('#/negozio', { l: 'rose' }, t('La tua rosa'), `${S.rosterIds(S.me()?.id).length}/25`) : ''}${item('#/listone', { m: 'quotazioni' }, t('Listone'), String(S.base.players.length))}${S.legaPubblica()
    // Il mercato degli svincolati e' una gara per chi e' rimasto libero: in
    // una lega aperta non e' libero nessuno e non e' preso nessuno, quindi
    // la voce porterebbe a una gara senza posta. La rosa si cambia dal
    // negozio, finche' il mercato e' aperto.
    ? '' : item('#/mercato', { m: 'trasferimenti' }, t('Mercato libero'), t('rilancio 24h'))}${item('#/mercato', 'out', t('Fuori dal campionato'), String(S.base.players.filter((p) => !p.isActive).length))}${item('#/scheda', { m: 'scheda' }, t('Scheda condivisibile'))}
    ${S.isLeagueAdmin() ? `<div class="d-sec"><span class="chip">${t('Per chi amministra')}</span></div>${S.legaPubblica() ? item('#/classifica', { l: 'premi' }, t('Premi in palio'), `${S.premi().length || t('nessuno')}`) : ''}${item('#/lega', { m: 'squadre' }, t('Gestione rose'))}${item('#/lega', { m: 'vice-allenatore' }, t('Partecipanti e ruoli'))}` : ''}
    ${S.isAdmin() ? `<div class="d-sec admin"><span class="chip">${t('Amministrazione')}</span></div>
    ${item('#/admin/console', { l: 'strumenti' }, t('Console'), t('persone, leghe e numeri'))}` : ''}
    ${S.isJudge() ? `<div class="d-sec admin"><span class="chip">${t('Giudice Dati')}</span></div>
    ${item('#/admin', { m: 'voti' }, t('Inserisci eventi'), t('G{n}', { n: ph.matchday }))}${item('#/admin/contestazioni', 'flag', t('Contestazioni'), t('{n} aperte', { n: S.contestazioni().filter((c) => c.status === 'open').length }))}${item('#/admin/congela', 'calc', t('Calcola giornata'), t('la chiude per sempre'))}${item('#/admin/registro', 'archive', t('Registro modifiche'))}` : ''}
    ${menuSponsor()}
    <button class="d-esci-fondo" data-logout>${icon('exit', 'ic sm')}${t('Esci dall\'account')}</button>
    <div class="d-foot">${t('Versione {v}', { v: VERSIONE })}<br>FANTATITANO™ · ${t('marchio depositato')}</div>
  </div></div>`;
}

let scrollMemo = {};
const STATE_ROUTE = { unconfigured: 'setup', offline: 'offline', anonymous: 'login', sospeso: 'sospeso', 'no-league': 'leghe' };
// La console amministrativa si apre anche senza essere in una lega: chi
// gestisce l'app non e' detto che giochi, e restare chiusi fuori dai propri
// strumenti per non avere una squadra non ha senso.
// A chi e' sospeso restano le impostazioni e le pagine che ci stanno dentro:
// da li' si scaricano i propri dati e si cancella l'account, che sono diritti
// e non si sospendono insieme al resto.
const ALLOWED = { 'no-league': ['leghe', 'guida', 'impostazioni', 'impostazioni/avanzate', 'admin/console', 'shop', 'sponsor', 'pronostici', 'natale/colpo', 'natale/coppia'], anonymous: ['login', 'benvenuto'],
  sospeso: ['impostazioni', 'impostazioni/avanzate', 'privacy', 'termini', 'archiviazione', 'licenze', 'cancella-account'] };
// Le pagine legali si leggono SEMPRE: senza account, senza collegamento,
// anche prima di configurare il server. Un'informativa raggiungibile solo a
// cose funzionanti non e' un'informativa, ed e' anche quello che chiede chi
// controlla un'app prima di pubblicarla (le stesse pagine escono statiche in
// privacy.html e termini.html, vedi scripts/genera-legali.cjs).
// e la pagina per i calciatori (041): chi chiede di non comparire non deve
// prima farsi un account
const SEMPRE = ['privacy', 'termini', 'archiviazione', 'licenze', 'cancella-account', 'giocatori', 'personaggio', 'fuori'];
let invitoAccompagnato = false;
let coppiaAccompagnata = false;
function gate(path) {
  if (SEMPRE.includes(path)) return null;
  // Un invito alla Coppia di Natale (104): chi non è ancora entrato passa
  // dalla presentazione o dall'accesso, il codice resta e dopo ci torna.
  if (path === 'natale/coppia') {
    const c = new URLSearchParams(location.hash.split('?')[1] || '').get('c');
    if (c) ricordaCoppia(c);
  }
  const versoCoppia = () => {
    if (coppiaAccompagnata || path === 'natale/coppia' || !coppiaInSospeso()) return false;
    coppiaAccompagnata = true;
    return true;
  };
  // Spento, il futsal non esiste: chi ci arriva da un indirizzo torna a casa.
  if (path.startsWith('futsal') && !futsalAttivo()) return '';
  const st = S.appState();
  let target = STATE_ROUTE[st];
  // già entrato e già sulla pagina della coppia: niente altri accompagnamenti
  if (path === 'natale/coppia' && (!target || st === 'no-league')) coppiaAccompagnata = true;
  // Chi apre l'app per la prima volta vede la presentazione; chi si è già registrato no.
  if (st === 'anonymous' && !S.store.get().onboarded && path !== 'login') target = 'benvenuto';
  if (!target) {
    // pronta. CON UN INVITO IN SOSPESO si va alle leghe, dove il modulo
    // «Entra con codice» e' gia' aperto e compilato — una volta sola per
    // apertura: se poi uno va altrove, e' una scelta sua.
    const inv = S.invitoInSospeso();
    if (inv && !invitoAccompagnato) {
      invitoAccompagnato = true;
      const gia = S.myLeagues().find((l) => (l.invite_code || '').toUpperCase() === inv);
      if (gia) {
        // ci sei gia': niente modulo, ti porto dentro quella lega
        S.dimenticaInvito();
        if (gia.id !== S.currentLeagueId()) S.switchLeague(gia.id);
      } else if (path !== 'leghe') return 'leghe';
    }
    if (versoCoppia()) return 'natale/coppia';
    return ['setup', 'offline', 'login', 'benvenuto'].includes(path) ? '' : null;
  }
  // Appena registrato, senza lega: prima la guida di TITO, una volta sola.
  // Non a chi arriva da un invito: sa gia' dove andare, e il modulo e' pronto.
  if (st === 'no-league' && versoCoppia()) return 'natale/coppia';
  // (e non a chi è sulla pagina della Coppia di Natale: la guida aspetta)
  if (st === 'no-league' && !S.store.get().guidaVista && !S.invitoInSospeso() && path !== 'guida' && path !== 'natale/coppia') return 'guida';
  if (path === target || (ALLOWED[st] || []).includes(path)) return null;
  // Il futsal non chiede una lega di calcio: basta l'account.
  if (st === 'no-league' && path.startsWith('futsal')) return null;
  return target;
}
/**
 * Dentro il futsal la radice porta data-sport="futsal": styles/futsal-tema.css
 * ridipinge tutta l'app da li'. Entrando dal calcio
 * c'e' il velo col nome del gioco, perche' si capisca che si e' cambiato;
 * tornando al calcio, il velo blu col marchio Fantatitano.
 */
function sport(path, prevPath) {
  const r = document.documentElement;
  const era = r.dataset.sport === 'futsal';
  const futsal = path.startsWith('futsal');
  const meta = document.querySelector('meta[name=theme-color]');
  if (futsal) {
    r.dataset.sport = 'futsal';
    try { localStorage.setItem('fcs:futsal:visto', '1'); } catch { /* niente storage */ }
    if (meta) meta.content = COLORE_BARRA;
    if (!era && prevPath !== undefined) {
      const v = document.createElement('div');
      v.className = 'fs-ingresso'; v.setAttribute('aria-hidden', 'true');
      v.innerHTML = logoFs('velo');
      document.body.appendChild(v); setTimeout(() => v.remove(), 800);
    }
  } else if (era) {
    delete r.dataset.sport; applyTheme();
    // e tornando al calcio, lo stesso gesto col marchio Fantatitano (Alex, 21/11)
    if (prevPath !== undefined) {
      const v = document.createElement('div');
      v.className = 'cs-ingresso'; v.setAttribute('aria-hidden', 'true');
      v.innerHTML = marchio();
      document.body.appendChild(v); setTimeout(() => v.remove(), 800);
    }
  }
}
let prevPathSegnato;
/**
 * Una pagina alla volta. Cambiare root.innerHTML toglie anche la casella in
 * cui si stava scrivendo, e il telefono le fa scattare «change» proprio in
 * quel momento: se quel gestore ridisegna (la ricerca della classifica
 * futsal), il secondo innerHTML parte dentro il primo e Chrome si ferma con
 * «The node to be removed is no longer a child of this node» (Console,
 * 06/12). Qui la richiesta arrivata a meta' si fa subito dopo.
 */
let disegnando = false, ancora = false;
export function render() {
  if (S.inAvvio()) return;   // resta la schermata d'attesa: si disegna quando l'avvio ha risposto
  if (disegnando) { ancora = true; return; }
  disegnando = true;
  try {
    for (let giri = 0; giri < 3; giri++) { ancora = false; disegna(); if (!ancora) break; }
  } finally { disegnando = false; ancora = false; }
}
function disegna() {
  const daLega = legaDallIndirizzo(location.hash, S.myLeagues(), S.currentLeagueId());
  if (daLega) {
    history.replaceState(null, '', daLega.pulito);
    if (daLega.lega) S.switchLeague(daLega.lega).catch(() => {});
  }
  const g = gate(resolve(location.hash).path); if (g !== null && g !== resolve(location.hash).path) { location.hash = `#/${g}`; return; }
  const { view, params, path, pattern } = resolve(location.hash);
  const ctx = { params, path, go, toast, sheet, render };
  // quale sezione si apre (076): il nome della schermata senza numeri e id,
  // contato in totale e senza chi; le schermate dell'admin non contano
  // (chi non e' ancora entrato non conta: la stessa schermata si riprova al giro dopo)
  if (path !== prevPathSegnato) {
    const sez = pattern.split('/').filter((x) => !x.startsWith(':')).join('/') || 'home';
    if (sez.startsWith('admin') || S.segnaSezione(sez)) prevPathSegnato = path;
  }
  const prevPath = current?.path;
  if (path === 'login' && prevPath !== 'login') views.resetLogin();
  if (prevPath !== undefined) { const m = root.querySelector('.a-body'); if (m) scrollMemo[prevPath] = m.scrollTop; }
  current = { view, params, path };
  document.title = `${t(view.title)} · Fantatitano`;
  // all'ingresso (chi non e' entrato, e Google) il titolo intero di index.html
  if (['login', 'benvenuto'].includes(path)) document.title = TITOLO_SITO;
  sport(path, prevPath);
  // senza barra in basso e' il corpo a dover stare sopra la tacca del telefono:
  // con la barra ci pensa lei, e sommarli lascerebbe un vuoto in fondo.
  // Senza una lega la barra non c'e': Rosa, Calendario, Classifica e Voti
  // riportavano tutti alla schermata delle leghe, e Voti aveva pure il pallino
  // rosso di una novita' che non c'era.
  const senzaNav = view.nav === false || (S.appState() === 'no-league' && !path.startsWith('futsal'));
  // Rosa, Formazione, Scheda e La mia squadra leggono la TUA squadra: in una
  // lega dove non ce l'hai (appena uscito, tolto dall'amministratore, i dati
  // della lega ancora in arrivo) si rompevano su me.id (Console, 12/10:
  // «null is not an object (evaluating 'me.id')» su Rosa). Qui una volta per
  // tutte, invece che in ogni schermata.
  const fuori = view.serveSquadra && !S.me();
  // Gli MVP dell'ultima giornata hanno il personaggio speciale su ogni
  // schermata (src/avatar.js). Senza dati del campionato non c'e' nessuno.
  try { impostaMvp(S.appState() === 'ready' ? S.mvpAttuali() : null); } catch { impostaMvp(null); }
  const corpo = fuori
    ? `<main class="a-body"><div class="empty"><p>${t('Non fai parte di questa lega.')}</p><a class="a-btn" href="#/leghe" style="text-decoration:none">${t('Le mie leghe')}</a></div></main>`
    : view.render(ctx);
  // Calcio | Futsal in cima alla home del calcio, solo a interruttore acceso
  // (la home del futsal lo mette da se').
  const corpoSel = futsalAttivo() && ['', 'leghe'].includes(path) ? corpo.replace(/<main class="a-body([^"]*)">/, (m) => `${m}${selettore('calcio')}`) : corpo;
  root.innerHTML = `<div class="app${senzaNav ? ' senza-nav' : ''}${view.largo ? ' largo' : ''}">${appbar(view, ctx)}${corpoSel}${senzaNav ? '' : nav(path)}${drawer()}</div>`;
  if (view.mount && !fuori) view.mount(root, ctx);
  const body = root.querySelector('.a-body');
  if (body && scrollMemo[path] && prevPath === path) body.scrollTop = scrollMemo[path];
  provaScaricaApp(path);
}

/**
 * L'avviso «Scarica l'app» per chi si e' appena iscritto dal browser del
 * telefono (src/scarica-app.js, Alex 15/12). Non sopra l'accesso, la guida di
 * Tito o la scelta della password; aspetta che la schermata sia ferma e che
 * non ci sia gia' un altro foglio aperto.
 */
const NON_QUI = ['login', 'benvenuto', 'guida', 'setup', 'offline', 'nuova-password'];
function provaScaricaApp(path) {
  if (!S.currentUser() || NON_QUI.includes(path) || recuperoInCorso()) return;
  setTimeout(() => {
    if (current?.path !== path || document.getElementById('sheet')?.classList.contains('on')) return;
    if (barraAndroid.forse({ sheet, t, dentroAppAndroid: appAndroid() })) return;
    scaricaApp.forse({ utente: S.currentUser(), sheet, toast, t, dentroApp: AV.installata() || appAndroid() });
  }, 900);
}

document.addEventListener('click', (e) => {
  if (e.target.closest('[data-open-drawer]')) { drawerOpen = true; const d = root.querySelector('.a-drawer'); d.classList.add('on'); vociIntere(d); return; }
  if (e.target.closest('[data-close-drawer]')) { drawerOpen = false; root.querySelector('.a-drawer').classList.remove('on'); return; }
  if (e.target.closest('.a-drawer a')) { drawerOpen = false; }
  if (e.target.closest('[data-installa]')) { drawerOpen = false; root.querySelector('.a-drawer')?.classList.remove('on'); installa(); return; }
  if (e.target.closest('[data-refresh]')) { toast(t('Aggiorno…')); S.refresh(); return; }
  if (e.target.closest('[data-logout]')) { S.signOut().then(() => go('login')).catch((err) => toast(err?.message || t('Nessuna connessione al server.'))); return; }
  const sw = e.target.closest('[data-switch]'); if (sw) { drawerOpen = false; S.switchLeague(sw.dataset.switch).then(() => go('')).catch((err) => toast(err?.message || t('Nessuna connessione al server.'))); return; }
  if (e.target.closest('[data-back]')) { e.preventDefault(); if (history.length > 1) history.back(); else go(''); return; }
  const tg = e.target.closest('.vr[data-toggle]'); if (tg) { const vb = tg.nextElementSibling; if (vb?.classList.contains('vb')) vb.classList.toggle('on'); return; }
  if (e.target.id === 'sheet-scrim' || e.target.closest('[data-sheet-chiudi]')) sheet(null);
});
/**
 * Dove la richiesta di sistema c'e', si apre quella. Dove non c'e' — iPhone,
 * e i browser che non la implementano — si spiega a mano, perche' l'unica
 * alternativa onesta e' dire dove sta il comando invece di fingere di
 * poterlo premere noi.
 */
async function installa() {
  const p = window.__installPrompt;
  if (p) {
    p.prompt();
    const esito = await p.userChoice.catch(() => null);
    window.__installPrompt = null;
    if (esito && esito.outcome === 'accepted') toast(t('Fatto: la trovi nella schermata Home'));
    return;
  }
  const ios = AV.suiOS();
  sheet(`<h3>${t('Installa Fantatitano')}</h3>
    <p class="sheet-sub">${t('Si apre a schermo intero, senza la barra dell\'indirizzo, e le notifiche funzionano anche a telefono chiuso.')}</p>
    ${ios
    ? `<ol class="passi"><li>${t('Tocca <b>Condividi</b> {icona}: {dove}', { icona: icon('share', 'ic sm'), dove: esc(AV.doveCondividi().replace(/^./, (c) => c.toLowerCase())) })}</li>
       <li>${t('Scorri e tocca <b>Aggiungi alla schermata Home</b>.')}</li>
       <li>${t('Conferma con <b>Aggiungi</b>.')}</li></ol>
       <p class="small muted">${AV.browserIOS() === 'app' ? t('Sei dentro un\'altra app (Instagram, Facebook…): lì la voce non c\'è. Apri prima fantatitano.site in Safari o in Chrome.') : t('Funziona da Safari e da Chrome. Se la voce non c\'è, aggiorna l\'iPhone oppure apri fantatitano.site in Safari.')}</p>`
    : `<ol class="passi"><li>${t('Apri il <b>menu del browser</b> (i tre puntini in alto).')}</li>
       <li>${t('Tocca <b>Installa app</b>, o <b>Aggiungi a schermata Home</b>.')}</li></ol>
       <p class="small muted">${t('Se non trovi la voce, il browser che stai usando non la offre: prova con Chrome.')}</p>`}`);
}

window.addEventListener('hashchange', () => { drawerOpen = false; sheet(null); render(); });
S.subscribe(() => render());

/** Cosa dice Supabase nel ritorno dal link e-mail: il codice e il testo. */
function authCallbackError() {
  const from = (s) => new URLSearchParams(s.replace(/^[#?]/, ''));
  for (const p of [from(location.hash), from(location.search)]) {
    const e = p.get('error_description') || p.get('error');
    if (e) return { codice: p.get('error_code') || '', testo: decodeURIComponent(e.replace(/\+/g, ' ')) };
  }
  return null;
}

/**
 * IL LINK GIA' APERTO DA QUALCUN ALTRO.
 *
 * Il link dell'e-mail vale UNA VOLTA SOLA, e non e' detto che la prima volta
 * sia l'utente: i controlli antiphishing delle caselle lo aprono da soli per
 * vedere dove porta. Misurato sul progetto vero il 24 settembre: iscrizione
 * alle 08:27:32, account confermato alle 08:27:59 — ventisette secondi dopo,
 * senza che nessuno avesse toccato niente — e il clic vero, due minuti dopo,
 * si e' preso "Email link is invalid or has expired".
 *
 * Quindi il caso piu' probabile dietro questo errore non e' un link scaduto:
 * e' un link GIA' USATO da chi gli e' arrivato prima, con l'account ormai
 * confermato. Dirgli "non valido" in inglese vuol dire mandare via una
 * persona che e' gia' dentro. Non si puo' sapere da qui se veniva da
 * un'iscrizione o da un recupero password — l'indirizzo di ritorno non porta
 * il tipo — quindi il foglio spiega tutti e due i casi, in quest'ordine:
 * prima quello che si risolve da solo.
 */
function mostraRitornoFallito(err) {
  const usato = /otp_expired|expired|invalid/i.test(`${err.codice} ${err.testo}`);
  if (!usato) { toast(err.testo); return; }
  // Gia' dentro: e' il secondo tocco sullo stesso link, il primo ha
  // funzionato. Chi stava recuperando la password la sceglie qui, senza
  // chiedere un altro link (log del 23/10: due tocchi a vuoto, poi la
  // password vecchia sbagliata due volte).
  if (S.currentUser()) {
    sheet(`<h3>${t('Quel link l\'avevi già usato')}</h3>
      <p class="auth-hint">${t('Vale una volta sola, e la prima volta ha funzionato: <b>sei già dentro</b>. Se stavi recuperando la password, sceglila adesso.')}</p>
      <button class="a-btn" id="ritorno-pw" style="margin-top:12px">${t('Scegli la nuova password')}</button>
      <button class="sottile centro" id="ritorno-ok" style="margin-top:6px">${t('Va bene così')}</button>`);
    document.getElementById('ritorno-pw').onclick = () => apriNuovaPassword({ sheet, toast }, { recupero: true });
    document.getElementById('ritorno-ok').onclick = () => sheet(null);
    return;
  }
  sheet(`<h3>${t('Quel link era già stato aperto')}</h3>
    <p class="auth-hint">${t('Vale una volta sola, e certe caselle di posta lo aprono da sole per controllarlo prima di mostrartelo. Non hai sbagliato niente.')}</p>
    <ul class="passi">
      <li>${t('<b>Se ti stavi iscrivendo</b>, l\'account è già confermato: entra con la tua e-mail e la tua password.')}</li>
      <li>${t('<b>Se stavi recuperando la password</b>, quel link non serve più: chiedine un altro da «Password dimenticata».')}</li>
    </ul>
    <button class="a-btn" id="ritorno-ok" style="margin-top:12px">${t('Vai all\'accesso')}</button>`);
  const b = document.getElementById('ritorno-ok');
  if (b) b.onclick = () => { sheet(null); go('login'); };
}
/** Il ritorno dal link e-mail porta i token nel frammento: ripulisce l'URL senza toccare il router. */
function cleanAuthUrl() {
  const dirtyHash = location.hash && !location.hash.startsWith('#/');
  const dirtyQuery = /[?&](code|error|error_description|invito|da|futsal|futsal-codice|futsal-pubblica)=/.test(location.search);
  if (dirtyHash || dirtyQuery) history.replaceState(null, '', location.pathname + (dirtyHash ? '' : location.hash));
}

/**
 * L'altezza del riquadro, misurata invece che dedotta.
 *
 * Su iPhone le unita' CSS del viewport sono il pezzo che non torna: con
 * "position:fixed; inset:0" il riquadro si fermava 59pt sopra il bordo dello
 * schermo — esattamente l'altezza della tacca in alto — e sotto la barra
 * restava una fascia scoperta. 100dvh non risolve: puo' solo venire piu' corto.
 *
 * window.innerHeight invece dice quanto e' alta la finestra per davvero, e su
 * iOS non cambia quando si apre la tastiera (li' cambia visualViewport), quindi
 * non fa saltare la barra sopra i tasti mentre si scrive.
 *
 * Il valore finisce in --h-app, che il CSS usa con 100dvh come ripiego se per
 * qualunque motivo questo codice non gira.
 */
/**
 * La tacca in alto in pixel veri. Si legge da un padding e non dalla variabile,
 * perche' getComputedStyle su una custom property torna la stringa
 * "env(...)" non risolta. Passa da --sa-top, che vale env(safe-area-inset-top):
 * cosi' le prove possono sostituirla, cosa che con env() non si puo' fare.
 */
function taccaSopra() {
  const dove = document.body || document.documentElement;
  if (!dove) return 0;
  const s = document.createElement('div');
  s.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;'
    + 'visibility:hidden;pointer-events:none;padding-top:var(--sa-top,0px)';
  dove.appendChild(s);
  const v = parseFloat(getComputedStyle(s).paddingTop) || 0;
  s.remove();
  return v;
}

function misuraAltezza() {
  const vv = window.visualViewport;
  // Il piu' grande fra i tre: la tastiera aperta rimpicciolisce visualViewport,
  // e prendere il massimo evita che la barra salti sopra i tasti.
  let h = Math.max(window.innerHeight || 0, document.documentElement.clientHeight || 0, vv ? vv.height : 0);

  if (h > 0) document.documentElement.style.setProperty('--h-app', `${h}px`);

  // iOS ad app installata: la finestra viene dichiarata alta quanto lo schermo
  // MENO la tacca in alto, pur partendo dal bordo superiore. Quando il conto
  // torna esatto, vuol dire che il pezzo in fondo iOS non lo da' proprio alla
  // pagina: li' non disegna niente, e riempie da se' con il colore di fondo.
  //
  // Due conseguenze. La prima: NON si puo' allungare il riquadro fino allo
  // schermo. L'ho provato, e le scritte della barra finivano sotto i 793pt che
  // iOS disegna davvero — sparite. La seconda, che invece serve: la barretta
  // di casa sta gia' fuori dalla finestra, quindi tenerle da parte 34pt dentro
  // la barra e' contarla due volte, e sono 34pt di vuoto in piu' in fondo.
  const tacca = taccaSopra();
  const schermo = (window.screen && window.screen.height) || 0;
  const doppioConto = tacca > 0 && schermo && Math.abs(h + tacca - schermo) <= 1;
  const r = document.documentElement.style;
  if (doppioConto) r.setProperty('--sa-bottom', '0px'); else r.removeProperty('--sa-bottom');
  return h;
}

function seguiAltezza() {
  misuraAltezza();
  // Si rimisura dopo il caricamento e poco dopo ancora: al primo giro il
  // foglio di stile puo' non essere ancora applicato, e senza il valore della
  // tacca il controllo qui sopra non puo' accorgersi di niente. Misurare una
  // volta sola voleva dire restare per sempre col numero sbagliato.
  window.addEventListener('load', misuraAltezza);
  setTimeout(misuraAltezza, 0);
  setTimeout(misuraAltezza, 300);
  // tornando all'app dopo averla lasciata in secondo piano
  window.addEventListener('pageshow', misuraAltezza);
  window.addEventListener('resize', misuraAltezza);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', misuraAltezza);
  // Dopo una rotazione iOS risponde ancora con i numeri di prima per qualche
  // frame: si rimisura poco dopo, altrimenti resta l'altezza dell'orientamento
  // precedente.
  window.addEventListener('orientationchange', () => {
    misuraAltezza();
    setTimeout(misuraAltezza, 120);
    setTimeout(misuraAltezza, 400);
  });
}

/**
 * Quando i referti entrano in lega da soli (solo per il Giudice Dati), lo si
 * dice: e' una scrittura sul database, e una scrittura silenziosa e' peggio
 * di una rumorosa.
 */
function avvisaReferti() {
  const n = S.prendiAvvisoCambiati();
  const partite = (k) => (k === 1 ? t('una partita') : t('{n} partite', { n: k }));
  const cambiati = n ? t('Referti ufficiali completati: {partite} da aggiornare in Impostazioni avanzate → Giudice Dati', { partite: partite(n) }) : '';
  const a = S.prendiAvvisoReferti();
  if (!a) { if (cambiati) toast(cambiati); return; }
  const g = a.giornate.length === 1 ? t('giornata {n}', { n: a.giornate[0] }) : t('giornate {n}', { n: a.giornate.join(', ') });
  toast(t('Referti ufficiali: {partite} in lega ({giornate}) · {eventi} eventi', { partite: partite(a.gare.length), giornate: g, eventi: a.eventi }) + (cambiati ? ` · ${cambiati}` : ''));
}

async function boot() {
  // Per la riparazione in index.html: i moduli si sono collegati, l'app e' partita.
  window.__fcsPartita = true;
  seguiAltezza();
  registraServiceWorker();
  document.body.insertAdjacentHTML('afterbegin', SPRITE + AVATAR_SPRITE);
  applyTheme();
  iconeLancio();
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
  diagnostica.ascolta();
  S.setErrorHandler((e) => {
    console.error(e);
    // Anche quelli che l'app gia' prendeva finiscono nella lista: sono i piu'
    // utili, perche' sono quelli che l'utente ha visto.
    diagnostica.segna('app', e?.message || e, e?.stack || '');
    if (S.appState() !== 'offline') toast(e?.message || t('Errore di rete'));
  });
  // Il codice d'invito si legge subito, prima che l'indirizzo venga
  // ripulito: ?invito=ABC123 arriva dal link condiviso, oppure di ritorno
  // dalla conferma e-mail (lo porta dentro ritornoConInvito, in state.js).
  // ?futsal=1 / ?futsal=0: l'interruttore della sezione nascosta (FUTSAL.md)
  leggiInterruttore();
  const qs = new URLSearchParams(location.search);
  const invito = qs.get('invito');
  if (invito) S.ricordaInvito(invito);
  // e chi l'ha mandato, per i Reclutatori (023)
  if (qs.get('da')) S.ricordaReclutatore(qs.get('da'));
  // e l'invito a una lega del futsal (futsal-06)
  FS.ricordaInvito(qs);
  const callbackError = authCallbackError();
  // Il ritorno dal link «Password dimenticata?» porta type=recovery: va letto
  // PRIMA di S.init(), che consuma il frammento coi token e lo ripulisce.
  if (/(^|[#?&])type=recovery(&|$)/.test(`${location.hash}&${location.search}`)) segnaRecupero();
  // Chi apre direttamente un indirizzo del futsal vede l'attesa del futsal,
  // non quella del calcio: e' un altro gioco fin dal primo istante.
  // Solo a chi il futsal l'ha gia' visto su questo telefono (fcs:futsal:visto,
  // segnato da sport()): prima del lancio agli altri non si mostra nemmeno il logo.
  let vistoFs = false; try { vistoFs = localStorage.getItem('fcs:futsal:visto') === '1'; } catch { /* niente storage */ }
  // La corona che si riempie sta gia' in index.html e copre tutto finche' l'app
  // non e' disegnata. Malta non ce l'ha: li' resta lo splash col suo marchio.
  const velo = window.__avvio;
  const futsalSubito = location.hash.startsWith('#/futsal') && vistoFs;
  if (futsalSubito) {
    document.documentElement.dataset.sport = 'futsal';
    if (!velo) root.innerHTML = `<div class="app"><div class="splash fs-splash">${logoFs('velo')}${caricaFs('')}</div></div>`;
  } else if (!velo) root.innerHTML = `<div class="app">${splash()}</div>`;
  if (velo) { root.innerHTML = '<div class="app"></div>'; coloreBarra(futsalSubito ? COLORE_BARRA : '#22107A'); velo(66); }
  await S.init(velo || undefined);
  // Da qui gli errori del telefono partono verso la console (022). Quelli
  // successi durante l'avvio erano in attesa, e partono adesso.
  diagnostica.impostaInvio((r) => S.segnalaErrore(r));
  cleanAuthUrl();
  if (velo) applyTheme();   // il colore della barra del telefono torna quello del tema
  render();
  velo?.fine();
  // IL FOGLIO SI APRE DOPO IL SALTO, NON PRIMA. Chi torna dal link non ha
  // una sessione, quindi la porta d'ingresso lo manda a #/login: quel
  // cambio d'indirizzo fa scattare hashchange, che chiude i fogli aperti —
  // e il foglio aperto qui sparirebbe un istante dopo essere comparso.
  // Visto succedere, non dedotto.
  if (callbackError) setTimeout(() => mostraRitornoFallito(callbackError), 300);
  // Tornati dal link del recupero si e' dentro, ma con la password vecchia:
  // la nuova si chiede subito (Alex, 23/10). Stesso ritardo del foglio qui
  // sopra, per lo stesso motivo.
  else if (recuperoInCorso() && S.currentUser()) setTimeout(() => apriNuovaPassword({ sheet, toast }, { recupero: true }), 300);
  avvisaReferti();
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.__installPrompt = e; document.dispatchEvent(new Event('installable')); });
}

/**
 * Registrazione e aggiornamento del service worker.
 *
 * Si chiama PRIMA di ogni await: stava in fondo a boot(), dopo `await
 * S.init()`, e con il server lento o irraggiungibile l'aggiornamento non
 * veniva mai nemmeno chiesto — l'app restava per sempre su una versione
 * vecchia senza che nulla lo segnalasse.
 */
function registraServiceWorker() {
  // LA RICARICA AUTOMATICA DI UNA VOLTA, e perche' quella di oggi e' diversa.
  //
  // C'era, e poteva bloccare l'app. La guardia che doveva impedire il ciclo
  // infinito era una variabile della pagina: dopo location.reload() la pagina e'
  // nuova e la guardia riparte da zero, quindi non guardava niente. Basta che il
  // controllo cambi a ogni apertura — per esempio perche' due nodi della rete di
  // distribuzione servono due versioni diverse di sw.js — e la pagina si ricarica
  // all'infinito: a schermo sembra tutto normale ma non si riesce a toccare
  // nulla, perche' ogni tocco arriva su una pagina che sta gia' morendo.
  //
  // Il codice nuovo entra comunque alla prossima apertura dell'app: e' come si
  // comporta di suo una PWA, e non puo' incastrarsi.
  //
  // Ma "la prossima apertura" su un iPhone puo' essere fra giorni: un'app sulla
  // schermata Home resta sospesa in memoria e torna su com'era, senza
  // ricaricare. Alex ha cercato per un quarto d'ora un bottone che c'era da
  // un'ora, perche' la sua app era ancora quella del giorno prima. Quindi
  // quando il service worker nuovo prende il controllo si avvisava con un
  // bottone. Dal 15/11 (app sull'App Store) si ricarica da sola in un momento
  // tranquillo (aggiornaInSilenzio, sopra), con la guardia che mancava allora:
  // in localStorage, quindi sopravvive alla ricarica, e al massimo una ogni
  // 10 minuti. Oltre quel limite torna il bottone.
  if ('serviceWorker' in navigator) {
    // Al primo accesso il controllo passa da "nessuno" al primo service
    // worker: non e' un aggiornamento e non si dice niente.
    let avevaControllo = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!avevaControllo) { avevaControllo = true; return; }
      preparaAggiornamento();
    });
    navigator.serviceWorker.register('./sw.js').then((reg) => {
      // Il controllo automatico del browser non e' garantito quando serve:
      // lo si chiede all'apertura e ogni volta che l'app torna in primo piano,
      // che per una PWA sullo schermo Home e' il momento giusto. Con un limite,
      // per non tempestare il server a ogni cambio di scheda.
      let ultimo = 0;
      const controlla = () => { ultimo = Date.now(); reg.update().catch(() => {}); };
      controlla();                       // all'apertura sempre
      document.addEventListener('visibilitychange', () => {
        // al ritorno in primo piano, ma non piu' di una volta ogni cinque
        // minuti: se no basta cambiare scheda per tempestare il server.
        if (document.hidden || Date.now() - ultimo < 5 * 60 * 1000) return;
        controlla();
      });
    }).catch(() => {});
  }
}
boot();
