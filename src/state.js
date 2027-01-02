/**
 * Stato applicativo. Un solo backend: Supabase.
 * - Anagrafiche e calendario: generati dal client (src/data.js), uguali per tutte le leghe.
 * - Dato del campionato (risultati, presenze, eventi, congelamenti): globale, scritto dal Giudice Dati.
 * - Lega: membri, rose, formazioni, contestazioni.
 * Tutto ciò che il motore calcola è derivato e ricalcolabile da zero.
 */
import { turnoCornice, giornoSanMarino } from './ciclo-cornice.js';
import { chiusuraGiornata } from './chiusura.js';
import { buildSeason, draftRosters as buildDraft, mulberry32 } from './data.js';
import { computeRating, computeLineupResult, computeStandings, defaultLineup, validaAcquisto, offertaMassima, DEFAULT_RULES , recordLega as computeRecord, testaATesta as computeH2H, esitoScontro, classificaPunti as computeClassificaPunti, premiAssegnati as computePremi } from './engine.js';
import * as remote from './backend.js';
import * as clerk from './auth-clerk.js';
import * as AV from './notifiche.js';
import { appleMostrabile, appleNativo, accediNativo, annullato } from './apple.js';
import { t } from './lingua.js';
import { origine } from './origine.js';
import { mappaLive, chiaveLive, partitaLive, presenzeLive } from './live.js';
import { clubNella } from './trasferiti.js';

const PREFS_KEY = 'fcs:prefs';
export const base = buildSeason();
export const playersById = new Map(base.players.map((p) => [p.id, p]));
export const clubsById = new Map(base.clubs.map((c) => [c.id, c]));
export const managersById = new Map();
const NO_LEAGUE = { id: null, name: 'Fantatitano', shortName: 'Fantatitano', rules: { ...DEFAULT_RULES }, managerCount: 0 };
base.league = NO_LEAGUE; base.managers = []; base.rosters = {};

let user = null, prof = null, leagues = [];
// Tre Torri: se chi è dentro è un tester della beta (lo dice il database, una volta per accesso)
let treTorri = false;
let g = emptyGlobal(); let L = emptyLeague();
/*
 * UNA FORMAZIONE CON UN GIOCATORE CHE NON ESISTE NON DEVE FERMARE L'APP.
 * Il 13/10 la 034 (doppioni) ha lasciato un posto vuoto ("") dove una
 * formazione aveva sia il doppione sia il giocatore vero, e il motore dei
 * punteggi cercava il ruolo di un giocatore inesistente: l'app non partiva
 * piu' per tutta la lega. Qui si tolgono i posti vuoti e gli id sconosciuti;
 * il posto resta scoperto, come una panchina corta.
 */
export function pulisciFormazioni(lineups) {
  const ok = (id) => !!id && playersById.has(id);
  const out = {};
  for (const [k, l] of Object.entries(lineups || {})) {
    if (!l || typeof l !== 'object') continue;
    out[k] = { ...l,
      starters: (l.starters || []).filter(ok), bench: (l.bench || []).filter(ok),
      captainId: ok(l.captainId) ? l.captainId : null, viceCaptainId: ok(l.viceCaptainId) ? l.viceCaptainId : null };
  }
  return out;
}
let ready = false, connError = null;
let prefs = load(PREFS_KEY, { theme: 'system', installedDismissed: false, currentLeagueId: null, onboarded: false, sfondoFoto: true });
let onError = (e) => console.error(e);
export function setErrorHandler(fn) { onError = fn; }

function emptyGlobal() { return { matchEvents: {}, matchOverrides: {}, appearanceOverrides: {}, matchdayStatus: {}, lockServer: {}, changeLog: [], aMano: null }; }
function emptyLeague() { return { lineups: {}, contestazioni: [], scambi: [], offerte: [] }; }
function load(key, def) { try { const raw = localStorage.getItem(key); return raw ? { ...def, ...JSON.parse(raw) } : { ...def }; } catch { return { ...def }; } }
function persistPrefs() { try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* quota */ } }
function refreshManagers() { managersById.clear(); for (const m of base.managers) managersById.set(m.id, m); }

const listeners = new Set();
export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
const cache = new Map();
// Mentre si carica la lega (loadAll) non si ridisegna: lo stato e' «pronto»
// ma la squadra non c'e' ancora, e una risposta che arriva prima (il tasto
// THE GAME, lo sponsor) faceva vedere «Non fai parte di questa lega» per due
// o tre secondi all'apertura (Alex, 17/12, video da iPhone). Il ridisegno
// chiesto nel frattempo parte una volta sola, a caricamento finito.
let caricando = 0; let rimandato = false;
function notify() {
  cache.clear();
  if (caricando) { rimandato = true; return; }
  listeners.forEach((fn) => fn());
}
const memo = (key, fn) => { if (!cache.has(key)) cache.set(key, fn()); return cache.get(key); };

// ---------------------------------------------------------------- avvio
/** 'unconfigured' | 'offline' | 'anonymous' | 'sospeso' | 'no-league' | 'ready' */
export function appState() {
  if (!remote.isConfigured()) return 'unconfigured';
  if (!ready) return 'offline';
  if (!user) return 'anonymous';
  // Sospeso: prima di qualunque lega. Nel database non puo' schierare ne'
  // contestare (015) e vedrebbe l'app funzionare a meta', con errori che non
  // spiegano niente; qui glielo si dice in faccia una volta.
  if (prof?.sospeso) return 'sospeso';
  if (!prefs.currentLeagueId) return 'no-league';
  return 'ready';
}
export const connectionError = () => connError;
export const isReady = () => ready;
export const supabaseConfigured = () => remote.isConfigured();

export const authKind = () => (clerk.isEnabled() ? 'clerk' : 'supabase');
// true finche' l'avvio non ha una risposta: ne' pronta ne' senza rete.
// Cambiare pagina in quel momento mostrava «C'e' nebbia» senza un errore.
let avviando = false;
export const inAvvio = () => avviando && !ready;
/** passo(n): a che punto e' l'avvio, da 0 a 100 (la corona di index.html). */
export async function init(passo = () => {}) {
  connError = null; ready = false; avviando = true;
  try { await avvia(passo); } finally { avviando = false; }
}
async function avvia(passo) {
  if (!remote.isConfigured()) return;
  try {
    if (authKind() === 'clerk') {
      user = await clerk.init();
      await remote.init({ accessToken: clerk.token });
      clerk.onChange(async (u) => { const was = user?.id; user = u; if (u?.id !== was) { await loadAll(); notify(); segnaAccesso(); } });
    } else {
      user = await remote.init();
      remote.onAuth(async (u) => { const was = user?.id; user = u; if (u?.id !== was) { await loadAll(); notify(); segnaAccesso(); } });
    }
    passo(82);   // il server ha risposto: mancano i dati
    ready = true;
    segnaArrivo();
    if (user && !prefs.onboarded) { prefs.onboarded = true; persistPrefs(); }
    await loadAll();
    programmaAlLock();
    segnaAccesso();
    // app iPhone: il codice del dispositivo puo' cambiare, si risalva a ogni avvio
    if (user && AV.nativa()) AV.nativoPronto().then(() => AV.permesso() === 'granted' && iscriviAvvisi()).catch(() => {});
  } catch (e) {
    // Se l'avvio si ferma a meta' (profilo o leghe non arrivati), l'app NON
    // e' pronta: prima restava «pronta» senza leghe e a un iscritto mostrava
    // «Benvenuto, per giocare serve una lega» come se avesse perso la
    // squadra (prove/sessione-persa.cjs). Meglio la schermata con «Riprova».
    const err = await remote.seSessionePersa(e).catch(() => e);
    // Rete che balla (1/12, 4G con due tacche): un secondo tentativo da capo,
    // ricaricando la pagina, prima di mostrare l'errore. Riprovare nella stessa
    // pagina non basta: il rinnovo della sessione rimasto appeso tiene bloccato
    // il client di Supabase e anche il secondo giro scade.
    if (erroreDiRete(err) && ricaricaUnaVolta()) return;
    connError = err; ready = false; onError(err);
  }
}
export async function retry() { await init(); notify(); return ready; }

const RETE = /non raggiungibile|non pronto|nessuna risposta|failed to fetch|load failed|networkerror|network request failed|dynamically imported module|importing a module script failed/i;
/** Errore di collegamento (timeout, rete assente), non un errore dei dati. */
export const erroreDiRete = (e) => RETE.test(e?.message || '');
const RIAVVIO = 'fcs:riavvio-rete';
/** Ricarica l'app, ma non piu' di una volta ogni due minuti (niente giri infiniti). */
export function ricaricaUnaVolta() {
  try {
    if (typeof location === 'undefined') return false;
    if (Date.now() - Number(sessionStorage.getItem(RIAVVIO) || 0) < 120000) return false;
    sessionStorage.setItem(RIAVVIO, String(Date.now()));
  } catch { return false; }
  location.reload();
  return true;
}

async function loadAll() {
  caricando++;
  try { await caricaTutto(); } finally {
    caricando--;
    if (!caricando && rimandato) { rimandato = false; notify(); }
  }
}
async function caricaTutto() {
  if (!user) { treTorri = false; prof = null; leagues = []; g = emptyGlobal(); L = emptyLeague(); base.managers = []; base.rosters = {}; base.league = NO_LEAGUE; refreshManagers(); return; }
  // le leghe e lo sponsor non aspettano nemmeno il profilo
  const legheP = remote.myLeagues(user.id);
  legheP.catch(() => {});   // se il profilo fallisce prima, l'errore e' quello, non questo
  const sponsorP = remote.caricaSponsor().catch(() => []);
  const interruttoriP = remote.caricaInterruttori().catch(() => ({}));
  const finestreP = remote.caricaFinestre().catch(() => []);
  const esclusiP = remote.caricaEsclusi().catch(() => []);
  const squalificheP = remote.caricaSqualifiche().catch(() => []);
  const indisponibiliP = remote.caricaIndisponibili().catch(() => []);
  const aderentiP = remote.caricaAderenti().catch(() => []);
  const liveP = remote.caricaLive().catch(() => null);
  prof = (await remote.ensureProfile(user)) || { id: user.id, display_name: user.email, is_judge: false };
  // il tasto THE GAME per i tester della beta: si chiede a parte e non ferma l'avvio
  remote.treTorriAmmesso().then((v) => { if (v !== treTorri) { treTorri = v; notify(); } }).catch(() => {});
  await consegnaReclutatore();
  // INSIEME, NON IN FILA. Le leghe, i voti di tutti, lo sponsor e — per il
  // Giudice — le contestazioni non dipendono l'uno dall'altro: si chiedono
  // tutti adesso. Prima partivano uno alla volta, una quindicina di richieste
  // in fila all'apertura (prove/avvio-veloce.cjs). Ognuna tiene il suo
  // ripiego: uno sponsor che non risponde non deve fermare la lega.
  const contestP = prof.is_judge ? remote.allContestazioni().catch((e) => { onError(e); return null; }) : null;
  [leagues, g] = await Promise.all([legheP, remote.loadGlobal(prof.is_judge)]);
  if (!leagues.some((l) => l.id === prefs.currentLeagueId)) { prefs.currentLeagueId = leagues[0]?.id || null; persistPrefs(); }
  // Gli scambi arrivano dalla 006 e il mercato dalla 007: su un progetto che
  // non le ha ancora applicate le tabelle non ci sono, e l'app deve
  // funzionare comunque — senza quelle schede, non con un errore.
  const esito = (pr) => pr.then((v) => ({ ok: true, v }), () => ({ ok: false }));
  // Una lega sparita nel frattempo (LEGA_SPARITA, backend.js) esce
  // dall'elenco e si apre la prossima, invece della schermata d'errore.
  let caricata = null;
  while (prefs.currentLeagueId && !caricata) {
    const id = prefs.currentLeagueId;
    try {
      caricata = await Promise.all([remote.loadLeague(id), esito(remote.loadScambi(id)), esito(remote.loadOfferte(id))]);
    } catch (e) {
      if (e?.code !== 'LEGA_SPARITA') throw e;
      leagues = leagues.filter((l) => l.id !== id);
      prefs.currentLeagueId = leagues[0]?.id || null; persistPrefs();
    }
  }
  if (caricata) {
    const id = prefs.currentLeagueId;
    const [data, scambi, offerte] = caricata;
    base.managers = data.managers; base.rosters = data.rosters;
    base.league = { ...data.league, rules: { ...DEFAULT_RULES, ...data.league.rulesOverride }, managerCount: data.managers.length };
    // Il badge dei Reclutatori (023). A parte, e senza far cadere niente: su
    // un database senza la 023 la colonna non c'e' e i badge non si vedono.
    if (reclutatoriAttivi()) {
      try {
        const n = await remote.reclutatiDi(base.managers.map((m) => m.userId));
        for (const m of base.managers) m.reclutati = n[m.userId] || 0;
      } catch { /* niente badge, il resto c'e' */ }
    }
    L = { lineups: pulisciFormazioni(data.lineups), contestazioni: data.contestazioni, scambi: [], offerte: [] };
    L.scambi = scambi.ok ? scambi.v : []; L.scambiDisponibili = scambi.ok;
    // Le finestre del mercato le chiude chi apre l'app: nessuno ha un server
    // che gira di notte. La funzione e' ripetibile e a finestre non scadute
    // non fa niente, quindi chiamarla a ogni caricamento non costa.
    try {
      if (!offerte.ok) throw new Error('mercato assente');
      L.offerte = offerte.v;
      L.mercatoDisponibile = true;
      if (L.offerte.some((o) => o.stato === 'aperta' && new Date(o.scadeAt) <= now())) {
        const quanti = await remote.risolviOfferte(id);
        if (quanti) {
          const d = await remote.loadLeague(id);
          base.managers = d.managers; base.rosters = d.rosters;
          base.league = { ...base.league, managerCount: d.managers.length };
          L.offerte = await remote.loadOfferte(id);
        }
      }
    } catch { L.offerte = []; L.mercatoDisponibile = false; }
  } else { base.managers = []; base.rosters = {}; base.league = NO_LEAGUE; L = emptyLeague(); }
  if (contestP) { const c = await contestP; if (c) L.contestazioni = c; }
  refreshManagers();
  // Lo sponsor arriva dalla 017: su un progetto che non l'ha ancora applicata
  // la tabella non c'e', e l'app deve funzionare comunque — senza banner, non
  // con una schermata di errore. Stessa scelta fatta per gli scambi.
  sponsor = await sponsorP;
  interruttori = await interruttoriP;
  finestre = await finestreP;
  esclusi = await esclusiP;
  applicaNomi();
  squalifiche = await squalificheP;
  indisponibili = await indisponibiliP;
  aderenti = new Set((await aderentiP).map(sulVero));
  diretta = mappaLive(await liveP);
  programmaLive();
  remote.subscribe(prefs.currentLeagueId, debounced);
  // Il Giudice Dati allinea il calendario dei lock senza doverselo ricordare:
  // e' un dato derivato dal calendario, identico a ogni giro, e l'RPC riscrive
  // solo le righe diverse. Una volta per sessione, e un errore qui non deve
  // impedire di usare l'app.
  // Stessa idea del calendario dei lock: i referti che la FSGC ha pubblicato
  // entrano in lega da soli, senza che il Giudice debba ricordarsi un bottone.
  // L'import gira ogni due ore e scrive il calendario; i voti pero' nascono
  // dagli eventi, che stanno nel database. Qui si colma quel passo.
  //
  // Solo il Giudice Dati puo' scrivere (lo dicono le regole della tabella, non
  // questo controllo), una volta per sessione, e solo giornate che in lega
  // sono vuote: due sessioni aperte insieme non si pestano i piedi perche' la
  // seconda, dopo il caricamento della prima, non le vede piu' vuote.
  if (prof?.is_judge && !refertiGiaCaricati && !refertiInCorso) {
    const mancanti = gareDaCaricare();
    if (!mancanti.length) { refertiGiaCaricati = true; } else {
      refertiInCorso = true;
      try {
        const esito = await remote.caricaReferti(base, user.id, mancanti);
        g = await remote.loadGlobal(prof.is_judge);
        refertiGiaCaricati = true; avvisoReferti = esito;
      } catch (e) { onError(e); }
      finally { refertiInCorso = false; }
    }
  }
  // I referti gia' in lega e poi completati dalla FSGC si aggiornano da soli,
  // se nessuno li ha corretti a mano e il referto nuovo e' affidabile (vedi
  // refertiDaAggiornareDaSoli). Gli altri restano col tasto: al Giudice lo si
  // dice, una volta. Solo col codice aggiornato: un'app vecchia ha referti
  // vecchi, e riscriverebbe in lega la versione di prima.
  if (prof?.is_judge && !cambiatiDetti && !refertiInCorso) {
    cambiatiDetti = true;
    const auto = refertiDaAggiornareDaSoli();
    if (auto.length && await codiceAggiornato()) {
      refertiInCorso = true;
      try {
        const esito = await remote.aggiornaReferti(base, user.id, auto);
        g = await remote.loadGlobal(prof.is_judge);
        avvisoReferti = avvisoReferti ? { gare: [...avvisoReferti.gare, ...esito.gare], giornate: giornateDi([...avvisoReferti.gare, ...esito.gare]),
          presenze: avvisoReferti.presenze + esito.presenze, eventi: avvisoReferti.eventi + esito.eventi } : esito;
      } catch (e) { onError(e); }
      finally { refertiInCorso = false; }
    }
    const n = refertiDaAggiornare().length;
    if (n) avvisoCambiati = n;
  }
  if (prof?.is_judge && !lockGiaSincronizzati && !lockInCorso && lockDisallineati().length && await codiceAggiornato()) {
    // Il segno di "fatto" va messo DOPO che e' riuscita, non prima: segnandolo
    // prima, un errore di rete lasciava il calendario disallineato per tutta la
    // sessione senza piu' riprovare. `lockInCorso` evita solo la sovrapposizione
    // di due giri, e l'RPC e' comunque ripetibile (riscrive zero righe).
    lockInCorso = true;
    try { await remote.syncMatchdayLocks(calendarioLock()); g = await remote.loadGlobal(prof.is_judge); lockGiaSincronizzati = true; }
    catch (e) { onError(e); }
    finally { lockInCorso = false; }
  }
}
/*
 * LE MODIFICHE IN DIRETTA (Alex, 03/12: «l'app a volte lagga»). Ogni gol,
 * presenza o correzione scritta nel database arriva a tutti i telefoni aperti.
 * Prima, dopo 400 ms, ognuno ricaricava TUTTO (leghe, sponsor, mercato: una
 * quindicina di richieste) e ridisegnava la pagina: di domenica, con le partite
 * in corso, succedeva di continuo.
 * Adesso: si aspettano 3 secondi, cosi' una raffica di modifiche fa un giro
 * solo; con l'app in secondo piano non si scarica niente, si recupera quando
 * torna davanti; e una modifica delle partite ('global') ricarica solo i dati
 * delle partite. Le modifiche della lega (formazioni, rose) rifanno tutto.
 */
export const ATTESA_DIRETTA = 3000;
let timer = null; let daRicaricare = null;
function debounced(tipo) {
  daRicaricare = daRicaricare === 'league' || tipo !== 'global' ? 'league' : 'global';
  if (typeof document !== 'undefined' && document.hidden) return;   // la recupera visibilitychange
  clearTimeout(timer); timer = setTimeout(scaricaModifiche, ATTESA_DIRETTA);
}
function scaricaModifiche() {
  const tipo = daRicaricare; daRicaricare = null;
  if (tipo === 'global') return aggiornaPartite();
  if (tipo) return refresh();
  return null;
}
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && daRicaricare) { clearTimeout(timer); timer = setTimeout(scaricaModifiche, 300); }
  });
}
/** Solo i dati delle partite (eventi, presenze, correzioni, stato delle giornate). */
async function aggiornaPartite() {
  if (!ready || !user || !prof) return;
  try { g = await remote.loadGlobal(prof.is_judge); } catch (e) {
    if (!transitorio(e)) onError(e);
    return;
  }
  notify();
}
/*
 * IL TELEFONO CHE SI RISVEGLIA (Alex, 29/11: «tocco la notifica, si apre
 * l'app e dà sempre errore server»). Una notifica riporta su l'app dopo ore:
 * la ricarica parte nell'istante in cui iOS ridà la rete, e la prima
 * richiesta muore («Load failed») oppure parte prima che il token scaduto si
 * rinnovi (anonimo: «permission denied», cioè SESSIONE_PERSA). In tutti e due
 * i casi sullo schermo compariva «Nessuna connessione al server», e in
 * Console niente, perché diagnostica.js scarta la rete come rumore.
 * Un errore così, alla ricarica, si riprova una volta dopo una pausa breve;
 * solo se fallisce di nuovo si dice.
 */
const TRANSITORIO = /failed to fetch|networkerror|load failed|network request failed|network connection was lost|nessuna connessione|permission denied|jwt expired/i;
export const RIPROVA_MS = 1500;
export const transitorio = (e) => TRANSITORIO.test(String(e?.message || e || ''));
/**
 * Il link della chat di gruppo (074): solo inviti di WhatsApp o Telegram, la
 * stessa regola del vincolo nel database. Vuoto lo toglie.
 */
export const CHAT_VALIDA = /^https:\/\/(chat\.whatsapp\.com|wa\.me|t\.me)\/[A-Za-z0-9_+/=?-]+$/;
export async function impostaChatLega(link) {
  const v = String(link || '').trim();
  if (v && (v.length > 200 || !CHAT_VALIDA.test(v))) throw new Error('Incolla il link d\'invito del gruppo WhatsApp (chat.whatsapp.com/…) o Telegram (t.me/…)');
  await remote.updateLeague(base.league.id, { chat_link: v || null });
  await refresh();
}
export async function refresh() {
  if (!ready) return;
  try { await loadAll(); } catch (e) {
    if (!transitorio(e)) onError(e);
    else {
      await new Promise((r) => setTimeout(r, RIPROVA_MS));
      try { await loadAll(); } catch (e2) { onError(e2); }
    }
  }
  notify();
}
/**
 * AL LOCK SI RICARICA DA SOLA. Le formazioni degli altri arrivano solo dal
 * lock in poi (policy lineups_read, 004): chi aveva l'app aperta in quel
 * momento non le vedeva finche' non la riapriva, e «Formazioni di tutti»
 * diceva «non consegnata» per tutti. Un timer sul prossimo lock, qualche
 * secondo dopo, e la lega si ricarica; poi si programma il lock dopo.
 */
let timerLock = null;
function programmaAlLock() {
  clearTimeout(timerLock);
  const t = now().getTime();
  const prossimo = base.matchdays.map((m) => +new Date(m.lockAt)).filter((x) => x > t).sort((a, b) => a - b)[0];
  // setTimeout regge al massimo ~24 giorni: oltre, ci pensa la prossima apertura
  if (!prossimo || prossimo - t > 2147483647 - 60000) return;
  timerLock = setTimeout(() => { refresh(); programmaAlLock(); }, prossimo - t + 15000);
}

// ---------------------------------------------------------------- sessione
const returnUrl = () => location.origin + location.pathname;

/* ---------------------------------------------------------------- invito
 * IL CODICE VIAGGIA COL LINK. Prima chi veniva invitato riceveva «entra col
 * codice ABC123 — fantatitano.site» e doveva: aprire, iscriversi, andare
 * nella posta a confermare, rientrare, trovare «Entra con codice» e
 * RICOPIARE il codice a mano. Il codice doveva sopravvivere a un giro fuori
 * dall'app, ed era li' che l'invito si perdeva.
 *
 * Adesso il link e' fantatitano.site/?invito=ABC123. Il codice si ricorda
 * nella memoria del telefono (non di sessione: la conferma e-mail si apre in
 * un'altra scheda, e la memoria di sessione li' e' vuota), e in piu' va
 * DENTRO l'indirizzo di ritorno della conferma: cosi' arriva anche a chi
 * apre la posta in un altro browser. Supabase lo accetta — provato il 28
 * settembre con la stessa domanda senza token che si usa per la lista dei
 * redirect.
 *
 * Scade dopo due settimane: un invito vecchio che salta fuori a meta'
 * stagione porta in una lega che nel frattempo e' andata avanti senza di te.
 */
const INVITO_KEY = 'fcs:invito';
const INVITO_GIORNI = 14;
export const codiceValido = (c) => /^[A-Z0-9]{6}$/.test(String(c || '').trim().toUpperCase());
export function ricordaInvito(codice) {
  const c = String(codice || '').trim().toUpperCase();
  if (!codiceValido(c)) return false;
  try { localStorage.setItem(INVITO_KEY, JSON.stringify({ codice: c, fino: Date.now() + INVITO_GIORNI * 86400000 })); } catch { return false; }
  return true;
}
export function invitoInSospeso() {
  try {
    const v = JSON.parse(localStorage.getItem(INVITO_KEY) || 'null');
    if (!v || !codiceValido(v.codice)) return null;
    if (Date.now() > v.fino) { localStorage.removeItem(INVITO_KEY); return null; }
    return v.codice;
  } catch { return null; }
}
export function dimenticaInvito() { try { localStorage.removeItem(INVITO_KEY); } catch { /* niente storage: niente da togliere */ } }
/* ---------------------------------------------------------------- reclutatori
 * CHI HA MANDATO IL LINK. Alex, 10/10: chi porta un amico deve vedersi
 * riconosciuto (migrazione 023). Ogni link che l'app condivide porta
 * ?da=<chi lo manda>; chi lo apre se lo tiene come il codice d'invito — nella
 * memoria del telefono e dentro l'indirizzo di ritorno della conferma — e al
 * primo accesso l'app lo consegna al database, che decide se vale (account
 * nuovo, non il proprio). Da li' in poi qui non serve piu'.
 */
const DA_KEY = 'fcs:da';
const daValido = (d) => /^[A-Za-z0-9_-]{6,64}$/.test(String(d || ''));
export function ricordaReclutatore(da) {
  const d = String(da || '').trim();
  if (!daValido(d)) return false;
  try { localStorage.setItem(DA_KEY, JSON.stringify({ da: d, fino: Date.now() + INVITO_GIORNI * 86400000 })); } catch { return false; }
  return true;
}
export function reclutatoreInSospeso() {
  try {
    const v = JSON.parse(localStorage.getItem(DA_KEY) || 'null');
    if (!v || !daValido(v.da)) return null;
    if (Date.now() > v.fino) { localStorage.removeItem(DA_KEY); return null; }
    return v.da;
  } catch { return null; }
}
const dimenticaReclutatore = () => { try { localStorage.removeItem(DA_KEY); } catch { /* niente storage */ } };
/** Il link da condividere: l'app, col proprio «da» e, se c'e', il codice della lega. */
export function linkInvito(codice) {
  const q = new URLSearchParams();
  if (codice) q.set('invito', codice);
  if (user?.id && daValido(user.id)) q.set('da', user.id);
  const s = q.toString();
  return returnUrl() + (s ? `?${s}` : '');
}
/** Il database conosce i Reclutatori? (la 023 e' applicata) */
export const reclutatoriAttivi = () => !!prof && 'reclutati' in prof;
export const mieiReclutati = () => (reclutatoriAttivi() ? prof.reclutati || 0 : 0);
/** Arrivato dal link di un amico: sblocca il regalo di benvenuto. */
export const sonoInvitato = () => reclutatoriAttivi() && !!prof.invitato_da;
// Al primo accesso dopo il link: una volta, e poi si dimentica — tranne se
// la rete cade o il database non ha ancora la 023, nel qual caso si riprova
// alla prossima apertura (il «da» scade comunque dopo due settimane).
async function consegnaReclutatore() {
  const da = reclutatoreInSospeso();
  if (!da || !reclutatoriAttivi()) return;
  try { await remote.registraInvito(da); dimenticaReclutatore(); } catch { /* si riprova */ }
}

/** L'indirizzo di ritorno delle e-mail: col codice e col «da» dentro, se ci sono. */
const ritornoConInvito = () => {
  const q = new URLSearchParams(); const c = invitoInSospeso(); const d = reclutatoreInSospeso();
  if (c) q.set('invito', c); if (d) q.set('da', d);
  const s = q.toString(); return s ? `${returnUrl()}?${s}` : returnUrl();
};
async function adopt() { user = authKind() === 'clerk' ? clerk.user() : await remote.currentSessionUser(); if (user && !prefs.onboarded) { prefs.onboarded = true; persistPrefs(); } await loadAll(); notify(); return user; }
export const currentUser = () => user;
export const profileInfo = () => prof;
export async function signInPassword(email, password) { await remote.signInPassword(email, password); return adopt(); }
export async function signUpPassword(email, password, displayName) { const r = await remote.signUpPassword(email, password, displayName, ritornoConInvito()); if (!r.needsConfirmation && !r.giaIscritto) await adopt(); return r; }
export async function resendConfirmation(email) { await remote.resendConfirmation(email, ritornoConInvito()); }
export async function signInLink(email) { await remote.signInLink(email, ritornoConInvito()); }
// Apple ha il suo pulsante (appleDisponibile): qui restano gli altri
export const oauthProviders = () => { const p = remote.enabledProviders(); return ['google'].filter((k) => p[k]); };
export const appleDisponibile = () => appleMostrabile(!!remote.enabledProviders().apple);
/** Accedi con Apple: il foglio nativo nell'app iPhone, il giro OAuth sul sito. */
export async function signInWithApple() {
  if (!appleNativo()) { await remote.signInOAuth('apple', returnUrl()); return null; }
  const r = await accediNativo();
  await remote.signInAppleToken(r);
  return adopt();
}
export { annullato as appleAnnullato };
/**
 * Prima di cancellare un account entrato con Apple (regola 5.1.1(v)): nell'app
 * il foglio di Apple conferma, e il server chiude l'accesso presso Apple.
 * Se la persona chiude il foglio si ferma tutto (errore 'CANCELED'); ogni
 * altro intoppo non blocca la cancellazione.
 */
export async function revocaAppleSeServe() {
  if (!remote.conApple(user) || !appleNativo()) return { revocato: false, motivo: 'non serve' };
  const r = await accediNativo();
  return remote.revocaApple(r.codice);
}
export const clerkMount = (el, kind) => clerk.mount(el, kind);
export const clerkUnmount = (el) => clerk.unmount(el);
export const clerkProfile = () => clerk.openProfile();
export async function signInWithProvider(provider) { await remote.signInOAuth(provider, returnUrl()); }
export async function verifyCode(email, token) { await remote.verifyOtp(email, token); return adopt(); }
export async function resetPassword(email) { await remote.resetPassword(email, returnUrl()); }
export async function updatePassword(password) { await remote.updatePassword(password); }
/**
 * Il nome è stato ricavato dall'indirizzo invece che dichiarato?
 * Succede con Apple: chi sceglie «Nascondi la mia e-mail» arriva con un
 * indirizzo tipo abc123xyz@privaterelay.appleid.com, e il nome passa solo
 * alla primissima autorizzazione. Senza chiederlo, in lega comparirebbe la
 * sigla dell'indirizzo.
 */
export function nomeDaCompletare() {
  const n = profileInfo()?.display_name || ''; const mail = currentUser()?.email || '';
  if (!n) return true;
  const locale = mail.split('@')[0];
  return !!locale && n === locale;
}
/**
 * Cambiare il nome dell'account, che e' il nome e basta.
 *
 * L'app mostra il nome del profilo in ogni schermata, quindi cambiarlo qui
 * si vede subito. La seconda riga riallinea la copia dentro league_members,
 * che non serve a mostrarlo ma resta scritta nel database: una copia vecchia
 * salterebbe fuori dove si legge quella (le contestazioni) o da un client
 * non aggiornato.
 */
export async function updateDisplayName(name) {
  await remote.updateProfile(user.id, { display_name: name });
  // se le righe non si aggiornano il nome si vede lo stesso: non e' un motivo
  // per far fallire la modifica
  await remote.rinominaNelleLeghe(user.id, name).catch(() => {});
  await refresh();
}
export async function signOut() { authKind() === 'clerk' ? await clerk.signOut() : await remote.signOut(); user = null; await loadAll(); notify(); }
export function setSupabaseConfig(url, key) { remote.setConfig(url, key); location.reload(); }
export const checkSetup = () => remote.checkSetup();
export const serverUrl = () => remote.config()?.url || '';
export const serverKey = () => remote.config()?.key || '';
export const serverHost = () => { try { return new URL(serverUrl()).host; } catch { return ''; } };

// ---------------------------------------------------------------- leghe
export const myLeagues = () => leagues;
export const currentLeagueId = () => prefs.currentLeagueId;
export const hasLeague = () => !!prefs.currentLeagueId;
export const isJudge = () => !!prof?.is_judge;
// Il secondo allenatore non ha una squadra sua: la "sua" è quella di cui è vice.
export const me = () => base.managers.find((m) => m.userId === user?.id)
  || base.managers.find((m) => m.viceUserId && m.viceUserId === user?.id) || null;
export const isLeagueAdmin = () => me()?.role === 'admin' || isJudge();
/**
 * Chi amministra l'APP, che e' un terzo ruolo e non va confuso con gli altri
 * due: is_judge riguarda il dato del campionato, role='admin' riguarda UNA
 * lega, questo riguarda il servizio — chi apre le leghe pubbliche, chi nomina
 * gli altri, chi guarda i numeri. Il primo si nomina a mano in SQL: se si
 * potesse dall'app, il primo che passa si darebbe i poteri da solo.
 */
export const isAdmin = () => !!prof?.is_admin;
/** Il proprietario dell'app (033): uno solo, sopra gli amministratori. Si nomina solo da SQL. */
export const isOwner = () => !!prof?.is_owner;
/** Vede il tasto THE GAME (Tre Torri): il proprietario, o un tester della beta con la beta aperta (Alex, 16/12). */
export const vedeTreTorri = () => isOwner() || treTorri;
export const proprietarioApp = () => remote.proprietarioApp();
/** Lega aperta a tutti: rose non esclusive, classifica a punti (013). */
export const legaPubblica = () => !!base.league.pubblica;
/** La classifica si fa sommando i fantapunti invece che con gli scontri. */
export const aPunti = () => base.league.classifica === 'punti';
export const premi = () => base.league.premi || [];
export const maxMembri = () => base.league.maxMembri || 12;
export async function switchLeague(id) { prefs.currentLeagueId = id; persistPrefs(); await loadAll(); notify(); }
export async function createLeague(name, team, color, initials) { const id = await remote.createLeague(name, name.length > 14 ? name.split(' ').slice(0, 2).join(' ') : name, team, color, initials); await switchLeague(id); }
export async function joinLeague(code, team, color, initials) { const id = await remote.joinLeague(code, team, color, initials); await switchLeague(id); }
export async function setMemberRole(memberId, role) { await remote.updateMember(memberId, { role }); await refresh(); }

// ------------------------------------------------- la mia squadra e la lega
/** Salva stemma, maglia e nomi della propria squadra. */
export async function updateMyTeam(patch) {
  const m = me(); if (!m) throw new Error('Non fai parte di questa lega');
  const body = {};
  if (patch.teamName !== undefined) { body.team_name = patch.teamName; body.initials = iniziali(patch.teamName); }
  if (patch.owner !== undefined) body.owner_name = patch.owner;
  if (patch.color !== undefined) body.color = patch.color;
  if (patch.crestUrl !== undefined) {
    // nel bucket se si puo' (098), se no la data URL come prima
    body.crest_url = (patch.crestUrl && await remote.caricaStemma(patch.crestUrl, m.userId)) || patch.crestUrl;
  }
  if (patch.kit !== undefined) body.kit = patch.kit;
  await remote.updateMember(m.id, body); await refresh();
}
const iniziali = (t) => String(t || '').replace(/[^A-Za-zÀ-ÿ0-9 ]/g, '').split(/\s+/).filter(Boolean)
  .map((w) => w[0]).join('').slice(0, 3).toUpperCase() || 'FC';

/** Opzioni di regolamento della lega. Si salva solo lo scostamento dal
 *  regolamento base: cosi' una regola non toccata segue gli aggiornamenti del
 *  motore invece di restare congelata alla creazione della lega. */
export async function salvaRegole(patch) {
  if (!base.league.id) throw new Error('Nessuna lega');
  const scostamento = { ...(base.league.rulesOverride || {}) };
  for (const [k, v] of Object.entries(patch)) {
    if (JSON.stringify(v) === JSON.stringify(DEFAULT_RULES[k])) delete scostamento[k]; else scostamento[k] = v;
  }
  await remote.updateLeague(base.league.id, { rules: scostamento });
  await loadAll(); notify();
}

/** Elimina la lega chi l'ha creata e, nelle private, ogni admin (Alex 03/12,
 *  regola sul server nella 090). La pubblica resta a chi l'ha creata. */
export const soPossoEliminareLega = () => (!!base.league.createdBy && base.league.createdBy === currentUser()?.id)
  || (me()?.role === 'admin' && !base.league.pubblica);
/** Vale anche per una lega diversa da quella aperta: serve all'elenco. */
export const laHoCreataIo = (l) => !!l?.created_by && l.created_by === currentUser()?.id;
export const possoEliminare = (l) => laHoCreataIo(l) || (l?.myRole === 'admin' && !l?.pubblica);

export async function deleteLeague(id = base.league.id) {
  if (!id) throw new Error('Nessuna lega');
  await remote.deleteLeague(id);
  if (id === prefs.currentLeagueId) prefs.currentLeagueId = null;
  persistPrefs(); await loadAll(); notify();
}
/** Uscire da una lega altrui: la riga del partecipante se ne va, la lega resta. */
// --- lega pubblica (013)
export async function creaLegaPubblica(name, teamName, color, initials, { budget = 500, max = 200, premi: pr = [] } = {}) {
  const id = await remote.creaLegaPubblica(name, name, teamName, color, initials, budget, max, pr);
  await switchLeague(id);
  return id;
}
export async function entraLegaPubblica(id, teamName, color, initials) {
  await remote.entraLegaPubblica(id, teamName, color, initials);
  await switchLeague(id);
  return id;
}
export const leghePubbliche = () => remote.leghePubbliche();

// --- console amministrativa (014)
export const adminRiepilogo = () => remote.adminRiepilogo();
export const adminPersone = (cerca, limite) => remote.adminPersone(cerca, limite);
export const adminGiochiConteggi = () => remote.adminGiochiConteggi();
export const adminDaConfermare = () => remote.adminDaConfermare();
export const adminConfermaEmail = (id) => remote.adminConfermaEmail(id);
export const adminLeghe = (limite) => remote.adminLeghe(limite);
export const adminFutsalLeghe = (limite) => remote.adminFutsalLeghe(limite);
export const futsalPremi = () => remote.futsalPremi();
export const salvaPremioFutsal = (p) => remote.salvaPremioFutsal(p);
export const togliPremioFutsal = (classifica, posto) => remote.togliPremioFutsal(classifica, posto);
// --- moderazione (015)
export const adminSquadre = (cerca, limite) => remote.adminSquadre(cerca, limite);
export const adminFormazioni = (n) => remote.adminFormazioni(n);
export const adminConfermaFormazione = (leagueId, memberId, n, da) => remote.adminConfermaFormazione(leagueId, memberId, n, da);
/** Salva la formazione in preparazione: se ci si dimentica di confermarla, chi amministra puo' farlo (046). */
export function salvaBozza(n, managerId, lineup) {
  if (!base.league?.id) return Promise.resolve(false);
  return remote.salvaBozza(base.league.id, managerId, n, lineup).catch(() => false);
}
export const adminRinomina = (memberId, squadra, fantallenatore) => remote.adminRinomina(memberId, squadra, fantallenatore);
export async function adminSospendi(userId, on) {
  await remote.adminSospendi(userId, on);
  if (userId === user?.id) { prof = await remote.profile(user.id) || prof; notify(); }
}
/** Sospeso: l'app glielo dice e non lo lascia giocare (la 015 lo impedisce anche nel database). */
export const sospeso = () => !!prof?.sospeso;
export async function adminImpostaRuolo(userId, ruolo, on) {
  await remote.adminImpostaRuolo(userId, ruolo, on);
  // Se ho cambiato qualcosa a ME, il mio profilo in memoria e' vecchio.
  if (userId === user?.id) { prof = await remote.profile(user.id) || prof; notify(); }
}
/**
 * Il link per reimpostare la password, mandato all'indirizzo di chi ha
 * chiesto aiuto.
 *
 * E' tutto quello che si puo' fare, e va detto: leggere o scrivere la
 * password di un altro richiede la chiave di servizio di Supabase, che nel
 * frontend non deve stare — sarebbe come consegnare le chiavi del database a
 * ogni telefono. Il link arriva alla persona e se la reimposta lei, che e'
 * anche l'unico modo in cui resta sua.
 */
export const mandaResetPassword = (email) => remote.resetPassword(email, returnUrl());

/**
 * L'elenco delle pubbliche tenuto in memoria, per chi lo deve leggere senza
 * aspettare: la dashboard si disegna tutta insieme e non puo' fermarsi su una
 * richiesta di rete.
 *
 * Si chiede UNA volta per apertura dell'app. Chi chiama passa cosa fare
 * quando arriva, e nel frattempo legge null, che vuol dire "non lo so
 * ancora" e non "non ce n'e'": sono due cose diverse e un banner che lampeggia
 * a ogni ridisegno nasce dal confonderle.
 */
let cachePubbliche = null; let inVolo = false;
export const pubblicheInCache = () => cachePubbliche;
export function caricaPubbliche(poi) {
  if (cachePubbliche || inVolo || !user) return;
  inVolo = true;
  remote.leghePubbliche()
    .then((l) => { cachePubbliche = l || []; if (poi) poi(); })
    .catch(() => { cachePubbliche = []; })
    .finally(() => { inVolo = false; });
}
/**
 * La lega pubblica da mettere in vetrina a chi sta in una lega fra amici.
 *
 * Non solo quelle in cui non e' ancora dentro: se c'e' gia' iscritto, il
 * banner serve lo stesso — porta nella lega pubblica invece di invitarlo a
 * entrarci, e il campo `dentro` dice quale delle due cose. Prima le righe
 * `dentro` erano scartate, e chi come Alex era iscritto alla pubblica non
 * vedeva niente dalle sue leghe private.
 *
 * Null quando non c'e' niente da mostrare — compresa l'attesa della
 * risposta dal server.
 */
/** Una lega pubblica col lucchetto (114): la data da cui ci si iscrive, o null se si entra gia'. */
export function iscrizioniDal(l) {
  const d = l?.iscrizioni_dal ? new Date(l.iscrizioni_dal) : null;
  return d && !Number.isNaN(+d) && now() < d ? d : null;
}
export function pubblicaInVetrina() {
  if (legaPubblica() || !cachePubbliche) return null;
  // al completo si puo' solo guardarla, e non ha senso proporla; se ci sei
  // dentro il numero di posti non conta
  const buone = cachePubbliche.filter((l) => l.dentro || (l.membri < l.max_membri && !iscrizioniDal(l)));
  if (!buone.length) return null;
  const premio = (l) => (l.premi || []).slice().sort((a, b) => a.posto - b.posto)[0] || null;
  // Col premio davanti: e' quello che fa venire voglia di entrare. Poi la
  // propria, che e' quella che si vuole aprire; e fra due leghe senza premio
  // la piu' popolata, che e' quella che sta partendo.
  return buone.slice().sort((a, b) => (premio(b) ? 1 : 0) - (premio(a) ? 1 : 0)
    || (b.dentro ? 1 : 0) - (a.dentro ? 1 : 0) || b.membri - a.membri)[0];
}
export async function salvaPremi(pr) {
  const v = await remote.impostaPremi(base.league.id, pr);
  base.league.premi = v; notify();
  return v;
}

export async function abbandonaLega(id) {
  await remote.abbandonaLega(id);
  if (id === prefs.currentLeagueId) prefs.currentLeagueId = null;
  persistPrefs(); await loadAll(); notify();
}

/** Allenatore in seconda: invito con link, ingresso, revoca. */
export async function invitaVice() {
  const m = me(); if (!m) throw new Error('Non fai parte di questa lega');
  const code = await remote.rigeneraCodiceVice(m.id); await refresh(); return code;
}
export async function entraComeVice(code) { const id = await remote.entraComeVice(code); await switchLeague(id); }
export async function togliVice(memberId) { await remote.togliVice(memberId); await refresh(); }
/** Sono il secondo allenatore di questa squadra, non il titolare? */
export const sonoVice = () => { const u = currentUser(); const m = me(); return !!(u && m && m.viceUserId === u.id && m.userId !== u.id); };
export async function removeMember(memberId) { await remote.removeMember(memberId); await refresh(); }
export async function draftRosters() {
  const ids = base.managers.map((m) => m.id);
  const rosters = buildDraft(ids, base.players, mulberry32(hashStr(base.league.id)));
  const rows = []; for (const mid of ids) for (const r of rosters[mid]) rows.push({ memberId: mid, ...r });
  await remote.replaceRosters(base.league.id, rows);
  for (const m of base.managers) await remote.updateMember(m.id, { credits: DEFAULT_RULES.budget - rosters[m.id].reduce((s, r) => s + r.pricePaid, 0) });
  await refresh();
}
/** Chi ha gia' un giocatore, in tutta la lega: l'asta lo deve sapere prima di
 *  offrirlo, anche se poi l'indice unico sul database lo impedisce comunque. */
export function proprietari() {
  const m = new Map();
  for (const mg of base.managers) for (const r of base.rosters[mg.id] || []) m.set(r.playerId, { managerId: mg.id, pricePaid: r.pricePaid });
  return m;
}
/** Stato d'asta di una squadra: crediti, caselle per ruolo, offerta massima. */
export function statoAsta(managerId) {
  const rosa = rosterOf(managerId); const r = rules();
  const per = { P: 0, D: 0, C: 0, A: 0 }; for (const x of rosa) if (x.player) per[x.player.role]++;
  const crediti = managersById.get(managerId)?.credits ?? 0;
  const vuote = ['P', 'D', 'C', 'A'].reduce((n, k) => n + Math.max(0, r.roster[k] - per[k]), 0);
  return { rosa, crediti, per, serve: r.roster, vuote, presi: rosa.length, totale: 25,
    max: (role) => offertaMassima({ rosa, crediti, role, rules: r }) };
}
/** Le ragioni per cui questo acquisto non si puo' fare. Vuoto = si puo'. */
export function perchePuoiNo(managerId, playerId, prezzo) {
  const st = statoAsta(managerId); const p = playersById.get(playerId);
  const pr = proprietari().get(playerId);
  return validaAcquisto({ rosa: st.rosa, crediti: st.crediti, player: p, prezzo,
    // Nella lega pubblica un giocatore non e' di nessuno: sta nella rosa di
    // chi lo vuole. Senza questo, dal ventesimo iscritto non resterebbero
    // piu' portieri, e il vincolo nel database l'abbiamo tolto proprio per
    // questo (013). Le altre regole — caselle per ruolo, crediti, doppioni
    // nella PROPRIA rosa — valgono identiche.
    giaPreso: !legaPubblica() && !!pr && pr.managerId !== managerId,
    rules: rules() });
}
export async function addRosterPlayer(memberId, playerId, price) {
  // Le regole si applicano qui, non solo nella schermata: cosi' valgono anche
  // per chi chiama da altrove, e l'errore arriva prima di toccare il database.
  const err = perchePuoiNo(memberId, playerId, price);
  if (err.length) throw new Error(err.join(' · '));
  await remote.addRosterPlayer(base.league.id, memberId, playerId, price);
  await remote.updateMember(memberId, { credits: managersById.get(memberId).credits - price });
  await refresh();
}
export async function removeRosterPlayer(memberId, playerId) { const r = (base.rosters[memberId] || []).find((x) => x.playerId === playerId); await remote.removeRosterPlayer(base.league.id, playerId); if (r) await remote.updateMember(memberId, { credits: managersById.get(memberId).credits + r.pricePaid }); await refresh(); }
/**
 * Le partite che hanno il referto della FSGC e in lega non hanno ancora
 * niente.
 *
 * SI RAGIONA PER PARTITA, non per giornata. Prima si guardava la giornata
 * intera: "se in lega ha gia' qualcosa, non la tocco". Ma una giornata arriva
 * a pezzi — il venerdi' sera tre partite, il sabato pomeriggio altre tre — e
 * con la giornata gia' "sporca" delle prime tre, le altre non entravano piu'.
 * Sullo schermo: "FOLGORE 2 - 0 SM ACADEMY · Voti in arrivo" per sempre.
 *
 * La regola che serve e' piu' fine: una PARTITA che in lega ha gia' un evento
 * o una presenza non si tocca — puo' averceli messi il Giudice a mano, e
 * ricaricarla conterebbe i gol due volte — tutte le altre entrano.
 */
export function gareDaCaricare() {
  const conReferto = new Set([...base.events.map((e) => e.matchId), ...base.appearances.map((a) => a.matchId)]);
  const congelate = new Set(base.matchdays.filter((md) => matchdayStatus(md.number) === 'frozen').map((md) => md.number));
  return base.matches.filter((m) => conReferto.has(m.id)
    // Una giornata congelata e' chiusa per sempre (art. 9.2) e il database
    // rifiuta di scriverci: provarci a ogni apertura vorrebbe dire un errore
    // in faccia al Giudice ogni volta, per una cosa che non si puo' fare.
    && !congelate.has(m.matchday)
    && !(g.matchEvents[m.id] || []).length && !(g.appearanceOverrides[m.id] || []).length)
    .map((m) => m.id);
}
/*
 * UN REFERTO GIA' IN LEGA PUO' ESSERE ARRIVATO A META'. La FSGC lo completa
 * dopo il fischio (cambi, cartellini, giocatori nuovi nel listone), l'import
 * lo riscarica, ma in lega restava la prima versione: gareDaCaricare guarda
 * solo le partite vuote. Il 13/10 la Folgore della 5ª giocava in dieci nei
 * voti, con due titolari che il referto aveva e la lega no.
 *
 * Qui si trovano le partite, di giornate non congelate, in cui la lega ha
 * qualcosa di diverso dal referto. Non si aggiornano da sole: la differenza
 * puo' essere una correzione del Giudice, e quella non va cancellata senza
 * che lui lo decida.
 */
const firmaPresenze = (l) => l.map((a) => `${a.playerId}|${a.started ? 1 : 0}|${a.minutesPlayed}|${a.enteredAt ?? 0}`).sort().join(',');
const firmaEventi = (l) => l.map((e) => `${e.playerId}|${e.minute}|${e.type}`).sort().join(',');
export function refertiDaAggiornare() {
  const presenze = new Map(); for (const a of base.appearances) (presenze.get(a.matchId) || presenze.set(a.matchId, []).get(a.matchId)).push(a);
  const eventi = new Map(); for (const e of base.events) (eventi.get(e.matchId) || eventi.set(e.matchId, []).get(e.matchId)).push(e);
  const congelate = new Set(base.matchdays.filter((md) => matchdayStatus(md.number) === 'frozen').map((md) => md.number));
  return base.matches.filter((m) => (presenze.has(m.id) || eventi.has(m.id)) && !congelate.has(m.matchday)
    && (eventsOf(m.id).length || appearancesOf(m.id).length)
    && (firmaPresenze(presenze.get(m.id) || []) !== firmaPresenze(appearancesOf(m.id))
      || firmaEventi(eventi.get(m.id) || []) !== firmaEventi(eventsOf(m.id))))
    .map((m) => m.id);
}
/*
 * QUALI SI AGGIORNANO DA SOLE. Il 29/11 quattro partite della 10ª erano in
 * lega con i soli gol (caricate a partita in corso) e una col marcatore
 * sbagliato: il referto giusto c'era, ma aspettava il tasto del Giudice.
 *
 * Si aggiorna da sola una partita che il Giudice non ha toccato a mano
 * (referti_a_mano, 073: se non si legge, nessuna) e il cui referto nuovo
 * regge: tanti gol quanti il risultato, i ventidue titolari, e non meno
 * eventi o presenze di quelli in lega. Una pagina FSGC rotta (il 29/11 quella
 * di Murata-Cailungo della 9ª aveva perso i gol) non cancella niente.
 */
function refertoAffidabile(id) {
  const m = base.matches.find((x) => x.id === id);
  const ev = base.events.filter((e) => e.matchId === id);
  const ap = base.appearances.filter((a) => a.matchId === id);
  const gol = ev.filter((e) => e.type === 'goal' || e.type === 'own_goal').length;
  return !!m && m.realHomeGoals != null && m.realAwayGoals != null && gol === m.realHomeGoals + m.realAwayGoals
    && ap.filter((a) => a.started).length >= 22
    && ev.length >= eventsOf(id).length && ap.length >= appearancesOf(id).length;
}
export function refertiDaAggiornareDaSoli() {
  if (!Array.isArray(g.aMano)) return [];
  const aMano = new Set(g.aMano);
  return refertiDaAggiornare().filter((id) => !aMano.has(id) && refertoAffidabile(id));
}
/** Segna la partita come corretta a mano, perche' l'aggiornamento automatico non la tocchi.
 *  Senza la tabella (073 non applicata) non c'e' niente da segnare: niente si aggiorna da solo. */
async function segnaAMano(matchId) {
  if (!Array.isArray(g.aMano)) return;
  if (!g.aMano.includes(matchId)) g.aMano = [...g.aMano, matchId];
  await remote.segnaAMano(matchId);
}
/** Riscrive in lega le partite cambiate col referto della FSGC. Le modifiche a mano su quelle partite si perdono. */
export async function aggiornaReferti() {
  const gare = refertiDaAggiornare();
  if (!gare.length) return { gare: [], giornate: [], presenze: 0, eventi: 0 };
  const esito = await remote.aggiornaReferti(base, user.id, gare);
  // riscritte col referto: le correzioni a mano non ci sono piu', e da qui
  // la partita torna ad aggiornarsi da sola
  if (Array.isArray(g.aMano)) await remote.togliAMano(gare);
  await refresh();
  return esito;
}
/** Le giornate toccate da un elenco di partite: serve solo a scriverlo in italiano. */
export const giornateDi = (gare) => [...new Set(gare.map((id) => +((id.match(/^md(\d+)/) || [])[1])))].filter(Boolean).sort((a, b) => a - b);
/** Porta in lega i referti che mancano. Ripetibile: a giornate gia' dentro non fa niente. */
export async function caricaRefertiMancanti() {
  const gare = gareDaCaricare();
  if (!gare.length) return { gare: [], giornate: [], presenze: 0, eventi: 0 };
  const esito = await remote.caricaReferti(base, user.id, gare);
  await refresh();
  return esito;
}
/** L'avviso da mostrare una volta, quando il caricamento e' avvenuto da solo. */
export function prendiAvvisoReferti() { const a = avvisoReferti; avvisoReferti = null; return a; }
/** Quante partite in lega hanno meno del referto FSGC, da dire una volta al Giudice. */
export function prendiAvvisoCambiati() { const n = avvisoCambiati; avvisoCambiati = 0; return n; }
function hashStr(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

export const store = {
  get: () => ({ theme: prefs.theme, installedDismissed: prefs.installedDismissed, onboarded: prefs.onboarded,
    avvisi: prefs.avvisi, sfondoFoto: prefs.sfondoFoto !== false, avvisatoPer: prefs.avvisatoPer || 0, guidaVista: !!prefs.guidaVista,
    pushChiesto: prefs.pushChiesto || null, bannerCalciatori: !!prefs.bannerCalciatori, bannerPersonaggio: !!prefs.bannerPersonaggio }),
  set: (patch) => { Object.assign(prefs, patch); persistPrefs(); notify(); },
};
export function resetAll() { localStorage.removeItem(PREFS_KEY); }
export const rules = () => base.league.rules;
export const now = () => new Date();

// ---------------------------------------------------------------- giornate
export function matchday(n) { return base.matchdays.find((m) => m.number === n); }
/**
 * Il risultato di una partita di campionato e' della FSGC, non nostro.
 *
 * Le sovrascritture (match_overrides) servono per lo STATO — rinviata,
 * sospesa, a tavolino (art. 10) — che il sito della federazione non dice e
 * che cambia come si calcolano i voti. I gol no: quelli arrivano dall'import
 * e l'import li rilegge a ogni giro, quindi una correzione a mano durerebbe
 * fino al giro dopo e poi tornerebbe indietro da sola.
 *
 * Qui i gol della sovrascrittura si BUTTANO. Non e' solo pulizia: sul
 * database di Alex ce n'era una con i gol ospiti nulli, e la giornata
 * mostrava "3 - null". Ignorandoli, righe come quella smettono di fare danno
 * senza che nessuno debba andare a cancellarle.
 */
const senzaGol = (o) => { if (!o) return null; const { homeGoals: _h, awayGoals: _a, ...resto } = o; return resto; };
const conFSGC = (m) => ({ ...m, ...(senzaGol(g.matchOverrides[m.id]) || {}), homeGoals: m.realHomeGoals, awayGoals: m.realAwayGoals });
export function matchesOf(n) { return base.matches.filter((m) => m.matchday === n).map(conFSGC); }

/**
 * LA CLASSIFICA DEL CAMPIONATO VERO, anche a giornata in corso (Alex, 10/10).
 *
 * Dai risultati FSGC: 3 punti la vittoria, 1 il pareggio. Contano le gare
 * con un risultato — giocate, o assegnate a tavolino se il risultato c'e' —
 * comprese quelle della giornata che si sta ancora giocando: e' la classifica
 * «di adesso», e la schermata dice quante gare di quella giornata mancano.
 * Rinviate e sospese senza risultato non contano finche' non ce l'hanno.
 *
 * A parita' di punti: differenza reti, poi gol fatti, poi nome. Il
 * regolamento FSGC per gli spareggi veri (scontri diretti) vale a fine
 * stagione; durante si ordina come fanno tutti i siti di risultati.
 */
export function classificaCampionato() {
  return memo('campionato', () => {
    const righe = new Map(base.clubs.map((c) => [c.id, { club: c, g: 0, v: 0, n: 0, p: 0, gf: 0, gs: 0, pt: 0, forma: [] }]));
    const gare = base.matches.map(conFSGC)
      .filter((m) => m.homeGoals != null && m.awayGoals != null && ['played', 'awarded'].includes(m.status))
      .sort((a, b) => new Date(a.kickoffAt) - new Date(b.kickoffAt));
    for (const m of gare) {
      const h = righe.get(m.homeClubId), a = righe.get(m.awayClubId); if (!h || !a) continue;
      const segna = (r, fatti, subiti) => {
        r.g++; r.gf += fatti; r.gs += subiti;
        const esito = fatti > subiti ? 'V' : fatti === subiti ? 'N' : 'P';
        if (esito === 'V') { r.v++; r.pt += 3; } else if (esito === 'N') { r.n++; r.pt += 1; } else r.p++;
        r.forma.push(esito);
      };
      segna(h, m.homeGoals, m.awayGoals); segna(a, m.awayGoals, m.homeGoals);
    }
    const tab = [...righe.values()].map((r) => ({ ...r, dr: r.gf - r.gs, forma: r.forma.slice(-5) }))
      .sort((x, y) => y.pt - x.pt || y.dr - x.dr || y.gf - x.gf || x.club.name.localeCompare(y.club.name));
    let pos = 0, prec = null;
    tab.forEach((r, i) => { if (!prec || r.pt !== prec.pt || r.dr !== prec.dr || r.gf !== prec.gf) pos = i + 1; r.pos = pos; prec = r; });
    // La giornata in corso: l'ultima con un risultato, se ha ancora gare da
    // giocare. Non giornataInGioco(), che guarda la lega (una lega nata dopo
    // non ha giornate in gioco), mentre il campionato e' lo stesso per tutti.
    const ultima = Math.max(0, ...gare.map((m) => m.matchday));
    const diUltima = ultima ? matchesOf(ultima) : [];
    const daGiocare = diUltima.filter((m) => m.status === 'scheduled').length;
    const inCorso = daGiocare ? { giornata: ultima, fatte: diUltima.length - daGiocare, totali: diUltima.length } : null;
    return { righe: tab, inCorso, ultima, gare: gare.length };
  });
}
export function match(id) { const m = base.matches.find((x) => x.id === id); return m ? conFSGC(m) : null; }
export function eventsOf(matchId) { return g.matchEvents[matchId] || []; }
export function appearancesOf(matchId) { return g.appearanceOverrides[matchId] || []; }

// ---------------------------------------------------------------- diretta (083)
/**
 * LA DIRETTA DI UNA PARTITA (Alex, 01/12): punteggio, titolari ed eventi che
 * la FSGC scrive mentre si gioca (src/live.js). Vale solo finche' la partita
 * non ha il suo referto in lega e la giornata non e' congelata: da li' in
 * poi conta solo il referto. Nessuna scrittura: e' tutta da vedere.
 */
let diretta = new Map();
export function liveDi(m) {
  if (!m) return null;
  const d = diretta.get(chiaveLive(m.matchday, m.homeClubId, m.awayClubId));
  if (!d || g.matchdayStatus[m.matchday] === 'frozen') return null;
  if ((g.matchEvents[m.id] || []).length || (g.appearanceOverrides[m.id] || []).length) return null;
  return d;
}
/** Presenze ed eventi della diretta di m (memo: si rifanno solo quando arriva una diretta nuova). */
function presenzeDiretta(m) {
  return memo(`live:${m.id}`, () => presenzeLive(liveDi(m), m));
}
/** Gli eventi da mostrare: quelli del referto, o quelli della diretta finche' il referto non c'e'. */
export function eventiDi(matchId) {
  const veri = eventsOf(matchId); if (veri.length) return veri;
  const m = match(matchId); return m && liveDi(m) ? presenzeDiretta(m).events : [];
}
/** Quante partite della giornata n si stanno guardando in diretta adesso. */
export function inDiretta(n) { return matchesOf(n).filter((m) => liveDi(m)).length; }
/**
 * La diretta si ricarica da sola mentre si gioca: ogni 30 secondi, a pagina
 * visibile, da 10 minuti prima del calcio d'inizio a 3 ore e mezza dopo
 * (come il turno dei gol). Fuori da quelle ore non chiede niente.
 */
let timerLive = null;
const LIVE_OGNI = 30 * 1000;
function siGioca(ora = Date.now()) {
  return base.matches.some((m) => { const k = Date.parse(m.kickoffAt); return Number.isFinite(k) && ora >= k - 10 * 60000 && ora <= k + 210 * 60000; });
}
function programmaLive() {
  clearTimeout(timerLive);
  if (typeof document === 'undefined' || !user) return;
  timerLive = setTimeout(async () => {
    if (!document.hidden && siGioca()) {
      // null: la rete non ha risposto, si tiene quella di prima
      const righe = await remote.caricaLive().catch(() => null);
      if (righe) {
        const nuova = mappaLive(righe);
        if (JSON.stringify([...nuova]) !== JSON.stringify([...diretta])) { diretta = nuova; notify(); }
      }
    }
    programmaLive();
  }, LIVE_OGNI);
}

const ultimaGiornata = () => base.matchdays.at(-1)?.number ?? 30;

/**
 * La prima giornata che si chiude nel futuro: quella su cui si puo' ancora
 * agire. Viene dal CALENDARIO e da nient'altro, e per questo non si pianta.
 *
 * Campionato finito, nessun lock nel futuro: si resta sull'ultima giornata
 * del calendario (la 30ª a San Marino), e le schermate diranno onestamente
 * che e' chiusa. Non un 30 fisso: Malta ha solo le giornate gia' pubblicate
 * dalla MFA, e passata l'ultima l'app restava ferma sul caricamento (04/12).
 */
export function giornataAperta() {
  return memo('aperta', () => {
    for (const md of base.matchdays) if (now() < new Date(md.lockAt)) return md.number;
    return ultimaGiornata();
  });
}
/**
 * LA PRIMA GIORNATA DI QUESTA LEGA.
 *
 * Una lega nata il 16 settembre non ha una prima, una seconda e una terza
 * giornata: quelle sono successe prima che esistesse. La dashboard di Alex
 * chiedeva di calcolare la terza — "mancano gli eventi di 8 partite su 8" —
 * per una giornata che la sua lega non ha mai giocato.
 *
 * E' la prima giornata che era ancora APERTA quando la lega e' stata creata:
 * se il lock era gia' passato, quella giornata non si poteva piu' schierare,
 * quindi non e' sua. Si ricava dalla data di creazione e non da una colonna
 * in piu': cosi' vale anche per le leghe che esistono gia', senza chiedere a
 * nessuno di caricare niente.
 *
 * Senza data di creazione (lega non caricata, prove) si parte dalla prima.
 */
export function primaGiornata() {
  return memo('prima', () => Math.max(primaDallaNascita(), base.league.dallaGiornata || 1));
}
// Una lega pubblica puo' anche dire da sola da dove parte (114: la lega del
// ritorno, dalla 16ª): allora vale la piu' tarda delle due.
function primaDallaNascita() {
  const nata = base.league.createdAt ? new Date(base.league.createdAt) : null;
  if (!nata || Number.isNaN(+nata)) return 1;
  for (const md of base.matchdays) if (nata < new Date(md.lockAt)) return md.number;
  return ultimaGiornata();
}

/**
 * La giornata in cui siamo: l'ultima cominciata.
 *
 * Prima era "l'ultima che ha dati inseriti", e si piantava. Il 17 settembre,
 * con tre giornate di campionato giocate e nessun voto ancora caricato in
 * lega, l'app era ferma alla prima: la dashboard annunciava "Giornata 1" e il
 * pre-match diceva "si chiude ven 28/8", una data di tre settimane prima.
 *
 * Il guasto era la definizione, non il calcolo: quale giornata si sta giocando
 * lo dice il calendario, non chi ha avuto tempo di inserire i referti. Adesso
 * e' la piu' avanti fra le due — l'ultima col lock passato e l'ultima con dei
 * dati — cosi' un inserimento in ritardo non la fa mai tornare indietro.
 *
 * Non produce risultati dal nulla: fixtureResult() guarda hasData() giornata
 * per giornata, quindi una giornata cominciata e senza referto resta "da
 * giocare" e fuori dalla classifica.
 */
export function currentMatchday() {
  return memo('current', () => {
    let n = 0;
    for (const id in g.matchOverrides) { const k = +((id.match(/^md(\d+)/) || [])[1]); if (k > n) n = k; }
    for (const k in g.matchdayStatus) if (+k > n) n = +k;
    return Math.max(1, n, giornataAperta() - 1);
  });
}
export const hasData = (n) => !!g.matchdayStatus[n]
  || matchesOf(n).some((m) => g.matchOverrides[m.id] || (g.matchEvents[m.id] || []).length || liveDi(m));
/**
 * La prossima da giocare. E' la prima ancora aperta: passato il lock non c'e'
 * piu' niente da fare su quella giornata, che i suoi voti siano arrivati o no.
 */
export function nextMatchday() { return giornataAperta(); }
/** La giornata per cui si fa ancora in tempo a consegnare. */
/**
 * La giornata che si sta giocando adesso, se ce n'e' una.
 *
 * "Si gioca ancora" vuol dire: il lock e' passato e almeno una partita non ha
 * ancora un esito. Non basta "non giocata": una gara rinviata, sospesa o
 * assegnata a tavolino un esito ce l'ha, e se bastasse quella una rinviata a
 * data da destinarsi terrebbe in ostaggio la giornata per sempre.
 *
 * Le giornate prima della nascita della lega non sono sue e non contano: una
 * lega creata di sabato non deve aspettare la fine di una giornata che non ha
 * giocato.
 */
export function giornataInGioco() {
  const n = giornataAperta() - 1;
  if (n < 1 || n < primaGiornata()) return null;
  const md = matchday(n); if (!md) return null;
  if (now() < new Date(md.lockAt)) return null;
  return matchesOf(n).some((m) => m.status === 'scheduled') ? n : null;
}

// Quando manca meno di cosi' al lock, la formazione si apre comunque.
const ORE_VALVOLA = 48;

/**
 * Perche' la formazione della prossima giornata non si puo' ancora consegnare.
 *
 * Una giornata per volta: finche' si gioca quella in corso non si schiera per
 * la prossima. Sullo schermo si leggeva "Giornata corrente · 5ª · INSERISCI
 * FORMAZIONE" mentre la 4ª aveva ancora cinque partite da giocare, e le due
 * cose insieme non stanno in piedi.
 *
 * LA VALVOLA. Se il lock della prossima si avvicina — meno di due giorni — si
 * apre lo stesso, anche se la giornata in corso non e' finita. Senza, una
 * partita mai giocata o mai importata bloccherebbe la consegna fino al lock, e
 * chi non consegna perde 0-3 a tavolino (art. 8.4): il danno di aprire presto
 * e' un fastidio, quello di non aprire e' una giornata persa da tutti.
 *
 * Torna null quando non c'e' niente che blocca.
 */
export function schieramentoBloccato() {
  const inGioco = giornataInGioco();
  if (inGioco === null) return null;
  const n = giornataAperta(); const md = matchday(n); if (!md) return null;
  if (new Date(md.lockAt) - now() <= ORE_VALVOLA * 3600000) return null;
  const gare = matchesOf(inGioco);
  return { giornata: n, inGioco, mancanti: gare.filter((m) => m.status === 'scheduled').length, partite: gare.length };
}
export function giornataDaSchierare() { return giornataAperta(); }
/** 'frozen' | 'provisional' | 'live' | 'open' | 'scheduled' */
/** Il calendario dei lock come lo vede l'app: e' quello che vale. */
export const calendarioLock = () => base.matchdays.map((md) => ({ matchday: md.number, lock_at: new Date(md.lockAt).toISOString() }));
/** Le giornate su cui il server applica una data diversa dalla nostra. */
export function lockDisallineati() {
  const srv = g.lockServer || {};
  return calendarioLock().filter((r) => {
    const v = srv[r.matchday];
    return !v || Math.abs(+new Date(v) - +new Date(r.lock_at)) > 60000;
  });
}
/** Quante giornate il server non ha ancora, o ha sbagliate. */
export const lockDaSistemare = () => lockDisallineati().length;

/**
 * Allinea il server al calendario dell'app. Il lock decide due cose che
 * contano — se puoi ancora schierare e se puoi vedere le formazioni altrui — e
 * finche' le due date differivano il server ne applicava una sbagliata di otto
 * giorni. Qui la fonte e' una sola: questa.
 */
let lockGiaSincronizzati = false; let lockInCorso = false;
let sponsor = [];
/*
 * MODALITA' PRUDENTE (032). Un interruttore in console admin per mettersi in
 * regola in un minuto se la FSGC o i calciatori chiedessero di togliere
 * qualcosa: niente video dentro l'app, niente sponsor, e l'import dal sito
 * FSGC si ferma (lo legge scripts/importa-fsgc.py). Leghe e punti restano.
 */
let interruttori = {};
let finestre = [];
/**
 * IL MERCATO DI RIPARAZIONE (039). Nella pausa invernale, per qualche giorno,
 * nella lega pubblica tutti tolgono e comprano di nuovo. Le date le scrive il
 * proprietario nel database, quando la FSGC le fa sapere. Torna la finestra
 * aperta adesso, o null.
 */
export function finestraRiparazione() {
  const t = now();
  const f = finestre.find((x) => new Date(x.inizio) <= t && t <= new Date(x.fine));
  return f ? { nome: f.nome || 'Mercato di riparazione', fine: new Date(f.fine) } : null;
}
/** La prossima finestra di riparazione che si apre dopo `t`: { inizio, fine }, o null. */
export function prossimaRiparazione(t = now()) {
  const f = finestre.filter((x) => new Date(x.inizio) > t).sort((a, b) => new Date(a.inizio) - new Date(b.inizio))[0];
  return f ? { inizio: new Date(f.inizio), fine: new Date(f.fine) } : null;
}
export const prudente = () => !!interruttori.prudente;
/*
 * I NOMI DEI GIOCATORI, SE SERVE (041). Due strumenti pronti e spenti, per
 * il caso in cui la FSGC o un calciatore chieda di non mostrare i nomi:
 * - nomi_brevi (interruttore): tutti diventano iniziali, «G.V.»;
 * - giocatori_esclusi: chi ha chiesto di non comparire diventa «Giocatore N».
 * Si cambiano gli oggetti dei giocatori una volta sola, qui: ogni schermata
 * legge nome e cognome da li', e formazioni e punti usano solo gli id. Il
 * nome vero resta da parte (_vero) per poter tornare indietro e per la
 * console, che deve sapere chi ha escluso.
 */
let esclusi = [];
let aderenti = new Set();   // chi ha il bollino «Ha aderito» (044)
// Un'adesione verificata non cambia giocatore (sigillo): se era su un doppione
// (Caverzan, sangiovanni_26 → sangiovanni_9, 20/12) vale per il giocatore vero.
const doppioni = new Map(base.players.filter((p) => p.doppioneDi).map((p) => [p.id, p.doppioneDi]));
const sulVero = (id) => doppioni.get(id) || id;
export const nomiBrevi = () => !!interruttori.nomi_brevi;
export const giocatoriEsclusi = () => esclusi.slice();
export const nomeVero = (p) => (p && (p._vero || p)) || null;
/** Ha chiesto di non comparire (041): non sta nella lista del modulo del personaggio. */
export const escluso = (id) => esclusi.includes(id);
function applicaNomi() {
  const fuori = new Set(esclusi);
  const ordineEsclusi = [...fuori].sort();
  const usate = new Map();
  for (const p of base.players) {
    if (!p._vero) p._vero = { firstName: p.firstName, lastName: p.lastName, name: p.name };
    Object.assign(p, p._vero);
    if (fuori.has(p.id)) {
      const n = `Giocatore ${ordineEsclusi.indexOf(p.id) + 1}`;
      Object.assign(p, { firstName: '', lastName: n, name: n });
    } else if (nomiBrevi()) {
      const iniz = (t) => (t || '').split(/[\s'-]+/).filter(Boolean).map((w) => w[0].toUpperCase()).join('');
      let sigla = `${iniz(p._vero.firstName)}.${iniz(p._vero.lastName)}.`;
      // due con le stesse iniziali nella stessa squadra: si numerano
      const k = `${p.clubId}:${sigla}`; const gia = usate.get(k) || 0; usate.set(k, gia + 1);
      if (gia) sigla += ` ${gia + 1}`;
      Object.assign(p, { firstName: '', lastName: sigla, name: sigla });
    }
  }
}
export async function impostaNomiBrevi(acceso) {
  await remote.impostaInterruttore('nomi_brevi', acceso, user.id);
  interruttori = { ...interruttori, nomi_brevi: acceso }; applicaNomi(); notify();
}
export async function escludiGiocatore(playerId, nota) {
  await remote.escludiGiocatore(playerId, nota);
  if (!esclusi.includes(playerId)) esclusi = [...esclusi, playerId];
  applicaNomi(); notify();
}
export async function riammettiGiocatore(playerId) {
  await remote.riammettiGiocatore(playerId);
  esclusi = esclusi.filter((x) => x !== playerId); applicaNomi(); notify();
}
/*
 * LE SQUALIFICHE (042). Chi e' espulso in una giornata salta la successiva:
 * lo si calcola dagli eventi, senza che nessuno lo scriva. Il resto (piu'
 * giornate, somma di gialli) lo scrive il Giudice Dati, e una sua riga vince
 * sempre sul calcolo: squalificato=false toglie il bollino a un'espulsione
 * annullata dalla FSGC.
 */
let squalifiche = [];
const ESPULSIONI = new Set(['second_yellow', 'red_direct']);
// l'import dal sito FSGC il doppio giallo lo scrive come due 'yellow': conta
// come espulsione anche quello
const espulsoNella = (evs, playerId) => evs.some((e) => e.playerId === playerId && ESPULSIONI.has(e.type))
  || evs.filter((e) => e.playerId === playerId && e.type === 'yellow').length >= 2;
function espulsoIn(playerId, n) {
  for (const m of matchesOf(n)) if (espulsoNella(eventsOf(m.id), playerId)) return true;
  return false;
}
/** null se puo' giocare, altrimenti { motivo, manuale }. */
export function squalifica(playerId, n = giornataDaSchierare()) {
  if (!playerId || !n) return null;
  const scritta = squalifiche.find((q) => q.playerId === playerId && q.matchday === n);
  if (scritta) return scritta.squalificato ? { motivo: scritta.nota || 'squalificato dal giudice sportivo', manuale: true } : null;
  return n > 1 && espulsoIn(playerId, n - 1) ? { motivo: `espulso alla ${n - 1}ª giornata`, manuale: false } : null;
}
/** Tutti gli squalificati di una giornata, per il Giudice Dati. */
export function squalificatiDi(n) {
  const ids = new Set(squalifiche.filter((q) => q.matchday === n).map((q) => q.playerId));
  if (n > 1) for (const m of matchesOf(n - 1)) { const evs = eventsOf(m.id); for (const e of evs) if (espulsoNella(evs, e.playerId)) ids.add(e.playerId); }
  return [...ids].map((id) => ({ playerId: id, ...(squalifica(id, n) || { annullata: true }), scritta: squalifiche.some((q) => q.playerId === id && q.matchday === n) }));
}
export async function scriviSqualifica(playerId, n, squalificato, nota = '') {
  await remote.scriviSqualifica(playerId, n, squalificato, nota, user.id);
  squalifiche = [...squalifiche.filter((q) => !(q.playerId === playerId && q.matchday === n)), { playerId, matchday: n, squalificato, nota }];
  notify();
}
export async function togliSqualifica(playerId, n) {
  await remote.togliSqualifica(playerId, n);
  squalifiche = squalifiche.filter((q) => !(q.playerId === playerId && q.matchday === n)); notify();
}
/*
 * GLI INDISPONIBILI (091): infortunati e fuori. Nessuno li pubblica (il
 * referto dice chi ha giocato, mai perche' e' uscito): li segna chi
 * amministra, o il calciatore stesso col codice del personaggio (#/fuori).
 */
let indisponibili = [];
/** null se c'e', altrimenti { motivo, nota, fonte }. */
export function indisponibile(playerId, n = giornataDaSchierare()) {
  if (!playerId || !n) return null;
  const r = indisponibili.find((q) => q.playerId === playerId && q.matchday === n);
  return r ? { motivo: r.motivo, nota: r.nota, fonte: r.fonte } : null;
}
/**
 * Chi non gioca la giornata, per il bollino: prima la squalifica, poi
 * l'indisponibilita'. { tipo: 'sq'|'inf'|'out', etichetta, sigla, motivo } o null.
 */
export function fuori(playerId, n = giornataDaSchierare()) {
  const via = playersById.get(playerId);
  if (via?.isActive === false) return { tipo: 'out', etichetta: 'PARTITO', sigla: 'OUT', motivo: via.verso ? t('Ha lasciato il campionato: ora è al {club}', { club: via.verso }) : t('Ha lasciato il campionato') };
  const sq = squalifica(playerId, n);
  if (sq) return { tipo: 'sq', etichetta: 'SQUALIFICATO', sigla: 'SQ', motivo: sq.motivo };
  const ind = indisponibile(playerId, n);
  if (!ind) return null;
  return ind.motivo === 'infortunato'
    ? { tipo: 'inf', etichetta: 'INFORTUNATO', sigla: 'INF', motivo: ind.nota || 'infortunato' }
    : { tipo: 'out', etichetta: 'INDISPONIBILE', sigla: 'OUT', motivo: ind.nota || 'indisponibile' };
}
/** Gli indisponibili di una giornata, per il pannello. */
export const indisponibiliDi = (n) => indisponibili.filter((q) => q.matchday === n);
export async function scriviIndisponibile(playerId, n, motivo = 'infortunato', nota = '') {
  await remote.scriviIndisponibile(playerId, n, motivo, nota, user.id);
  indisponibili = [...indisponibili.filter((q) => !(q.playerId === playerId && q.matchday === n)), { playerId, matchday: n, motivo, nota, fonte: 'admin' }];
  notify();
}
export async function togliIndisponibile(playerId, n) {
  await remote.togliIndisponibile(playerId, n);
  indisponibili = indisponibili.filter((q) => !(q.playerId === playerId && q.matchday === n)); notify();
}
export async function segnalaAssenza(codice, dal, giornate, motivo) {
  const r = await remote.segnalaAssenza(codice, dal, giornate, motivo);
  // il bollino si vede subito anche a chi l'ha appena mandata
  if (r?.ok) { indisponibili = await remote.caricaIndisponibili().catch(() => indisponibili); notify(); }
  return r;
}
/*
 * IL CONSENSO DEI CALCIATORI (041, 044). La richiesta la scrive chiunque da
 * #/giocatori; vale solo quando chi amministra l'ha verificata (DM dal suo
 * Instagram o conferma della societa') e l'ha legata a un giocatore del
 * listone. Da li': un si' da' il bollino «Ha aderito», un no lo esclude.
 */
export const haAderito = (playerId) => aderenti.has(playerId);
export const VERSIONE_CONSENSO = 'v1 · 17/10/2026';
export const inviaAdesione = (dati) => remote.inviaAdesione({ ...dati, versione: VERSIONE_CONSENSO });
/** Il testo del modulo #/personaggio: il personaggio e' immagine, la v1 no. p1 (082), p2 con lo staff (102). */
export const VERSIONE_PERSONAGGIO = 'p4 · 17/12/2026';
export const inviaPersonaggio = (dati) => remote.inviaPersonaggio({ ...dati, versione: VERSIONE_PERSONAGGIO });
export const nuovoCodice = () => remote.nuovoCodice();
// il personaggio nel profilo (084): solo con l'accesso fatto
export const mieiPersonaggi = async () => (remote.isConfigured() && currentUser() ? remote.mieiPersonaggi() : null);
export const collegaPersonaggio = (codice) => remote.collegaPersonaggio(codice);
export const ritiraPersonaggio = (id) => remote.ritiraPersonaggio(id);
export const caricaAdesioni = () => remote.caricaAdesioni();
export const segnaAdesioneLetta = (id) => remote.segnaAdesioneLetta(id);
export async function verificaAdesione(a, come, playerId, file) {
  await remote.verificaAdesione(a, come, playerId, file);
  if (a.scelta === 'escludimi') {
    if (!esclusi.includes(playerId)) await escludiGiocatore(playerId, `richiesta #${a.id}`);
    aderenti.delete(playerId);
  } else {
    aderenti.add(playerId);
    // chi aveva chiesto di non comparire e ora ci sta torna col suo nome
    if (esclusi.includes(playerId)) await riammettiGiocatore(playerId);
  }
  notify();
}
export const respingiAdesione = (id) => remote.respingiAdesione(id);
/** Ritiro del consenso: il bollino sparisce e il nome torna «Giocatore». */
export async function ritiraAdesione(a) {
  await remote.ritiraAdesione(a.id);
  if (a.player_id) {
    aderenti.delete(a.player_id);
    aderenti.delete(sulVero(a.player_id));
    // chi ritira il personaggio (082) torna all'avatar di sempre, non diventa «Giocatore»
    if (a.scelta === 'aderisco' && !/^Personaggio/.test(a.nota || '') && !esclusi.includes(a.player_id)) await escludiGiocatore(a.player_id, `ritiro #${a.id}`);
  }
  notify();
}
export const caricaRegistro = () => remote.caricaRegistro();
/*
 * I conteggi del banner (045): ogni telefono conta una volta sola per tipo,
 * e se lo ricorda qui. Cosi' «visto» vuol dire telefoni, non aperture.
 * Se lo ricorda solo quando il server ha contato: su un database senza la
 * 045, o con la rete giu', il telefono conta alla prossima apertura.
 */
const bannerInCorso = new Set();
export function contaBannerUnaVolta(evento) {
  const k = `ft.banner.${evento}`;
  try { if (localStorage.getItem(k) || bannerInCorso.has(k)) return; } catch { return; }
  bannerInCorso.add(k);
  remote.contaBanner(evento).then((contato) => {
    bannerInCorso.delete(k);
    if (contato) try { localStorage.setItem(k, '1'); } catch { /* conta di nuovo, pazienza */ }
  });
}
export const caricaConteggiBanner = () => remote.caricaConteggiBanner();
/*
 * Chi apre l'app (051, Alex 04/11: capire se la gente torna). Un giorno per
 * persona: il telefono si ricorda di averlo gia' detto oggi e chiama il
 * server al massimo una volta al giorno. Se lo ricorda solo quando il server
 * l'ha segnato: senza la 051, o con la rete giu', riprova alla prossima
 * apertura. Il giorno e' quello italiano, come nel database.
 */
let accessoInCorso = false;
const giornoItalia = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
export function segnaAccesso() {
  segnaProvenienza();
  if (!user || accessoInCorso) return;
  const k = `ft.accesso.${user.id}`; const oggi = giornoItalia();
  try { if (localStorage.getItem(k) === oggi) return; } catch { /* senza memoria si chiede lo stesso: il server tiene una riga al giorno */ }
  accessoInCorso = true;
  remote.segnaAccesso().then((ok) => {
    accessoInCorso = false;
    if (ok) try { localStorage.setItem(k, oggi); } catch { /* domani lo richiede, pazienza */ }
  });
}
// Un'app lasciata aperta e ripresa il giorno dopo e' un'apertura nuova.
// Al ritorno in primo piano: una PWA sospesa riparte com'era, coi risultati
// di quando la si era lasciata e il timer del lock fermo (iOS lo congela).
// Si ricarica, al massimo una volta ogni due minuti, e si riprogramma il lock.
let tornataAlle = Date.now();
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  segnaAccesso();
  if (Date.now() - tornataAlle < 120000) return;
  tornataAlle = Date.now();
  // un attimo dopo, non nell'istante del risveglio: la rete e il rinnovo
  // del token arrivano insieme alla pagina, non prima
  if (ready) setTimeout(() => { if (!document.hidden) { programmaAlLock(); refresh(); } }, 800);
});
/**
 * Da dove si usa il gioco (077, Alex 30/11): app dell'App Store, app Android
 * o sito. Il telefono lo dice una volta per persona e per posto; vale anche
 * per chi era iscritto da prima.
 */
let provenienzaInCorso = false;
/**
 * Arrivi dai link dei siti amici (095, Alex 06/12): Titan Pulse porta qui con
 * ?utm_source=titanpulse&utm_content=home|articolo|calcio|futsal. Si conta
 * anche chi non e' iscritto, una volta per apertura (solo il totale, non chi);
 * poi i parametri spariscono dall'indirizzo, cosi' non finiscono nei link
 * condivisi da chi e' arrivato cosi'.
 */
function segnaArrivo() {
  let q; try { q = new URLSearchParams(location.search); } catch { return; }
  const fonte = (q.get('utm_source') || '').toLowerCase();
  if (!/^[a-z0-9-]{2,30}$/.test(fonte)) return;
  let gia = false;
  try { gia = sessionStorage.getItem('ft.arrivo') === fonte; sessionStorage.setItem('ft.arrivo', fonte); } catch { /* senza memoria si conta lo stesso */ }
  if (!gia) remote.segnaArrivo(fonte, (q.get('utm_content') || '').toLowerCase());
  try {
    for (const k of [...q.keys()]) if (k.startsWith('utm_')) q.delete(k);
    const resto = q.toString();
    history.replaceState(history.state, '', location.pathname + (resto ? `?${resto}` : '') + location.hash);
  } catch { /* l'indirizzo resta com'e' */ }
}
function segnaProvenienza() {
  if (!user || provenienzaInCorso) return;
  const dove = origine(); const k = `ft.origine.${user.id}`;
  try { if (localStorage.getItem(k) === dove) return; } catch { /* senza memoria si dice lo stesso: il server tiene la prima volta */ }
  provenienzaInCorso = true;
  remote.segnaProvenienza(dove).then((ok) => {
    // se non riesce (senza la 077, rete giu') riprova alla prossima apertura, non a ogni ritorno
    if (!ok) return;
    provenienzaInCorso = false;
    try { localStorage.setItem(k, dove); } catch { /* lo ridice la prossima volta */ }
  });
}
export const adminProvenienza = () => remote.adminProvenienza();
export const adminArrivi = () => remote.adminArrivi();
export const adminNatale = () => remote.adminNatale();
export const adminNataleCoppie = () => remote.adminNataleCoppie(3);
export const adminAccessi = (giorni) => remote.adminAccessi(giorni);
export const adminAttivita = (giorni) => remote.adminAttivita(giorni);
export const adminTitanDeck = () => remote.adminTitanDeck();
/**
 * Le sezioni aperte (076, Alex 30/11: sapere cosa fanno le persone). Come
 * gli sponsor: il server conta solo un totale per sezione e per giorno, senza
 * chi. Il telefono dice ogni sezione una volta al giorno (cosi' il numero e'
 * «quanti telefoni l'hanno aperta») e le manda a gruppi, dopo qualche
 * secondo, con una chiamata sola.
 */
let sezioniInCoda = new Set(), sezioniTimer = null;
export function segnaSezione(sez) {
  if (!user || !sez) return false;
  const k = `ft.sezioni.${giornoItalia()}`;
  let fatte = [];
  try { fatte = JSON.parse(localStorage.getItem(k) || '[]'); } catch { /* senza memoria si manda lo stesso */ }
  if (fatte.includes(sez) || sezioniInCoda.has(sez)) return true;
  sezioniInCoda.add(sez);
  clearTimeout(sezioniTimer);
  sezioniTimer = setTimeout(() => {
    const lista = [...sezioniInCoda]; sezioniInCoda = new Set();
    remote.segnaSezioni(lista).then((ok) => {
      if (!ok) return;
      try {
        for (const x of Object.keys(localStorage)) if (x.startsWith('ft.sezioni.') && x !== k) localStorage.removeItem(x);
        const ora = JSON.parse(localStorage.getItem(k) || '[]');
        localStorage.setItem(k, JSON.stringify([...new Set([...ora, ...lista])]));
      } catch { /* domani si ricomincia, pazienza */ }
    });
  }, 4000);
  return true;
}
export const verificaRegistro = () => remote.verificaRegistro();
export const testoConsenso = (v) => remote.testoConsenso(v);
export const caricaProva = (id) => remote.caricaProva(id);
export async function impostaPrudente(acceso) {
  await remote.impostaInterruttore('prudente', acceso, user.id);
  interruttori = { ...interruttori, prudente: acceso }; notify();
}
/**
 * Lo sponsor da mostrare adesso, se c'e'.
 *
 * Chi non amministra riceve dal database solo quelli in corso (la finestra la
 * applica la policy della 017), quindi qui non si ricontrolla niente: si
 * prende il piu' recente. A chi amministra tornano anche i programmati e gli
 * scaduti, e allora la finestra va guardata — se no in vetrina finirebbe uno
 * sponsor che comincia il mese prossimo.
 */
export function sponsorInVetrina() {
  if (prudente()) return null;
  const oggi = now().toISOString().slice(0, 10);
  const inFinestra = (s) => s.attivo && s.dal <= oggi && (!s.al || s.al >= oggi);
  // LO SPONSOR DELLA LEGA BATTE QUELLO DI TUTTA L'APP (021). Chi compra una
  // lega compra quel posto li': se dentro la sua lega comparisse il logo di
  // un altro perche' e' arrivato prima nell'elenco, avrebbe pagato per uno
  // spazio che non e' suo.
  const qui = currentLeagueId();
  // I PARTNER (101) NON ENTRANO QUI: la fascia grande e la cornice sono del
  // principale. Senza questo filtro il partner arrivato per ultimo (l'elenco
  // e' in ordine di data) avrebbe preso il posto di chi paga di piu'.
  const principali = sponsor.filter((s) => s.livello !== 'partner');
  const mio = qui ? principali.find((s) => s.lega === qui && inFinestra(s)) : null;
  if (mio) return mio;
  // Gli sponsor legati a UN'ALTRA lega non si mostrano mai: a chi amministra
  // il database li manda comunque, perche' li deve poter gestire.
  return principali.find((s) => !s.lega && inFinestra(s)) || null;
}
/**
 * Lo sponsor del FantaFutsal (081): solo quelli di tutta l'app. Le leghe del
 * calcio nel futsal non ci sono, quindi uno sponsor comprato per una lega del
 * calcio non deve finire intorno al campo del futsal.
 */
export function sponsorDiTuttaLApp() {
  if (prudente()) return null;
  const oggi = now().toISOString().slice(0, 10);
  return sponsor.find((s) => s.livello !== 'partner' && !s.lega && s.attivo && s.dal <= oggi && (!s.al || s.al >= oggi)) || null;
}
/**
 * Di chi e' la cornice intorno al campo, nella formazione del calcio
 * (`futsal` falso) o nella squadra del futsal: il ciclo a giorni (106,
 * src/ciclo-cornice.js). Nel calcio lo sponsor comprato per la lega in cui
 * si e' batte il ciclo (021: quello spazio e' suo). Senza nessuno nel ciclo,
 * come prima: il principale.
 */
export function sponsorCornice({ futsal = false } = {}) {
  if (prudente()) return null;
  const oggi = now().toISOString().slice(0, 10);
  const inFinestra = (s) => s.attivo && s.dal <= oggi && (!s.al || s.al >= oggi);
  const qui = futsal ? '' : currentLeagueId();
  const mio = qui ? sponsor.find((s) => s.livello !== 'partner' && s.lega === qui && inFinestra(s)) : null;
  if (mio) return mio;
  const giro = sponsor.filter((s) => s.cornice && s.corniceGiorni > 0 && !s.lega && inFinestra(s));
  return turnoCornice(giro, giornoSanMarino(now())) || (futsal ? sponsorDiTuttaLApp() : sponsorInVetrina());
}
/**
 * I partner (101): la fila «Con il sostegno di» in Home e nel futsal, e la
 * pagina «I nostri sponsor». Quelli di tutta l'app, piu' quelli della lega in
 * cui si e' (come la 021); `soloApp` per il futsal, dove le leghe del calcio
 * non ci sono.
 *
 * L'ordine GIRA OGNI GIORNO: con tre partner, chi sta primo cambia da un
 * giorno all'altro. Nessuno compra il primo posto della fila, quindi nessuno
 * deve tenerlo per sempre solo perche' e' arrivato prima.
 */
export function sponsorPartner({ soloApp = false } = {}) {
  if (prudente()) return [];
  const oggi = now().toISOString().slice(0, 10);
  const qui = soloApp ? '' : currentLeagueId();
  // un partner «solo futsal» (106) nella Home del calcio non c'e'
  const lista = sponsor.filter((s) => s.livello === 'partner' && s.attivo && s.dal <= oggi && (!s.al || s.al >= oggi) && (!s.lega || (qui && s.lega === qui)) && (soloApp || !s.soloFutsal))
    .sort((a, b) => (a.dal < b.dal ? -1 : a.dal > b.dal ? 1 : String(a.id).localeCompare(String(b.id))));
  if (lista.length < 2) return lista;
  const giro = Math.floor(Date.parse(`${oggi}T00:00:00Z`) / 86400000) % lista.length;
  return [...lista.slice(giro), ...lista.slice(0, giro)];
}
/** Tutti quelli che il database lascia vedere: per la console. */
export const sponsorTutti = () => sponsor.slice();
/** Gli errori dei telefoni (022): li manda diagnostica.js, li legge la console. */
export const segnalaErrore = (r) => (authKind() === 'supabase' ? remote.segnalaErrore(r) : Promise.resolve(false));
export const caricaErrori = (giorni) => remote.caricaErrori(giorni);
export const salvaPartitaGioco = (giorno, tentativi, vinto) => (authKind() === 'supabase' ? remote.salvaPartitaGioco(giorno, tentativi, vinto).catch(() => false) : Promise.resolve(false));
export const adminDuelloConteggi = (giorni) => remote.adminDuelloConteggi(giorni);
// Duello (093): sul server solo con un account vero; senza, si gioca sul telefono
export const salvaDuello = (giorno, scelte, fila, chiusa, tentativo = 1) => (authKind() === 'supabase' ? remote.salvaDuello(giorno, scelte, fila, chiusa, tentativo).catch(() => false) : Promise.resolve(false));
export const mioDuello = (giorno) => (authKind() === 'supabase' ? remote.mioDuello(giorno).catch(() => null) : Promise.resolve(null));
export const duelloClassifica = (mese, lega) => (authKind() === 'supabase' ? remote.duelloClassifica(mese, lega).catch(() => null) : Promise.resolve(null));
// Il traguardo inviti (070, docs/CRESCITA.md)
export const traguardoInviti = () => (user ? remote.traguardoInviti().catch(() => null) : Promise.resolve(null));
export const adminTraguardoInviti = () => remote.adminTraguardoInviti().catch(() => null);
export const adminFutsalTraguardo = () => remote.adminFutsalTraguardo().catch(() => null);
// Lo shop (056). Si ordina solo con un account vero sul server: in prova
// (senza server) la pagina si vede ma il tasto non c'e'.
export const shopDisponibile = () => !!(remote.config() && user);
export const shopOrdina = (o) => remote.shopOrdina(o);
export const shopMieiOrdini = () => (shopDisponibile() ? remote.shopMieiOrdini().catch(() => null) : Promise.resolve(null));
export const adminShopOrdini = (tutti) => remote.adminShopOrdini(tutti);
export const adminShopStato = (id, stato) => remote.adminShopStato(id, stato);
export const classificaGioco = (mese, lega) => (authKind() === 'supabase' ? remote.classificaGioco(mese, lega).catch(() => null) : Promise.resolve(null));
export const mioGioco = () => (authKind() === 'supabase' ? remote.mioGioco().catch(() => null) : Promise.resolve(null));
export const adminRisolviErrore = (id) => remote.adminRisolviErrore(id);
export async function salvaSponsor(s) { const r = await remote.salvaSponsor(s, user.id); await refresh(); return r; }
export async function eliminaSponsor(id) { await remote.eliminaSponsor(id); await refresh(); }

/* ---------------------------------------------------------------- rendiconto
 * Quante viste e quanti tocchi (018): e' il pezzo che rende RINNOVABILE uno
 * sponsor. Senza un numero, l'anno dopo si ricomincia a trattare da zero.
 *
 * UNA VISTA PER DISPOSITIVO AL GIORNO. La dashboard si ridisegna a ogni
 * apertura e a ogni ritorno da un'altra schermata: contare ogni disegno
 * darebbe un numero gonfio, e un numero gonfio al primo controllo si sgonfia
 * — cioe' vale meno di nessun numero. Il tocco invece si conta sempre, perche'
 * e' un gesto e non un'apparizione.
 *
 * Il "gia' visto" sta in due posti apposta: la memoria del telefono, che dura
 * fra un'apertura e l'altra, e un insieme in memoria per il caso in cui quella
 * memoria non ci sia (navigazione privata, spazio finito). Senza il secondo,
 * un telefono senza storage conterebbe una vista a ogni disegno.
 */
const VISTO_KEY = 'fcs:sponsor-visto';
const visteDiSessione = new Set();
const POSTI_SPONSOR = new Set(['home', 'formazione', 'futsal', 'fila', 'fila_futsal', 'pagina']);
export function contaSponsor(id, tipo, posto = 'home') {
  if (!id || (tipo !== 'vista' && tipo !== 'tocco') || !POSTI_SPONSOR.has(posto)) return false;
  if (tipo === 'vista') {
    const oggi = now().toISOString().slice(0, 10);
    // OGNI POSTO HA LA SUA VISTA (081): chi apre la Home e poi la formazione
    // ha visto due spazi diversi. La Home tiene la chiave di prima (solo
    // l'id), cosi' chi l'ha gia' vista oggi col codice vecchio non riconta.
    const chiave = posto === 'home' ? id : `${id}@${posto}`;
    const marchio = `${chiave}:${oggi}`;
    if (visteDiSessione.has(marchio)) return false;
    // GLI SPONSOR VISTI OGGI, NON L'ULTIMO. Prima qui c'era un marchio solo,
    // perche' lo sponsor in vetrina era uno per tutti. Dalla 021 ogni lega
    // puo' avere il suo: chi gioca in due leghe vede A, poi B, e riaprendo
    // l'app il telefono ricordava solo B — A si contava di nuovo. La
    // promessa del rendiconto e' "una vista = un telefono in un giorno".
    // L'elenco vale per OGGI e si svuota col giorno dopo: resta corto quanto
    // gli sponsor visti in una giornata, e non cresce per sempre.
    let visti = { giorno: oggi, ids: [] };
    try {
      const grezzo = localStorage.getItem(VISTO_KEY);
      if (grezzo === marchio) return false;                   // formato di prima: una chiave sola
      const v = grezzo && grezzo.startsWith('{') ? JSON.parse(grezzo) : null;
      if (v && v.giorno === oggi && Array.isArray(v.ids)) visti = v;
    } catch { /* memoria illeggibile: si riparte da oggi */ }
    if (visti.ids.includes(chiave)) return false;
    visteDiSessione.add(marchio);
    visti.ids.push(chiave);
    try { localStorage.setItem(VISTO_KEY, JSON.stringify(visti)); } catch { /* niente storage: basta l'insieme di sessione */ }
  }
  remote.segnaSponsor(id, tipo, posto);      // non si aspetta: e' un contatore, non un salvataggio
  return true;
}

let conteggi = [];
/** I conteggi che il database lascia vedere: solo a chi amministra (018). */
export async function caricaConteggiSponsor() {
  try { conteggi = await remote.caricaConteggiSponsor(); } catch { conteggi = []; }
  return conteggi;
}
/**
 * Il rendiconto di uno sponsor: totali, e gli ultimi sette giorni.
 *
 * I giorni senza righe non esistono nella tabella — nessuno li scrive — quindi
 * "giorni" conta i giorni in cui qualcosa e' successo, non quelli passati.
 */
export function rendicontoSponsor(id, posto) {
  // Senza posto: il totale di tutti gli spazi. Con il posto (081): solo quello.
  const righe = conteggi.filter((r) => r.sponsorId === id && (!posto || (r.posto || 'home') === posto));
  const somma = (rr, k) => rr.reduce((t, r) => t + (r[k] || 0), 0);
  const limite = new Date(now().getTime() - 7 * 86400000).toISOString().slice(0, 10);
  const ultimi = righe.filter((r) => r.giorno >= limite);
  const viste = somma(righe, 'viste');
  return { viste, tocchi: somma(righe, 'tocchi'), giorni: new Set(righe.map((r) => r.giorno)).size,
    viste7: somma(ultimi, 'viste'), tocchi7: somma(ultimi, 'tocchi'),
    // La percentuale di tocco su zero viste non e' zero: non esiste.
    ctr: viste ? somma(righe, 'tocchi') / viste : null };
}
/**
 * Il calendario dei lock che il telefono manda al database e' quello del suo
 * codice. Il 30/10 il telefono del Giudice girava ancora con gli orari a
 * +02:00 fissi (prima della correzione del fuso): aprendo l'app ha rimesso la
 * chiusura della 7a alle 20:05 invece delle 21:05, e chi ha provato a
 * consegnare in quell'ora e' stato rifiutato dal database. Quindi si allinea
 * solo con il codice piu' recente: se il service worker trova una versione
 * nuova, o non riesce a controllare (niente rete), non si manda niente.
 */
async function codiceAggiornato() {
  try {
    const reg = await globalThis.navigator?.serviceWorker?.getRegistration?.();
    if (!reg) return true;                     // niente service worker: il codice e' quello del sito
    await reg.update();
    return !(reg.installing || reg.waiting);
  } catch { return false; }
}
let refertiGiaCaricati = false; let refertiInCorso = false; let avvisoReferti = null;
let cambiatiDetti = false; let avvisoCambiati = 0;
export async function sincronizzaLock({ forza = false } = {}) {
  if (!isJudge()) throw new Error('Solo il Giudice Dati può aggiornare il calendario dei lock');
  if (!(await codiceAggiornato())) throw new Error("C'è una versione nuova dell'app: chiudila e riaprila, poi allinea il calendario");
  const da = forza ? calendarioLock() : lockDisallineati();
  if (!da.length) return 0;
  const n = await remote.syncMatchdayLocks(forza ? calendarioLock() : da);
  lockGiaSincronizzati = true;
  await refresh();
  return n ?? da.length;
}

/**
 * C'e' una formazione da consegnare? → { giornata, lockAt, ore } oppure null.
 *
 * Il foglio delle notifiche promette da sempre "un avviso quando manca poco al
 * lock e non hai ancora schierato". Non c'era niente che lo facesse: ne' la
 * notifica ne' un avviso dentro l'app. Questa e' la parte che risponde alla
 * domanda, tenuta separata da chi la mostra.
 */
/** Iscrive o disiscrive questo dispositivo dalle push. */
export async function notificaDiProva() { return remote.notificaDiProva(); }
export async function iscriviAvvisi() {
  const sub = await AV.iscriviPush();
  if (!sub || !user) return false;
  await remote.salvaPush(user.id, sub);
  return true;
}
export async function disiscriviAvvisi() {
  const endpoint = await AV.indirizzoPush();
  if (endpoint) { try { await remote.togliPush(endpoint); } catch { /* gia' via */ } }
  return AV.disiscriviPush();
}

export function promemoriaFormazione() {
  const io = me(); if (!io) return null;
  const n = giornataDaSchierare(); const md = matchday(n); if (!md) return null;
  if (schieramentoBloccato()) return null;   // non si avvisa per una cosa che non si puo' ancora fare
  const st = matchdayStatus(n);
  if (st !== 'open' && st !== 'scheduled') return null;   // giornata gia' chiusa
  if (savedLineup(n, io.id)) return null;                  // consegnata
  if (!rosterIds(io.id).length) return null;               // rosa non assegnata: non e' colpa sua
  const ms = new Date(md.lockAt) - now();
  if (ms <= 0) return null;
  return { giornata: n, lockAt: md.lockAt, ore: ms / 3600000 };
}

export function matchdayStatus(n) {
  if (g.matchdayStatus[n]) return g.matchdayStatus[n];
  if (now() >= new Date(matchday(n).lockAt)) {
    // "Live in corso" solo finche' si gioca davvero. Prima bastava che il lock
    // fosse passato, quindi la 1a giornata restava "live" per sempre se in lega
    // non erano ancora stati caricati i voti: sullo schermo una giornata finita
    // tre settimane prima si annunciava in corso.
    //
    // E si guarda PRIMA se si gioca ancora, poi se i voti ci sono. Da quando i
    // referti entrano in lega da soli, il sabato mattina una giornata aveva
    // gia' i voti delle tre del venerdi' sera: bastava quello per dichiararla
    // "provvisoria, contestazioni fino a martedi'" mentre cinque partite non
    // erano ancora cominciate.
    const reali = matchesOf(n);
    if (!reali.length || reali.some((m) => m.status !== 'played')) return 'live';
    return hasData(n) ? 'provisional' : 'partial';
  }
  if (hasData(n)) return 'provisional';
  return n === nextMatchday() ? 'open' : 'scheduled';
}
export function isFrozen(n) { return matchdayStatus(n) === 'frozen'; }
export function weekPhase() { const n = currentMatchday(); const nxt = matchday(nextMatchday()); return { matchday: n, status: matchdayStatus(n), next: nextMatchday(), lockAt: nxt ? new Date(nxt.lockAt) : null }; }

// ---------------------------------------------------------------- voti
/**
 * I numeri di stagione di ogni giocatore fino alla giornata corrente: presenze
 * col voto, fantamedia, gol e assist (da referto). Per il Listone: ordinarlo
 * per gol o per assist è la classifica dei marcatori e degli assistman.
 */
export function statisticheStagione() {
  return memo(`stagione:${currentMatchday()}`, () => {
    const out = new Map();
    const di = (id) => { if (!out.has(id)) out.set(id, { presenze: 0, somma: 0, gol: 0, assist: 0, minuti: 0, cartellini: 0, voti: [] }); return out.get(id); };
    for (let n = 1; n <= currentMatchday(); n++) {
      for (const [id, r] of ratingsOf(n)) if (r && !r.isSV) { const x = di(id); x.presenze++; x.somma += r.fantaVote; x.minuti += r.minutes || 0; x.voti.push(r.fantaVote); }
      for (const m of matchesOf(n)) for (const e of eventsOf(m.id)) {
        if (e.type === 'goal') di(e.playerId).gol++;
        else if (e.type === 'assist' || e.type === 'assist_set') di(e.playerId).assist++;
        else if (e.type === 'yellow' || e.type === 'second_yellow' || e.type === 'red_direct') di(e.playerId).cartellini++;
      }
    }
    const tondo = (v) => Math.round(v * 100) / 100;
    for (const x of out.values()) {
      x.media = x.presenze ? tondo(x.somma / x.presenze) : 0;
      // la forma: la media degli ultimi tre fantavoti, per chi sta salendo adesso
      const ultimi = x.voti.slice(-3); x.forma = ultimi.length ? tondo(ultimi.reduce((a, b) => a + b, 0) / ultimi.length) : 0;
    }
    return out;
  });
}
export function ratingsOf(n) {
  return memo(`ratings:${n}`, () => {
    const map = new Map();
    for (const m of matchesOf(n)) { const evs = eventsOf(m.id); for (const a of appearancesOf(m.id)) { const player = playersById.get(a.playerId); if (!player) continue; map.set(a.playerId, { ...computeRating({ player, appearance: a, events: evs, match: m, rules: rules() }), minutes: a.minutesPlayed, matchId: m.id }); } }
    // La diretta (083): i fantapunti «se finisse adesso» delle partite che non
    // hanno ancora il referto in lega. live: true li fa riconoscere a schermo.
    for (const m of matchesOf(n)) {
      const d = liveDi(m); if (!d) continue;
      const { appearances, events } = presenzeDiretta(m); const pm = partitaLive(m, d);
      for (const a of appearances) { const player = playersById.get(a.playerId); if (!player || map.has(a.playerId)) continue; map.set(a.playerId, { ...computeRating({ player, appearance: a, events, match: pm, rules: rules() }), minutes: a.minutesPlayed, matchId: m.id, live: true }); }
    }
    return map;
  });
}

// ---------------------------------------------------------------- MVP e squadra della settimana
/**
 * Chi vince il confronto fra due giocatori con un voto: fantavoto piu' alto,
 * poi piu' gol, piu' minuti, e alla fine il cognome, perche' a pari tutto la
 * scelta non deve cambiare da un telefono all'altro.
 */
function migliore(a, b) {
  return (b.voto - a.voto) || (b.gol - a.gol) || (b.minuti - a.minuti)
    || String(a.p.lastName).localeCompare(String(b.p.lastName), 'it') || String(a.p.id).localeCompare(String(b.p.id));
}
/** Chi ha un voto vero nella giornata n, con gol e minuti per gli spareggi. */
function conVoto(n) {
  const out = [];
  for (const [id, r] of ratingsOf(n)) {
    const p = playersById.get(id);
    if (!p || !r || r.isSV) continue;
    const gol = eventsOf(r.matchId).filter((e) => e.playerId === id && e.type === 'goal').length;
    out.push({ p, id, matchId: r.matchId, voto: r.fantaVote, gol, minuti: r.minutes || 0 });
  }
  return out;
}
/**
 * L'MVP di ogni partita (Alex, 29/11: uno per partita): il fantavoto piu'
 * alto fra chi ha giocato. Solo a partita finita e con le presenze in lega:
 * a meta' partita, o col referto dei soli gol, il premio andrebbe a chi ha
 * segnato per primo e poi cambierebbe sotto gli occhi.
 * Mappa matchId -> { playerId, voto }.
 */
export function mvpPartite(n) {
  return memo(`mvp:${n}`, () => {
    const finite = new Set(matchesOf(n).filter((m) => m.status === 'played').map((m) => m.id));
    const per = new Map();
    for (const x of conVoto(n)) {
      if (!finite.has(x.matchId)) continue;
      const ora = per.get(x.matchId);
      if (!ora || migliore(ora, x) > 0) per.set(x.matchId, x);
    }
    return new Map([...per].map(([m, x]) => [m, { playerId: x.id, voto: x.voto }]));
  });
}
/** true se il giocatore e' l'MVP di una partita della giornata n. */
export const eMvp = (playerId, n) => [...mvpPartite(n).values()].some((x) => x.playerId === playerId);
/**
 * I personaggi «incredibili»: gli MVP dell'ultima giornata cominciata. Restano
 * cosi' fino a quando parte la giornata dopo (Alex, 29/11), che porta i suoi.
 */
export function mvpAttuali() {
  return new Set([...mvpPartite(currentMatchday()).values()].map((x) => x.playerId));
}
/** Quante volte ogni giocatore e' stato MVP in stagione: playerId -> numero. */
export function mvpStagione() {
  return memo(`mvp-stagione:${currentMatchday()}`, () => {
    const out = new Map();
    for (let n = 1; n <= currentMatchday(); n++) for (const x of mvpPartite(n).values()) out.set(x.playerId, (out.get(x.playerId) || 0) + 1);
    return out;
  });
}
/** Il modulo della squadra della settimana: portiere, 3 dietro, 4 in mezzo, 3 davanti. */
export const MODULO_SETTIMANA = { P: 1, D: 3, C: 4, A: 3 };
/**
 * La squadra della settimana della giornata n: i migliori fantavoti per ruolo
 * nel 3-4-3, fra le partite finite. Il «Titano della giornata» e' il migliore
 * di tutti. null finche' non c'e' un portiere e almeno un giocatore per ruolo.
 */
export function squadraSettimana(n) {
  return memo(`sds:${n}`, () => {
    const finite = new Set(matchesOf(n).filter((m) => m.status === 'played').map((m) => m.id));
    const tutti = conVoto(n).filter((x) => finite.has(x.matchId)).sort(migliore);
    const ruoli = {};
    for (const r of Object.keys(MODULO_SETTIMANA)) ruoli[r] = tutti.filter((x) => x.p.role === r).slice(0, MODULO_SETTIMANA[r]);
    if (Object.values(ruoli).some((l) => !l.length)) return null;
    const mvp = mvpPartite(n);
    const mvpIds = new Set([...mvp.values()].map((x) => x.playerId));
    const righe = (l) => l.map((x) => ({ playerId: x.id, role: x.p.role, voto: x.voto, matchId: x.matchId, mvp: mvpIds.has(x.id) }));
    const scelti = Object.values(ruoli).flat();
    return {
      giornata: n,
      ruoli: Object.fromEntries(Object.entries(ruoli).map(([r, l]) => [r, righe(l)])),
      titano: scelti.slice().sort(migliore)[0].id,
      totale: Math.round(scelti.reduce((s, x) => s + x.voto, 0) * 10) / 10,
      partite: finite.size, gare: matchesOf(n).length,
    };
  });
}
/** Quante volte ogni giocatore e' entrato nella squadra della settimana. */
export function presenzeSettimana() {
  return memo(`sds-stagione:${currentMatchday()}`, () => {
    const out = new Map();
    for (let n = 1; n <= currentMatchday(); n++) {
      const s = squadraSettimana(n); if (!s) continue;
      for (const l of Object.values(s.ruoli)) for (const x of l) out.set(x.playerId, (out.get(x.playerId) || 0) + 1);
    }
    return out;
  });
}

// ---------------------------------------------------------------- formazioni
/* ------------------------------------------------- il negozio (lega aperta)
 * In una lega aperta non c'e' l'asta: la rosa te la fai quando entri, subito,
 * e i giocatori non sono esclusivi — lo stesso puo' stare in dieci squadre.
 * L'asta ha senso quando il giocatore e' uno solo; qui sarebbe una fila per
 * comprare aria.
 *
 * QUI DENTRO NON SI DECIDE NIENTE. Il prezzo, le quote, i crediti e la
 * chiusura li applica il database (migrazione 019): questo serve a disegnare
 * la schermata e a non far toccare un bottone che tanto verrebbe rifiutato.
 * Se le due regole divergessero, vince quella del database.
 */
export function negozio() {
  if (!legaPubblica()) return null;
  const io = me(); if (!io) return null;
  const quote = { ...DEFAULT_RULES.roster, ...(rules().roster || {}) };
  const per = { P: 0, D: 0, C: 0, A: 0 };
  for (const r of base.rosters[io.id] || []) {
    const g = playersById.get(r.playerId); if (g) per[g.role]++;
  }
  const manca = {}; let mancanti = 0;
  for (const r of ['P', 'D', 'C', 'A']) { manca[r] = Math.max(0, quote[r] - per[r]); mancanti += manca[r]; }
  // La tua prima giornata e' la prima che si chiude dopo che sei entrato:
  // stessa regola della funzione mercato_aperto(), scritta una seconda volta
  // solo per poterla mostrare.
  const entrato = io.entrato ? new Date(io.entrato) : null;
  const dalla = base.league.dallaGiornata || 1;
  const prima = entrato ? base.matchdays.find((md) => new Date(md.lockAt) > entrato && md.number >= dalla) : null;
  const chiude = prima ? new Date(prima.lockAt) : null;
  const riparazione = finestraRiparazione();
  const aperto = !!riparazione || (!!chiude && now() < chiude);
  // RISERVA CREDITI (038): quanto serve, al minimo, per riempire i posti
  // vuoti coi giocatori meno cari di ogni ruolo. `riserva(ruolo, id)` e' quella
  // che resta da coprire DOPO aver preso quel giocatore.
  // Si sommano i prezzi VERI dei meno cari rimasti, non «il minimo per quanti
  // mancano»: di portieri e attaccanti da 6 ce ne sono due soli, e con quel
  // conto si arrivava a 24 senza i crediti per l'ultimo (Alex, 25/12). Il
  // database (038) usa ancora il conto largo: qui si ferma prima, mai dopo.
  const miei = new Set((base.rosters[io.id] || []).map((r) => r.playerId));
  const economici = { P: [], D: [], C: [], A: [] };
  for (const g of base.players) {
    if (g.isActive === false || g.doppioneDi || miei.has(g.id)) continue;
    economici[g.role]?.push(g);
  }
  for (const r of Object.keys(economici)) economici[r] = economici[r].sort((a, b) => a.quotation - b.quotation).slice(0, manca[r] + 1);
  const riserva = (ruolo = null, preso = null) => ['P', 'D', 'C', 'A'].reduce((tot, r) => {
    const posti = Math.max(0, manca[r] - (r === ruolo ? 1 : 0));
    return tot + economici[r].filter((g) => g.id !== preso).slice(0, posti).reduce((x, g) => x + g.quotation, 0);
  }, 0);
  // Comprare e vendere: nella finestra della prima giornata, oppure finche'
  // la rosa non e' completa (037, 038). A rosa completa, dopo, e' quella.
  // Senza crediti per finire nemmeno coi meno cari si e' bloccati: l'unica
  // uscita e' togliere un giocatore caro (si riprende quello che si e' pagato).
  // Cinque squadre vere ci sono rimaste per giorni senza capirlo (15/10).
  const scoperto = mancanti > 0 ? Math.max(0, riserva() - (io.credits ?? 0)) : 0;
  return { crediti: io.credits ?? 0, quote, per, manca, mancanti, scoperto,
    completa: mancanti === 0, giornata: prima ? prima.number : null, chiude,
    aperto, riparazione, compra: aperto || mancanti > 0, vende: aperto || mancanti > 0, riserva,
    totale: Object.values(quote).reduce((x, y) => x + y, 0) };
}
/**
 * LEGA PUBBLICA: LA FORMAZIONE ASPETTA LA ROSA INTERA. Alex, 14/10: con mezza
 * rosa si giocava tutta la stagione. Il database lo rifiuta (037); qui serve
 * a dirlo prima, sul bottone, invece che con un errore dopo il tocco.
 * Torna null quando non c'e' niente che blocchi.
 */
export function rosaIncompletaPerSchierare(managerId = me()?.id) {
  if (!legaPubblica() || !managerId) return null;
  const quote = { ...DEFAULT_RULES.roster, ...(rules().roster || {}) };
  const serve = Object.values(quote).reduce((x, y) => x + y, 0);
  const ha = (base.rosters[managerId] || []).length;
  return ha < serve ? { ha, serve, mancano: serve - ha } : null;
}
/*
 * COMPRARE E VENDERE SI VEDE SUBITO. Alex, 10/10: facendo la rosa «il tasto
 * risponde con un po' di ritardo». Ogni tocco aspettava il database e poi
 * ricaricava TUTTO (profilo, leghe, dati globali, lega, scambi, offerte):
 * sei o sette giri di rete in fila, un secondo o due sul telefono.
 *
 * Adesso il giocatore entra in rosa (o esce) e i crediti cambiano nell'istante
 * del tocco; il database conferma dietro. Se rifiuta, si torna com'era e
 * l'errore lo dice. Il ricaricamento completo parte da solo poco dopo
 * l'ultimo tocco (debounced): dieci acquisti di fila fanno un giro solo.
 * Le regole restano tutte nel database: qui si anticipa solo quello che
 * il database sta per dire.
 */
function ritocca(fn) {
  const io = me(); if (!io) return null;
  const prima = { rosa: [...(base.rosters[io.id] || [])], crediti: io.credits };
  fn(io); notify();
  return () => { base.rosters[io.id] = prima.rosa; io.credits = prima.crediti; notify(); };
}
export async function compraGiocatore(playerId) {
  const p = playersById.get(playerId);
  if (p?.isActive === false) throw new Error(t('Ha lasciato il campionato'));
  const annulla = ritocca((io) => {
    (base.rosters[io.id] ||= []).push({ playerId, pricePaid: p?.quotation ?? 0 });
    io.credits = (io.credits ?? 0) - (p?.quotation ?? 0);
  });
  try {
    const r = await remote.compraGiocatore(base.league.id, playerId);
    const io = me();
    if (io && r) {   // il prezzo e i crediti veri sono quelli del database
      const riga = (base.rosters[io.id] || []).find((x) => x.playerId === playerId);
      if (riga && r.prezzo != null) riga.pricePaid = r.prezzo;
      if (r.crediti != null) io.credits = r.crediti;
      notify();
    }
    debounced(); return r;
  } catch (e) { annulla?.(); throw e; }
}
export async function vendiGiocatore(playerId) {
  const annulla = ritocca((io) => {
    const rosa = base.rosters[io.id] || [];
    const riga = rosa.find((x) => x.playerId === playerId);
    base.rosters[io.id] = rosa.filter((x) => x.playerId !== playerId);
    io.credits = (io.credits ?? 0) + (riga?.pricePaid ?? 0);
  });
  try {
    const r = await remote.vendiGiocatore(base.league.id, playerId);
    const io = me();
    if (io && r && r.crediti != null) { io.credits = r.crediti; notify(); }
    // 040: le formazioni ancora da giocare che lo contenevano il database le
    // ha tolte; qui si tolgono subito, senza aspettare il ricaricamento.
    if (io && r?.formazioni_tolte) {
      for (const k of Object.keys(L.lineups)) {
        const [n, mid] = k.split(':');
        const l = L.lineups[k];
        const md = matchday(+n);
        if (mid === String(io.id) && (!md || new Date(md.lockAt) > now())
          && [...(l.starters || []), ...(l.bench || [])].includes(playerId)) delete L.lineups[k];
      }
      notify();
    }
    debounced(); return r;
  } catch (e) { annulla?.(); throw e; }
}

export function rosterIds(managerId) { return (base.rosters[managerId] || []).map((r) => r.playerId); }
export function rosterOf(managerId) { return (base.rosters[managerId] || []).map((r) => ({ ...r, player: playersById.get(r.playerId), club: clubsById.get(playersById.get(r.playerId).clubId) })); }
/** Ha mai consegnato una formazione in questa lega? (la richiesta delle push aspetta questo) */
export function haConsegnato() {
  const io = me(); if (!io) return false;
  return Object.keys(L.lineups).some((k) => k.endsWith(`:${io.id}`));
}
export function savedLineup(n, managerId) { return L.lineups[`${n}:${managerId}`] || null; }
export function lineupFor(n, managerId) {
  const saved = savedLineup(n, managerId); if (saved) return { ...saved, source: 'saved' };
  for (let k = n - 1; k >= primaGiornata(); k--) { const prev = L.lineups[`${k}:${managerId}`]; if (prev) return { ...prev, source: `giornata ${k}` }; }
  return { ...defaultLineup(rosterIds(managerId).filter((id) => playersById.get(id).isActive), playersById), source: 'ufficio' };
}
/**
 * I giocatori di una formazione che non sono (piu') nella rosa: venduti dal
 * Negozio, o tolti dall'admin dopo che la formazione era gia' stata preparata.
 * Il server li rifiuta (028) con l'id grezzo, "trefiori_19": meglio
 * accorgersene qui e dirlo col nome. Senza rosa assegnata non si controlla
 * niente, come fa il server.
 */
export function fuoriRosa(managerId, ids) {
  const rosa = rosterIds(managerId); if (!rosa.length) return [];
  const mia = new Set(rosa); return ids.filter((id) => id && !mia.has(id));
}
/**
 * Consegna la formazione e ASPETTA il server: il «salvata» lo dice chi chiama
 * solo quando la promessa si risolve. Prima il messaggio partiva subito e la
 * voce restava sul telefono anche se il server non l'aveva ricevuta (fuori
 * rete): uno credeva di aver consegnato e prendeva lo 0-3 a tavolino. Se il
 * server rifiuta, la formazione sul telefono torna com'era.
 */
export async function saveLineup(n, managerId, lineup) {
  // La regola sta qui e non solo nella schermata: una regola messa solo nella
  // schermata vale solo per quella schermata, e qui ci si arriva anche da un
  // collegamento diretto.
  const b = schieramentoBloccato();
  if (b && n === b.giornata) throw new Error(t('La {g}ª giornata è ancora in corso: la formazione della {n}ª si apre quando finisce', { g: b.inGioco, n }));
  const rosa = rosaIncompletaPerSchierare(managerId);
  if (rosa) throw new Error(t('Nella lega pubblica la formazione si consegna con la rosa completa: hai {ha} giocatori su {serve}. Completala dal Negozio.', { ha: rosa.ha, serve: rosa.serve }));
  const fuori = fuoriRosa(managerId, [...lineup.starters, ...lineup.bench]);
  if (fuori.length) { const p = playersById.get(fuori[0]); throw new Error(t('{nome} non è più nella tua rosa: sostituiscilo e conferma di nuovo', { nome: p ? p.name : fuori[0] })); }
  const rec = { ...lineup, submittedAt: now().toISOString() };
  const prima = new Map();
  const scrivi = (k, v) => { if (!prima.has(k)) prima.set(k, L.lineups[k]); L.lineups[k] = v; };
  scrivi(`${n}:${managerId}`, rec);
  // 050: nella lega pubblica vale anche per le giornate dopo ancora aperte
  // (le scrive il database; qui si vede subito, senza ricaricare)
  if (legaPubblica()) for (const md of base.matchdays) if (md.number > n && new Date(md.lockAt) > now()) scrivi(`${md.number}:${managerId}`, { ...rec });
  notify();
  try {
    await remote.upsertLineup(base.league.id, managerId, n, rec);
  } catch (e) {
    for (const [k, v] of prima) { if (v === undefined) delete L.lineups[k]; else L.lineups[k] = v; }
    notify();
    const motivo = /load failed|failed to fetch|network/i.test(e?.message || '') ? t('Nessuna connessione al server.') : (e?.message || t('Errore imprevisto.'));
    throw new Error(t('Formazione NON consegnata: {motivo} Riprova.', { motivo }));
  }
}
/**
 * Il punteggio di una squadra in una giornata, dalla formazione CONSEGNATA.
 * Senza consegna torna null: la partita e' persa a tavolino (art. 8.4) e a
 * dirlo e' esitoScontro(). lineupFor(), che ripiega sull'ultima schierata o
 * sull'undici d'ufficio, serve solo all'editor e alle probabili: qui non
 * entra piu', perche' una formazione mai consegnata non fa punti.
 */
/**
 * Quante squadre conta la conversione in gol (art. 11): le fasce partono da
 * 6, e una lega piu' piccola usa la prima. Una funzione sola per il calcolo e
 * per la frase che lo spiega: il 25/10 la classifica di una lega da quattro
 * diceva «primo gol a 68» mentre il calcolo usava 70.
 */
export const squadreConversione = () => Math.max(6, base.league.managerCount);
export function lineupResult(n, managerId, isHome = false) { return memo(`lr:${n}:${managerId}:${isHome ? 'c' : 't'}`, () => { const lineup = savedLineup(n, managerId); if (!lineup) return null; return { lineup, ...computeLineupResult({ lineup, ratings: ratingsOf(n), players: playersById, managerCount: squadreConversione(), isHome, rules: rules(), matchday: n }) }; }); }
export function fixturesOf(n) {
  return memo(`fx:${n}`, () => {
    // In una lega a punti non ci sono scontri diretti: si gioca contro tutti
    // insieme. Tornare un elenco vuoto e' quello che spegne calendario,
    // pre-match e scheda, che hanno tutti la loro via per "nessuna partita".
    if (aPunti()) return [];
    // Prima che la lega nascesse non ci sono suoi incontri: il calendario si
    // fa dalla sua prima giornata in avanti.
    if (n < primaGiornata()) return [];
    const ids = base.managers.map((m) => m.id); if (ids.length < 2) return [];
    const list = ids.length % 2 ? [...ids, null] : [...ids]; const rounds = [];
    for (let r = 0; r < list.length - 1; r++) { const pairs = []; for (let i = 0; i < list.length / 2; i++) { const a = list[i], b = list[list.length - 1 - i]; if (a && b) pairs.push(r % 2 === 0 ? [a, b] : [b, a]); } rounds.push(pairs); list.splice(1, 0, list.pop()); }
    const cycle = Math.floor((n - 1) / rounds.length);
    return rounds[(n - 1) % rounds.length].map(([a, b], i) => { const [h, w] = cycle % 2 === 1 ? [b, a] : [a, b]; return { id: `f${n}_${i + 1}`, matchday: n, homeManagerId: h, awayManagerId: w }; });
  });
}
export function fixture(id) { const n = +((id.match(/^f(\d+)_/) || [])[1]); return fixturesOf(n).find((f) => f.id === id); }
export function fixtureResult(f) {
  const st = matchdayStatus(f.matchday);
  // Senza nessun dato inserito la giornata non produce risultati: niente 0-0 d'ufficio.
  if (st === 'open' || st === 'scheduled' || !hasData(f.matchday)) return { ...f, played: false };
  const h = lineupResult(f.matchday, f.homeManagerId, true), a = lineupResult(f.matchday, f.awayManagerId);
  return { ...f, played: true, ...esitoScontro(h, a, rules()), status: st };
}
export function resultsUntil(n) { const out = []; for (let k = primaGiornata(); k <= n; k++) for (const f of fixturesOf(k)) { const r = fixtureResult(f); if (r.played) out.push(r); } return out; }
/**
 * I fantapunti di una squadra in una giornata, per la classifica a punti.
 * Senza formazione consegnata sono zero e la giornata conta come giocata: e'
 * la stessa regola del tavolino (art. 8.4) vista da una lega senza avversari.
 */
export function puntiGiornata(n, managerId) {
  const r = lineupResult(n, managerId);
  return r ? r.total : 0;
}
/** Le righe (squadra, giornata, punti) di tutte le giornate con i dati. */
function righePunti(fino) {
  const out = [];
  for (let k = primaGiornata(); k <= fino; k++) {
    if (!hasData(k)) continue;
    const st = matchdayStatus(k); if (st === 'open' || st === 'scheduled') continue;
    for (const m of base.managers) out.push({ managerId: m.id, matchday: k, punti: puntiGiornata(k, m.id) });
  }
  return out;
}
export function classificaAPunti(fino = currentMatchday()) {
  return memo(`cp:${fino}`, () => computeClassificaPunti(base.managers, righePunti(fino)));
}
/** La classifica della lega, nel modo che quella lega usa. */
export function standings() {
  return memo('standings', () => (aPunti()
    ? classificaAPunti(currentMatchday())
    : computeStandings(base.managers, resultsUntil(currentMatchday()), rules())));
}
/** I premi in palio con chi li sta vincendo adesso. */
export function premiOra() { return memo('premi', () => computePremi(premi(), standings())); }
/**
 * La classifica com'era PRIMA della giornata n, per dire di quanto ci si e'
 * mossi. Con n = 1 non c'e' niente prima: torna tutti a zero, e le frecce
 * infatti non compaiono.
 */
export function standingsPrima(n) {
  return memo(`stPrima:${n}`, () => (aPunti()
    ? classificaAPunti(n - 1)
    : computeStandings(base.managers, resultsUntil(n - 1), rules())));
}
/**
 * Quanto manca alla giornata: quante partite del campionato hanno gia' un
 * risultato. Serve a dire se la classifica che si sta guardando e' ancora
 * una proiezione o e' quella buona.
 */
export function avanzamento(n) {
  const partite = matchesOf(n);
  const fatte = partite.filter((m) => m.status === 'played' || m.status === 'postponed').length;
  return { fatte, totali: partite.length, completa: partite.length > 0 && fatte === partite.length };
}
/** I record della lega, su tutto quello che e' stato giocato finora. */
export function record() { return memo('record', () => computeRecord(resultsUntil(currentMatchday()))); }
/** Lo storico fra due squadre. */
export function h2h(a, b) { return memo(`h2h:${a}:${b}`, () => computeH2H(resultsUntil(currentMatchday()), a, b)); }
export function myFixture(n, managerId) { return fixturesOf(n).find((f) => f.homeManagerId === managerId || f.awayManagerId === managerId) || null; }

/**
 * Il rendimento di un giocatore fin qui: medie, bonus e le ultime giornate.
 *
 * Serve a decidere chi schierare, che e' la domanda che si fa ogni settimana e
 * a cui l'app non rispondeva: la scheda del giocatore elencava le giornate una
 * per una e la media, ma per confrontare due nomi bisognava aprire due
 * schermate e tenere i numeri a mente.
 *
 * @param {string} playerId
 * @param {number} [fino] ultima giornata da contare (default: quella corrente)
 */
export function rendimento(playerId, fino = currentMatchday()) {
  return memo(`rend:${playerId}:${fino}`, () => {
    const p = playersById.get(playerId);
    const giornate = [];
    let somma = 0, sommaBase = 0, presenze = 0, minuti = 0;
    const ev = { goal: 0, assist: 0, assist_set: 0, own_goal: 0, yellow: 0, second_yellow: 0, red_direct: 0, pen_saved: 0, pen_missed: 0, pen_won: 0, pen_conceded: 0 };
    for (let n = 1; n <= fino; n++) {
      const r = ratingsOf(n).get(playerId);
      const m = matchesOf(n).find((x) => p && [x.homeClubId, x.awayClubId].includes(clubNella(p, n)));
      // Una giornata senza partita della sua squadra (riposo, rinvio) non e'
      // un'assenza: non entra nel conto e non finisce nel grafico.
      if (!m || m.status === 'scheduled') continue;
      const suoi = r ? eventsOf(m.id).filter((e) => e.playerId === playerId) : [];
      for (const e of suoi) if (e.type in ev) ev[e.type]++;
      if (r && !r.isSV) {
        presenze++; somma = Math.round((somma + r.fantaVote) * 10) / 10;
        sommaBase = Math.round((sommaBase + r.baseVote) * 10) / 10;
        minuti += r.minutes || 0;
        giornate.push({ n, fv: r.fantaVote, base: r.baseVote, sv: false, minuti: r.minutes || 0 });
      } else if (m.status === 'played') {
        giornate.push({ n, fv: null, base: null, sv: true, minuti: 0 });
      }
    }
    const media = presenze ? Math.round((somma / presenze) * 100) / 100 : null;
    const mediaBase = presenze ? Math.round((sommaBase / presenze) * 100) / 100 : null;
    // La tendenza guarda le ultime cinque giornate in cui la sua squadra ha
    // giocato, non le ultime cinque presenze: se e' stato fuori tre volte
    // conta, e nasconderlo darebbe una media falsamente buona.
    const ultime = giornate.slice(-5);
    const conVoto = ultime.filter((x) => !x.sv);
    const mediaUltime = conVoto.length ? Math.round((conVoto.reduce((s, x) => s + x.fv, 0) / conVoto.length) * 100) / 100 : null;
    return {
      player: p, presenze, giocabili: giornate.length, minuti, media, mediaBase, somma,
      eventi: ev, giornate, ultime, mediaUltime,
      // quanto scarta la forma recente dalla media stagionale
      scarto: media !== null && mediaUltime !== null ? Math.round((mediaUltime - media) * 100) / 100 : null,
    };
  });
}

// ---------------------------------------------------------------- scambi
export const scambi = () => L.scambi || [];
export const scambiDisponibili = () => L.scambiDisponibili !== false;
/**
 * Se gli scambi hanno senso IN QUESTA LEGA — che non e' la stessa cosa di
 * "il server li sa fare".
 *
 * In una lega aperta lo stesso giocatore puo' stare nella rosa di tutti: non
 * c'e' niente da scambiare, perche' quello che vuoi te lo compri e basta.
 * Tenere la voce li' sarebbe una porta che si apre su un muro.
 *
 * Restano due funzioni separate perche' dicono due cose diverse: se manca la
 * migrazione 006 il messaggio giusto e' "manca sul server", non "qui non
 * servono".
 */
export const scambiInQuestaLega = () => scambiDisponibili() && !legaPubblica();
/** Le proposte che aspettano una risposta da me. */
export function scambiDaDecidere() {
  const io = me()?.id; if (!io) return [];
  return scambi().filter((t) => t.stato === 'proposta' && t.a === io);
}
/** Le proposte che ho fatto io e che nessuno ha ancora deciso. */
export function scambiInAttesa() {
  const io = me()?.id; if (!io) return [];
  return scambi().filter((t) => t.stato === 'proposta' && t.da === io);
}
export async function proponiScambio(aMember, offre, chiede, crediti, nota) {
  const id = await remote.proponiScambio(base.league.id, aMember, offre, chiede, crediti, nota);
  await refresh(); return id;
}
export async function accettaScambio(id) { await remote.accettaScambio(id); await refresh(); }
export async function rifiutaScambio(id) { await remote.rifiutaScambio(id); await refresh(); }
export async function annullaScambio(id) { await remote.annullaScambio(id); await refresh(); }

// ------------------------------------------------------- mercato svincolati
export const offerte = () => L.offerte || [];
export const mercatoDisponibile = () => L.mercatoDisponibile !== false;
/** Chi non e' in nessuna rosa della lega. */
export function svincolati() {
  return memo('svincolati', () => {
    const presi = new Set();
    for (const m of base.managers) for (const r of (base.rosters[m.id] || [])) presi.add(r.playerId);
    return base.players.filter((p) => p.isActive && !p.doppioneDi && !presi.has(p.id));
  });
}
/** Le offerte aperte su un giocatore, dalla piu' alta. */
export function offertePer(playerId) {
  return offerte().filter((o) => o.playerId === playerId && o.stato === 'aperta')
    .sort((a, b) => b.crediti - a.crediti || new Date(a.creataAt) - new Date(b.creataAt));
}
/** I giocatori con una finestra aperta, quella che scade prima davanti. */
export function finestreAperte() {
  const per = new Map();
  for (const o of offerte()) {
    if (o.stato !== 'aperta') continue;
    const x = per.get(o.playerId);
    if (!x || o.crediti > x.migliore.crediti) per.set(o.playerId, { playerId: o.playerId, migliore: o, scadeAt: o.scadeAt });
  }
  return [...per.values()].map((x) => ({ ...x, offerte: offertePer(x.playerId) }))
    .sort((a, b) => new Date(a.scadeAt) - new Date(b.scadeAt));
}
export const mieOfferte = () => { const io = me()?.id; return io ? offerte().filter((o) => o.member === io && o.stato === 'aperta') : []; };
/** Quanti crediti sono gia' impegnati in offerte aperte. */
export const impegnati = () => mieOfferte().reduce((s, o) => s + o.crediti, 0);
export async function offri(playerId, crediti) { await remote.offri(base.league.id, playerId, crediti); await refresh(); }
export async function ritiraOfferta(id) { await remote.ritiraOfferta(id); await refresh(); }

// ---------------------------------------------------------------- Giudice Dati
const assertOpen = (matchId) => { const m = match(matchId); if (isFrozen(m.matchday)) throw new Error(`Giornata ${m.matchday} congelata (art. 9.2)`); return m; };
const write = (fn) => fn().catch((e) => { onError(e); refresh(); });
export function setMatch(matchId, patch) {
  assertOpen(matchId);
  // I gol non passano, da nessun chiamante. La schermata non li offre piu',
  // ma la regola sta qui perche' e' qui che vale: e' il punto dove si scrive,
  // e le regole messe solo nella schermata valgono solo per quella schermata.
  const { homeGoals: _h, awayGoals: _a, ...pulito } = patch;
  const next = { ...(g.matchOverrides[matchId] || {}), ...pulito }; g.matchOverrides[matchId] = next; notify();
  return write(() => remote.upsertMatch(matchId, next, user.id));
}
export function setAppearances(matchId, list) { assertOpen(matchId); g.appearanceOverrides[matchId] = list; notify(); return write(async () => { await remote.replaceAppearances(matchId, list); await segnaAMano(matchId); }); }
export function addEvent(matchId, ev) {
  assertOpen(matchId); const tmp = { id: `tmp${Date.now()}`, matchId, ...ev };
  g.matchEvents[matchId] = [...eventsOf(matchId), tmp].sort((a, b) => a.minute - b.minute); notify();
  return write(async () => { const row = await remote.insertEvent(matchId, ev, user.id); g.matchEvents[matchId] = g.matchEvents[matchId].map((e) => (e.id === tmp.id ? { ...e, id: row.id } : e)); await segnaAMano(matchId); });
}
export function removeEvent(matchId, eventId) { assertOpen(matchId); g.matchEvents[matchId] = eventsOf(matchId).filter((e) => e.id !== eventId); notify(); return write(async () => { await remote.deleteEvent(eventId); await segnaAMano(matchId); }); }
/**
 * La giornata e' pronta per essere chiusa?
 *
 * Serve che le partite siano finite e che di OGNUNA ci siano gli eventi: senza
 * questo controllo si chiuderebbe una giornata a meta', e l'art. 9.2 dice che
 * dopo non si rettifica piu'. Il database rifiuta comunque una giornata senza
 * nessun evento, ma quante partite abbia una giornata lo sa solo qui, che ha
 * il calendario.
 */
/*
 * DAL MARTEDI' ALLE 20:00 (035). La FSGC completa i referti dopo il fischio:
 * il 13/10 la 5ª era stata chiusa domenica sera, tre ore dopo l'ultima
 * partita, e in lega era rimasta la versione a meta'. Il database non lascia
 * chiudere prima del martedi' alle 20:00 (ora di San Marino) dopo la chiusura
 * delle formazioni, tranne al proprietario; qui si calcola la stessa ora per
 * dirlo sul tasto invece di farselo dire dall'errore.
 */
export function giornataDaChiudere(n = currentMatchday()) {
  // Una giornata prima della nascita della lega non e' roba sua: chiederne i
  // voti vorrebbe dire chiedere di calcolare una partita che non ha giocato.
  // Il dato del campionato e' globale e quella giornata puo' restare da
  // congelare per il Giudice: e' un altro mestiere, e ha la sua pagina.
  if (n < primaGiornata()) return null;
  const st = matchdayStatus(n);
  if (st === 'frozen' || st === 'open' || st === 'scheduled') return null;
  const partite = matchesOf(n);
  if (!partite.length) return null;
  const senza = partite.filter((m) => !(g.matchEvents[m.id] || []).length && !g.matchOverrides[m.id]);
  const da = chiusuraGiornata(matchday(n)?.lockAt);
  const presto = !!da && now() < da && !isOwner();
  return { giornata: n, pronta: senza.length === 0 && !presto, mancanti: senza.length, partite: partite.length, da, presto };
}

/** Chiude la giornata. Lo stato locale si aggiorna solo se il server dice di si'. */
/**
 * Cancella il profilo di chi e' entrato.
 *
 * Non tocca niente in memoria: chi chiama fa uscire l'utente subito dopo, e
 * al prossimo accesso non c'e' piu' niente da caricare. Aggiornare lo stato
 * locale di un account che non esiste piu' sarebbe lavoro per nessuno.
 */
export async function eliminaProfilo() {
  return remote.eliminaProfilo();
}

export async function chiudiGiornata(n = currentMatchday()) {
  await remote.chiudiGiornata(n);
  g.matchdayStatus[n] = 'frozen';
  notify();
}

export function freezeMatchday(n) { g.matchdayStatus[n] = 'frozen'; notify(); return write(() => remote.setMatchdayStatus(n, 'frozen', user.id)); }
export function reopenMatchday(n) { delete g.matchdayStatus[n]; notify(); return write(() => remote.setMatchdayStatus(n, null, user.id)); }
export function addContestazione(c) {
  const rec = { id: `tmp${Date.now()}`, at: now().toISOString(), by: me()?.id, status: 'open', ...c }; L.contestazioni.unshift(rec); notify();
  return write(async () => { const row = await remote.insertContestazione(base.league.id, me().id, c); rec.id = row.id; });
}
export function resolveContestazione(id, status, note) { L.contestazioni = L.contestazioni.map((c) => (c.id === id ? { ...c, status, note, resolvedAt: now().toISOString() } : c)); notify(); return write(() => remote.resolveContestazione(id, status, note)); }
export function changeLog() { return g.changeLog; }
export function contestazioni() { return L.contestazioni; }
