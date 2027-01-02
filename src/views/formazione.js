import * as S from '../state.js';
import { validateLineup, votoUfficio } from '../engine.js';
import { esc, roleChip, faccia, ROLE_NAME, badge, icon, avatar, dateIt, timeIt, fmt, voteRow, sec, plurale, t, lingua } from '../ui.js';
import { schedeRosa } from './rosa.js';
import * as M from '../formazione-mosse.js';
import { chiediDopoIlSalvataggio } from './chiedi-avvisi.js';
import { vibra, formazioneConfermata } from '../nativo.js';
import { cornice, contaCornice } from '../sponsor-cornice.js';
import { clubNella } from '../trasferiti.js';

let draft = null; let draftFor = null;
// la formazione com'era all'apertura (gia' sistemata) o all'ultima conferma: per formazioneInSospeso
let base = null;
function ensureDraft() {
  const n = S.giornataDaSchierare(); const me = S.me();
  if (!draft || draftFor !== `${n}:${me.id}`) { const l = S.lineupFor(n, me.id); draft = { formation: l.formation, starters: [...l.starters], bench: [...l.bench], captainId: l.captainId, viceCaptainId: l.viceCaptainId }; draftFor = `${n}:${me.id}`; tolti = []; bozzaSalvata = comeBozza(draft); base = null; }
  return draft;
}
/**
 * LA BOZZA SUL SERVER (046). Prima la formazione in preparazione stava solo
 * nel telefono: chi la sistemava e si dimenticava «Conferma formazione»
 * perdeva 0-3 a tavolino con la squadra pronta sullo schermo. Ora a ogni
 * modifica (non all'apertura: quella e' la proposta dell'app, non una scelta)
 * la bozza parte da sola dopo un attimo, e chi amministra la vede e la puo'
 * confermare. Conta solo come promemoria: consegnata e' solo quella confermata.
 */
let bozzaSalvata = null; let attesaBozza = null;
const comeBozza = (d) => JSON.stringify({ formation: d.formation, starters: d.starters, bench: d.bench.filter(Boolean), captainId: d.captainId || null, viceCaptainId: d.viceCaptainId || null });
function programmaBozza(n, managerId, d) {
  const corpo = comeBozza(d);
  if (corpo === bozzaSalvata) return;
  clearTimeout(attesaBozza);
  attesaBozza = setTimeout(() => { bozzaSalvata = corpo; S.salvaBozza(n, managerId, JSON.parse(corpo)); }, 1500);
}
/**
 * Ci sono modifiche alla formazione non ancora confermate? L'aggiornamento
 * silenzioso dell'app (app.js) ricarica la pagina, e la formazione in
 * preparazione vive solo qui in memoria: con modifiche in sospeso aspetta.
 */
export function formazioneInSospeso() {
  return !!draft && base !== null && comeBozza(draft) !== base;
}
const P = (id) => S.playersById.get(id);
/** Chi non e' piu' in rosa esce dalla formazione da preparare: la bozza resta
 *  in memoria anche mentre si vende dal Negozio, e la proposta puo' venire da
 *  una giornata vecchia. Lo slot resta vuoto, cosi' si vede cosa rimettere. */
let tolti = [];
function togliCeduti(d, managerId) {
  const fuori = new Set(S.fuoriRosa(managerId, [...d.starters, ...d.bench]));
  if (!fuori.size) return;
  tolti = [...new Set([...tolti, ...fuori])];
  d.starters = d.starters.map((id) => (fuori.has(id) ? null : id));
  d.bench = d.bench.filter((id) => !fuori.has(id));
  if (fuori.has(d.captainId)) d.captainId = null; if (fuori.has(d.viceCaptainId)) d.viceCaptainId = null;
}

/** Segnature del campo. viewBox 100x136: il disegno si stira col riquadro,
 *  ma vector-effect tiene le linee dello stesso spessore. */
const CAMPO = `<svg class="campo" viewBox="0 0 100 136" preserveAspectRatio="none" aria-hidden="true">
  <rect x="2" y="2" width="96" height="132" rx="2"/>
  <path d="M2 68h96"/><circle cx="50" cy="68" r="15"/><circle cx="50" cy="68" r="1.4" fill="rgba(255,255,255,.55)"/>
  <rect x="26" y="2" width="48" height="20"/><rect x="38" y="2" width="24" height="8"/>
  <rect x="26" y="114" width="48" height="20"/><rect x="38" y="126" width="24" height="8"/>
  <path d="M38 22a12 9 0 0 0 24 0"/><path d="M38 114a12 9 0 0 1 24 0"/>
  <path d="M2 7a5 5 0 0 0 5-5"/><path d="M98 7a5 5 0 0 1-5-5"/>
  <path d="M2 129a5 5 0 0 1 5 5"/><path d="M98 129a5 5 0 0 0-5 5"/>
</svg>`;
const clubOf = (id) => S.clubsById.get(P(id).clubId);

/** Riga di panchina. Prima erano tre tasti da 21px e il nome che andava a capo;
 *  ora la faccia e' la stessa del campo e l'ordine si sposta con due soli tasti
 *  (togli e sostituisci stanno nel foglio, come per gli slot in campo).
 *  Il segno "1º" marca chi entra per primo in quel ruolo: e' l'unica cosa che
 *  l'ordine della panchina decide davvero (art. 8.2). */
/**
 * LA PANCHINA A CARTE (Alex, 25/12: «quella che abbiamo ora non era veloce o
 * facile»). Prima era una lista con le frecce su e giu' e le scritte tagliate.
 * Ora ogni giocatore e' una carta: un tocco apre chi puo' prendere il suo
 * posto, e i puntini si trascinano su un'altra carta o sul campo. Tutto quello
 * che si fa trascinando si fa anche toccando.
 * `num` e' l'ordine d'ingresso fra le riserve dello stesso ruolo, l'unico che
 * conta (art. 8.2): si scrive solo se in quel ruolo ce n'e' piu' d'una.
 */
function carta(id, attr, { num = 0, sotto = '', presa = '', ferma = false, lampo = false } = {}) {
  const f = S.fuori(id, nAvv);
  const dentro = `${faccia(P(id), clubOf(id))}<b>${esc(P(id).lastName)}</b>${sotto || (f && !ferma ? `<i class="squal" title="${esc(f.motivo)}">${t(f.etichetta)}</i>${avvChip(id)}` : `${fmChip(id)}${avvChip(id)}`)}${num ? `<i class="num" title="${t('Ordine d\'ingresso fra le riserve del ruolo')}">${num}º</i>` : ''}`;
  return `<div class="carta${lampo ? ' appena' : ''}">${ferma ? `<div class="carta-t" ${attr}>${dentro}</div>` : `<button class="carta-t" ${attr}>${dentro}</button>`}${presa ? `<span class="presa" data-presa="${presa}" aria-hidden="true"></span>` : ''}</div>`;
}
/** La panchina in ordine di ruolo, coi posti veri (`k`) e il numero d'ingresso. */
function panchinaPerRuolo(bench) {
  const quanti = {}; const visti = {};
  for (const id of bench) if (id) quanti[ruoloDi(id)] = (quanti[ruoloDi(id)] || 0) + 1;
  return bench.map((id, k) => ({ id, k })).filter((x) => x.id)
    .sort((a, b) => (M.RUOLI.indexOf(ruoloDi(a.id)) - M.RUOLI.indexOf(ruoloDi(b.id))) || a.k - b.k)
    .map((x) => { const r = ruoloDi(x.id); visti[r] = (visti[r] || 0) + 1; return { ...x, num: quanti[r] > 1 ? visti[r] : 0 }; });
}

const ruoloDi = (id) => P(id)?.role;
const perQuot = (a, b) => P(b).quotation - P(a).quotation;
const perRuolo = (a, b) => (M.RUOLI.indexOf(ruoloDi(a)) - M.RUOLI.indexOf(ruoloDi(b))) || perQuot(a, b);
let appena = new Set();
/**
 * LA FANTAMEDIA (Alex, 23/10): «sotto i personaggi una fantamedia, cosi' chi
 * non conosce bene i calciatori puo' basarsi sulle statistiche». E' la media
 * dei fantavoti nelle partite giocate fin qui (S.rendimento), senza quelle
 * senza voto. Sotto il 6 in rosso, dal 7 in verde: si legge senza leggere.
 */
const fmDi = (id) => S.rendimento(id);
const fmClasse = (m) => (m == null ? 'fm-nd' : m >= 7 ? 'fm-su' : m < 6 ? 'fm-giu' : '');
const fmNum = (m) => (m == null ? '–' : fmt(m, 2));
const fmChip = (id) => { const r = fmDi(id); return `<i class="fm ${fmClasse(r.media)}" title="${r.media == null ? t('Nessun voto finora') : t('Fantamedia in {partite}', { partite: plurale(r.presenze, t('partita'), t('partite')) })}">FM ${fmNum(r.media)}</i>`; };
const fmTesto = (id) => { const r = fmDi(id); return r.media == null ? '<span class="fm-t fm-nd">FM –</span>' : `<span class="fm-t ${fmClasse(r.media)}">FM ${fmNum(r.media)}</span> ${t('in {n}', { n: r.presenze })}`; };
/**
 * CON CHI GIOCA. Dalle risposte alla storia «Dite la vostra» (10/11): «inserire
 * le partite che devono affrontare i giocatori nella sezione della formazione».
 * Per ogni giocatore la partita della sua squadra nella giornata da schierare:
 * «vs FOL» in casa, «@ FOL» fuori. Senza partita (riposo, rinvio) «riposa».
 * La giornata la fissa il render (nAvv), cosi' panchina e fogli dicono lo stesso.
 */
let nAvv = 0;
export function avversario(id, n = nAvv) {
  const c = clubNella(P(id), n); if (!c || !n) return null;
  const m = S.matchesOf(n).find((x) => x.homeClubId === c || x.awayClubId === c);
  if (!m) return { riposo: true };
  const casa = m.homeClubId === c; const club = S.clubsById.get(casa ? m.awayClubId : m.homeClubId);
  return club ? { casa, club } : null;
}
const avvChip = (id) => {
  const a = avversario(id); if (!a) return '';
  if (a.riposo) return `<i class="avv riposo">${t('riposa')}</i>`;
  return `<i class="avv" title="${esc(t(a.casa ? 'In casa contro {club}' : 'In trasferta contro {club}', { club: a.club.name }))}">${a.casa ? 'vs' : '@'} ${esc(a.club.shortName)}</i>`;
};
const avvTesto = (id) => {
  const a = avversario(id); if (!a) return '';
  if (a.riposo) return `<span class="avv-t">${t('riposa')}</span> · `;
  return `<span class="avv-t">${esc(t(a.casa ? 'vs {club} in casa' : 'vs {club} fuori', { club: a.club.name }))}</span> · `;
};
/** «FOL – <b>TFI</b>»: la partita in corto, in neretto la squadra del giocatore. */
const partitaCorta = (id) => {
  const a = avversario(id); if (!a) return esc(clubOf(id).name);
  if (a.riposo) return `${esc(clubOf(id).name)} · ${t('riposa')}`;
  const io = `<strong>${esc(clubOf(id).shortName)}</strong>`; const loro = esc(a.club.shortName);
  return a.casa ? `${io} – ${loro}` : `${loro} – ${io}`;
};
/** Chi scegliere prima: chi ha la fantamedia piu' alta, poi la quotazione. */
const perFm = (a, b) => ((fmDi(b).media ?? -1) - (fmDi(a).media ?? -1)) || perQuot(a, b);
const slotsByRole = (d) => M.posti(d, ruoloDi);
/** `recupera` va passato solo quando si cambia modulo: e' li' che un titolare
 *  resta fuori senza averlo deciso, e ripescarlo in panchina evita di perderlo.
 *  A render invariato il ripescaggio non faceva nulla comunque (`before` e i
 *  titolari ricalcolati coincidono), ma tenerlo esplicito evita che un domani
 *  un render qualsiasi si riempia la panchina da solo. */
function normalize(d, recupera = false) {
  const before = d.starters.filter(Boolean); const s = slotsByRole(d); d.starters = [...s.P, ...s.D, ...s.C, ...s.A];
  // chi esce dal modulo va in panchina se c'è posto (art. 8.1: 7 panchinari)
  if (recupera) for (const id of before) if (!d.starters.includes(id) && !d.bench.includes(id) && d.bench.filter(Boolean).length < 7) d.bench.push(id);
  if (d.bench.length > 7) d.bench.length = 7;
  if (d.captainId && !d.starters.includes(d.captainId)) d.captainId = null; if (d.viceCaptainId && !d.starters.includes(d.viceCaptainId)) d.viceCaptainId = null;
}
/** Riempie gli slot vuoti con i migliori del ruolo non ancora schierati (quotazione). */
function autofill(d, rosterIds) {
  const s = slotsByRole(d); const used = new Set([...d.starters, ...d.bench].filter(Boolean));
  for (const r of ['P', 'D', 'C', 'A']) s[r] = s[r].map((id) => { if (id) return id; const pick = rosterIds.filter((x) => P(x).role === r && !used.has(x)).sort((a, b) => P(b).quotation - P(a).quotation)[0] || null; if (pick) used.add(pick); return pick; });
  d.starters = [...s.P, ...s.D, ...s.C, ...s.A];
}

/**
 * DA DOVE VENGONO I VOTI. Alex, 10/10: «un 18,5 in campo, e non si sa
 * perche'». Sotto la panchina, chi ha gia' il voto, dal piu' alto: voto base,
 * ogni bonus e malus con la sua regola, e il capitano col suo raddoppio — lo
 * stesso dettaglio della pagina Voti, senza doverci andare. Il primo e'
 * gia' aperto, gli altri si aprono col tocco. Chi e' senza voto (art. 8.6) non ha
 * niente da spiegare e resta fuori.
 */
function daDoveVengono(esito, voti) {
  const giocato = esito.rows.filter((r) => !r.official && !r.isSV);
  if (!giocato.length) return '';
  giocato.sort((a, b) => b.fantaVote - a.fantaVote);
  const righe = giocato.map((r, i) => {
    const pl = P(r.playerId); const vero = voti?.get(r.playerId);
    const voci = [...(r.breakdown || [])];
    const grezzo = r1(r.fantaVote - r.baseVote) - r1((vero?.fantaVote ?? r.fantaVote) - r.baseVote);
    if (r.isCaptain && grezzo) voci.push({ label: t('Capitano'), note: t('bonus e malus raddoppiati · art. 6'), value: grezzo });
    const sub = r.subFor ? `<div class="vnota-sub">${t('Entrato dalla panchina al posto di <b>{nome}</b>, senza voto (art. 8.2)', { nome: esc(P(r.subFor).name) })}</div>` : '';
    return voteRow(pl, S.clubsById.get(pl.clubId), { ...vero, fantaVote: r.fantaVote, breakdown: voci, isSV: false },
      { expanded: i === 0, captain: r.isCaptain, extra: sub });
  }).join('');
  return `${sec(t('Da dove vengono i voti'), t('tocca un giocatore'))}
      <div class="vlist voti-spiegati">${righe}</div>`;
}
const r1 = (x) => Math.round(x * 10) / 10;

/**
 * PANCHINA SCOPERTA. Dalla 6ª un titolare senza voto e senza sostituto e' un
 * buco e conta 0 (art. 8.6, Alex 13/10): se in panchina non c'e' nessuno di
 * un ruolo che hai in campo, quel ruolo non ha rete. Non blocca la consegna —
 * puo' essere una scelta — ma lo si dice prima, non a giornata finita.
 */
const UNO = { P: 'portiere', D: 'difensore', C: 'centrocampista', A: 'attaccante' };
const uno = (r) => t(UNO[r]);
/** Il ruolo al singolare con la maiuscola, sullo slot vuoto. In italiano
 *  resta il taglio di sempre di ROLE_NAME («Difensor»); nelle altre lingue il
 *  singolare intero. */
const tronco = (r) => (lingua() === 'it' ? ROLE_NAME[r].slice(0, -1).replace('Portier', 'Portiere') : uno(r).replace(/^./, (c) => c.toUpperCase()));
/** Da dove viene la proposta (S.lineupFor().source): «giornata 3» si traduce. */
const daDove = (src) => { const g = /^giornata (\d+)$/.exec(src || ''); return g ? t('giornata {n}', { n: g[1] }) : src; };
function scoperta(d, n) {
  const ruolo = (id) => S.playersById.get(id)?.role;
  const inCampo = new Set(d.starters.filter(Boolean).map(ruolo));
  const inPanchina = new Set(d.bench.filter(Boolean).map(ruolo));
  const senza = ['P', 'D', 'C', 'A'].filter((r) => inCampo.has(r) && !inPanchina.has(r));
  if (!senza.length) return '';
  const v = votoUfficio(S.rules(), n);
  const conta = v ? t('vale {v} d\'ufficio', { v: fmt(v) }) : t('è un buco e conta 0');
  const ne = ` ${t('né')} `;
  const chi = senza.map(uno).join(senza.length > 2 ? ', ' : ne).replace(/, ([^,]*)$/, `${ne}$1`);
  return `<div class="warn info panchina-scoperta">${icon('warn', 'ic sm')}<span>${t('<b>In panchina non hai nessun {chi}.</b> Se un titolare di {ruoli} non gioca, nessuno lo sostituisce: {conta} (art. 8.6).', { chi, ruoli: senza.length > 1 ? t('quei ruoli') : t('quel ruolo'), conta })}</span></div>`;
}

export const formazione = {
  title: 'Formazione', sub: () => t('Rosa · Formazione'),
  serveSquadra: true,   // senza una squadra in questa lega: app.js mostra «Non fai parte di questa lega»
  render() {
    // MENTRE SI GIOCA QUESTA SCHERMATA NON E' PIU' L'EDITOR: e' la squadra in
    // campo. Si guarda la formazione consegnata per la giornata in corso, coi
    // voti che arrivano mano a mano. Prima qui c'era solo un avviso, e la
    // squadra che stava giocando non si vedeva da nessuna parte — ed e' la
    // cosa che si apre l'app per guardare, la domenica pomeriggio.
    //
    // La prossima giornata non si schiera lo stesso: il divieto vero sta in
    // saveLineup, perche' una regola messa solo nella schermata vale solo per
    // quella schermata.
    const me = S.me();
    const b = S.schieramentoBloccato();
    const n = b ? b.inGioco : S.giornataDaSchierare(); nAvv = n; const md = S.matchday(n); const st = S.matchdayStatus(n);
    const locked = st !== 'open' && st !== 'scheduled';
    const d = b ? S.lineupFor(n, me.id) : (() => { const x = ensureDraft(); if (!locked) togliCeduti(x, me.id); normalize(x); if (base === null) base = comeBozza(x); return x; })();
    if (locked || b) tolti = [];
    // I voti ci sono solo a giornata cominciata, e arrivano una partita per
    // volta: chi non ha ancora giocato semplicemente non ce l'ha.
    //
    // In campo si mostra il numero CHE CONTA, non il voto grezzo: il capitano
    // raddoppia bonus e malus (art. 6), quindi un portiere da 1,5 sulla
    // fascia di capitano nel totale pesa -2,5. Mostrare 1,5 e sommare -2,5
    // faceva un conto che non tornava — ed e' la prima cosa che si guarda.
    const voti = locked ? S.ratingsOf(n) : null;
    const esito = locked ? S.lineupResult(n, me.id) : null;
    const perTitolare = new Map();
    if (esito) esito.rows.forEach((r, i) => perTitolare.set(esito.lineup.starters[i], r));
    const grezzo = (id) => { const r = voti && voti.get(id); return r ? `<i class="fvc${r.isSV ? ' sv' : ''}">${r.isSV ? 'S.V.' : fmt(r.fantaVote)}</i>` : ''; };
    const voto = (id) => {
      const r = perTitolare.get(id);
      if (!r) return grezzo(id);
      if (r.official) return '';                       // non ha ancora giocato
      if (r.subFor === id) return `<i class="fvc sv" title="${t('Senza voto: al suo posto entra un panchinaro (art. 8.2)')}">&#8646;</i>`;
      return `<i class="fvc${r.isCaptain ? ' cap' : ''}"${r.isCaptain ? ` title="${t('Capitano: bonus e malus raddoppiati (art. 6)')}"` : ''}>${fmt(r.fantaVote)}</i>`;
    };
    const s = slotsByRole(d); const errors = validateLineup({ ...d, starters: d.starters.filter(Boolean), bench: d.bench.filter(Boolean) }, S.playersById);
    const saved = S.savedLineup(n, me.id);
    // consegnata e mai toccata dopo: non serve confermarla di nuovo, e il tasto lo dice
    const giaConfermata = !!saved && comeBozza({ ...saved, bench: saved.bench || [] }) === comeBozza(d);
    const rosa = S.rosaIncompletaPerSchierare(me.id);
    const daFare = !b && !locked && (!!rosa || !giaConfermata);
    const fx = S.myFixture(n, me.id); const opp = fx ? S.managersById.get(fx.homeManagerId === me.id ? fx.awayManagerId : fx.homeManagerId) : null;
    // chi si e' appena mosso lampeggia un attimo: si vede dove e' finito
    const lampo = appena; appena = new Set();
    const slot = (id, role, i) => id
      ? `<div class="slot${lampo.has(id) ? ' appena' : ''}" data-slot="${role}:${i}"><span class="av faccia">${d.captainId === id ? '<span class="cap">C</span>' : d.viceCaptainId === id ? '<span class="cap">V</span>' : ''}${avatar(P(id), S.clubsById.get(P(id).clubId))}${roleChip(role)}${!locked && S.fuori(id, n) ? `<span class="squal-x" title="${esc(S.fuori(id, n).motivo)}">${t(S.fuori(id, n).sigla)}</span>` : ''}</span><b>${esc(P(id).lastName)}</b>${!locked ? `${fmChip(id)}${avvChip(id)}` : voto(id)}</div>`
      : `<div class="slot vuoto" data-slot="${role}:${i}"><span class="av">+</span><b>${tronco(role)}</b></div>`;
    const line = (role) => `<div class="line" data-line="${role.toLowerCase()}">${s[role].map((id, i) => slot(id, role, i)).join('')}</div>`;
    const bench = Array.from({ length: 7 }, (_, i) => d.bench[i] || null);
    const editabile = !b && !locked;
    const inTribuna = editabile ? M.tribuna(d, S.rosterIds(me.id).filter((id) => P(id)?.isActive)).sort(perRuolo) : [];
    const ruoliPanca = new Set(bench.filter(Boolean).map(ruoloDi));
    return `<main class="a-body">
      ${schedeRosa('formazione')}
      <div class="a-card a-fase">
        <div class="r"><p><b>${t('Giornata {n}', { n })}</b>${opp ? ` · ${esc(me.teamName)} – ${esc(opp.teamName)}` : ''}</p>
          ${locked ? badge('live') : badge('open')}</div>
        <div class="fase-lock">${icon('clock', 'ic sm')}<span>${locked ? t('bloccata da') : t('si chiude')} <b>${dateIt(md.lockAt)} ${timeIt(md.lockAt)}</b></span>
          <span class="sep"></span>${saved ? `<span>${t('salvata {quando}', { quando: `${dateIt(saved.submittedAt)} ${timeIt(saved.submittedAt)}` })}</span>` : `<span class="da-fare">${t('da consegnare')}</span>`}</div>
        ${!saved && !locked ? `<p class="small muted">${t(S.aPunti() ? '<b>Se non consegni, la giornata vale zero</b> (art. 8.4). Quella qui sotto è solo una proposta — {proposta} — e non conta finché non la confermi.' : '<b>Se non consegni, la partita è persa 0-3 a tavolino</b> (art. 8.4). Quella qui sotto è solo una proposta — {proposta} — e non conta finché non la confermi.', { proposta: S.lineupFor(n, me.id).source === 'ufficio' ? t('il 4-4-2 con le quotazioni più alte') : t('l\'ultima che hai schierato ({da})', { da: daDove(S.lineupFor(n, me.id).source) }) })}</p>` : ''}
        ${tolti.length && !locked ? `<p class="small muted ceduti">${t(tolti.length === 1 ? '<b>{nomi}</b> non è più nella tua rosa: l\'abbiamo tolto dalla formazione. Scegli chi mettere al suo posto e conferma.' : '<b>{nomi}</b> non sono più nella tua rosa: li abbiamo tolti dalla formazione. Scegli chi mettere al loro posto e conferma.', { nomi: tolti.map((id) => esc(P(id) ? P(id).name : id)).join(', ') })}</p>` : ''}
        ${(() => {
    // CONSEGNATA COL LISTONE DI PRIMA (23/10, Faustina): il 17/10 Piscitella
    // e' passato da centrocampista ad attaccante, e una formazione 3-4-3
    // consegnata il 12/10 e' diventata un 3-3-4 senza che nessuno lo dicesse.
    // Il server l'aveva controllata quando e' arrivata; qui si ricontrolla coi
    // ruoli di adesso, e chi e' ancora in tempo lo sa.
    if (!saved || locked || b) return '';
    const err = validateLineup({ ...saved, starters: (saved.starters || []).filter(Boolean), bench: (saved.bench || []).filter(Boolean) }, S.playersById, S.rules());
    return err.length ? `<div class="warn block consegnata-vecchia">${icon('warn', 'ic sm')}<span>${t('<b>La formazione che hai consegnato non torna più</b> ({errori}): dopo la consegna è cambiato qualcosa nel listone, per esempio il ruolo di un giocatore. Sistemala qui sotto e riconferma.', { errori: err.map(esc).join(' · ') })}</span></div>` : '';
  })()}
        ${!saved && locked ? `<p class="small muted">${t(S.aPunti() ? '<b>Formazione non consegnata</b>: la giornata vale zero (art. 8.4). Quella qui sotto non conta, è solo l\'ultima proposta.' : '<b>Formazione non consegnata</b>: la partita è persa 0-3 a tavolino (art. 8.4). Quella qui sotto non conta, è solo l\'ultima proposta.')}</p>` : ''}
        ${b ? (() => {
    // DA DOVE VIENE IL NUMERO. Con due voti sul campo il totale e' "quanto
    // farei se la giornata finisse adesso": chi non ha ancora giocato conta
    // come un titolare senza sostituto (art. 8.6: 0 dalla 6ª, 5,5 fino alla
    // 5ª). Senza dirlo, quel numero sembra sbagliato.
    const res = esito;
    const mancano = b.mancanti === 1 ? t('Manca una partita') : t('Mancano {n} partite su {tot}', { n: b.mancanti, tot: b.partite });
    if (!res) return `<p class="small muted">${t('{mancano}: la formazione della {g}ª si apre a giornata finita.', { mancano, g: b.giornata })}</p>`;
    const ufficio = res.rows.filter((r) => r.official).length;
    // fino alla 5ª 5,5 d'ufficio, dalla 6ª 0 (art. 8.6): lo dice la riga stessa
    const valeUfficio = res.rows.find((r) => r.official)?.fantaVote || 0;
    const conVoto = res.rows.length - ufficio;
    const cambi = res.subsApplied.length;
    const conIlVoto = t(conVoto === 1 ? '<b>{n} su {tot}</b> ha il voto' : '<b>{n} su {tot}</b> hanno il voto', { n: conVoto, tot: res.rows.length });
    const entrati = cambi ? ` · ${cambi === 1 ? t('1 entrato dalla panchina') : t('{n} entrati dalla panchina', { n: cambi })}` : '';
    const dUfficio = !ufficio ? ''
      : ` · ${ufficio === 1
        ? (valeUfficio ? t('uno vale {v} d\'ufficio finché non gioca (art. 8.6)', { v: fmt(valeUfficio) }) : t('uno conta 0 finché non gioca (art. 8.6)'))
        : (valeUfficio ? t('{n} valgono {v} d\'ufficio finché non giocano (art. 8.6)', { n: ufficio, v: fmt(valeUfficio) }) : t('{n} contano 0 finché non giocano (art. 8.6)', { n: ufficio }))}`;
    return `<div class="fase-punti"><span>${t('Punti se finisse adesso')}</span><b>${fmt(res.total)}</b></div>
        <p class="small muted">${conIlVoto}${entrati}${dUfficio}.</p>
        <p class="small muted">${t('{mancano}: i voti arrivano mano a mano, e la formazione della {g}ª si apre a giornata finita.', { mancano, g: b.giornata })}</p>`;
  })() : ''}
      </div>
      <div class="a-sec"><b>${b ? t('In campo') : t('Modulo')}</b><span>${t('{modulo} · titolari {n}/11', { modulo: esc(d.formation), n: d.starters.filter(Boolean).length })}</span></div>
      ${/* IL MODULO SI CAMBIA A OGNI GIORNATA (Alex, 10/10). Mentre si gioca i
          tasti sparivano, e sembrava che il modulo non si potesse scegliere:
          ora restano in vista, spenti, e una riga dice quando si riaprono. */
    b ? `<p class="small muted nota">${t('Il modulo si cambia a ogni giornata: scegli quello della {g}ª quando si apre la sua formazione, a {n}ª finita.', { g: b.giornata, n: b.inGioco })}</p>
      <div class="moduli spenti" aria-hidden="true">${S.rules().modules.map((m) => `<span class="chip mod${m === d.formation ? ' on' : ''}">${m}</span>`).join('')}</div>`
    : `<p class="small muted nota">${t('Si cambia a ogni giornata: {n} moduli, la rosa li copre tutti.', { n: S.rules().modules.length })}</p>
      <div class="moduli" data-modules>${S.rules().modules.map((m) => `<button class="chip mod${m === d.formation ? ' on' : ''}" data-mod="${m}" ${locked ? 'disabled' : ''}>${m}</button>`).join('')}</div>`}
      ${cornice(`<div class="pitch-wrap"><div class="pitch${!locked ? ' con-avv' : ''}">${CAMPO}${line('P')}${line('D')}${line('C')}${line('A')}</div></div>`, S.sponsorCornice(), 'formazione')}
      ${!locked && !b ? `<p class="small muted nota fm-nota">${t('<b>FM</b> è la fantamedia: la media dei fantavoti nelle partite giocate fin qui. <span class="fm-su">Verde</span> da 7 in su, <span class="fm-giu">rossa</span> sotto il 6.')} ${t('Sotto, la partita della giornata: <b>vs</b> in casa, <b>@</b> fuori.')}</p>` : ''}
      <div class="a-sec sec-panca"><b>${t('Panchina')}</b><span class="copertura">${editabile ? M.RUOLI.map((r) => `<i class="${ruoliPanca.has(r) ? '' : 'manca'}" title="${ruoliPanca.has(r) ? t('{ruolo} in panchina', { ruolo: uno(r) }) : t('nessun {ruolo} in panchina', { ruolo: uno(r) })}">${r}</i>`).join('') : ''}${bench.filter(Boolean).length}/7</span><button class="come-panca" data-come-panca>${t('Come funziona')}${icon('chev', 'ic sm')}</button></div>
      ${editabile ? `<p class="small muted nota">${t('Tocca per cambiare, trascina i puntini per spostare.')}</p>` : ''}
      <div class="panca">${panchinaPerRuolo(bench).map(({ id, k, num }) => carta(id, `data-bench="${k}"`, { num, sotto: locked || b ? grezzo(id) || avvChip(id) : '', presa: editabile ? `panca:${k}` : '', ferma: !editabile, lampo: lampo.has(id) })).join('')}${Array.from({ length: 7 - d.bench.filter(Boolean).length }, (_, i) => (editabile
    ? `<div class="carta vuota"><button class="carta-t" data-bench="${d.bench.length + i}" aria-label="${t('Aggiungi un panchinaro')}"><span class="av-ph">+</span><b>${t('Aggiungi')}</b></button></div>`
    : `<div class="carta vuota"><div class="carta-t"><span class="av-ph">–</span><b>${t('posto libero')}</b></div></div>`)).join('')}</div>
      ${editabile && d.bench.length < 7 && inTribuna.length ? `<button class="a-btn ghost completa" id="completa-panchina">${icon('userplus', 'ic sm')}${t('Completa la panchina · {posti}', { posti: 7 - d.bench.length === 1 ? t('1 posto libero') : t('{n} posti liberi', { n: 7 - d.bench.length }) })}</button>` : ''}
      ${editabile && inTribuna.length ? `<div class="a-sec"><b>${t('Tribuna')}</b><span>${inTribuna.length === 1 ? t('1 non convocato') : t('{n} non convocati', { n: inTribuna.length })}</span></div>
      <p class="small muted nota">${t('Non giocano questa giornata. Tocca per mandarli in campo o in panchina.')}</p>
      <div class="tribuna">${inTribuna.map((id) => carta(id, `data-trib="${id}"`, { presa: `trib:${id}`, lampo: lampo.has(id) })).join('')}</div>` : ''}
      ${esito ? daDoveVengono(esito, voti) : ''}
      ${!b && !locked ? scoperta(d, n) : ''}
      ${!b && !locked && rosa ? `<div class="warn block rosa-incompleta">${icon('warn', 'ic sm')}<span>${t('<b>Rosa incompleta: {ha} su {serve}.</b> Nella lega pubblica la formazione si consegna con tutti i {serve} giocatori: {manca}. Puoi ancora comprarli.', { ha: rosa.ha, serve: rosa.serve, manca: rosa.mancano === 1 ? t('te ne manca 1') : t('te ne mancano {n}', { n: rosa.mancano }) })}</span></div>` : ''}
      ${/* IL TASTO SEMPRE IN VISTA (Alex, 25/12). Stava due schermate sotto il
           campo: chi vedeva gli undici gia' schierati pensava di aver finito.
           Finche' c'e' qualcosa da fare resta attaccato in fondo, col motivo
           se e' spento; a formazione confermata torna al suo posto. */
    `<div class="conferma${daFare ? ' fissa' : ''}">
      ${errors.length ? `<div class="warn block">${icon('warn', 'ic sm')}<span>${errors.map(esc).join(' · ')}</span></div>` : ''}
      ${b
    ? `<a class="a-btn" href="#/voti/${n}" style="text-decoration:none">${icon('votes', 'ic sm')}${t('Voti della {n}ª', { n })}</a>
      <a class="a-btn sec" href="#/formazioni/${n}" style="text-decoration:none">${icon('users', 'ic sm')}${t('Le formazioni degli altri')}</a>`
    : !locked && rosa
    ? `<a class="a-btn" id="completa-rosa" href="#/negozio" style="text-decoration:none">${icon('cart', 'ic sm')}${t('Completa la rosa · {ha}/{serve}', { ha: rosa.ha, serve: rosa.serve })}</a>`
    : !locked && giaConfermata
    ? `<button class="a-btn sec gia-confermata" id="confirm" data-gia="1">${icon('check', 'ic sm')}${t('Formazione già confermata')}</button>`
    : `<button class="a-btn" id="confirm" ${locked || errors.length ? 'disabled' : ''}>${icon('check', 'ic sm')}${locked ? t('Formazione bloccata') : t(saved ? 'Conferma modifiche · {n}/11' : 'Conferma formazione · {n}/11', { n: d.starters.filter(Boolean).length })}</button>`}
      </div>`}
      <p class="small muted" style="text-align:center">${b ? t('La formazione della {g}ª si apre quando la {n}ª è finita.', { g: b.giornata, n }) : `${S.legaPubblica() && saved && !locked ? `${t('<b>Resta valida anche per le prossime giornate</b>: la riconfermi solo se la cambi.')} ` : ''}${t('Tocca un titolare per cambiarlo o dargli la fascia: il capitano raddoppia bonus e malus (art. 6).')}`}</p>
    </main>`;
  },
  mount(root, ctx) {
    contaCornice(root);   // la cornice dello sponsor (081), se c'e'
    if (S.schieramentoBloccato()) return;   // la schermata e' un avviso, non ha niente da agganciare
    const d = ensureDraft(); const n = S.giornataDaSchierare(); const me = S.me(); const st = S.matchdayStatus(n);
    if (st !== 'open' && st !== 'scheduled') return;
    programmaBozza(n, me.id, d);
    const rosterIds = S.rosterIds(me.id).filter((id) => P(id)?.isActive);
    const sq = (id) => !!S.fuori(id, n);
    const nome = (id) => esc(P(id).name);
    const cognome = (id) => P(id)?.lastName || '';

    // ---- I FOGLI. Ogni riga e' una mossa intera: un tocco e il cambio e'
    // fatto, chi esce va dove deve andare (panchina o tribuna) e lo si dice.
    // Prima chi stava in panchina compariva spento («gia' schierato») e per
    // cambiare un titolare bisognava toglierlo e poi scegliere: due passi, e se
    // ci si fermava a meta' il posto restava vuoto.
    const riga = (id, mossa, nota = '') => `<button ${mossa}>${faccia(P(id), clubOf(id))}<span><b>${nome(id)}</b><span>${partitaCorta(id)}${nota ? ` · ${nota}` : ''}${sq(id) ? ` · <b class="squal-t">${t('squalificato')}</b>` : ''}</span></span>${fmChip(id)}</button>`;
    const libero = (mossa, r) => `<button ${mossa}><span class="av-ph">+</span><span><b>${t('Posto libero')}</b><span>${t('manca un {ruolo}', { ruolo: uno(r) })}</span></span><span class="tag vuoto">${t('libero')}</span></button>`;
    const gruppo = (titolo, righe) => (righe.length ? `<p class="pl-gruppo">${titolo}</p><div class="plist cambio">${righe.join('')}</div>` : '');
    const testa = (id, sotto) => `<div class="cambio-testa">${faccia(P(id), clubOf(id))}<span><b>${nome(id)}</b><span>${sotto}</span></span></div>`;
    const inCampo = (r, i, pid) => `data-m="campo" data-r="${r}" data-i="${i}" data-pid="${pid}"`;
    const inPanca = (pos, pid) => `data-m="panca" data-pos="${pos}" data-pid="${pid}"`;
    const panchinari = (r) => d.bench.map((x, k) => [x, k]).filter(([x]) => !r || ruoloDi(x) === r);
    const fuori = (r) => M.tribuna(d, rosterIds).filter((x) => !r || ruoloDi(x) === r).sort(r ? perFm : perRuolo);

    const apri = (html) => {
      ctx.sheet(html, { chiudi: true });
      document.getElementById('sheet').onclick = (ev) => { const tasto = ev.target.closest('[data-m]'); if (tasto && !tasto.disabled) esegui(tasto.dataset); };
    };
    /** Il titolare nel posto `i` del ruolo `r`: fascia, e chi entra al posto suo. */
    const foglioTitolare = (r, i, id) => apri(`${testa(id, t('Titolare · {ruolo}', { ruolo: uno(r) }))}
      <div class="fascia"><button class="chip${d.captainId === id ? ' on' : ''}" data-m="cap" data-pid="${id}">${icon('star', 'ic sm')}${d.captainId === id ? t('Capitano ✓') : t('Capitano')}</button><button class="chip${d.viceCaptainId === id ? ' on' : ''}" data-m="vice" data-pid="${id}">${icon('star', 'ic sm')}${d.viceCaptainId === id ? t('Vice ✓') : t('Vice')}</button></div>
      <p class="sheet-sub cambio-domanda">${t('Chi entra al posto suo? Un tocco e il cambio è fatto.')}</p>
      ${gruppo(t('Dalla panchina · {nome} va a sedersi al suo posto', { nome: cognome(id) }), panchinari(r).map(([x, k]) => riga(x, inCampo(r, i, x), t('in panchina'))))}
      ${gruppo(t('Dalla tribuna · {nome} va in tribuna', { nome: cognome(id) }), fuori(r).map((x) => riga(x, inCampo(r, i, x))))}
      ${!panchinari(r).length && !fuori(r).length ? `<p class="small muted">${t('In rosa non hai altri {ruoli}.', { ruoli: ROLE_NAME[r].toLowerCase() })}</p>` : ''}
      <div class="foglio-azioni">
        ${d.bench.length < 7 ? `<button class="a-btn sec" data-m="in-panca" data-r="${r}" data-i="${i}">${t('Mandalo in panchina')}</button>` : ''}
        <button class="a-btn ghost" data-m="via-campo" data-r="${r}" data-i="${i}">${icon('out', 'ic sm')}${t('Togli dalla formazione')}</button>
      </div>`);
    /** Un posto vuoto in campo. */
    const foglioVuoto = (r, i) => apri(`<h3>${t('Scegli il {ruolo}', { ruolo: uno(r) })}</h3>
      ${gruppo(t('Dalla panchina'), panchinari(r).map(([x, k]) => riga(x, inCampo(r, i, x), t('in panchina'))))}
      ${gruppo(t('Dalla tribuna'), fuori(r).map((x) => riga(x, inCampo(r, i, x))))}
      ${!panchinari(r).length && !fuori(r).length ? `<p class="small muted">${t('In rosa non hai altri {ruoli}: comprane uno dal Negozio.', { ruoli: ROLE_NAME[r].toLowerCase() })}</p>` : ''}`);
    /** Il panchinaro al posto `pos`: prima chi puo' lasciargli il posto in campo,
     *  poi chi della tribuna puo' prendere il suo. Stesso ruolo in vista, gli
     *  altri ruoli dietro un tocco: la lista corta si sceglie a colpo d'occhio. */
    const foglioPanchinaro = (pos, id) => {
      const r = ruoloDi(id); const s = slotsByRole(d); const ruoli = ROLE_NAME[r].toLowerCase();
      const altri = fuori(null).filter((x) => ruoloDi(x) !== r);
      const compagni = panchinari(r).filter(([x]) => x !== id);
      apri(`${testa(id, `${t('Panchina · {ruolo}', { ruolo: uno(r) })} · ${avvTesto(id)}${fmTesto(id)}`)}
        ${gruppo(t('Mandalo in campo al posto di…'), s[r].map((x, i) => (x ? riga(x, inCampo(r, i, id)) : libero(inCampo(r, i, id), r))))}
        ${gruppo(t('Metti in panchina al posto suo'), fuori(r).map((x) => riga(x, inPanca(pos, x))))}
        ${compagni.length ? gruppo(t('Cambia l\'ordine d\'ingresso con…'), compagni.map(([x, k]) => riga(x, inPanca(k, id), k < pos ? t('entra prima') : t('entra dopo')))) : ''}
        ${altri.length ? `<details class="altri-ruoli"><summary>${t(fuori(r).length ? 'Altri ruoli dalla tribuna' : 'In tribuna non hai altri {ruoli}: vedi gli altri ruoli', { ruoli })}${icon('chev', 'ic sm')}</summary><div class="plist cambio">${altri.map((x) => riga(x, inPanca(pos, x))).join('')}</div></details>` : ''}
        <div class="foglio-azioni"><button class="a-btn ghost" data-m="via-panca" data-pos="${pos}">${icon('trash', 'ic sm')}${t('Togli dalla panchina')}</button></div>`);
    };
    /** Un posto libero in panchina. */
    const foglioPostoPanca = (pos) => apri(`<h3>${t('Aggiungi in panchina')}</h3><p class="sheet-sub">${t('{n}º posto di 7', { n: pos + 1 })}</p>
      ${/* prima i ruoli senza riserva: sono quelli che servono */ [...M.RUOLI].sort((a, b) => d.bench.some((x) => ruoloDi(x) === a) - d.bench.some((x) => ruoloDi(x) === b)).map((r) => gruppo(`${ROLE_NAME[r]}${d.bench.some((x) => ruoloDi(x) === r) ? '' : ` · ${t('nessuno in panchina')}`}`, fuori(r).map((x) => riga(x, inPanca(pos, x))))).join('')}
      ${fuori(null).length ? `<div class="foglio-azioni"><button class="a-btn sec" data-m="completa">${icon('userplus', 'ic sm')}${t('Completa in automatico')}</button></div>` : `<p class="small muted">${t('In tribuna non c\'è nessuno: tutta la rosa è già convocata.')}</p>`}`);
    /** Uno della tribuna: in campo al posto di qualcuno, o in panchina. */
    const foglioTribuna = (id) => {
      const r = ruoloDi(id); const s = slotsByRole(d);
      apri(`${testa(id, t('In tribuna · {ruolo}', { ruolo: uno(r) }))}
        ${d.bench.length < 7 ? `<div class="foglio-azioni in-cima"><button class="a-btn sec" ${inPanca(d.bench.length, id)}>${t('Mettilo in panchina · {n}º posto', { n: d.bench.length + 1 })}</button></div>` : ''}
        ${gruppo(t('In campo al posto di… · chi esce va in tribuna'), s[r].map((x, i) => (x ? riga(x, inCampo(r, i, id)) : libero(inCampo(r, i, id), r))))}
        ${gruppo(t('In panchina al posto di… · chi esce va in tribuna'), panchinari(null).map(([x, k]) => riga(x, inPanca(k, id), t('in panchina'))))}`);
    };

    const comeFunziona = () => apri(`<h3>${t('Come funziona la panchina')}</h3>
      <ul class="come-lista">
        <li><b>1</b><span>${t('L\'ordine conta: al posto di un titolare senza voto entra il <b>primo panchinaro dello stesso ruolo</b> (art. 8.2).')}</span></li>
        <li><b>2</b><span>${t('Se in un ruolo hai più riserve, <b>1º</b> e <b>2º</b> dicono chi entra prima.')}</span></li>
        <li><b>3</b><span>${t('Tocca un giocatore per vedere con chi cambiarlo: un altro tocco e il cambio è fatto.')}</span></li>
        <li><b>4</b><span>${t('Oppure trascina i puntini su un\'altra carta, o sul campo sopra uno dello stesso ruolo.')}</span></li>
      </ul>`);

    const dove = (va) => (va === 'panchina' ? t('in panchina') : va === 'campo' ? t('cambia posto') : t('in tribuna'));
    const esegui = (x) => {
      let msg = '';
      if (x.m === 'cap' || x.m === 'vice') {
        const k = x.m === 'cap' ? 'captainId' : 'viceCaptainId'; const altra = x.m === 'cap' ? 'viceCaptainId' : 'captainId';
        if (d[k] === x.pid) { d[k] = null; msg = t(x.m === 'cap' ? '{nome} non è più capitano' : '{nome} non è più vice', { nome: cognome(x.pid) }); }
        else { d[k] = x.pid; if (d[altra] === x.pid) d[altra] = null; msg = t(x.m === 'cap' ? '{nome} capitano' : '{nome} vice capitano', { nome: cognome(x.pid) }); }
        appena = new Set([x.pid]);
      }
      if (x.m === 'campo') {
        const r = M.mettiInCampo(d, x.r, +x.i, x.pid, ruoloDi);
        appena = new Set([x.pid, r.fuori].filter(Boolean));
        msg = r.fuori ? t('{nome} in campo · {fuori} {dove}', { nome: cognome(x.pid), fuori: cognome(r.fuori), dove: dove(r.va) }) : t('{nome} in campo', { nome: cognome(x.pid) });
        // r.fasce: 'capitano', 'vice' (formazione-mosse.js), al massimo due
        if (r.fasce.length) msg += t(' · era {fasce}: dai la fascia a un titolare', { fasce: r.fasce.length > 1 ? t('capitano e vice') : t(r.fasce[0]) });
      }
      if (x.m === 'panca') {
        const r = M.mettiInPanchina(d, +x.pos, x.pid);
        appena = new Set([x.pid, r.fuori].filter(Boolean));
        msg = r.scambio ? t('Ordine d\'ingresso cambiato') : r.piena ? t('La panchina è piena: 7 su 7') : r.fuori ? t('{nome} in panchina · {fuori} in tribuna', { nome: cognome(x.pid), fuori: cognome(r.fuori) }) : t('{nome} in panchina', { nome: cognome(x.pid) });
      }
      if (x.m === 'via-campo') { const r = M.togliDalCampo(d, x.r, +x.i, ruoloDi); appena = new Set([r.fuori]); msg = t('{nome} in tribuna · il posto resta libero', { nome: cognome(r.fuori) }); }
      if (x.m === 'in-panca') { const r = M.togliDalCampo(d, x.r, +x.i, ruoloDi); M.mettiInPanchina(d, d.bench.length, r.fuori); appena = new Set([r.fuori]); msg = t('{nome} in panchina · il posto in campo resta libero', { nome: cognome(r.fuori) }); }
      if (x.m === 'via-panca') { const r = M.togliDallaPanchina(d, +x.pos); appena = new Set([r.fuori]); msg = t('{nome} in tribuna', { nome: cognome(r.fuori) }); }
      if (x.m === 'completa') msg = completa();
      ctx.sheet(null); ctx.render(); if (msg) ctx.toast(msg);
    };
    const completa = () => {
      const presi = M.completaPanchina(d, rosterIds, ruoloDi, (id) => P(id).quotation, sq);
      appena = new Set(presi);
      return presi.length ? t('In panchina: {nomi}', { nomi: presi.map(cognome).join(', ') }) : t('Non c\'è nessuno da aggiungere');
    };

    /*
     * TRASCINARE. Parte solo dai puntini (touch-action:none), cosi' il resto
     * della carta scorre la pagina come sempre. Si accende dove si puo'
     * lasciare; vicino ai bordi la pagina scorre da sola, perche' il campo sta
     * piu' su della panchina. Un tocco sui puntini senza muovere vale come il
     * tocco sulla carta (lo fa il click, piu' sotto). Le mosse passano da esegui(), le stesse dei fogli.
     */
    const main = root.querySelector('main');
    main.addEventListener('pointerdown', (e) => {
      const presa = e.target.closest('[data-presa]'); if (!presa || e.button) return;
      e.preventDefault();
      const [da, v] = presa.dataset.presa.split(':'); const pid = da === 'panca' ? d.bench[+v] : v;
      if (!pid) return;
      const r = ruoloDi(pid); const x0 = e.clientX; const y0 = e.clientY;
      let ombra = null, qui = null, giro = 0, y = y0, x = x0;
      /** La mossa se si lascia su `el`, o null. */
      const mossa = (el) => {
        const sl = el?.closest('[data-slot]');
        if (sl) { const [rs, i] = sl.dataset.slot.split(':'); return rs === r ? { m: 'campo', r: rs, i, pid } : null; }
        const be = el?.closest('.carta')?.querySelector('[data-bench]');
        if (be) {
          const k = +be.dataset.bench; const c = d.bench[k];
          if (da === 'trib') return { m: 'panca', pos: Math.min(k, d.bench.length), pid };
          return c && c !== pid && ruoloDi(c) === r ? { m: 'panca', pos: k, pid } : null;
        }
        const tr = el?.closest('.carta')?.querySelector('[data-trib]');
        return tr && da === 'panca' ? { m: 'panca', pos: d.bench.indexOf(pid), pid: tr.dataset.trib } : null;
      };
      const sotto = () => { const el = document.elementFromPoint(x, y); return el && main.contains(el) ? el.closest('[data-slot],.carta') : null; };
      const segna = () => {
        ombra.style.transform = `translate(${x}px,${y}px) translate(-50%,-70%)`;
        const el = sotto(); const ora = el && mossa(el) ? el : null;
        if (ora !== qui) { qui?.classList.remove('sopra'); qui = ora; qui?.classList.add('sopra'); }
      };
      const scorri = () => {
        const su = 150 - y; const giu = y - (window.innerHeight - 170);
        if (su > 0) main.scrollTop -= Math.min(14, su / 6); else if (giu > 0) main.scrollTop += Math.min(14, giu / 6);
        if (su > 0 || giu > 0) segna();
        giro = requestAnimationFrame(scorri);
      };
      const inizia = () => {
        ombra = document.createElement('div'); ombra.className = 'ombra-carta'; ombra.innerHTML = faccia(P(pid), clubOf(pid)) + `<b>${esc(cognome(pid))}</b>`;
        document.body.append(ombra); main.classList.add('trascina'); presa.closest('.carta').classList.add('presa-ora');
        for (const el of main.querySelectorAll('[data-slot],.carta')) if (mossa(el)) el.classList.add('qui');
        vibra('leggera'); giro = requestAnimationFrame(scorri);
      };
      const muovi = (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        x = ev.clientX; y = ev.clientY;
        if (!ombra) { if (Math.hypot(x - x0, y - y0) < 6) return; inizia(); }
        segna();
      };
      const fine = (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        window.removeEventListener('pointermove', muovi); window.removeEventListener('pointerup', fine); window.removeEventListener('pointercancel', fine);
        cancelAnimationFrame(giro); const mosso = !!ombra; ombra?.remove();
        const cosa = mosso && ev.type === 'pointerup' ? mossa(sotto()) : null;
        main.classList.remove('trascina');
        for (const el of main.querySelectorAll('.qui,.sopra,.presa-ora')) el.classList.remove('qui', 'sopra', 'presa-ora');
        if (cosa) esegui(cosa);
      };
      window.addEventListener('pointermove', muovi); window.addEventListener('pointerup', fine); window.addEventListener('pointercancel', fine);
    });

    main.addEventListener('click', async (e) => {
      const mod = e.target.closest('[data-mod]'); if (mod) { d.formation = mod.dataset.mod; normalize(d, true); autofill(d, rosterIds); ctx.render(); return; }
      const sl = e.target.closest('[data-slot]');
      if (sl) {
        const [r, i] = sl.dataset.slot.split(':'); const id = slotsByRole(d)[r][+i];
        if (id) foglioTitolare(r, +i, id); else foglioVuoto(r, +i);
        return;
      }
      const pr = e.target.closest('[data-presa]'); if (pr) { pr.closest('.carta').querySelector('.carta-t').click(); return; }
      if (e.target.closest('[data-come-panca]')) { comeFunziona(); return; }
      const br = e.target.closest('[data-bench]');
      if (br) { const i = +br.dataset.bench; if (d.bench[i]) foglioPanchinaro(i, d.bench[i]); else foglioPostoPanca(Math.min(i, d.bench.length)); return; }
      const tr = e.target.closest('[data-trib]'); if (tr) { foglioTribuna(tr.dataset.trib); return; }
      if (e.target.closest('#completa-panchina')) { const msg = completa(); ctx.render(); ctx.toast(msg); return; }
      if (e.target.closest('#confirm')?.dataset.gia) { ctx.toast(t('Formazione già confermata · giornata {n}', { n })); return; }
      if (e.target.closest('#confirm')) {
        const errors = validateLineup({ ...d, starters: d.starters.filter(Boolean), bench: d.bench.filter(Boolean) }, S.playersById);
        if (errors.length) { vibra('errore'); ctx.toast(errors[0]); return; }
        if (!d.captainId && !confirm(t('Non hai scelto il capitano: nessun raddoppio in questa giornata. Confermi lo stesso?'))) return;
        const bott = e.target.closest('#confirm');
        if (bott.dataset.invio) return;
        bott.dataset.invio = '1'; bott.disabled = true; ctx.toast(t('Invio la formazione…'));
        try { await S.saveLineup(n, me.id, { ...d, bench: d.bench.filter(Boolean) }); tolti = []; clearTimeout(attesaBozza); bozzaSalvata = comeBozza(d); base = bozzaSalvata; vibra('successo'); ctx.toast(t('Formazione salvata · giornata {n}', { n })); chiediDopoIlSalvataggio(ctx); formazioneConfermata(); }
        catch (err) { vibra('errore'); ctx.toast(err.message); ctx.render(); }
      }
    });
  },
};
