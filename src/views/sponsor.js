import * as S from '../state.js';
import { esc, icon, t } from '../ui.js';
import { linkSicuro, logoTondo, sponsorDaMostrare } from '../sponsor-partner.js';

/**
 * «I nostri sponsor» (101, Alex 10/12): la vetrina di tutti.
 *
 * In alto il principale, grande, con i suoi colori (quelli della cornice,
 * se li ha); sotto i partner, uno per riga con logo, frase e sito. Si apre
 * dal menu e dal «tutti» della fila. Ogni sponsor mostrato conta una vista
 * sul posto 'pagina'; «Visita il sito» conta il tocco.
 */
function principale(sp) {
  const link = linkSicuro(sp.link);
  const scritta = linkSicuro(sp.scritta);
  const colore = /^#[0-9a-f]{6}$/i.test(sp.colore || '') ? sp.colore : '#111111';
  return `<div class="spg-big" style="--spg:${colore}">
    <div class="spg-top">${scritta ? `<img src="${esc(scritta)}" alt="${esc(sp.nome)}">` : `${logoTondo(sp, 'spg-logo')}<b>${esc(sp.nome)}</b>`}</div>
    <div class="spg-bot"><span>${esc(sp.claim || '')}</span>${link ? `<a href="${esc(link)}" target="_blank" rel="noopener sponsored" data-sponsor-tocco="${esc(sp.id)}">${t('Visita il sito')}${icon('chev', 'ic sm')}</a>` : ''}</div>
  </div>`;
}

function partner(sp) {
  const link = linkSicuro(sp.link);
  return `<div class="spg-card">${logoTondo(sp, 'spg-logo')}<div><b>${esc(sp.nome)}</b>${sp.claim ? `<span>${esc(sp.claim)}</span>` : ''}
    ${link ? `<a href="${esc(link)}" target="_blank" rel="noopener sponsored" data-sponsor-tocco="${esc(sp.id)}">${t('Visita il sito')}${icon('chev', 'ic sm')}</a>` : ''}</div></div>`;
}

export const sponsorPagina = {
  title: 'Sponsor', sub: () => t('Sponsor'),
  render() {
    const lista = sponsorDaMostrare();
    const princ = lista.find((x) => x.livello !== 'partner');
    const partners = lista.filter((x) => x.livello === 'partner');
    return `<main class="a-body spg">
      <h1>${t('I nostri sponsor')}</h1>
      <p class="spg-i">${t('Fantatitano è gratis per tutti anche grazie a loro.')}</p>
      ${princ ? `<div class="spg-k">${t('Sponsor principale')}</div>${principale(princ)}` : ''}
      ${partners.length ? `<div class="spg-k">${t('Partner')}</div>${partners.map(partner).join('')}` : ''}
      ${lista.length ? '' : `<p class="small muted">${t('Per ora nessuno sponsor.')}</p>`}
      <a class="spg-card vuoto" href="mailto:support@fantatitano.site">${t('Vuoi sostenere Fantatitano? Scrivici a support@fantatitano.site')}</a>
    </main>`;
  },
  mount(root) {
    const lista = sponsorDaMostrare();
    lista.forEach((sp) => S.contaSponsor(sp.id, 'vista', 'pagina'));
    root.querySelectorAll('[data-sponsor-tocco]').forEach((a) => a.addEventListener('click', () => S.contaSponsor(a.dataset.sponsorTocco, 'tocco', 'pagina')));
  },
};
