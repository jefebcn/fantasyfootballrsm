/** FantaTitano Gibraltar: opzioni di regolamento della lega, in inglese. Il build
 *  lo copia sopra src/views/regole.js; il codice resta quello di San Marino. */
import * as S from '../state.js';
import { esc, fmt, icon } from '../ui.js';

/** [chiave, titolo, spiegazione, scelte [valore, etichetta]] */
const OPZIONI = [
  ['homeBonus', 'Home advantage', 'Extra points for the home side in the round\'s match-up. Usually 2.',
    [[0, 'Off'], [2, '+2'], [3, '+3']]],
  ['decisiveGoal', 'Decisive goal', 'Bonus for the goal that brings the equaliser or the lead. Only one per match, and only for a side that does not lose.',
    [[0, 'Off'], [0.5, '+0.5'], [1, '+1']]],
  ['assistSetPiece', 'Assist from a set piece', 'Corner or free kick: less merit. The official GFA report does not record assists, so in FantaTitano Gibraltar this option has no effect.',
    [[1, 'Same as others'], [0.5, '+0.5'], [0, 'No bonus']]],
  ['subMode', 'Automatic substitutions', 'When a starter gets no rating and there is nobody in his role on the bench.',
    [['role', 'Same role only'], ['free', 'Free formation']]],
  ['maxSubs', 'Max substitutions', 'How many starters without a rating can be replaced. Usually 3 to 7: the more there are, the less it matters who doesn\'t play.',
    [[3, '3'], [5, '5'], [7, '7']]],
  ['level2Events', 'Penalty won and conceded', 'Level 2 events: +1 for winning a penalty, −1 for conceding one. The official GFA report does not record them, so in FantaTitano Gibraltar they never trigger.',
    [[false, 'Off'], [true, 'On']]],
];

const val = (v) => JSON.stringify(v);

export const regole = {
  title: 'Rule options', appbar: 'back', sub: () => 'League rules',
  render() {
    const r = S.rules(); const admin = S.isLeagueAdmin();
    const iniziata = S.base.league.started;
    return `<main class="a-body">
      ${admin ? '' : `<div class="warn block">${icon('lock', 'ic sm')}<span>Only the league admin can change the rules. Here you can see them as they are.</span></div>`}
      ${admin && iniziata ? `<div class="warn block">${icon('warn', 'ic sm')}<span>The league has already started: a rule changed now <b>also recalculates the rounds already played</b>, except frozen ones.</span></div>` : ''}
      ${OPZIONI.map(([k, titolo, spiega, scelte]) => `<div class="a-card opz">
        <b>${esc(titolo)}</b><p class="small muted">${esc(spiega)}</p>
        <div class="scelte" data-opz="${k}">${scelte.map(([v, l]) =>
          `<button class="chip${val(r[k]) === val(v) ? ' on' : ''}" data-val='${esc(val(v))}' ${admin ? '' : 'disabled'}>${esc(l)}</button>`).join('')}</div>
      </div>`).join('')}
      <div class="a-card"><p class="rule-art">NOT CHANGEABLE</p>
        <p class="small muted">Base rating ${fmt(r.baseVote)}, goals by role, cards, clean sheets and conversion to goals are the heart of the Gibraltar Rating: they change only with a change to the rulebook, not from here.</p>
        <p class="small muted">The full rulebook also lists the fantasy football rules that cannot apply here, and why.</p>
        <a class="a-btn sec" href="#/regolamento" style="text-decoration:none">Read the full rulebook</a></div>
    </main>`;
  },
  mount(root, ctx) {
    if (!S.isLeagueAdmin()) return;
    root.querySelector('main').addEventListener('click', async (e) => {
      const b = e.target.closest('[data-val]'); if (!b) return;
      const k = b.closest('[data-opz]').dataset.opz; const v = JSON.parse(b.dataset.val);
      if (val(S.rules()[k]) === val(v)) return;
      if (S.base.league.started && !confirm('The season has already started: the new rule also recalculates the rounds already played and can change the table. Change it?')) return;
      b.disabled = true;
      try { await S.salvaRegole({ [k]: v }); ctx.toast('Rule saved'); }
      catch (err) { ctx.toast(err.message || 'Could not save'); }
      ctx.render();
    });
  },
};
