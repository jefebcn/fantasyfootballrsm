import { t } from './lingua.js';

/**
 * «Duello», il gioco del giorno (Alex, 06/12: al posto di «Chi è?», che in
 * sei settimane avevano provato 31 iscritti su 360 e giocavano in 6 al giorno:
 * per indovinare servivano eta', quotazione e presenze a memoria).
 *
 * Due giocatori del campionato del Titano affiancati e una domanda sui numeri
 * veri (referti e fantapunti): chi ne ha di piu'? Giusto, si passa al duello
 * dopo; al primo errore finisce. Il punteggio e' quanti di fila. Anche chi non
 * conosce nessuno ha meta' delle possibilita' a ogni duello, e intanto scopre
 * i giocatori.
 *
 * Qui solo la logica, senza schermo: i duelli del giorno e il testo da
 * condividere. La schermata e' views/duello.js.
 *
 * I duelli sono gli stessi per tutti nello stesso giorno: si mescolano con la
 * data. I primi sono facili (numeri lontani), poi si avvicinano.
 */

/** Il primo giorno del Duello: il «Duello #1» (Alex, 06/12: «falla partire da oggi»). */
export const LANCIO = '2026-12-06';
/** Quanti duelli prepara un giorno: piu' di quanti se ne indovinano di fila. */
const QUANTI = 60;

const giorniDa = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);
export const numero = (giorno) => Math.max(1, giorniDa(LANCIO, giorno) + 1);

function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
/** Numeri a caso ma ripetibili: lo stesso seme da' gli stessi duelli su ogni telefono. */
function dado(seme) {
  let a = hash(seme);
  return () => { a = (a + 0x6D2B79F5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}

const virgola = (v) => (Math.round(v * 10) / 10).toLocaleString('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/**
 * Le domande. `valore` legge il numero di un giocatore (undefined = non vale
 * per lui), `corta` (una funzione: la lingua si sceglie dopo il caricamento) e' il nome sotto il numero, `scarto` e' la differenza minima perche' il duello non sia un
 * pari, `serveSopraZero` evita i duelli 0 contro 0 di chi non ha mai segnato,
 * `meno` vuol dire che vince il numero piu' basso (piu' giovane, piu' in alto
 * in classifica), e allora `aiuto` cambia «Tocca chi ne ha di piu'».
 */
export const DOMANDE = {
  fantapunti: { testo: (d) => t('Chi ha fatto più fantapunti nella {n}ª giornata?', { n: d.giornata }), corta: () => t('fantapunti'), valore: (id, d) => d.fantapunti.get(id), scarto: 0.5, mostra: virgola },
  gol: { testo: () => t('Chi ha segnato più gol in campionato?'), corta: () => t('gol'), valore: (id, d) => d.stagione.get(id)?.gol, scarto: 1, serveSopraZero: true, mostra: String },
  presenze: { testo: () => t('Chi ha giocato più partite in campionato?'), corta: () => t('presenze'), valore: (id, d) => d.stagione.get(id)?.presenze, scarto: 1, mostra: String },
  media: { testo: () => t('Chi ha la fantamedia più alta?'), corta: () => t('fantamedia'), valore: (id, d) => { const s = d.stagione.get(id); return s && s.presenze >= 3 ? s.media : undefined; }, scarto: 0.1, mostra: virgola },
  assist: { testo: () => t('Chi ha fatto più assist in campionato?'), corta: () => t('assist'), valore: (id, d) => d.stagione.get(id)?.assist, scarto: 1, serveSopraZero: true, mostra: String },
  quotazione: { testo: () => t('Chi ha la quotazione più alta?'), corta: () => t('quotazione'), valore: (id, d) => d.quotazioni.get(id), scarto: 2, mostra: String },
  // Dal 7/12 (Alex, 06/12: «domande piu' varie rispetto alle solo gol o
  // presenze»): sempre numeri veri, dai referti ufficiali e dalla classifica.
  minuti: { testo: () => t('Chi ha giocato più minuti in campionato?'), corta: () => t('minuti'), valore: (id, d) => d.stagione.get(id)?.minuti, scarto: 30, serveSopraZero: true, mostra: String },
  cartellini: { testo: () => t('Chi ha preso più cartellini in campionato?'), corta: () => t('cartellini'), valore: (id, d) => d.stagione.get(id)?.cartellini, scarto: 1, serveSopraZero: true, mostra: String },
  forma: { testo: () => t('Chi è più in forma? (media delle ultime 3 partite)'), corta: () => t('ultime 3'), valore: (id, d) => { const s = d.stagione.get(id); return s && s.presenze >= 3 ? s.forma : undefined; }, scarto: 0.3, mostra: virgola },
  record: { testo: () => t('Chi ha preso il fantavoto più alto in una sola partita?'), corta: () => t('record'), valore: (id, d) => d.extra?.get(id)?.record, scarto: 0.5, mostra: virgola },
  totale: { testo: () => t('Chi ha fatto più fantapunti in tutta la stagione?'), corta: () => t('fantapunti totali'), valore: (id, d) => d.extra?.get(id)?.totale, scarto: 2, mostra: virgola },
  eta: { testo: () => t('Chi è più giovane?'), corta: () => t('anni'), valore: (id, d) => d.eta?.get(id), scarto: 2, meno: true, aiuto: () => t('Tocca il più giovane'), mostra: String },
  classifica: { testo: () => t('Chi gioca nella squadra più in alto in classifica?'), corta: () => t('in classifica'), valore: (id, d) => d.posizione?.get(id), scarto: 1, meno: true, aiuto: () => t('Tocca chi sta più in alto'), mostra: (v) => `${v}º` },
  inviolate: { testo: () => t('Quale portiere ha chiuso più partite senza subire gol?'), corta: () => t('senza gol subiti'), valore: (id, d) => d.extra?.get(id)?.inviolate, scarto: 1, serveSopraZero: true, mostra: String },
};
/** Quanto spesso esce ogni domanda: i fantapunti dell'ultima giornata sono il cuore. */
const PESI_LANCIO = [['fantapunti', 4], ['gol', 2], ['media', 2], ['presenze', 1], ['assist', 1], ['quotazione', 1]];
const PESI = [...PESI_LANCIO, ['minuti', 1], ['cartellini', 1], ['forma', 2], ['record', 1], ['totale', 1], ['eta', 1], ['classifica', 1], ['inviolate', 1]];
/** Le domande nuove valgono da qui: i duelli gia' giocati (e salvati) restano quelli. */
export const VARIE_DAL = '2026-12-07';
/**
 * Tre tentativi al giorno dal 7/12 (Alex, 06/12, 094): al primo errore il
 * tentativo finisce e se ne apre un altro, coi suoi duelli; in classifica
 * conta il migliore del giorno.
 */
export const tentativiDel = (giorno) => (giorno >= VARIE_DAL ? 3 : 1);

/**
 * I duelli del giorno. `dati`: { giocatori: [{ id }], giornata, fantapunti:
 * Map id→fantavoto, stagione: Map id→{ presenze, gol, assist, media, minuti,
 * cartellini, forma }, quotazioni: Map id→quotazione, e (facoltativi)
 * extra: Map id→{ record, totale, inviolate }, eta: Map id→anni,
 * posizione: Map id→posto della sua squadra in classifica }.
 * Ogni duello: { domanda, a, b, va, vb } con a e b id, va e vb i numeri.
 * Ogni tentativo ha i suoi duelli (dopo il primo i numeri si sono visti);
 * il tentativo 1 ha il seme di sempre.
 */
export function duelliDel(giorno, dati, tentativo = 1) {
  const r = dado(tentativo > 1 ? `duello|${giorno}|${tentativo}` : `duello|${giorno}`);
  const pesi = giorno >= VARIE_DAL ? PESI : PESI_LANCIO;
  const totale = pesi.reduce((s, [, p]) => s + p, 0);
  const pesca = (lista) => lista[Math.floor(r() * lista.length)];
  const scegliDomanda = () => { let x = r() * totale; for (const [k, p] of pesi) { if ((x -= p) < 0) return k; } return pesi[0][0]; };
  const usati = new Map();
  const out = [];
  for (let k = 0, giri = 0; out.length < QUANTI && giri < QUANTI * 40; giri++) {
    const chiave = scegliDomanda(); const D = DOMANDE[chiave];
    const cand = dati.giocatori.filter((p) => D.valore(p.id, dati) !== undefined && (usati.get(p.id) || 0) < 2);
    if (cand.length < 2) continue;
    const a = pesca(cand); const b = pesca(cand);
    if (a.id === b.id) continue;
    const va = D.valore(a.id, dati), vb = D.valore(b.id, dati);
    const diff = Math.abs(va - vb);
    if (diff < D.scarto) continue;
    if (D.serveSopraZero && Math.max(va, vb) <= 0) continue;
    // i primi cinque facili: il piu' basso al massimo meta' del piu' alto
    if (k < 5 && Math.min(va, vb) > Math.max(va, vb) / 2) continue;
    out.push({ domanda: chiave, a: a.id, b: b.id, va, vb });
    usati.set(a.id, (usati.get(a.id) || 0) + 1); usati.set(b.id, (usati.get(b.id) || 0) + 1);
    k++;
  }
  return out;
}

/** Giusto se si e' scelto quello col numero piu' alto (piu' basso nelle domande `meno`). */
export const giusto = (d, lato) => {
  const [mio, altro] = lato === 'a' ? [d.va, d.vb] : [d.vb, d.va];
  return DOMANDE[d.domanda]?.meno ? mio < altro : mio > altro;
};

/** Il testo da condividere: niente nomi, solo com'e' andata. */
export function condivisione(giorno, fila) {
  const spade = fila ? '🟩'.repeat(Math.min(fila, 10)) + (fila > 10 ? ` +${fila - 10}` : '') : '';
  return [t('Duello #{n} · {k} di fila', { n: numero(giorno), k: fila }), `${spade}🟥`, 'fantatitano.site'].join('\n');
}
