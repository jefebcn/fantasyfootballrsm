import * as S from '../state.js';
import { esc, fmt, avatar, avatarGrande, roleChip, badge, logo, t } from '../ui.js';
import { clubNella } from '../trasferiti.js';

/**
 * La squadra della settimana (Alex, 29/11): i migliori fantavoti di ogni
 * giornata in un 3-4-3, con il «Titano della giornata» in cima e l'MVP di
 * ogni partita sotto. I conti stanno in src/state.js (squadraSettimana,
 * mvpPartite): questa schermata li disegna e basta.
 *
 * Si vede gia' durante il weekend, con le sole partite finite: in alto la
 * scritta dice quante sono, perche' un nome puo' ancora uscire domenica sera.
 */
const club = (id, n) => S.clubsById.get(clubNella(S.playersById.get(id), n)) || {};

function campo(sds, n) {
  // Attaccanti in alto, portiere in fondo: si legge come una formazione.
  return ['A', 'C', 'D', 'P'].map((r) => `<div class="line">${sds.ruoli[r].map((x) => {
    const p = S.playersById.get(x.playerId); const c = club(x.playerId, n);
    return `<a class="ps${x.mvp ? ' mvp' : ''}" href="#/giocatore/${esc(p.id)}" style="--tc:${esc(c.color || '#555')};text-decoration:none;color:inherit"><span class="av faccia">${x.playerId === sds.titano ? '<span class="cap" title="' + esc(t('Titano della giornata')) + '">T</span>' : ''}${avatar(p, c)}${roleChip(x.role)}</span><span class="pill"><span>${fmt(x.voto)}</span></span><b>${esc(p.lastName)}</b></a>`;
  }).join('')}</div>`).join('');
}

function mvpDiOgniPartita(n) {
  const mvp = S.mvpPartite(n);
  const righe = S.matchesOf(n).filter((m) => mvp.has(m.id)).map((m) => {
    const x = mvp.get(m.id); const p = S.playersById.get(x.playerId); if (!p) return '';
    const h = S.clubsById.get(m.homeClubId), a = S.clubsById.get(m.awayClubId);
    return `<a class="sds-riga" href="#/giocatore/${esc(p.id)}"><span class="av-w">${avatar(p, club(p.id, n))}</span><span class="nm"><b>${esc(p.name)}</b><span>${esc(h?.name || '')} ${m.homeGoals}–${m.awayGoals} ${esc(a?.name || '')}</span></span><span class="fv">${fmt(x.voto)}</span></a>`;
  }).join('');
  return righe ? `<div class="a-sec"><b>${t('MVP di ogni partita')}</b><span>${t('il fantavoto più alto')}</span></div><div class="a-card sds-lista">${righe}</div>` : '';
}

/**
 * Come si sceglie l'MVP, in fondo alla pagina (Alex, 03/12: «spiega come viene
 * selezionato l'MVP»). Le regole sono quelle di mvpPartite e migliore in
 * src/state.js: se cambiano li', va cambiato anche questo testo.
 */
function comeSiSceglieMvp() {
  const righe = [
    t("In ogni partita finita l'MVP è chi ha il fantavoto più alto fra chi ha giocato: uno per partita."),
    t('A pari fantavoto vince chi ha segnato più gol, poi chi ha giocato più minuti.'),
    t("Nel campo qui sopra gli MVP hanno l'aura dorata. Non tutti ci entrano: la squadra prende i voti più alti della giornata per ruolo, e l'MVP di una partita con voti bassi può restarne fuori."),
    t("L'aura resta sul loro personaggio in tutta l'app fino all'inizio della giornata dopo."),
  ];
  return `<div class="a-sec"><b>${t("Come si sceglie l'MVP")}</b></div>
    <div class="a-card sds-come"><ul>${righe.map((r) => `<li>${esc(r)}</li>`).join('')}</ul></div>`;
}

export const settimana = {
  title: 'Squadra della settimana',
  sub: ({ params }) => t('Giornata {n}', { n: params.n || S.currentMatchday() }),
  render({ params }) {
    const ultima = S.currentMatchday();
    const n = Math.min(ultima, Math.max(1, +params.n || ultima));
    const sds = S.squadraSettimana(n);
    const scelta = `<select id="gsel-sds" class="select" aria-label="${t('Giornata')}">${Array.from({ length: ultima }, (_, i) => ultima - i).map((k) => `<option value="${k}" ${k === n ? 'selected' : ''}>${t('Giornata {n}', { n: k })}</option>`).join('')}</select>`;
    if (!sds) {
      return `<main class="a-body"><div class="topbar">${badge(S.matchdayStatus(n))}${scelta}</div>
        <div class="empty">${logo()}<p>${t('La squadra della settimana arriva con i primi referti delle partite finite.')}</p></div></main>`;
    }
    const tit = S.playersById.get(sds.titano); const ct = club(sds.titano, n);
    const votoTit = Object.values(sds.ruoli).flat().find((x) => x.playerId === sds.titano)?.voto;
    const stato = sds.partite < sds.gare
      ? `<p class="small muted sds-nota">${t('Provvisoria: {f} partite finite su {g}. Può cambiare fino all\'ultima.', { f: sds.partite, g: sds.gare })}</p>`
      : '';
    return `<main class="a-body">
      <div class="topbar">${badge(S.matchdayStatus(n))}${scelta}</div>
      ${stato}
      <a class="a-card sds-titano" href="#/giocatore/${esc(tit.id)}">${avatarGrande(tit, ct)}<span class="nm"><span class="sds-chips"><span class="chip">${t('Titano della giornata')}</span><i class="mvp-tag">MVP</i></span><b>${esc(tit.name)}</b><span>${esc(ct.name || '')}</span></span><span class="fv">${fmt(votoTit)}</span></a>
      <div class="a-sec"><b>${t('La squadra della settimana')}</b><span>${t('3-4-3 · totale {v}', { v: fmt(sds.totale) })}</span></div>
      <div class="field fd-campo sds-campo"><span class="sds-cc"></span><span class="sds-area"></span><span class="sds-area-p"></span><span class="sds-lunetta"></span>${campo(sds, n)}</div>
      ${mvpDiOgniPartita(n)}
      <p class="small muted" style="margin:12px 2px">${t('I migliori fantavoti della giornata per ruolo, fra le partite finite. A pari voto conta chi ha segnato di più, poi chi ha giocato di più.')}</p>
      ${comeSiSceglieMvp()}
    </main>`;
  },
  mount(root, ctx) {
    const sel = root.querySelector('#gsel-sds'); if (sel) sel.onchange = (e) => ctx.go(`settimana/${e.target.value}`);
  },
};
