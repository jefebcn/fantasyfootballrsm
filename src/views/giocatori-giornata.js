import * as S from '../state.js';
import { esc, fmt, avatar, avatarGrande, logo, t } from '../ui.js';
import { GIOCATORI_GIORNATA } from '../giocatori-giornata.js';

/**
 * L'albo del giocatore della giornata (Alex, 16/12): chi ha vinto il sondaggio
 * delle storie, giornata per giornata, dalla piu' recente. I dati stanno in
 * src/giocatori-giornata.js; qui si disegnano e basta.
 */
const club = (p) => S.clubsById.get(p?.clubId) || {};

/** Solo le righe con un giocatore che c'e' nel listone (Malta e Gibilterra non ne hanno). */
export function albo() {
  return GIOCATORI_GIORNATA.filter((x) => S.playersById.get(x.id)).slice().sort((a, b) => b.g - a.g);
}

function scheda(x) {
  const p = S.playersById.get(x.id); const c = club(p);
  const fv = S.ratingsOf(x.g)?.get(x.id)?.fantaVote ?? x.fv;
  const altri = (x.candidati || []).map(([id, v]) => [S.playersById.get(id), v]).filter(([q]) => q);
  return `<div class="a-card gdg-card">
    <a class="gdg-top" href="#/giocatore/${esc(p.id)}">${avatarGrande(p, c)}<span class="nm"><span class="chip">${t('{n}ª giornata', { n: x.g })}</span><b>${esc(p.name)}</b><span>${esc(c.name || '')}</span></span><span class="gdg-num"><b>${x.voti}%</b><span>${t('dei voti')}</span></span></a>
    <div class="gdg-dati"><span><b>${fmt(fv)}</b> ${t('fantapunti')}</span></div>
    ${altri.length ? `<div class="gdg-altri">${altri.map(([q, v]) => `<a href="#/giocatore/${esc(q.id)}"><span class="av-w">${avatar(q, club(q))}</span><span>${esc(q.lastName)}</span><i>${v}%</i></a>`).join('')}</div>` : ''}
  </div>`;
}

export const giocatoriGiornata = {
  title: 'Giocatori della giornata',
  sub: () => t('scelti da voi'),
  render() {
    const lista = albo();
    if (!lista.length) return `<main class="a-body"><div class="empty">${logo()}<p>${t('Il primo giocatore della giornata arriva col prossimo sondaggio.')}</p></div></main>`;
    return `<main class="a-body">
      <p class="small muted" style="margin:4px 2px 12px">${t('Ogni giornata i quattro con più fantapunti vanno al voto nelle storie di Instagram di Fantatitano: chi vince il sondaggio resta qui.')}</p>
      ${lista.map(scheda).join('')}
    </main>`;
  },
};
