/**
 * I dati del futsal pronti per le schermate: listone con i ruoli di gioco,
 * voti di ogni giornata, giornata corrente e chiusura delle formazioni.
 * Legge src/futsal-dati.js (scripts/importa-futsal.py) e usa il motore.
 */
import { CALENDARIO, GIOCATORI, REFERTI, GIORNATE } from './futsal-dati.js';
import * as DATI from './futsal-dati.js';
import { RUOLO_GIOCO, REGOLE_FUTSAL, votoGiocatore, votoPorta } from './futsal-engine.js';

export { GIORNATE, REGOLE_FUTSAL };

/** Le 15 società del futsal, con i nomi come li scrive la FSGC senza «Futsal». */
export const SQUADRE = [
  ['cailungo', 'Cailungo'], ['cosmos', 'Cosmos'], ['domagnano', 'Domagnano'], ['faetano', 'Faetano'],
  ['fiorentino', 'Fiorentino'], ['folgore', 'Folgore'], ['juvenes', 'Juvenes Dogana'], ['lafiorita', 'La Fiorita'],
  ['libertas', 'Libertas'], ['murata', 'Murata'], ['pennarossa', 'Pennarossa'], ['sangiovanni', 'San Giovanni'],
  ['trefiori', 'Tre Fiori'], ['trepenne', 'Tre Penne'], ['virtus', 'Virtus'],
].map(([id, nome]) => ({ id, nome }));
export const squadra = new Map(SQUADRE.map((s) => [s.id, s]));

/**
 * Il cognome intero di chi nei referti ufficiali ne ha solo uno dei due, chiesto
 * dal giocatore stesso. Qui e non in futsal-dati.js, che l'import riscrive:
 * cambia solo il nome mostrato, l'id e i voti restano quelli dei referti.
 */
const COGNOME_INTERO = {
  f1007: 'Marzi Sanchez', // Ryan, secondo cognome (Alex, 15/12)
};

// Le righe col settimo campo non sono giocatori: si scartano (scripts/civette.mjs).
export const GIOCATORI_FUTSAL = GIOCATORI.filter((g) => !g[6]).map(([id, club, nome, cognome, ruoloFsgc, numero]) => ({
  id, club, nome, cognome: COGNOME_INTERO[id] || cognome, ruoloFsgc, numero, ruolo: RUOLO_GIOCO[ruoloFsgc] || 'A',
}));
const perId = new Map(GIOCATORI_FUTSAL.map((g) => [g.id, g]));
export const giocatore = (id) => perId.get(id);

/**
 * Il nome corto di un giocatore, «Cognome N.», come nell'app. Se due giocatori
 * avrebbero lo stesso (Alex, 27/11: Conti G. e Conti G. nel Tre Fiori,
 * Toccaceli S. in due squadre) si scrive il primo nome intero, e se non basta
 * anche la squadra: nessuno si confonde con un altro.
 */
const primo = (g) => String(g.nome || '').split(' ')[0];
const corti = [
  (g) => `${g.cognome}${g.nome ? ` ${g.nome[0]}.` : ''}`,
  (g) => `${g.cognome} ${primo(g)}`.trim(),
  (g) => `${g.cognome} ${primo(g)} (${squadra.get(g.club)?.nome || g.club})`.trim(),
];
const nomiBrevi = new Map();
{
  let restano = GIOCATORI_FUTSAL;
  for (const [i, f] of corti.entries()) {
    const conta = new Map();
    for (const g of restano) conta.set(f(g), (conta.get(f(g)) || 0) + 1);
    const ultimo = i === corti.length - 1;
    restano = restano.filter((g) => { if (conta.get(f(g)) === 1 || ultimo) { nomiBrevi.set(g.id, f(g)); return false; } return true; });
  }
}
export const nomeBreve = (g) => (g ? nomiBrevi.get(g.id) || corti[0](g) : '');
const clubDi = (id) => perId.get(id)?.club;
const ruoloDi = (id) => perId.get(id)?.ruoloFsgc;

/**
 * La squadra di un giocatore in una giornata, per chi cambia squadra (Alex
 * 21/12, Bernacchia dalla San Giovanni al Fiorentino): quella dell'ultima
 * distinta fino a quella giornata (prima della prima distinta, quella della
 * prima); dopo l'ultima distinta, la squadra del listone. Conta solo quando
 * il giocatore non è in distinta: decide se la sua squadra riposa (media) o
 * gioca senza di lui (0), così prezzo e voti di prima del cambio non cambiano.
 */
const distinteDi = new Map();
for (const r of [...REFERTI].sort((a, b) => a.g - b.g)) {
  r.distinte.forEach((d, i) => d.forEach((id) => {
    if (!distinteDi.has(id)) distinteDi.set(id, []);
    distinteDi.get(id).push([r.g, i ? r.ospite : r.casa]);
  }));
}
export function clubAl(id, n) {
  const d = distinteDi.get(id);
  if (!d || n > d[d.length - 1][0]) return clubDi(id);
  let club = d[0][1];
  for (const [g, c] of d) if (g <= n) club = c;
  return club;
}

export const PARTITE = CALENDARIO.map(([g, casa, ospite, quando, impianto, gc, go]) => ({ g, casa, ospite, quando, impianto, gc, go }));
const referti = (n) => REFERTI.filter((r) => r.g === n);
/** Il referto di una partita, dalla giornata e dalla squadra di casa. */
export const referto = (n, casa) => REFERTI.find((r) => r.g === n && r.casa === casa);
/**
 * Una partita «Conclusa» sulla FSGC ma ancora senza referto: [golCasa,
 * golOspite], [] se la FSGC non ha ancora scritto il risultato, undefined se
 * non è il caso. Solo da mostrare: punti, classifiche e giornata giocata
 * aspettano il referto.
 */
export const provvisorio = (p) => (DATI.PROVVISORI || {})[`${p.g}:${p.casa}:${p.ospite}`];
/** L'ultima giornata con un referto o un risultato provvisorio: da lì parte il calendario. */
export const ultimaConRisultati = () => Math.max(0, ...REFERTI.map((r) => r.g), ...Object.keys(DATI.PROVVISORI || {}).map((k) => Number(k.split(':')[0])));

/** Giornate con almeno un referto. */
export const giocate = () => [...new Set(REFERTI.map((r) => r.g))].sort((a, b) => a - b);

/**
 * La prima giornata con partite ancora da giocare (o l'ultima). Una partita
 * senza data (la FSGC non ha ancora fissato quella giornata) conta come da
 * giocare: prima si saltava alla 30ª appena finite le giornate con le date.
 */
export function giornataCorrente(ora = Date.now()) {
  for (let n = 1; n <= GIORNATE; n++) if (PARTITE.some((p) => p.g === n && p.gc === null && (!p.quando || new Date(p.quando).getTime() > ora - 3 * 3600e3))) return n;
  return GIORNATE;
}

/** La chiusura che viene dalle date FSGC: 10 minuti prima della prima partita (§ 3). */
function chiusuraNota(n) {
  const t = PARTITE.filter((p) => p.g === n && p.quando).map((p) => new Date(p.quando).getTime());
  return t.length ? new Date(Math.min(...t) - 10 * 60e3) : null;
}

/**
 * Chiusura delle formazioni della giornata n. Se la FSGC non ha ancora
 * fissato le date, e la giornata è la prima dopo l'ultima con le date, la
 * chiusura è PROVVISORIA: una settimana dopo quella della giornata prima,
 * alla stessa ora. Serve al lancio del 01/12: la 12ª chiude il 30/11 e
 * senza la 13ª nessuno avrebbe potuto fare la squadra. L'import la
 * sostituisce con quella vera appena la FSGC pubblica le date (anche sul
 * database: scripts/futsal-sql.mjs la scrive in futsal_lock).
 */
export function chiusura(n) {
  const nota = chiusuraNota(n);
  if (nota || n < 2) return nota;
  const prima = chiusuraNota(n - 1);
  return prima ? new Date(prima.getTime() + 7 * 86400e3) : null;
}

/** L'ora dell'ultima partita della giornata n (per dire quando arrivano i referti). */
export function ultimaPartita(n) {
  const t = PARTITE.filter((p) => p.g === n && p.quando).map((p) => new Date(p.quando).getTime());
  return t.length ? new Date(Math.max(...t)) : null;
}

/** La chiusura della giornata n è provvisoria (date FSGC non ancora fissate). */
export const chiusuraProvvisoria = (n) => !chiusuraNota(n) && !!chiusura(n);

/** Chi riposa nella giornata: con 15 squadre, una ogni volta. */
export function riposa(n) {
  const giocano = new Set(PARTITE.filter((p) => p.g === n).flatMap((p) => [p.casa, p.ospite]));
  return SQUADRE.filter((s) => !giocano.has(s.id)).map((s) => s.id);
}

/**
 * Una giornata e' finita quando ogni partita ha il referto completo, oppure e'
 * passata da piu' di tre giorni senza (rinviata, o la FSGC non l'ha mai
 * compilata): da li' chi non ha giocato prende la media, come chi riposa.
 */
export function conclusa(n, ora = Date.now()) {
  const ps = PARTITE.filter((p) => p.g === n);
  return ps.length > 0 && ps.every((p) => referto(n, p.casa) || (p.quando && new Date(p.quando).getTime() + 3 * 86400e3 < ora));
}

const cache = new Map();
const r2 = (x) => Math.round(x * 100) / 100;
/** La media dei voti veri (non quelli da riposo) prima della giornata n. */
function mediaPrima(n, chiave) {
  let somma = 0, quante = 0;
  for (let k = 1; k < n; k++) {
    const v = chiave(votiGiornata(k));
    if (v && !v.sv && !v.riposo) { somma += v.totale; quante++; }
  }
  return quante ? r2(somma / quante) : 0;
}
const daRiposo = (media) => ({ sv: false, riposo: true, base: media, bonus: 0, totale: media, voci: [{ etichetta: 'Riposa · media', valore: media }] });

/**
 * Voti di una giornata: { porta: Map club -> voto, giocatori: Map id -> voto }.
 * A giornata conclusa, chi riposa (o ha la partita rinviata) prende la media
 * delle giornate prima, con { riposo: true }: niente fascia e niente
 * variazione di quotazione (FUTSAL.md § 13.5).
 */
export function votiGiornata(n) {
  if (cache.has(n)) return cache.get(n);
  const refs = referti(n);
  const porta = new Map(SQUADRE.map((s) => [s.id, votoPorta(s.id, refs, clubDi, ruoloDi)]));
  const giocatori = new Map(GIOCATORI_FUTSAL.filter((g) => g.ruolo !== 'P').map((g) => { const c = clubAl(g.id, n); return [g.id, votoGiocatore(c === g.club ? g : { ...g, club: c }, refs, clubDi)]; }));
  const v = { porta, giocatori };
  cache.set(n, v);
  if (conclusa(n)) {
    for (const [club, x] of porta) if (x.sv) porta.set(club, daRiposo(mediaPrima(n, (w) => w.porta.get(club))));
    for (const [id, x] of giocatori) if (x.sv && x.motivo === 'la squadra non gioca') giocatori.set(id, daRiposo(mediaPrima(n, (w) => w.giocatori.get(id))));
  }
  return v;
}

/**
 * Le statistiche di ogni giocatore di movimento sulle giornate giocate:
 * presenze (in distinta), gol, autogol, ammonizioni, espulsioni, rigori
 * sbagliati, punti, media e l'andamento giornata per giornata.
 */
export function statistiche() {
  if (cache.has('st')) return cache.get('st');
  const s = new Map();
  for (const n of giocate()) {
    const { giocatori } = votiGiornata(n);
    const ev = referti(n).flatMap((r) => r.eventi);
    for (const [id, v] of giocatori) {
      const x = s.get(id) || { presenze: 0, gol: 0, autogol: 0, amm: 0, esp: 0, rs: 0, punti: 0, trend: [] };
      x.trend.push({ g: n, punti: v.sv ? null : v.totale, riposo: !!v.riposo });
      if (!v.sv && !v.riposo) {
        x.presenze++; x.punti = r2(x.punti + v.totale);
        for (const e of ev) if (e[0] === id) x[{ goal: 'gol', own_goal: 'autogol', yellow: 'amm', red: 'esp', pen_missed: 'rs' }[e[2]]] += 1;
      }
      s.set(id, x);
    }
  }
  for (const x of s.values()) { x.media = x.presenze ? r2(x.punti / x.presenze) : 0; delete x.undefined; }
  cache.set('st', s);
  return s;
}

/** Lo stesso per le porte: partite, punti, gol subiti, porte inviolate, vinte/pari/perse. */
export function statistichePorte() {
  if (cache.has('sp')) return cache.get('sp');
  const s = new Map(SQUADRE.map((q) => [q.id, { partite: 0, punti: 0, subiti: 0, inviolate: 0, v: 0, n: 0, p: 0, trend: [] }]));
  for (const n of giocate()) {
    for (const [club, v] of votiGiornata(n).porta) {
      const x = s.get(club);
      x.trend.push({ g: n, punti: v.sv ? null : v.totale, riposo: !!v.riposo });
      if (v.sv || v.riposo) continue;
      x.partite++; x.punti = r2(x.punti + v.totale);
      const gs = v.voci.find((y) => /Gol subiti/.test(y.etichetta));
      x.subiti += gs ? Number(gs.etichetta.split('× ')[1]) : 0;
      if (!gs) x.inviolate++;
      const esito = v.voci[1]?.etichetta || '';
      if (/vittoria/.test(esito)) x.v++; else if (/sconfitta/.test(esito)) x.p++; else x.n++;
    }
  }
  for (const x of s.values()) x.media = x.partite ? r2(x.punti / x.partite) : 0;
  cache.set('sp', s);
  return s;
}

/** I portieri di una squadra, dal listone, in ordine di maglia (i nomi della sua Porta). */
export const portieri = (club) => GIOCATORI_FUTSAL.filter((g) => g.club === club && g.ruolo === 'P')
  .sort((a, b) => (Number(a.numero) || 99) - (Number(b.numero) || 99));

/**
 * I numeri di ogni portiere. Non fanno punti da soli (vanno nella Porta della
 * squadra, perche' il referto non dice chi era in porta), ma le presenze in
 * distinta, i gol e i cartellini sono loro. trend: una riga per giornata
 * giocata, { g, ref, lato } con il referto della sua partita, o senza se la
 * squadra non ha giocato.
 */
export function statistichePortieri() {
  if (cache.has('spo')) return cache.get('spo');
  const s = new Map();
  const tipo = { goal: 'gol', own_goal: 'autogol', yellow: 'amm', red: 'esp', pen_missed: 'rs' };
  for (const g of GIOCATORI_FUTSAL.filter((x) => x.ruolo === 'P')) {
    const x = { presenze: 0, gol: 0, autogol: 0, amm: 0, esp: 0, rs: 0, trend: [] };
    for (const n of giocate()) {
      const refs = referti(n);
      // dove compare in distinta (anche con un'altra squadra), se no la partita della sua
      const ref = refs.find((r) => r.distinte.some((d) => d.includes(g.id))) || refs.find((r) => r.casa === g.club || r.ospite === g.club);
      if (!ref) { x.trend.push({ g: n }); continue; }
      const lato = ref.distinte[0].includes(g.id) ? 0 : ref.distinte[1].includes(g.id) ? 1 : ref.casa === g.club ? 0 : 1;
      const inDistinta = ref.distinte[lato].includes(g.id);
      const eventi = ref.eventi.filter((e) => e[0] === g.id);
      if (inDistinta) { x.presenze++; for (const e of eventi) if (tipo[e[2]]) x[tipo[e[2]]]++; }
      x.trend.push({ g: n, ref, lato, inDistinta, eventi });
    }
    s.set(g.id, x);
  }
  cache.set('spo', s);
  return s;
}

/**
 * La classifica vera del campionato, dai risultati del calendario FSGC, e
 * quanti fantapunti a partita lasciano agli avversari per ruolo (la «difesa
 * contro ruolo» delle statistiche).
 */
export function classificaReale() {
  const t = new Map(SQUADRE.map((q) => [q.id, { id: q.id, g: 0, v: 0, n: 0, p: 0, gf: 0, gs: 0, punti: 0, concessi: { D: [], A: [] } }]));
  for (const p of PARTITE) {
    if (p.gc == null || p.go == null) continue;
    const c = t.get(p.casa), o = t.get(p.ospite);
    if (!c || !o) continue;
    c.g++; o.g++; c.gf += p.gc; c.gs += p.go; o.gf += p.go; o.gs += p.gc;
    if (p.gc > p.go) { c.v++; o.p++; c.punti += 3; } else if (p.gc < p.go) { o.v++; c.p++; o.punti += 3; } else { c.n++; o.n++; c.punti++; o.punti++; }
    const ref = referto(p.g, p.casa);
    if (!ref) continue;
    const v = votiGiornata(p.g).giocatori;
    ref.distinte.forEach((ids, lato) => {
      const contro = lato === 0 ? o : c;
      for (const id of ids) { const g = perId.get(id), x = v.get(id); if (g && g.ruolo !== 'P' && x && !x.sv) contro.concessi[g.ruolo].push(x.totale); }
    });
  }
  const media = (a) => (a.length ? r2(a.reduce((x, y) => x + y, 0) / a.length) : 0);
  return [...t.values()].map((x) => ({ ...x, dr: x.gf - x.gs, controD: media(x.concessi.D), controA: media(x.concessi.A) }))
    .sort((a, b) => b.punti - a.punti || b.dr - a.dr || b.gf - a.gf);
}

/** Le prossime partite di un club dopo la giornata n (compresa). */
export const prossime = (club, n, quante = 5) => PARTITE.filter((p) => p.g >= n && (p.casa === club || p.ospite === club)).slice(0, quante);
