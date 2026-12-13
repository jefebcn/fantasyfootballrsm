import * as S from './state.js';
import { esc, t } from './ui.js';

/**
 * LO SPONSOR INTORNO AL CAMPO (081). La formazione e' la schermata che si
 * guarda piu' a lungo: chi ha comprato la cornice incornicia il campo, con la
 * scritta sopra, il nome sui lati e la sua riga sotto.
 *
 * Senza la targhetta «Sponsor» (Alex, 1/12: c'e' gia' nella fascia in Home),
 * ma i collegamenti restano rel="sponsored", e sono solo le due fasce sopra
 * e sotto: il campo dentro
 * resta del gioco, e un tocco su un giocatore non apre mai il sito di
 * nessuno. Si conta a parte (posto 'formazione' nel calcio, 'futsal' nel
 * FantaFutsal), per dire a chi paga quanto rende quello spazio e non solo il
 * totale.
 *
 * Sta qui e non in una vista perche' la usano due schermate: la formazione
 * del calcio e la squadra del futsal (Alex, 1/12).
 */
const INDIRIZZO_OK = /^(https?:\/\/|\/)/i;
const COLORE_OK = /^#[0-9a-f]{6}$/i;
// Su un fondo chiaro le scritte bianche spariscono: allora diventano nere.
const fondoChiaro = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.6;
};
export function cornice(campo, sp, posto) {
  if (!sp || !sp.cornice) return campo;
  const link = INDIRIZZO_OK.test(sp.link || '') ? sp.link : '';
  const scritta = INDIRIZZO_OK.test(sp.scritta || '') ? sp.scritta : '';
  const colore = COLORE_OK.test(sp.colore || '') ? sp.colore : '#111111';
  const fascia = (cls, dentro) => (link
    ? `<a class="${cls}" href="${esc(link)}" target="_blank" rel="noopener sponsored" data-spon-tocco>${dentro}</a>`
    : `<div class="${cls}">${dentro}</div>`);
  const nome = esc(sp.nome);
  // Discrete e lungo quasi tutto il lato, ma con il nome sempre intero:
  // ripetuto a tappeto si tagliava alle estremita' e si leggeva male (Alex,
  // 1/12). Due nomi interi, uno per estremita' (tre non ci stavano sui
  // telefoni piccoli), e a meta' lato un suo prodotto in rilievo, dritto e un
  // po' dentro il campo: per Pepitos gli occhiali da bici a sinistra e quelli
  // da vista a destra. Non si toccano: un tocco li attraversa e arriva al
  // campo. Senza immagine, un punto.
  const ok = (u) => (INDIRIZZO_OK.test(u || '') ? u : '');
  const dx = ok(sp.simbolo); const sx = ok(sp.simboloSx) || dx;
  const lato = `<i>${nome}</i>${dx ? '<b class="sc-vuoto"></b>' : '<i>·</i>'}<i>${nome}</i>`;
  const prodotti = dx ? `<img class="sc-ogg sx" src="${esc(sx)}" alt="" aria-hidden="true"><img class="sc-ogg dx" src="${esc(dx)}" alt="" aria-hidden="true">` : '';
  return `<div class="spon-cornice${fondoChiaro(colore) ? ' chiaro' : ''}" style="--sc:${colore}" data-sponsor="${esc(sp.id)}" data-posto="${esc(posto)}">
    ${fascia('sc-alto', scritta ? `<img src="${esc(scritta)}" alt="${nome}">` : `<b>${nome}</b>`)}
    <span class="sc-lato sx" aria-hidden="true">${lato}</span><span class="sc-lato dx" aria-hidden="true">${lato}</span>${prodotti}
    ${campo}
    ${fascia('sc-basso', `<span>${esc(sp.claim || sp.nome)}</span>${link ? `<b>${t('Scopri')} ›</b>` : ''}`)}
  </div>`;
}


/**
 * Dopo il disegno: la vista una volta al giorno per telefono e posto, il
 * tocco sulle due fasce sempre. Si chiama dal mount, dove la cornice e' nel
 * documento per davvero (come la fascia in Home).
 */
export function contaCornice(root) {
  const sc = root.querySelector('.spon-cornice');
  if (!sc) return;
  const { sponsor, posto } = sc.dataset;
  S.contaSponsor(sponsor, 'vista', posto);
  sc.querySelectorAll('[data-spon-tocco]').forEach((a) => a.addEventListener('click', () => S.contaSponsor(sponsor, 'tocco', posto)));
  posaProdotti(sc);
}

// I prodotti ai lati non devono mai toccare i giocatori (Alex, 1/12). Con
// cinque in fila la riga occupa tutto il campo, e le figure sbordano di lato:
// nessun margine fisso basta per ogni modulo e ogni telefono. Quindi ogni
// prodotto va a meta' lato se li' e' libero, altrimenti nel punto libero piu'
// vicino; se non c'e' spazio si nasconde. Si rifa' quando cambia la misura del
// campo o finisce di caricare una figura.
const MARGINE = 4;
export function posaProdotti(sc) {
  const campo = sc.querySelector('.pitch, .fs-campo');
  const prodotti = [...sc.querySelectorAll('.sc-ogg')];
  if (!campo || !prodotti.length) return;
  let attesa = 0;
  const posa = () => {
    attesa = 0;
    if (!sc.isConnected) return;
    const c = sc.getBoundingClientRect();
    const pc = campo.getBoundingClientRect();
    const pezzi = [...campo.querySelectorAll('*'), ...sc.querySelectorAll('.sc-lato i')]
      .filter((e) => !e.closest('svg') && (e.children.length === 0 || e.tagName === 'IMG'))
      .map((e) => e.getBoundingClientRect())
      .filter((r) => r.width && r.height);
    // per ogni prodotto: i centri dove non tocca niente
    const regole = prodotti.map((o) => {
      o.hidden = false;
      const r = o.getBoundingClientRect();
      const meta = r.height / 2;
      const su = pc.top + meta + MARGINE;
      const giu = pc.bottom - meta - MARGINE;
      const vietati = pezzi
        .filter((p) => p.left < r.right + MARGINE && p.right > r.left - MARGINE)
        .map((p) => [p.top - MARGINE - meta, p.bottom + MARGINE + meta]);
      return { o, vietati, libero: (y) => y >= su && y <= giu && vietati.every(([a, b]) => y <= a || y >= b) };
    });
    const centro = pc.top + pc.height / 2;
    const vicino = (lista, ok) => [centro, ...lista.flatMap((x) => x.vietati.flat())]
      .filter(ok).sort((a, b) => Math.abs(a - centro) - Math.abs(b - centro))[0];
    // meglio alla stessa altezza tutti e due; se non si puo', ognuno per se'
    const insieme = vicino(regole, (y) => regole.every((x) => x.libero(y)));
    for (const x of regole) {
      const y = insieme ?? vicino([x], x.libero);
      if (y === undefined) { x.o.hidden = true; continue; }
      x.o.style.top = `${y - c.top}px`;
    }
  };
  const dopo = () => { if (!attesa) attesa = requestAnimationFrame(posa); };
  posa();
  sc.addEventListener('load', dopo, true);
  if (typeof ResizeObserver === 'function') new ResizeObserver(dopo).observe(campo);
}
