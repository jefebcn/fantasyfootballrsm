import * as S from '../state.js';
import { esc, icon, logo, badge, matchCard, stemmaClub, sec, dateIt, timeIt, t } from '../ui.js';
import { videoDi } from '../video.js';
import { etichettaLive } from '../live.js';

const STATUS = { played: null, scheduled: null, postponed: 'Rinviata', suspended_before_45: 'Sospesa <45\'', suspended_after_45: 'Sospesa >45\'', awarded: 'A tavolino' };
/** La riga della chiusura: «si chiude sab 5/12 15:00», o «chiusura stimata» se la FSGC non ha dato gli orari. */
function chiusuraTesto(md, st) {
  if (st !== 'open' && st !== 'scheduled') return '';
  if (md.stimata) return t('chiusura stimata {data}', { data: dateIt(md.lockAt) });
  return st === 'open' ? t('si chiude {data} {ora}', { data: dateIt(md.lockAt), ora: timeIt(md.lockAt) }) : dateIt(md.lockAt);
}
export const calendario = {
  title: 'Calendario',
  render({ params }) {
    // MENTRE SI GIOCA SI APRE SULLA GIORNATA IN CORSO. Si apriva sulla
    // prossima da schierare: sabato 10/10, con la 5ª a meta', Alex ha aperto
    // il Calendario, ha trovato la 6ª («ven 23/10», senza risultati) e ha
    // chiesto perche' i risultati di venerdi' non c'erano. C'erano, una
    // giornata piu' indietro.
    const n = Math.min(30, Math.max(1, +params.n || S.giornataInGioco() || S.nextMatchday())); const st = S.matchdayStatus(n); const md = S.matchday(n);
    const fx = S.fixturesOf(n).map((f) => S.fixtureResult(f));
    const real = S.matchesOf(n);
    return `<main class="a-body">
      <div class="gsel" id="gsel">${Array.from({ length: 30 }, (_, i) => `<a href="#/calendario/${i + 1}" class="gs${i + 1 === n ? ' on' : ''}">${t('G{n}', { n: i + 1 })}${i + 1 === n ? '<i></i>' : ''}</a>`).join('')}</div>
      ${/* In una lega a punti gli scontri diretti non esistono: il blocco non
            e' "vuoto", e' assente. Prima apriva la schermata con un riquadro
            che diceva "qui non ci sono scontri" e spingeva in fondo le
            partite del campionato, che invece servono a tutti. */
    S.aPunti() ? `<div class="statusline">${badge(st, chiusuraTesto(md, st))}</div>` : `
      ${sec(t('Scontri di lega'), fx.length === 1 ? t('{n} partita', { n: fx.length }) : t('{n} partite', { n: fx.length }))}
      <div class="statusline">${badge(st, chiusuraTesto(md, st))}</div>
      ${fx.length ? fx.map((r) => matchCard(r, S.managersById)).join('')
    : `<div class="empty piccolo">${logo()}<p>${n < S.primaGiornata()
      // Il motivo vero, invece di dare la colpa al numero di squadre: questa
      // giornata e' finita prima che la lega esistesse.
      ? t('La lega è nata dalla {prima}ª giornata: la {n}ª si è giocata prima, e non fa parte di questo campionato.', { prima: S.primaGiornata(), n })
      : S.aPunti() ? t('In una lega pubblica non ci sono scontri diretti: si sommano i fantapunti di ogni giornata.')
        : t('Nessuno scontro: servono almeno due squadre nella lega.')}</p></div>`}`}
      ${sec(t('Partite del campionato'), t('{n}ª giornata', { n }))}
      ${Object.entries(real.reduce((acc, m) => { (acc[m.kickoffAt ? dateIt(m.kickoffAt) : t('Data da definire')] ||= []).push(m); return acc; }, {}))
        .map(([giorno, lista]) => `<div class="daygroup"><div class="dayhead">${esc(giorno)}</div>${lista.map((m) => {
          const h = S.clubsById.get(m.homeClubId), a = S.clubsById.get(m.awayClubId); const label = STATUS[m.status] && t(STATUS[m.status]);
          const d = m.status !== 'played' && S.liveDi(m);
          const right = d ? `<span class="sc live${d.finita ? ' finale' : ''}">${d.gc} – ${d.go}<small>${d.finita ? '' : '<i class="live-dot"></i>'}${t(etichettaLive(d))}</small></span>`
            : m.status === 'played' ? `<span class="sc">${m.homeGoals} – ${m.awayGoals}</span>`
            : label ? `<span class="sc st">${label}</span>` : `<span class="sc time">${m.kickoffAt ? timeIt(m.kickoffAt) : '—'}</span>`;
          return `<div class="rr"><div><b>${stemmaClub(h, 'xs')}${esc(h.name)} — ${esc(a.name)}${stemmaClub(a, 'xs')}</b><span>${m.venue ? esc(m.venue) : ''}</span></div>${right}${(() => { const yt = videoDi(m); return m.videoUrl
            ? `<a href="${m.videoUrl}" target="_blank" rel="noopener" class="play" aria-label="${t('Guarda su Titani.TV')}">${icon('play', 'ic sm')}</a>`
            : yt ? `<a href="#/video" class="play" aria-label="${t('Guarda gli highlights')}">${icon('play', 'ic sm')}</a>` : '<span></span>'; })()}</div>`;
        }).join('')}</div>`).join('')}
    </main>`;
  },
  mount(root) { const el = root.querySelector('#gsel .on'); if (el) el.scrollIntoView({ inline: 'center', block: 'nearest' }); },
};
