/**
 * Gli sponsor partner (101, Alex 10/12): «Con il sostegno di».
 *
 * Il principale ha la fascia grande e la cornice. I partner pagano meno, e
 * di partner ne possono arrivare altri: per questo il loro posto e' piccolo
 * fin da subito, una fila di nomi con il logo tondo, che regge il secondo
 * come il quinto senza togliere spazio a nessuno (Alex: «li terrei già
 * piccoli, così che domani se mi arriva un altro ce l'abbiamo già»).
 *
 * Qui: la fila (Home del calcio e del futsal), il riquadro in fondo al menu,
 * e il conteggio di viste e tocchi della fila. La pagina «I nostri sponsor»
 * sta in src/views/sponsor.js.
 */
import * as S from './state.js';
import { esc, icon, t } from './ui.js';

// Gli indirizzi li scrive chi amministra, ma un javascript: in quel campo
// diventerebbe codice che gira nel telefono di chiunque (vedi dashboard.js).
export const INDIRIZZO_OK = /^(https?:\/\/|\/)/i;
export const linkSicuro = (x) => (INDIRIZZO_OK.test(x || '') ? x : '');

/** Il logo tondo (o le iniziali, se manca). */
export function logoTondo(sp, cls = 'prt-logo') {
  const logo = linkSicuro(sp.logo);
  return logo
    ? `<img class="${cls}" src="${esc(logo)}" alt="" loading="lazy">`
    : `<span class="${cls} vuoto">${esc(sp.nome.slice(0, 2).toUpperCase())}</span>`;
}

/**
 * La fila dei partner. `posto` e' 'fila' (Home del calcio) o 'fila_futsal':
 * si contano a parte. Senza partner non c'e' niente, nemmeno lo spazio.
 */
export function filaPartner(posto = 'fila') {
  const lista = S.sponsorPartner({ soloApp: posto === 'fila_futsal' });
  if (!lista.length) return '';
  const pastiglia = (sp) => {
    const link = linkSicuro(sp.link);
    const dentro = `${logoTondo(sp)}<span>${esc(sp.nome)}</span>`;
    return link
      ? `<a class="prt-chip" href="${esc(link)}" target="_blank" rel="noopener sponsored" data-partner="${esc(sp.id)}">${dentro}</a>`
      : `<span class="prt-chip" data-partner="${esc(sp.id)}">${dentro}</span>`;
  };
  return `<div class="prt-fila" data-posto="${posto}">
    <div class="prt-testa"><span>${t('Con il sostegno di')}</span><a href="#/sponsor">${t('tutti')}${icon('chev', 'ic sm')}</a></div>
    <div class="prt-l">${lista.map(pastiglia).join('')}</div>
  </div>`;
}

/**
 * Conta la fila: si chiama nel mount, quando e' nel documento per davvero
 * (render() gira anche per ridisegnare). La regola «una vista per telefono
 * al giorno» sta in S.contaSponsor.
 */
export function contaFila(root) {
  const fila = root.querySelector('.prt-fila'); if (!fila) return;
  const posto = fila.dataset.posto;
  fila.querySelectorAll('[data-partner]').forEach((el) => {
    S.contaSponsor(el.dataset.partner, 'vista', posto);
    if (el.tagName === 'A') el.addEventListener('click', () => S.contaSponsor(el.dataset.partner, 'tocco', posto));
  });
}

/** Tutti quelli da mostrare nella pagina e nel menu: prima il principale. */
export function sponsorDaMostrare({ soloApp = false } = {}) {
  const p = soloApp ? S.sponsorDiTuttaLApp() : S.sponsorInVetrina();
  return [...(p ? [p] : []), ...S.sponsorPartner({ soloApp })];
}

/** Il riquadro in fondo al menu: porta alla pagina sponsor. */
export function menuSponsor({ soloApp = false } = {}) {
  const lista = sponsorDaMostrare({ soloApp });
  if (!lista.length) return '';
  return `<a class="d-spon" href="#/sponsor"><span class="k">${t('Fantatitano è sostenuto da')}</span>
    <span class="l">${lista.map((sp) => `<span class="d-spon-x">${logoTondo(sp, 'd-spon-logo')}<b>${esc(sp.nome)}</b></span>`).join('')}</span></a>`;
}
