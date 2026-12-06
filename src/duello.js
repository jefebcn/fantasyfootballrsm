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
 * pari, `serveSopraZero` evita i duelli 0 contro 0 di chi non ha mai segnato.
 */
export const DOMANDE = {
  fantapunti: { testo: (d) => t('Chi ha fatto più fantapunti nella {n}ª giornata?', { n: d.giornata }), corta: () => t('fantapunti'), valore: (id, d) => d.fantapunti.get(id), scarto: 0.5, mostra: virgola },
  gol: { testo: () => t('Chi ha segnato più gol in campionato?'), corta: () => t('gol'), valore: (id, d) => d.stagione.get(id)?.gol, scarto: 1, serveSopraZero: true, mostra: String },
  presenze: { testo: () => t('Chi ha giocato più partite in campionato?'), corta: () => t('presenze'), valore: (id, d) => d.stagione.get(id)?.presenze, scarto: 1, mostra: String },
  media: { testo: () => t('Chi ha la fantamedia più alta?'), corta: () => t('fantamedia'), valore: (id, d) => { const s = d.stagione.get(id); return s && s.presenze >= 3 ? s.media : undefined; }, scarto: 0.1, mostra: virgola },
  assist: { testo: () => t('Chi ha fatto più assist in campionato?'), corta: () => t('assist'), valore: (id, d) => d.stagione.get(id)?.assist, scarto: 1, serveSopraZero: true, mostra: String },
  quotazione: { testo: () => t('Chi ha la quotazione più alta?'), corta: () => t('quotazione'), valore: (id, d) => d.quotazioni.get(id), scarto: 2, mostra: String },
};
/** Quanto spesso esce ogni domanda: i fantapunti dell'ultima giornata sono il cuore. */
const PESI = [['fantapunti', 4], ['gol', 2], ['media', 2], ['presenze', 1], ['assist', 1], ['quotazione', 1]];

/**
 * I duelli del giorno. `dati`: { giocatori: [{ id }], giornata, fantapunti:
 * Map id→fantavoto, stagione: Map id→{ presenze, gol, assist, media },
 * quotazioni: Map id→quotazione }.
 * Ogni duello: { domanda, a, b, va, vb } con a e b id, va e vb i numeri.
 */
export function duelliDel(giorno, dati) {
  const r = dado(`duello|${giorno}`);
  const totale = PESI.reduce((s, [, p]) => s + p, 0);
  const pesca = (lista) => lista[Math.floor(r() * lista.length)];
  const scegliDomanda = () => { let x = r() * totale; for (const [k, p] of PESI) { if ((x -= p) < 0) return k; } return PESI[0][0]; };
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

/** Giusto se si e' scelto quello col numero piu' alto. */
export const giusto = (d, lato) => (lato === 'a' ? d.va > d.vb : d.vb > d.va);

/** Il testo da condividere: niente nomi, solo com'e' andata. */
export function condivisione(giorno, fila) {
  const spade = fila ? '🟩'.repeat(Math.min(fila, 10)) + (fila > 10 ? ` +${fila - 10}` : '') : '';
  return [t('Duello #{n} · {k} di fila', { n: numero(giorno), k: fila }), `${spade}🟥`, 'fantatitano.site'].join('\n');
}
