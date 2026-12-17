/**
 * LE 4 SFIDE DI NATALE (Alex, 02/12/2026; migrazione 085).
 *
 * Dal 3 al 24 dicembre, una sfida ogni 6 giorni dentro l'app, gratis, con un
 * premio vero offerto da Alex e consegnato a fine evento. Un vincitore per
 * sfida, due nella Coppia di Natale.
 *
 * Qui solo il calendario e il riquadro che porta alla pagina dell'evento
 * (#/futsal/natale, src/views/natale.js): lo usano la home del calcio e la
 * home del futsal. La quarta sfida è a sorpresa: qui niente dettagli.
 */
import * as S from './state.js';
import { esc, dateIt, timeIt } from './ui.js';
import { futsalPerTutti } from './lancio-futsal.js';
import { t } from './lingua.js';
import { palleggiClassifica } from './backend.js';

export const SFIDE = [
  { n: 1, nome: 'Scarta i Regali', sport: 'Futsal · 13ª giornata', premio: 'una borraccia', da: '2026-12-03', a: '2026-12-08', href: '#/futsal/natale' },
  { n: 2, nome: 'Il Colpo', sport: 'Calcio · 13ª giornata', premio: 'un cappellino', da: '2026-12-09', a: '2026-12-14' },
  { n: 3, nome: 'Coppia di Natale', sport: 'Calcio · 14ª giornata', premio: '2 magliette', da: '2026-12-15', a: '2026-12-20' },
  { n: 4, nome: 'Sfida a sorpresa', sport: 'Si scopre il 21/12', premio: 'un buono Pepitos', da: '2026-12-21', a: '2026-12-24' },
];

/**
 * La sfida 4, PALLEGGI CON TITO (087): si scopre il 21/12 e chiude la vigilia
 * alle 21. Prima di APRE il nome e il gioco non compaiono da nessuna parte.
 */
export const PALLEGGI = { nome: 'Palleggi con Tito', apre: '2026-12-20T23:00:00Z', chiude: '2026-12-24T20:00:00Z', href: '#/futsal/natale/palleggi' };
export const palleggiScoperti = (ora = S.now().getTime()) => ora >= Date.parse(PALLEGGI.apre);
/** Il calendario come si può mostrare adesso: la sorpresa si svela il 21/12. */
export const sfideOra = (ora = S.now().getTime()) => SFIDE.map((s) => {
  // dall'apertura in poi, anche a sfida finita: la classifica resta da guardare (e da fotografare per il premio)
  if (s.n === 2 && COLPO.apre && ora >= Date.parse(COLPO.apre)) return { ...s, href: COLPO.href };
  if (s.n === 3 && coppiaAperta(ora)) return { ...s, href: COPPIA.href };
  return s.n === 4 && palleggiScoperti(ora) ? { ...s, nome: PALLEGGI.nome, sport: 'Minigioco nell\'app', href: PALLEGGI.href } : s;
});

/**
 * La sfida 2, IL COLPO (099), calcio a 11: chiude con la formazione della 13ª
 * del calcio (ven 11/12 alle 21:05); la classifica resta fino al 14/12.
 * APRE l'ha decisa Alex: dopo i referti della 13ª del futsal (9/12), come
 * natale_sfide.apre_at. Con null il Colpo non compare da nessuna parte.
 */
export const COLPO = { nome: 'Il Colpo', apre: '2026-12-09T11:00:00Z', chiude: '2026-12-11T20:05:00Z', fine: '2026-12-14T23:00:00Z', href: '#/natale/colpo' };
export const colpoInCorso = (ora = S.now().getTime()) => !!COLPO.apre && ora >= Date.parse(COLPO.apre) && ora < Date.parse(COLPO.fine);

/**
 * La sfida 3, COPPIA DI NATALE (104), calcio a 11: si gioca in due, con un
 * amico invitato col link #/natale/coppia?c=CODICE. Chiude con la formazione
 * della 14ª (sab 19/12 alle 14:50, natale_sfide.chiude_at); la classifica resta
 * in vista fino al 20/12, poi il riquadro passa alla sfida 4. Aperta da Alex il
 * 15/12 («appena è pronta»).
 */
export const COPPIA = { nome: 'Coppia di Natale', apre: '2026-12-15T00:00:00Z', chiude: '2026-12-19T13:50:00Z', fine: '2026-12-20T23:00:00Z', href: '#/natale/coppia' };
export const coppiaAperta = (ora = S.now().getTime()) => ora >= Date.parse(COPPIA.apre);

/**
 * Il codice di un invito alla coppia aperto da chi non è ancora entrato: resta
 * nel telefono finché entra (o al massimo fino alla fine della sfida), poi la
 * pagina della coppia lo ritrova (src/app.js, gate).
 */
const COPPIA_KEY = 'fcs:coppia';
export function ricordaCoppia(codice) {
  const c = String(codice || '').trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(c)) return;
  try { localStorage.setItem(COPPIA_KEY, c); } catch { /* niente storage: si riapre il link */ }
}
export function coppiaInSospeso() {
  try { const c = localStorage.getItem(COPPIA_KEY); return c && /^[A-Z0-9]{6}$/.test(c) && S.now().getTime() < Date.parse(COPPIA.chiude) ? c : null; } catch { return null; }
}
export function dimenticaCoppia() { try { localStorage.removeItem(COPPIA_KEY); } catch { /* niente da togliere */ } }

/** La chiusura di Scarta i Regali: la formazione della 13ª del futsal (natale_sfide.chiude_at). */
export const CHIUDE_REGALI = '2026-12-07T19:05:00Z';
/** Il riquadro si vede dal 3/12 alle 12 (Alex, 02/12: «da domani da mezzogiorno, non adesso») a fine vigilia. */
const DAL = Date.parse('2026-12-03T11:00:00Z');
const AL = Date.parse('2026-12-24T23:00:00Z');

// solo dove il futsal di San Marino è aperto a tutti: non sul sito di Malta
export const nataleInCorso = (ora = S.now().getTime()) => ora >= DAL && ora < AL && futsalPerTutti(ora);

/**
 * Palleggi nel riquadro: la tua posizione al posto della frase fissa (Alex, 17/12).
 * La classifica si prende al massimo ogni 2 minuti; finché non c'è resta la
 * frase fissa, e quando arriva si cambia solo la riga, senza ridisegnare la home.
 */
let pall = { righe: null, preso: 0, per: null, prendendo: false };
const punti = (n) => (n === 1 ? t('1 punto') : t('{n} punti', { n }));
function rigaPalleggi(fine) {
  const io = S.currentUser()?.id || null;
  if (io && !pall.prendendo && (pall.per !== io || Date.now() - pall.preso > 120000)) prendiPalleggi(io);
  const righe = pall.per === io ? pall.righe : null;
  if (!righe?.length) return null;
  const pos = righe.findIndex((r) => r.mio) + 1;
  const mio = righe[pos - 1];
  if (fine) return pos ? t('Sei arrivato {pos}º con {punti}', { pos, punti: punti(mio.record) }) : null;
  if (pos === 1) return t('Sei 1º con {punti}: difendi il record', { punti: punti(mio.record) });
  if (pos) return t('Sei {pos}º con {punti} · il 1º ne ha {primo}', { pos, punti: punti(mio.record), primo: righe[0].record });
  return t('Record da battere: {punti} · chiude il 24/12 alle 21', { punti: punti(righe[0].record) });
}
/** La pagina del gioco passa la classifica appena presa: tornando in home la posizione è già giusta. */
export function ricordaPalleggi(io, righe) { if (io && Array.isArray(righe)) pall = { righe, preso: Date.now(), per: io, prendendo: false }; }
async function prendiPalleggi(io) {
  pall.prendendo = true;
  try { pall = { righe: await palleggiClassifica(), preso: Date.now(), per: io, prendendo: false }; } catch { pall = { ...pall, preso: Date.now(), prendendo: false }; return; }
  const riga = rigaPalleggi(Date.now() >= Date.parse(PALLEGGI.chiude));
  if (riga) document.querySelectorAll('.nt-banda[data-pall] .nt-banda-riga').forEach((x) => { x.textContent = riga; });
}

/** La riga sotto il titolo e il tasto, secondo il momento. */
function stato(ora) {
  if (palleggiScoperti(ora)) {
    const fine = ora >= Date.parse(PALLEGGI.chiude);
    return { nome: PALLEGGI.nome, href: PALLEGGI.href, passo: t('Sfida 4 di 4'), pall: true, riga: rigaPalleggi(fine) || (fine ? t('Sfida chiusa: guarda chi ha fatto il record') : t('Tieni il pallone in aria: conta il record · chiude il 24/12 alle 21')), tasto: fine ? t('Classifica') : t('Gioca') };
  }
  const chiude = Date.parse(CHIUDE_REGALI);
  if (ora < chiude) return { riga: t('3 pacchi, 3 carte a sorpresa in ognuno · chiude {quando} alle {ora}', { quando: dateIt(CHIUDE_REGALI), ora: timeIt(CHIUDE_REGALI) }), tasto: t('Apri i pacchi') };
  if (ora < Date.parse('2026-12-09T00:00:00+01:00')) return { riga: t('Pacchi chiusi: contano i fantapunti della 13ª del futsal'), tasto: t('Classifica') };
  if (!COLPO.apre || ora < Date.parse(COLPO.apre)) return { riga: t('Prima sfida finita · le prossime si aprono qui'), tasto: t('Le sfide') };
  if (ora < Date.parse(COLPO.chiude)) return { nome: COLPO.nome, href: COLPO.href, cc: true, passo: t('Sfida 2 di 4'), riga: t('Calcio a 11 · 3 giocatori a sorpresa, tienine uno · chiude {quando} alle {ora}', { quando: dateIt(COLPO.chiude), ora: timeIt(COLPO.chiude) }), tasto: t('Apri il pacco') };
  if (ora < Date.parse(COLPO.fine)) return { nome: COLPO.nome, href: COLPO.href, cc: true, passo: t('Sfida 2 di 4'), riga: t('Pacco chiuso: contano i fantapunti della 13ª del calcio'), tasto: t('Classifica') };
  if (coppiaAperta(ora) && ora < Date.parse(COPPIA.fine)) {
    const aperta = ora < Date.parse(COPPIA.chiude);
    return { nome: COPPIA.nome, href: COPPIA.href, cc: true, passo: t('Sfida 3 di 4'),
      riga: aperta ? t('Calcio a 11 · in coppia con un amico, un giocatore a testa · chiude {quando} alle {ora}', { quando: dateIt(COPPIA.chiude), ora: timeIt(COPPIA.chiude) }) : t('Coppie chiuse: contano i fantapunti della 14ª del calcio'),
      tasto: aperta ? t('Gioca') : t('Classifica') };
  }
  return { riga: t('Le prossime sfide si aprono qui'), tasto: t('Le sfide') };
}

/**
 * Il riquadro di Natale per le due home: colori del futsal (carta, inchiostro,
 * rosso-arancio), neve e un pacco col fiocco. Nessun dato personale: è uguale
 * per tutti, la pagina poi sa a che punto sei.
 */
export function riquadroNatale(ora = S.now().getTime()) {
  if (!nataleInCorso(ora)) return '';
  const s = stato(ora);
  const nome = s.nome || SFIDE[0].nome;
  return `<a class="nt-banda${s.cc ? ' nt-cc' : ''}"${s.pall ? ' data-pall' : ''} href="${s.href || '#/futsal/natale'}" aria-label="${esc(t('Le 4 sfide di Natale: {nome}', { nome }))}">
    <i class="nt-neve" aria-hidden="true"></i>
    ${pacco('nt-banda-pacco', '', s.cc ? 'calcio' : 'futsal')}
    <span class="nt-banda-t"><small>${t('Le 4 sfide di Natale')}${s.passo ? `<i class="nt-passo">${esc(s.passo)}</i>` : ''}</small><b>${esc(nome)}</b><span class="nt-banda-riga">${esc(s.riga)}</span></span>
    <span class="nt-banda-go">${esc(s.tasto)}</span>
  </a>`;
}

/**
 * Il pacco disegnato: carta a palloni, nastro e fiocco. Futsal: rosso-arancio
 * e oro; calcio a 11 (Il Colpo): viola e lime, i colori del marchio.
 */
const CARTA = { futsal: ['#FF4B2B', '#FFD9C7', '#E8B931'], calcio: ['#4B06FC', '#B9A4FF', '#D9F51F'] };
let nPacchi = 0;
export function pacco(cls = '', etichetta = '', tema = 'futsal') {
  const id = `nt-carta-${++nPacchi}`;
  const [fondo, cerchio, nastro] = CARTA[tema] || CARTA.futsal;
  return `<span class="nt-pacco ${cls}" aria-hidden="true"><svg viewBox="0 0 120 120" focusable="false">
    <defs><pattern id="${id}" width="20" height="20" patternUnits="userSpaceOnUse"><rect width="20" height="20" fill="${fondo}"/><circle cx="10" cy="10" r="4.2" fill="none" stroke="${cerchio}" stroke-width="1.4" opacity=".55"/><circle cx="0" cy="0" r="1.6" fill="#FFF" opacity=".35"/><circle cx="20" cy="20" r="1.6" fill="#FFF" opacity=".35"/></pattern></defs>
    <rect x="14" y="48" width="92" height="62" fill="url(#${id})" stroke="#111" stroke-width="4"/>
    <rect class="nt-coperchio" x="8" y="34" width="104" height="18" fill="url(#${id})" stroke="#111" stroke-width="4"/>
    <rect x="52" y="34" width="16" height="76" fill="${nastro}" stroke="#111" stroke-width="3"/>
    <path class="nt-fiocco" d="M60 34 C44 14 26 22 36 32 C40 36 52 35 60 34 Z M60 34 C76 14 94 22 84 32 C80 36 68 35 60 34 Z" fill="${nastro}" stroke="#111" stroke-width="3" stroke-linejoin="round"/>
  </svg>${etichetta ? `<b>${esc(etichetta)}</b>` : ''}</span>`;
}
