/** Componenti UI condivisi: stringhe HTML, nessun framework. */
import { avatar } from './avatar.js';
import { SUPABASE_URL } from './config.js';
import { tintaLeggibile, coloreSicuro } from './colore.js';
export { avatar } from './avatar.js';
import { esc, premioHtml } from './ui-esc.js';
import { t, locale, lingua } from './lingua.js';
export { esc, premioHtml };
export { t, lingua } from './lingua.js';
export const fmt = (n, min = 1) => (n == null ? 'S.V.' : Number(n).toLocaleString(locale(), { minimumFractionDigits: min, maximumFractionDigits: 2 }));
export const signed = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + fmt(Math.abs(n));
/** ▲2 / ▼1 / = rispetto a prima della giornata in corso (null: niente freccia). */
export function freccia(d) {
  if (d === null || d === undefined) return '';
  if (d === 0) return `<i class="mv pari" aria-label="${t('posizione invariata')}">=</i>`;
  return `<i class="mv ${d > 0 ? 'su' : 'giu'}" aria-label="${d > 0 ? t('sale di {n}', { n: d }) : t('scende di {n}', { n: -d })}">${d > 0 ? '▲' : '▼'}${Math.abs(d)}</i>`;
}
export const icon = (name, cls = 'ic') => `<svg class="${cls}"><use href="#i-${name}"/></svg>`;
/** Il logo originale: una maschera colorata con il colore corrente (styles/logo.css). */
export const logo = (cls = '') => `<i class="logo ${cls}" role="img" aria-label="Fantatitano"></i>`;
/**
 * Il marchio intero: corona, nome e motto in un pezzo solo.
 *
 * Serve dove il marchio e' il soggetto della schermata — lo splash — e non
 * un'icona in mezzo ad altro. Prima li' c'erano tre pezzi separati (la
 * corona, "Fantatitano", "Campionato Sammarinese") disegnati dal CSS: le
 * distanze e i pesi non erano quelli del marchio, e si vedeva.
 *
 * Anche questa e' una maschera colorata con currentColor, non un'immagine:
 * sul blu dello splash e' bianca, e se un giorno servisse su fondo chiaro
 * basta il colore del testo.
 */
export const marchio = (cls = '') => `<i class="marchio ${cls}" role="img" aria-label="Fantatitano"></i>`;
/**
 * "1 crediti" non lo scrive nessuno. L'app conta bene quasi ovunque, ma nei
 * punti dove il numero puo' valere UNO restava il plurale fisso: si legge
 * nel mercato ("Servirebbero almeno 1 crediti"), nell'asta e in home.
 * Dove il numero non puo' mai essere 1 — il budget di lega parte da 50 — il
 * plurale fisso va bene e resta com'e'.
 */
export const plurale = (n, uno, molti) => `${n} ${n === 1 ? uno : molti}`;
// Tradotti alla lettura (src/lingua.js): ROLE_NAME.P resta «Portieri» in
// italiano e diventa «Arqueros» in spagnolo, senza toccare chi lo usa.
const ROLE_NAME_IT = { P: 'Portieri', D: 'Difensori', C: 'Centrocampisti', A: 'Attaccanti' };
export const ROLE_NAME = new Proxy(ROLE_NAME_IT, { get: (o, k) => (typeof k === 'string' && k in o ? t(o[k]) : o[k]) });
export const ROLE_ORDER = ['P', 'D', 'C', 'A'];
const DAYS = { it: ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'], es: ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'] };
export const dateIt = (iso) => { const d = new Date(iso); return `${(DAYS[lingua()] || DAYS.it)[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`; };
export const timeIt = (iso) => { const d = new Date(iso); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
export const dateTimeIt = (iso) => `${dateIt(iso)} ${timeIt(iso)}`;
export const initials = (p) => (p.lastName || p.name || '??').replace(/[^A-Za-zÀ-ÿ]/g, '').slice(0, 2).toUpperCase();

export function badge(status, extra = '') {
  const map = {
    frozen: ['badge--froz', 'lock', t('Congelato'), extra || t('mar 20:00')],
    provisional: ['badge--prov', 'clock', t('Provvisorio'), extra || t('contestazioni fino a mar 18:00')],
    live: ['badge--live', null, t('Live in corso'), extra],
    open: ['badge--open', 'clock', t('Aperta'), extra],
    scheduled: ['badge--open', 'clock', t('In programma'), extra],
    partial: ['badge--prov', 'clock', t('Giocata'), extra || t('voti non ancora inseriti')],
  };
  const [cls, ic, label, small] = map[status] || map.scheduled;
  return `<span class="badge ${cls}">${ic ? icon(ic) : '<i class="pulse"></i>'}${label}${small ? ` <small>· ${esc(small)}</small>` : ''}</span>`;
}
export const roleChip = (role) => `<span class="rl rl-${role.toLowerCase()}">${role}</span>`;

/** Avatar del giocatore con il ruolo appeso: sta in una colonna sola. */
export const faccia = (p, club, cls = '') =>
  `<span class="av-w ${cls}">${avatar(p, club)}${roleChip(p.role)}</span>`;
/** Avatar grande per la scheda del giocatore, su un tondo col colore del club. */
export const avatarGrande = (p, club) =>
  `<span class="av-big" style="--c:${coloreSicuro(club?.color, '#2B4C7E')}">${avatar(p, club)}</span>`;
/** Le iniziali erano bianche fisse su un colore scelto da chi gioca: su oro o
 *  su verde medio stavano sotto 3 di contrasto. tintaLeggibile() sceglie
 *  l'inchiostro e, se serve, sposta il fondo quanto basta per arrivare a 4,5. */
const STEMMA_DATI = /^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=]+$/i;
// Dal 08/12 lo stemma sta nel bucket «stemmi» (098): nel database solo il
// percorso, nella cartella di chi lo ha caricato. Restano valide le data URL.
const STEMMA_BUCKET = /^stemmi\/[A-Za-z0-9_-]+\/[a-f0-9]{16,64}\.(jpg|png|webp)$/;
export const fotoStemma = (u) => STEMMA_DATI.test(String(u || '')) || STEMMA_BUCKET.test(String(u || ''));
/** L'indirizzo da mettere in <img>: la data URL com'e', il percorso del bucket sul bucket pubblico. */
export const srcStemma = (u) => (STEMMA_BUCKET.test(String(u || '')) ? `${SUPABASE_URL}/storage/v1/object/public/${u}` : String(u || ''));
export const crest = (m, cls = '') => {
  const { fondo, inchiostro } = tintaLeggibile(m?.color);
  // La cornice d'oro dei Reclutatori (5 amici portati, src/reclutatori.js)
  if ((m?.reclutati || 0) >= 5) cls = `${cls} cornice`;
  // La foto dello stemma e' un'immagine dentro l'app (data:image/…) o nel
  // nostro bucket «stemmi» (squadra.js). Un indirizzo esterno farebbe partire,
  // dal telefono di tutta la lega, una richiesta verso un sito scelto da chi
  // l'ha scritto: non si carica.
  return fotoStemma(m?.crestUrl)
    ? `<span class="crest foto ${cls}" style="background:${fondo}"><img src="${esc(srcStemma(m.crestUrl))}" alt=""></span>`
    : `<span class="crest ${cls}" style="background:${fondo};color:${inchiostro}">${esc(m?.initials || '')}</span>`;
};

/**
 * Lo stemma di una squadra del campionato: e' di fantasia, non quello
 * ufficiale (media/stemmi: <id>-mini.webp per le liste, <id>.webp grande;
 * scelti da Alex il 17/11 e confrontati con gli stemmi delle societa').
 * Senza id si torna al cerchio con la sigla.
 */
export const stemmaClub = (club, cls = '') => (club?.id
  ? `<img class="stemma ${cls}" src="./media/stemmi/${encodeURIComponent(club.id)}-mini.webp" alt="" width="31" height="34" decoding="async">`
  : crest({ color: club?.color, initials: club?.shortName }, cls));

/**
 * Icona-maschera: la sagoma arriva da un PNG, il colore dalla CSS. Serve dove
 * l'icona deve cambiare colore — la barra in basso, che colorando la voce
 * attiva dice dove sei. Un PNG già colorato non potrebbe farlo.
 */
export const mask = (name, cls = '', cartella = 'nav') => `<i class="mi ${cls}" style="--m:url(/media/icone/${cartella}/${name}.png)"></i>`;

/** Icone illustrate: media/icone/eventi e media/icone/menu. */
export const pic = (name, cartella = 'eventi', cls = '') => `<img class="pic ${cls}" src="media/icone/${cartella}/${name}.png" alt="" loading="lazy">`;

const EV = {
  goal: ['gol', 'Gol'], assist: ['assist', 'Assist'], own_goal: ['autogol', 'Autogol'],
  yellow: ['ammonizione', 'Ammonizione'], second_yellow: ['espulsione-x2', '2ª ammonizione'],
  red_direct: ['espulsione', 'Rosso diretto'], pen_missed: ['rigore-sbagliato', 'Rigore sbagliato'],
  pen_saved: ['rigore-parato', 'Rigore parato'],
};
const EV_TESTO = { pen_won: ['R+', 'ev-k'], pen_conceded: ['R−', 'ev-r'], assist_set: ['A↑', 'ev-a'] };
// Tradotti alla lettura, come ROLE_NAME.
const EV_LABEL_IT = { goal: 'Gol', assist: 'Assist', yellow: 'Ammonizione', second_yellow: '2ª ammonizione', red_direct: 'Rosso diretto', own_goal: 'Autogol', pen_missed: 'Rigore sbagliato', pen_saved: 'Rigore parato', pen_won: 'Rigore procurato', pen_conceded: 'Rigore causato', assist_set: 'Assist da fermo' };
export const EV_LABEL = new Proxy(EV_LABEL_IT, { get: (o, k) => (typeof k === 'string' && k in o ? t(o[k]) : o[k]) });
export function evTile(type) {
  const e = EV[type];
  if (e) return `<i class="evi" title="${t(e[1])}">${pic(e[0])}</i>`;
  const tx = EV_TESTO[type];
  return tx ? `<i class="${tx[1]}" style="display:inline-grid;place-items:center;width:20px;height:20px;border-radius:5px;font-style:normal;font-size:10px;font-weight:700">${tx[0]}</i>` : '';
}
export function evTiles(events) { return events.map((e) => evTile(e.type)).join(''); }

// Le voci del fantavoto arrivano dal motore in italiano (engine.js:
// «Gol × 2», «meno di 15' senza eventi», «vittoria · 90'»): si traducono
// qui, dove finiscono a schermo; numeri, minuti e articoli restano come sono.
const voceVoto = (s) => {
  const x = /^(.*) × (\d+)$/.exec(s); if (x) return `${t(x[1])} × ${x[2]}`;
  const m = /^meno di (\d+)' senza eventi$/.exec(s); if (m) return t("meno di {n}' senza eventi", { n: m[1] });
  return t(s);
};
const notaVoto = (s) => String(s).split(' · ').map((x) => (/^(\d+'|art\. [\d.]+)$/.test(x) ? x : voceVoto(x))).join(' · ');
/** Riga voto con breakdown (tap per espandere). */
export function voteRow(player, club, rating, { expanded = false, captain = false, minutes = null, extra = '', mvp = false } = {}) {
  const sv = !rating || rating.isSV;
  const min = minutes ?? rating?.minutes;
  const fv = sv ? `<span class="fv sv">S.V.</span>` : `<span class="fv${captain ? ' cap' : ''}">${fmt(rating.fantaVote)}</span>`;
  const lines = sv
    ? `<div><span>${esc(rating?.svReason ? voceVoto(rating.svReason) : t('non entrato'))}<em>art. 4 / 10</em></span><span>S.V.</span></div>`
    : rating.breakdown.map((l) => `<div><span>${esc(voceVoto(l.label))}${l.note ? `<em>${esc(notaVoto(l.note))}</em>` : ''}</span><span class="${l.value > 0 && l.label !== 'Voto base' ? 'pos' : l.value < 0 ? 'neg' : ''}">${l.label === 'Voto base' ? fmt(l.value) : signed(l.value)}</span></div>`).join('')
      + `<div class="tot"><span>${t('Fantavoto')}</span><span>${fmt(rating.fantaVote)}</span></div>`;
  return `<button class="vr" data-toggle>${roleChip(player.role)}<span class="nm">${mvp ? `<b class="con-mvp"><bdi>${esc(player.name)}</bdi><i class="mvp-tag" title="${t('Il migliore della partita')}">MVP</i></b>` : `<b>${esc(player.name)}</b>`}<span>${esc(club?.name || '')}${min ? ` · ${min}'` : ''}</span></span><span class="ev">${rating?.events ? evTiles(rating.events) : ''}</span>${fv}</button>
  <div class="vb${expanded ? ' on' : ''}">${lines}${extra}</div>`;
}

/** Riquadro azionabile: stessa struttura per ogni banner cliccabile dell'app. */
export function tile({ href, action, lead, leadKind = '', title, sub = '', badgeHtml = '', cls = '' }) {
  const inner = `<span class="lead ${leadKind}">${lead}</span><span class="txt">${badgeHtml}<b>${title}</b>${sub ? `<span>${sub}</span>` : ''}</span>${icon('chev', 'ic sm chev')}`;
  return href ? `<a class="tile ${cls}" href="${href}">${inner}</a>`
              : `<button class="tile ${cls}" ${action ? `data-act="${action}"` : ''}>${inner}</button>`;
}

/** Card di uno scontro di lega: tutta la card è il bersaglio del tocco. */
export function matchCard(r, managers, { meta = '', badgeHtml = '' } = {}) {
  const h = managers.get(r.homeManagerId), a = managers.get(r.awayManagerId);
  const side = (m) => `<div class="side">${crest(m)}<b>${esc(m.teamName)}</b><span class="own">${esc(m.owner)}</span></div>`;
  const head = (badgeHtml || meta) ? `<div class="mhead">${badgeHtml}<span class="when">${esc(meta)}</span></div>` : '';
  const foot = r.played
    ? `<div class="mfoot"><span>${fmt(r.homeScore)}</span><em>${r.forfait ? t('a tavolino · art. 8.4') : t('fantapunti')}</em><span>${fmt(r.awayScore)}</span></div>
       <div class="mcta">${r.status === 'frozen' ? '' : pic('live', 'menu', 'mini')}${r.status === 'frozen' ? t('Vedi la partita') : t('Segui il Live')}${icon('chev', 'ic sm')}</div>`
    : '';
  const body = `<div class="mrow">${side(h)}<span class="score${r.played ? '' : ' vs'}">${r.played ? `${r.homeGoals} – ${r.awayGoals}` : 'VS'}</span>${side(a)}</div>`;
  // Anche prima del fischio la card apre lo scontro: il pre-match a tutto
  // campo c'e', ed era raggiungibile solo dopo che la partita era giocata.
  return `<a class="mcard" href="#/live/${r.id}">${head}${body}${foot}</a>`;
}

export const empty = (text, cta = '') => `<div class="empty">${logo()}<p>${text}</p>${cta}</div>`;
/**
 * Il badge dei Reclutatori (023): chi ha portato amici che giocano.
 * 1 amico Reclutatore, 3 d'argento, 5 d'oro. Sotto l'uno, niente.
 */
export const LIVELLI_RECLUTATORE = [
  { da: 5, nome: 'Reclutatore d\'oro', cls: 'oro' },
  { da: 3, nome: 'Reclutatore d\'argento', cls: 'argento' },
  { da: 1, nome: 'Reclutatore', cls: 'bronzo' },
];
export const livelloReclutatore = (n) => LIVELLI_RECLUTATORE.find((l) => (n || 0) >= l.da) || null;
export function badgeReclutatore(n, { conNumero = false } = {}) {
  const l = livelloReclutatore(n); if (!l) return '';
  const nome = t(l.nome);
  return `<span class="recl ${l.cls}" title="${nome}: ${n === 1 ? t('un amico portato') : t('{n} amici portati', { n })}">${icon('userplus', 'ic sm')}${conNumero ? `${nome} · ${n}` : n}</span>`;
}
export const sec = (title, right = '') => `<div class="a-sec"><b>${title}</b>${right ? `<span>${right}</span>` : ''}</div>`;
