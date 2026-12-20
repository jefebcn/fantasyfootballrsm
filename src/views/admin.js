import * as S from '../state.js';
import { ORIGINI } from '../origine.js';
import { PERSONAGGI_ATTIVI, STAFF_ATTIVI } from '../config.js';
import { GIOCATORI_FUTSAL, SQUADRE as SQUADRE_FUTSAL, giocatore as giocatoreFutsal } from '../futsal.js';
import { TURNI as TURNI_COPPA } from '../coppa-fanta.js';
import { suggerisciEmail } from '../email-refusi.js';
import {} from '../engine.js';
import { esc, icon, badge, roleChip, evTile, EV_LABEL, voteRow, dateIt, timeIt, plurale, fmt } from '../ui.js';

const STATUS = [['played', 'Giocata'], ['postponed', 'Rinviata'], ['suspended_before_45', 'Sospesa <45\''], ['suspended_after_45', 'Sospesa >45\''], ['awarded', 'A tavolino']];
const guard = (ctx, fn) => { try { fn(); } catch (e) { ctx.toast(e.message); } };

// ------------------------------------------------------------ giornata
export const adminGiornata = {
  title: 'Giudice Dati', sub: () => `Giudice Dati · Giornata ${S.currentMatchday()}`,
  render() {
    if (!S.isJudge()) return `<main class="a-body"><div class="empty">${icon('lock')}<p>Solo il Giudice Dati inserisce gli eventi (art. 9.4). Nella modalità con account il ruolo si assegna dal database.</p></div></main>`;
    const n = S.currentMatchday(); const st = S.matchdayStatus(n); const ms = S.matchesOf(n);
    const done = ms.filter((m) => m.status !== 'scheduled').length; const open = S.contestazioni().filter((c) => c.status === 'open');
    return `<main class="a-body">
      <div class="a-card a-fase"><div class="r">${badge(st, `giornata ${n}`)}<b class="num" style="font-size:14px">${done}/8</b></div><div class="prog"><i style="width:${done / 8 * 100}%"></i></div><p class="small muted">Pubblicazione entro dom 23:59 · congelamento mar 20:00. Ogni modifica è loggata (art. 9.3).</p></div>
      <div class="vlist">${ms.map((m) => { const h = S.clubsById.get(m.homeClubId), a = S.clubsById.get(m.awayClubId); const ev = S.eventsOf(m.id).length; const cls = m.status === 'scheduled' ? 'st-td' : ev || m.status !== 'played' ? 'st-ok' : 'st-ip';
        const right = m.status === 'played' ? `<span class="sc">${m.homeGoals} – ${m.awayGoals}</span>` : m.status === 'scheduled' ? '<span class="sc muted">–</span>' : `<span class="sc stato">${STATUS.find((s) => s[0] === m.status)[1].toUpperCase()}</span>`;
        return `<a class="mrow" href="#/admin/partita/${m.id}" style="text-decoration:none;color:inherit"><span class="st ${cls}">${cls === 'st-ok' ? icon('check', 'ic sm') : cls === 'st-ip' ? '●' : ''}</span><div><b>${esc(h.name)} — ${esc(a.name)}</b><span>${m.venue ? `${esc(m.venue)} · ` : ''}${m.status === 'scheduled' ? 'da inserire' : `${ev} ${ev === 1 ? 'evento' : 'eventi'}`}</span></div>${right}${icon('chev', 'ic sm')}</a>`; }).join('')}</div>
      ${open.length ? `<a class="warn info" href="#/admin/contestazioni" style="text-decoration:none">${icon('flag', 'ic sm')}<span><b>${open.length} contestazioni aperte</b> · scadenza mar 18:00</span></a>` : ''}
      ${st === 'frozen' ? `<div class="warn info">${icon('lock', 'ic sm')}<span>Giornata ${n} congelata: nessuna modifica possibile (art. 9.2).</span></div>` : `<a class="a-btn" href="#/admin/congela" style="text-decoration:none">${icon('lock', 'ic sm')}Vai al congelamento</a>`}
      ${squalificatiCard()}
      ${indisponibiliCard()}
      <div class="chips" style="justify-content:center"><a class="chip" href="#/admin/registro" style="text-decoration:none">Registro modifiche</a><a class="chip" href="#/voti/${n}" style="text-decoration:none">Vista pubblica</a></div>
    </main>`;
  },
  mount(root, ctx) {
    const inp = root.querySelector('#sq-cerca');
    if (inp) inp.onkeydown = (e) => { if (e.key === 'Enter') { cercaSq = inp.value; ctx.render(); } };
    const inpInd = root.querySelector('#ind-cerca');
    if (inpInd) inpInd.onkeydown = (e) => { if (e.key === 'Enter') { cercaInd = inpInd.value; ctx.render(); } };
    root.querySelector('main').addEventListener('click', async (e) => {
      const n = S.giornataDaSchierare();
      const add = e.target.closest('[data-sq-add]');
      if (add) {
        const p = S.playersById.get(add.dataset.sqAdd); if (!p) return;
        const quante = prompt(`Squalificare ${S.nomeVero(p).firstName} ${S.nomeVero(p).lastName}: per quante giornate, a partire dalla ${n}ª?`, '1');
        if (quante === null) return;
        const k = Math.max(1, Math.min(10, parseInt(quante, 10) || 1));
        const nota = prompt('Motivo (si vede accanto al bollino)', k > 1 ? `squalificato per ${k} giornate` : 'squalificato dal giudice sportivo');
        if (nota === null) return;
        add.disabled = true;
        try { for (let i = 0; i < k; i++) await S.scriviSqualifica(p.id, n + i, true, nota.trim()); cercaSq = ''; ctx.toast('Squalifica segnata'); ctx.render(); }
        catch (err) { ctx.toast(/squalifiche|relation|schema cache/i.test(err.message || '') ? 'Prima va eseguita la 042 nell\'SQL Editor' : (err.message || 'Non è stato possibile')); add.disabled = false; }
        return;
      }
      const indAdd = e.target.closest('[data-ind-add]');
      if (indAdd) {
        const p = S.playersById.get(indAdd.dataset.indAdd); if (!p) return;
        const quante = prompt(`${S.nomeVero(p).firstName} ${S.nomeVero(p).lastName} infortunato: per quante giornate, a partire dalla ${n}ª?`, '1');
        if (quante === null) return;
        const k = Math.max(1, Math.min(10, parseInt(quante, 10) || 1));
        const nota = prompt('Nota (si vede passando sul bollino; vuota = «infortunato»)', '');
        if (nota === null) return;
        indAdd.disabled = true;
        try { for (let i = 0; i < k; i++) await S.scriviIndisponibile(p.id, n + i, 'infortunato', nota.trim()); cercaInd = ''; ctx.toast('Segnato infortunato'); ctx.render(); }
        catch (err) { ctx.toast(/indisponibili|relation|schema cache/i.test(err.message || '') ? 'Prima va eseguita la 091 nell\'SQL Editor' : (err.message || 'Non è stato possibile')); indAdd.disabled = false; }
        return;
      }
      const indVia = e.target.closest('[data-ind-via]');
      if (indVia) {
        indVia.disabled = true;
        try { await S.togliIndisponibile(indVia.dataset.indVia, n); ctx.toast('Bollino tolto'); ctx.render(); }
        catch (err) { ctx.toast(err.message || 'Non è stato possibile'); indVia.disabled = false; }
        return;
      }
      const via = e.target.closest('[data-sq-via]');
      if (via) {
        const [id, modo] = via.dataset.sqVia.split('|');
        via.disabled = true;
        try {
          // una squalifica scritta si cancella; quella calcolata da un'espulsione
          // si annulla con una riga che dice «non squalificato»
          if (modo === 'scritta') await S.togliSqualifica(id, n); else await S.scriviSqualifica(id, n, false, 'annullata');
          ctx.toast('Bollino tolto'); ctx.render();
        } catch (err) { ctx.toast(err.message || 'Non è stato possibile'); via.disabled = false; }
      }
    });
  },
};

/**
 * GLI SQUALIFICATI DELLA PROSSIMA GIORNATA (042). Gli espulsi della giornata
 * prima ci sono gia', calcolati dagli eventi; il resto (piu' giornate, somma
 * di gialli) lo segna il Giudice dal comunicato della FSGC. Il bollino si
 * vede in Rosa, in Formazione e nella scheda del giocatore.
 */
let cercaSq = '';
function squalificatiCard() {
  const n = S.giornataDaSchierare(); if (!n) return '';
  const lista = S.squalificatiDi(n);
  const nome = (id) => { const p = S.playersById.get(id); return p ? `${esc(S.nomeVero(p).firstName)} ${esc(S.nomeVero(p).lastName)}` : esc(id); };
  const club = (id) => esc(S.clubsById.get(S.playersById.get(id)?.clubId)?.name || '');
  const q = cercaSq.trim().toLowerCase();
  const trovati = q.length < 2 ? [] : S.base.players.filter((p) => !p.doppioneDi && `${S.nomeVero(p).firstName} ${S.nomeVero(p).lastName}`.toLowerCase().includes(q)).slice(0, 8);
  return `<div class="a-card">
    <b>Squalificati per la ${n}ª giornata</b>
    <span class="small muted" style="display:block;margin:2px 0 8px">Gli espulsi della ${n - 1}ª ci sono già da soli. Il resto lo segni tu dal comunicato del giudice sportivo FSGC: il bollino si vede in Rosa e in Formazione.</span>
    ${lista.length ? `<div class="vlist">${lista.map((x) => `<div class="adm-u"><span><b${x.annullata ? ' style="text-decoration:line-through"' : ''}>${nome(x.playerId)}</b> <span class="small muted">${club(x.playerId)} · ${x.annullata ? 'annullata' : esc(x.motivo)}</span></span>
      ${x.annullata ? `<button class="chip" data-sq-via="${esc(x.playerId)}|scritta">Rimetti</button>` : `<button class="chip" data-sq-via="${esc(x.playerId)}|${x.manuale ? 'scritta' : 'calcolata'}">Togli</button>`}</div>`).join('')}</div>` : '<p class="small muted" style="margin:0 0 8px">Nessuno, per ora.</p>'}
    <input class="field-input" id="sq-cerca" placeholder="Cerca un giocatore e premi Invio" value="${esc(cercaSq)}" autocomplete="off">
    ${trovati.length ? `<div class="vlist">${trovati.map((p) => `<div class="adm-u"><span><b>${nome(p.id)}</b> <span class="small muted">${club(p.id)}</span></span><button class="chip" data-sq-add="${esc(p.id)}">Squalifica</button></div>`).join('')}</div>` : ''}
  </div>`;
}

/**
 * GLI INDISPONIBILI DELLA PROSSIMA GIORNATA (091). Infortuni e assenze non li
 * pubblica nessuno: li segni tu quando li sai, o li segna il calciatore da
 * #/fuori col codice del personaggio. Il bollino si vede come quello delle
 * squalifiche, e i post (formazione consigliata, consigli) li saltano.
 */
let cercaInd = '';
function indisponibiliCard() {
  const n = S.giornataDaSchierare(); if (!n) return '';
  const lista = S.indisponibiliDi(n);
  const nome = (id) => { const p = S.playersById.get(id); return p ? `${esc(S.nomeVero(p).firstName)} ${esc(S.nomeVero(p).lastName)}` : esc(id); };
  const club = (id) => esc(S.clubsById.get(S.playersById.get(id)?.clubId)?.name || '');
  const q = cercaInd.trim().toLowerCase();
  const trovati = q.length < 2 ? [] : S.base.players.filter((p) => !p.doppioneDi && `${S.nomeVero(p).firstName} ${S.nomeVero(p).lastName}`.toLowerCase().includes(q)).slice(0, 8);
  return `<div class="a-card">
    <b>Infortunati e fuori per la ${n}ª giornata</b>
    <span class="small muted" style="display:block;margin:2px 0 8px">Il referto non dice chi è infortunato: segnalalo tu, o lo fa il calciatore col codice del personaggio da fantatitano.site/#/fuori. Il bollino si vede in Rosa e in Formazione, e i post li saltano.</span>
    ${lista.length ? `<div class="vlist">${lista.map((x) => `<div class="adm-u"><span><b>${nome(x.playerId)}</b> <span class="small muted">${club(x.playerId)} · ${esc(x.nota || x.motivo)}${x.fonte === 'giocatore' ? ' · dal giocatore' : ''}</span></span><button class="chip" data-ind-via="${esc(x.playerId)}">Togli</button></div>`).join('')}</div>` : '<p class="small muted" style="margin:0 0 8px">Nessuno, per ora.</p>'}
    <input class="field-input" id="ind-cerca" placeholder="Cerca un giocatore e premi Invio" value="${esc(cercaInd)}" autocomplete="off">
    ${trovati.length ? `<div class="vlist">${trovati.map((p) => `<div class="adm-u"><span><b>${nome(p.id)}</b> <span class="small muted">${club(p.id)}</span></span><button class="chip" data-ind-add="${esc(p.id)}">Infortunato</button></div>`).join('')}</div>` : ''}
  </div>`;
}

// ------------------------------------------------------------ partita
let step = 1; let side = 'home';
export const adminPartita = {
  title: 'Inserisci eventi', appbar: 'back', nav: false, sub: ({ params }) => { const m = S.match(params.id); return m ? `${S.clubsById.get(m.homeClubId).name} — ${S.clubsById.get(m.awayClubId).name}` : ''; },
  render({ params }) {
    const m = S.match(params.id); if (!m) return '<main class="a-body"><div class="empty"><p>Partita non trovata.</p></div></main>';
    const h = S.clubsById.get(m.homeClubId), a = S.clubsById.get(m.awayClubId); const frozen = S.isFrozen(m.matchday);
    const apps = S.appearancesOf(m.id); const evs = S.eventsOf(m.id); const P = (id) => S.playersById.get(id);
    const clubPlayers = (cid) => S.base.players.filter((p) => p.clubId === cid && p.isActive && !p.doppioneDi).sort((x, y) => 'PDCA'.indexOf(x.role) - 'PDCA'.indexOf(y.role) || y.quotation - x.quotation);
    const appOf = (pid) => apps.find((x) => x.playerId === pid);
    const goalsEv = (cid) => evs.filter((e) => (e.type === 'goal' && e.clubId === cid) || (e.type === 'own_goal' && e.clubId !== cid && [m.homeClubId, m.awayClubId].includes(e.clubId))).length;
    const warn = [];
    if (m.status === 'played') { if (goalsEv(m.homeClubId) !== m.homeGoals) warn.push(`${h.name}: ${goalsEv(m.homeClubId)} gol registrati, il risultato dice ${m.homeGoals}`); if (goalsEv(m.awayClubId) !== m.awayGoals) warn.push(`${a.name}: ${goalsEv(m.awayClubId)} gol registrati, il risultato dice ${m.awayGoals}`); }
    const started = (cid) => apps.filter((x) => x.clubId === cid && x.started).length;
    if (m.status === 'played' && (started(m.homeClubId) !== 11 || started(m.awayClubId) !== 11)) warn.push(`Titolari: ${h.name} ${started(m.homeClubId)}/11 · ${a.name} ${started(m.awayClubId)}/11`);

    const steps = `<div class="chips">${[[1, 'Risultato'], [2, `Chi ha giocato · ${apps.length}`], [3, `Eventi · ${evs.length}`], [4, 'Anteprima voti']].map(([i, l]) => `<button class="chip${step === i ? ' on' : ''}" data-step="${i}">${i} · ${l}</button>`).join('')}</div>`;
    let body = '';
    // IL RISULTATO NON SI CAMBIA DA QUI, e non e' una restrizione: e' un dato
    // della FSGC, e l'import lo rilegge a ogni giro. Se lo si potesse
    // correggere a mano, la correzione durerebbe fino al prossimo import e
    // poi tornerebbe indietro da sola — il tipo di guasto che fa impazzire,
    // perche' sembra che l'app "si dimentichi".
    //
    // C'erano due pulsanti + e - per lato. Uno di quelli ha lasciato sul
    // database di Alex una sovrascrittura con i gol ospiti nulli, e la
    // giornata mostrava "3 - null".
    //
    // Se la federazione omologa un punteggio diverso (art. 10), quello arriva
    // col prossimo import: non serve una via a mano, serve che l'import giri.
    if (step === 1) body = `<div class="a-card"><label class="lbl">Risultato · dalla FSGC</label>
      <div class="ris-fsgc">
        <span class="sq">${esc(h.name)}</span>
        <b class="sc">${m.realHomeGoals ?? '—'} – ${m.realAwayGoals ?? '—'}</b>
        <span class="sq d">${esc(a.name)}</span>
      </div>
      <p class="small muted" style="margin:8px 0 0">Il risultato arriva dal sito della federazione e si aggiorna con l'import: da qui non si modifica. Quello che si inserisce qui sono <b>gli eventi</b> — chi ha segnato, i minuti, i cartellini.</p>
      ${m.realStatus === 'scheduled' ? `<p class="small muted" style="margin:6px 0 0">Questa partita per la FSGC non è ancora giocata.</p>` : ''}</div>
      <div class="a-card"><label class="lbl">Stato gara (art. 10)</label><div class="chipgrid">${STATUS.map(([k, l]) => `<button class="chip${m.status === k ? ' on' : ''}" data-status="${k}" ${frozen ? 'disabled' : ''}>${l}</button>`).join('')}</div><p class="small muted" style="margin-top:8px">Rinviata, sospesa prima del 45' e a tavolino: S.V. per tutti. Sospesa dopo il 45': eventi validi, niente esito né porta inviolata.</p></div>
      <div class="a-card"><label class="lbl">Video Titani.TV</label>${m.videoUrl ? `<a href="${esc(m.videoUrl)}" target="_blank" rel="noopener" class="small">${esc(m.videoUrl)}</a>` : '<span class="small muted">Nessun link</span>'}</div>`;
    else if (step === 2) {
      const cid = side === 'home' ? m.homeClubId : m.awayClubId;
      body = `<div class="seg"><button class="${side === 'home' ? 'on' : ''}" data-side="home">${esc(h.name)} · ${started(m.homeClubId)} tit.</button><button class="${side === 'away' ? 'on' : ''}" data-side="away">${esc(a.name)} · ${started(m.awayClubId)} tit.</button></div>
        <p class="small muted">Tocca = titolare 90'. Tocca di nuovo per minuti e subentro. ${frozen ? 'Giornata congelata.' : ''}</p>
        <div class="chipgrid">${clubPlayers(cid).map((p) => { const ap = appOf(p.id); return `<button class="chip${ap ? ' on' : ' dim'}" data-pl="${p.id}" ${frozen ? 'disabled' : ''}>${p.role} ${esc(p.lastName)}${ap ? ` · ${ap.started ? '' : '↑' + ap.enteredAt + "' "}${ap.minutesPlayed}'` : ''}</button>`; }).join('')}</div>`;
    } else if (step === 3) {
      body = `<div class="tl">${evs.length ? evs.map((e) => { const p = P(e.playerId); return `<div class="te"><span class="min">${e.minute}'</span>${evTile(e.type)}<div><b>${esc(p?.name || e.playerId)}</b><span>${esc(S.clubsById.get(e.clubId).name)} · ${EV_LABEL[e.type]}</span></div>${frozen ? '<span></span>' : `<button class="rm" data-rm="${e.id}" aria-label="Elimina">${icon('undo', 'ic sm')}</button>`}</div>`; }).join('') : '<p class="small muted" style="padding:14px">Nessun evento. Usa la tastiera qui sotto: tasto → minuto → giocatore.</p>'}</div>
        ${warn.map((w) => `<div class="warn block">${icon('warn', 'ic sm')}<span>${esc(w)}</span></div>`).join('')}
        <div class="kb" style="margin:auto -16px 0">
          <span class="handle"></span>
          ${[['goal', 'Gol'], ['assist', 'Assist'], ...(S.rules().assistSetPiece ? [['assist_set', 'Assist da fermo']] : []),
             ['own_goal', 'Autogol'], ['yellow', 'Giallo'],
             ['second_yellow', '2° giallo'], ['red_direct', 'Rosso'], ['pen_missed', 'Rig. sbagliato'], ['pen_saved', 'Rig. parato']]
            .map(([k, l]) => `<button class="k" data-ev="${k}" ${frozen ? 'disabled' : ''}>${evTile(k)}${l}</button>`).join('')}
          ${S.rules().level2Events ? `<button class="k" data-ev="pen_won" ${frozen ? 'disabled' : ''}><i>R+</i>Rig. procurato</button><button class="k" data-ev="pen_conceded" ${frozen ? 'disabled' : ''}><i>R−</i>Rig. causato</button>` : ''}
        </div>`;
    } else {
      const ratings = S.ratingsOf(m.matchday); const byP = {}; for (const e of evs) (byP[e.playerId] ||= []).push(e);
      const rows = apps.map((ap) => ({ ap, p: P(ap.playerId), r: ratings.get(ap.playerId) })).sort((x, y) => (x.p.clubId === y.p.clubId ? (y.r?.fantaVote ?? -1) - (x.r?.fantaVote ?? -1) : x.p.clubId === m.homeClubId ? -1 : 1));
      body = `${warn.map((w) => `<div class="warn block">${icon('warn', 'ic sm')}<span>${esc(w)}</span></div>`).join('')}
        <div class="vlist"><div class="vhead">${esc(h.name)} ${m.homeGoals ?? 0} – ${m.awayGoals ?? 0} ${esc(a.name)} <span>anteprima</span></div>${rows.map(({ ap, p, r }) => voteRow(p, S.clubsById.get(p.clubId), r ? { ...r, events: byP[p.id] || [] } : null, { minutes: ap.minutesPlayed })).join('') || '<p class="small muted" style="padding:14px">Nessuna presenza inserita.</p>'}</div>
        <a class="a-btn" href="#/admin" style="text-decoration:none">${icon('check', 'ic sm')}Fatto · torna alla giornata</a>`;
    }
    return `<main class="a-body">${steps}${frozen ? `<div class="warn info">${icon('lock', 'ic sm')}<span>Giornata ${m.matchday} congelata (art. 9.2): sola lettura.</span></div>` : ''}${body}</main>`;
  },
  mount(root, ctx, ) {
    const id = location.hash.split('/').pop(); const m = S.match(id); if (!m) return;
    const P = (pid) => S.playersById.get(pid);
    root.querySelector('main').addEventListener('click', (e) => {
      const st = e.target.closest('[data-step]'); if (st) { step = +st.dataset.step; ctx.render(); return; }
      const sd = e.target.closest('[data-side]'); if (sd) { side = sd.dataset.side; ctx.render(); return; }
      // I tasti +/- del risultato non ci sono piu': il punteggio e' della FSGC.
      const ss = e.target.closest('[data-status]');
      // Lo stato della gara SI cambia: rinviata, sospesa, a tavolino (art. 10)
      // sono cose che il sito della federazione non dice e che cambiano come
      // si calcolano i voti. Ma non si tocca il punteggio: quello resta suo.
      if (ss) { guard(ctx, () => S.setMatch(m.id, { status: ss.dataset.status })); return; }
      const pl = e.target.closest('[data-pl]'); if (pl) {
        const pid = pl.dataset.pl; const apps = S.appearancesOf(m.id); const ap = apps.find((x) => x.playerId === pid);
        if (!ap) { guard(ctx, () => S.setAppearances(m.id, [...apps, { matchId: m.id, playerId: pid, clubId: P(pid).clubId, started: true, minutesPlayed: 90, enteredAt: 0 }])); return; }
        ctx.sheet(`<h3>${esc(P(pid).name)}</h3><div class="row2"><div><label class="lbl" for="ap-min">Minuti giocati</label><input class="field-input" id="ap-min" type="number" min="1" max="90" value="${ap.minutesPlayed}"></div><div><label class="lbl" for="ap-in">Entrato al</label><input class="field-input" id="ap-in" type="number" min="0" max="90" value="${ap.started ? 0 : ap.enteredAt}"></div></div>
          <div class="chips" style="margin-top:10px">${[90, 75, 60, 45, 30, 15].map((v) => `<button class="chip" data-preset="${v}">${v}'</button>`).join('')}</div>
          <div class="row2" style="margin-top:12px"><button class="a-btn" id="ap-save">Salva</button><button class="a-btn sec" id="ap-rm">Non ha giocato</button></div>`);
        const sh = document.getElementById('sheet');
        sh.onclick = (ev) => {
          const pr = ev.target.closest('[data-preset]'); if (pr) { document.getElementById('ap-min').value = pr.dataset.preset; return; }
          if (ev.target.closest('#ap-save')) { const min = Math.max(1, Math.min(90, +document.getElementById('ap-min').value || 90)); const inn = Math.max(0, Math.min(89, +document.getElementById('ap-in').value || 0)); guard(ctx, () => S.setAppearances(m.id, apps.map((x) => (x.playerId === pid ? { ...x, minutesPlayed: Math.min(min, 90 - inn), started: inn === 0, enteredAt: inn } : x)))); ctx.sheet(null); }
          if (ev.target.closest('#ap-rm')) { guard(ctx, () => S.setAppearances(m.id, apps.filter((x) => x.playerId !== pid))); ctx.sheet(null); }
        };
        return;
      }
      const rm = e.target.closest('[data-rm]'); if (rm) { guard(ctx, () => S.removeEvent(m.id, rm.dataset.rm)); ctx.toast('Evento eliminato'); return; }
      const ev = e.target.closest('[data-ev]'); if (ev) {
        const type = ev.dataset.ev; const apps = S.appearancesOf(m.id); const last = S.eventsOf(m.id).slice(-1)[0];
        const list = apps.map((x) => P(x.playerId)).filter((p) => type !== 'pen_saved' || p.role === 'P');
        ctx.sheet(`<h3 class="sheet-ev">${evTile(type)} ${EV_LABEL[type]}</h3><label class="lbl" for="ev-min">Minuto</label><input class="field-input" id="ev-min" type="number" min="0" max="90" value="${last ? Math.min(90, last.minute + 1) : 1}"><input class="field-input" id="ev-q" placeholder="Cerca giocatore" style="margin-top:8px" autocomplete="off">
          <div class="plist" id="ev-list">${list.map((p) => `<button data-evp="${p.id}">${roleChip(p.role)}<span><b>${esc(p.name)}</b><span>${esc(S.clubsById.get(p.clubId).name)}</span></span><span></span></button>`).join('')}</div>`);
        const sh = document.getElementById('sheet');
        document.getElementById('ev-q').oninput = (x) => { const q = x.target.value.toLowerCase(); sh.querySelectorAll('[data-evp]').forEach((b) => { b.hidden = !P(b.dataset.evp).name.toLowerCase().includes(q); }); };
        sh.onclick = (x) => {
          const b = x.target.closest('[data-evp]'); if (!b) return;
          const pid = b.dataset.evp; const minute = Math.max(0, Math.min(90, +document.getElementById('ev-min').value || 0));
          guard(ctx, () => {
            S.addEvent(m.id, { playerId: pid, clubId: P(pid).clubId, minute, type });
            if (type === 'second_yellow' || type === 'red_direct') { // art. 7.1: i minuti dell'espulso sono quelli fino al cartellino
              S.setAppearances(m.id, S.appearancesOf(m.id).map((ap) => (ap.playerId === pid ? { ...ap, minutesPlayed: Math.max(1, minute - ap.enteredAt) } : ap)));
            }
            if (type === 'pen_missed') { // chiedi se parato
              const gk = apps.map((y) => P(y.playerId)).find((p) => p.role === 'P' && p.clubId !== P(pid).clubId);
              if (gk && confirm(`Rigore parato da ${gk.name}? (+3,0 al portiere)`)) S.addEvent(m.id, { playerId: gk.id, clubId: gk.clubId, minute, type: 'pen_saved' });
            }
          });
          ctx.sheet(null); ctx.toast(`${EV_LABEL[type]} · ${P(pid).lastName} ${minute}'`);
        };
      }
    });
  },
};

// ------------------------------------------------------------ contestazioni
export const adminContestazioni = {
  title: 'Contestazioni', appbar: 'back', sub: () => 'Contestazioni · scadenza mar 18:00',
  render() {
    const list = S.contestazioni(); const admin = S.isJudge();
    const item = (c) => { const p = S.playersById.get(c.playerId); const m = S.match(c.matchId); const by = S.managersById.get(c.by) || (c.byName ? { owner: c.byName } : null);
      return `<div class="a-card" style="display:flex;flex-direction:column;gap:6px"><div style="display:flex;justify-content:space-between;gap:8px"><b>${esc(p?.name || '?')}${c.minute != null ? ` · ${c.minute}'` : ''}</b><span class="badge ${c.status === 'open' ? 'badge--prov' : c.status === 'accolta' ? 'badge--live' : 'badge--froz'}" style="padding:2px 8px">${c.status === 'open' ? 'aperta' : c.status}</span></div><span class="small muted">${m ? `${esc(S.clubsById.get(m.homeClubId).name)} — ${esc(S.clubsById.get(m.awayClubId).name)} · ` : ''}${esc(by?.owner || '—')}${c.leagueName ? ` · ${esc(c.leagueName)}` : ''} · ${dateIt(c.at)} ${timeIt(c.at)}</span><p style="font-size:14px">${esc(c.text)}</p>${c.note ? `<p class="small muted">Giudice: ${esc(c.note)}</p>` : ''}
        ${c.status === 'open' && admin ? `<div class="row2"><button class="a-btn sec" data-res="${c.id}:accolta" style="height:40px">Accolta → modifica</button><button class="a-btn sec" data-res="${c.id}:respinta" style="height:40px;border-color:var(--negative);color:var(--negative)">Respinta</button></div>` : ''}</div>`; };
    return `<main class="a-body">${list.length ? list.map(item).join('') : `<div class="empty">${icon('flag')}<p>Nessuna contestazione. Dalla vista Voti, in fase provvisoria, ogni riga ha «Segnala un errore» (art. 9.3).</p></div>`}</main>`;
  },
  mount(root, ctx) {
    root.querySelector('main').addEventListener('click', (e) => {
      const b = e.target.closest('[data-res]'); if (!b) return; const [id, status] = b.dataset.res.split(':');
      const note = prompt(status === 'accolta' ? 'Nota per il registro dei precedenti (art. 9.4)' : 'Motivo del rigetto (obbligatorio)') || '';
      if (status === 'respinta' && !note.trim()) { ctx.toast('Il motivo è obbligatorio'); return; }
      S.resolveContestazione(id, status, note); ctx.toast(status === 'accolta' ? 'Accolta: apri la partita e correggi l\'evento' : 'Respinta e archiviata');
      if (status === 'accolta') { const c = S.contestazioni().find((x) => x.id === id); if (c?.matchId) ctx.go(`admin/partita/${c.matchId}`); }
    });
  },
};

// ------------------------------------------------------------ congela
export const adminCongela = {
  // "Calcola la giornata" e non "Congela": e' lo stesso atto che in home si
  // chiama cosi', e due nomi per la stessa cosa facevano sembrare che fossero
  // due. Congelamento resta nel testo dell'art. 9.2, dove e' il termine del
  // regolamento.
  title: 'Calcola giornata', appbar: 'none', nav: false,
  render() {
    const n = S.currentMatchday(); const st = S.matchdayStatus(n); const ms = S.matchesOf(n);
    const checks = [[ms.every((m) => m.status !== 'scheduled'), `${ms.filter((m) => m.status !== 'scheduled').length}/8 partite inserite`], [true, 'Punteggi provvisori pubblicati'], [S.contestazioni().every((c) => c.status !== 'open'), `${S.contestazioni().filter((c) => c.status === 'open').length} contestazioni aperte`], [true, `Registro modifiche: ${S.changeLog().length} voci`],
      // Il lock decide se si puo' ancora schierare e se si vedono le formazioni
      // altrui, e lo applica il server: se le sue date non sono quelle del
      // calendario, il regolamento e' scritto in un posto e applicato in un
      // altro. Va visto, non dato per fatto.
      [S.lockDaSistemare() === 0, S.lockDaSistemare() === 0 ? 'Calendario dei lock allineato sul server'
        : `${S.lockDaSistemare()} giornate con il lock sbagliato sul server`]];
    const ok = checks.every((c) => c[0]);
    if (st === 'frozen') return `<div class="freeze" style="background:var(--c-titano-700)"><button class="ib" data-back style="align-self:flex-start;border:0;background:transparent;color:#fff;cursor:pointer;display:flex;gap:6px;align-items:center">${icon('chev', 'ic flip')} indietro</button><span class="eyebrow" style="color:rgba(255,255,255,.75)">Giudice Dati · giornata ${n}</span><h2>Giornata congelata</h2><p class="art">Art. 9.2 — Dopo le 20:00 di martedì la giornata è definitiva e non è più rettificabile, nemmeno per errori accertati.</p><div class="chk"><div>${icon('lock')}Formazioni, eventi e voti della giornata ${n} sono immutabili.</div></div><button class="a-btn sec" id="reopen" style="margin-top:auto;color:#fff;border-color:rgba(255,255,255,.6)">Riapri (solo stagione pilota)</button></div>`;
    return `<div class="freeze"><button class="ib" data-back style="align-self:flex-start;border:0;background:transparent;color:#fff;cursor:pointer;display:flex;gap:6px;align-items:center">${icon('chev', 'ic flip')} indietro</button>
      <span class="eyebrow" style="color:rgba(255,255,255,.75)">Giudice Dati · giornata ${n}</span><h2>Calcola la giornata</h2>
      <div class="chk">${checks.map(([c, l]) => `<div>${c ? icon('check') : icon('warn')}${l}</div>`).join('')}</div>
      <p class="art"><b>Art. 9.2</b> — Dal calcolo la giornata è <b>congelata</b>: i punteggi sono definitivi e non si rettificano più, nemmeno per errori accertati. L'eventuale errore non genera compensazioni nelle giornate successive.</p>
      <button class="a-btn" id="freeze">${icon('calc', 'ic sm')}Calcola la giornata ${n}</button>${ok ? '' : '<p class="small" style="opacity:.85;text-align:center">Puoi congelare anche con controlli aperti: il regolamento non ammette rettifiche dopo.</p>'}
      ${S.lockDaSistemare() ? `<button class="a-btn sec" id="sync-lock" style="color:#fff;border-color:rgba(255,255,255,.6)">Allinea il calendario dei lock (${S.lockDaSistemare()})</button>` : ''}</div>`;
  },
  mount(root, ctx) {
    const btn = root.querySelector('#freeze');
    const sl = root.querySelector('#sync-lock');
    if (sl) sl.onclick = async () => {
      sl.disabled = true;
      try { const n2 = await S.sincronizzaLock({ forza: true }); ctx.toast(`Calendario allineato · ${n2} giornate`); }
      catch (e) { ctx.toast(e.message || 'Non è stato possibile allineare'); sl.disabled = false; }
      ctx.render();
    };
    // Un tocco e una conferma, invece della parola CONGELA da scrivere a mano.
    // La parola era una guardia contro il tocco distratto, ma su un telefono
    // vuol dire aprire la tastiera, azzeccare le maiuscole e chiuderla: a
    // parita' di difesa, una domanda si' / no costa un decimo. L'atto resta
    // irreversibile e la domanda lo dice.
    if (btn) btn.onclick = () => {
      const n2 = S.currentMatchday();
      if (!confirm(`Calcolare la giornata ${n2}?\n\nI punteggi diventano definitivi e non si rettificano più (art. 9.2).`)) return;
      S.freezeMatchday(n2); ctx.toast(`Giornata ${n2} calcolata`);
    };
    root.querySelector('#reopen')?.addEventListener('click', () => { if (confirm('Riaprire la giornata? Solo per la stagione pilota.')) { S.reopenMatchday(S.currentMatchday()); } });
  },
};

// ------------------------------------------------------------ registro
export const adminRegistro = {
  title: 'Registro modifiche', appbar: 'back', sub: () => 'Registro modifiche · chi, quando, cosa',
  render() {
    const log = S.changeLog();
    const line = (l) => { const who = S.managersById.get(l.by)?.owner || (l.by ? 'giudice' : '—'); const m = l.matchId ? S.match(l.matchId) : null; const where = m ? `${S.clubsById.get(m.homeClubId).shortName}–${S.clubsById.get(m.awayClubId).shortName}` : l.matchday ? `G${l.matchday}` : '';
      const what = /:/.test(l.what) ? `${l.what.replace('match_events', 'evento').replace('match_overrides', 'partita').replace(':insert', ' +').replace(':delete', ' −').replace(':update', ' ~')} ${l.payload?.type ? EV_LABEL[l.payload.type] + ' ' + (S.playersById.get(l.payload.player_id)?.lastName || '') + ' ' + l.payload.minute + "'" : l.payload?.status ? `${l.payload.status} ${l.payload.home_goals ?? ''}-${l.payload.away_goals ?? ''}` : ''}` : l.what === 'event+' ? `+ ${EV_LABEL[l.ev.type]} ${S.playersById.get(l.ev.playerId)?.lastName} ${l.ev.minute}'` : l.what === 'event-' ? `− ${EV_LABEL[l.ev?.type] || 'evento'} ${S.playersById.get(l.ev?.playerId)?.lastName || ''}` : l.what === 'match' ? `risultato/stato: ${Object.entries(l.patch).map(([k, v]) => `${k}=${v}`).join(' ')}` : l.what === 'appearances' ? `presenze: ${l.count}` : l.what === 'freeze' ? 'congelamento' : l.what === 'reopen' ? 'riapertura' : l.what === 'contestazione' ? `contestazione ${l.status}` : l.what;
      return `<div class="te"><span class="min">${dateIt(l.at)}<br>${timeIt(l.at)}</span><span class="small" style="font-weight:600">${esc(who)}</span><div><b>${esc(what)}</b><span>${esc(where)}</span></div><span></span></div>`; };
    return `<main class="a-body">${log.length ? `<div class="tl">${log.map(line).join('')}</div>` : `<div class="empty">${icon('archive')}<p>Nessuna modifica registrata su questo dispositivo.</p></div>`}</main>`;
  },
};


// ------------------------------------------------------------ console app
/**
 * La console di chi amministra l'app.
 *
 * Nasce da una richiesta precisa: "piu' controllo e autonomia — chi accede,
 * problemi con le password, creazione leghe pubbliche, chi ha poteri, leghe
 * private create, dati statistici".
 *
 * Tutto quello che si legge qui passa da funzioni del database che
 * controllano chi chiama (migrazione 014): le leghe altrui e le e-mail la RLS
 * non le farebbe vedere a nessuno, e giustamente.
 *
 * QUELLO CHE NON C'E', e non e' una dimenticanza: cambiare la password di un
 * altro. Servirebbe la chiave di servizio di Supabase nel frontend, cioe' le
 * chiavi del database su ogni telefono. Si manda un link per reimpostarla e
 * se la rifa' la persona — che e' anche l'unico modo in cui resta sua.
 */
let aTab = 'numeri';        // 'numeri' | 'consensi' (solo proprietario) | 'formazioni' | 'persone' | 'squadre' | 'leghe' | 'sponsor' | 'shop' | 'attivita' e 'titan' (solo proprietario)
let shopTutti = false;      // scheda Shop: solo gli ordini aperti, o anche consegnati e annullati
let soloDaSistemare = true;  // scheda Formazioni: solo le squadre con qualcosa da fare
// Le richieste dei calciatori, il registro dei passaggi e la sua verifica
// arrivano insieme: l'attestato e il CSV li usano tutti e tre.
async function ricaricaConsensi() {
  const [ad, reg, ok, ban] = await Promise.all([S.caricaAdesioni(), S.caricaRegistro(), S.verificaRegistro(), S.caricaConteggiBanner()]);
  cache.adesioni = ad; cache.registro = reg; cache.integro = ok; cache.banner = ban;
}
let cache = { numeri: null, persone: null, squadre: null, leghe: null, conteggi: null, errori: undefined, daConfermare: undefined };
let cerca = '';
let caricoAttivita = false;  // la scheda Attività la chiede una volta sola anche se si ridisegna mentre aspetta
let caricoTitan = false;      // lo stesso per Titan Deck

const quando = (iso) => (iso ? `${dateIt(iso)} ${timeIt(iso)}` : '—');

/**
 * Le iscrizioni degli ultimi quattordici giorni, a colonnine.
 *
 * Serve a rispondere alla domanda che un totale non risponde: sta crescendo o
 * si e' fermata? "Iscritti: 43" e' lo stesso numero il giorno dopo l'apertura
 * e tre settimane dopo, e nel secondo caso vuol dire che nessuno arriva piu'.
 *
 * Si ricava dall'elenco delle persone, che la console sa gia' leggere: niente
 * funzione nuova nel database, e quindi niente migrazione da caricare a mano.
 * Il prezzo e' che si conta su chi sta nell'elenco — duecento persone al
 * massimo, le piu' recenti — e per le iscrizioni degli ultimi quattordici
 * giorni e' esattamente la parte giusta.
 */
/**
 * CHI APRE L'APP (051). Alex, 04/11: «dobbiamo trovare un modo per il quale
 * la gente continui a tornare». Il login non lo diceva: chi resta collegato
 * non lo rifa' mai. Qui conta chi apre l'app, un giorno per persona, e quanti
 * di quelli della settimana prima sono tornati: e' il numero che dice se
 * notifiche e gioco quotidiano funzionano.
 */
function accessi(r) {
  const titolo = (dx) => `<div class="a-sec"><b>Chi apre l'app</b><span>${dx}</span></div>`;
  if (r === undefined) return '';
  if (r === null) return `${titolo('da attivare')}<p class="small muted" style="margin:0 2px">Serve la SQL <b>051</b>, da eseguire una volta nell'SQL Editor.</p>`;
  const giorni = [...(r.giorni || [])].reverse();          // dal piu' vecchio a oggi, come le iscrizioni
  const max = Math.max(1, ...giorni.map((g) => g.persone));
  const et = (g) => { const d = new Date(`${g}T12:00:00`); return `${d.getDate()}/${d.getMonth() + 1}`; };
  const ritorno = r.prima ? `${Math.round((r.tornati / r.prima) * 100)}%` : '—';
  const dal = r.dal ? `si conta dal ${dateIt(`${r.dal}T12:00:00`)}` : 'si comincia a contare da adesso';
  const q = [
    ['Oggi', r.oggi, 'persone diverse'],
    ['Ultimi 7 giorni', r.sette, 'persone diverse'],
    ['Ultimi 30 giorni', r.trenta, 'persone diverse'],
    ['Tornano', ritorno, r.prima ? `${r.tornati} su ${r.prima} della settimana prima` : 'serve una settimana di dati'],
  ];
  return `${titolo(dal)}
    <div class="adm-numeri">${q.map(([e, v, s]) => `<div class="adm-n"><span class="et">${e}</span><b>${v ?? '—'}</b><span class="sotto">${esc(s)}</span></div>`).join('')}</div>
    <div class="a-card adm-graf accessi">${giorni.map((g, i) => `<span class="col" title="${et(g.giorno)}: ${g.persone}">
      <i style="height:${Math.round((g.persone / max) * 100)}%"></i><small>${i === 0 || i === giorni.length - 1 ? et(g.giorno) : ''}</small>
      ${g.persone ? `<b>${g.persone}</b>` : ''}</span>`).join('')}</div>
    <p class="small muted" style="margin:-4px 2px 0">Una persona conta una volta al giorno, da qualsiasi telefono. Si salva solo il giorno: niente ora, schermate o telefono.</p>`;
}

/**
 * COSA FANNO LE PERSONE (076). Alex, 30/11: «mi serve nel pannello admin
 * avere più dati di che cosa fanno le persone all'interno dell'applicazione,
 * soprattutto da domani che ci sarà anche il futsal», «quello mio dove ho
 * accesso solo io». Una scheda che vede solo il proprietario (anche il server
 * risponde solo a lui). Solo conteggi, mai nomi: le sezioni aperte sono un
 * totale per giorno senza chi, il resto si conta da formazioni, Duello,
 * Coppa, offerte e messaggi che il gioco ha già (100: via pronostici e «Chi è?»).
 */
const SEZIONI = {
  home: 'Home', rosa: 'Rosa', 'rosa/formazione': 'Formazione', formazione: 'Formazione di un altro', formazioni: 'Tutte le formazioni',
  calendario: 'Calendario', classifica: 'Classifica', voti: 'Voti', live: 'Partita in diretta', listone: 'Listone', giocatore: 'Scheda giocatore',
  confronto: 'Confronto', mercato: 'Mercato', asta: 'Asta', scambi: 'Scambi', duello: 'Duello', settimana: 'Squadra della settimana',
  coppa: 'Coppa', leghe: 'Leghe', lega: 'La mia lega', gestione: 'Gestione lega', squadra: 'La mia squadra', negozio: 'Negozio', shop: 'Shop',
  video: 'Video', regolamento: 'Regolamento', regole: 'Regole', scheda: 'Perché Fantatitano', impostazioni: 'Impostazioni', guida: 'Guida', benvenuto: 'Benvenuto',
  futsal: 'Futsal · home', 'futsal/squadra': 'Futsal · squadra', 'futsal/formazione': 'Futsal · formazione', 'futsal/giornata': 'Futsal · giornata',
  'futsal/statistiche': 'Futsal · statistiche', 'futsal/giocatore': 'Futsal · giocatore', 'futsal/listone': 'Futsal · listone', 'futsal/regolamento': 'Futsal · regolamento',
  'futsal/benvenuto': 'Futsal · benvenuto', 'futsal/classifica': 'Futsal · classifica', 'futsal/coppa': 'Futsal · coppa', 'futsal/leghe': 'Futsal · leghe', 'futsal/lega': 'Futsal · lega',
};
const COSE = [
  ['aperture', 'Aprono'], ['iscritti', 'Nuovi'], ['formazioni', 'Formaz.'], ['duello', 'Duello'], ['coppa', 'Coppa'],
  ['mercato', 'Mercato'], ['bacheca', 'Bacheca'], ['futsal_iscritti', 'Futsal nuovi'], ['futsal_formazioni', 'Futsal formaz.'],
];
/*
 * TITAN DECK (Alex, 19/12): il gioco di carte visto dall'admin, solo per il
 * proprietario. I numeri li fa tretorri_admin() del database (repository
 * fantatitano-gioco, supabase/014). Gli importi arrivano in centesimi. Di
 * ogni acquisto vero una parte va ai giocatori e all'Associazione
 * Sammarinese Calciatori: la percentuale è scritta sull'acquisto quando lo si
 * consegna, per ora il 10% del prezzo pagato. Le prove degli store
 * (TestFlight, sandbox, tester di Google) si vedono ma non sono incassi.
 */
const TIPI_PARTITA = { bot: 'Contro il bot', diretta: 'In diretta', amico: 'Con gli amici', '?': 'Altro' };
const STORE = { apple: 'App Store', google: 'Google Play', prova: 'Prova' };
const CASSE = { piccola: 'Cassa piccola', media: 'Cassa media', grande: 'Cassa grande' };
const soldi = (c, v) => (c == null ? '—' : `${(c / 100).toFixed(2).replace('.', ',')} ${v === 'EUR' ? '€' : esc(v || '')}`.trim());
function titanDeck(r) {
  if (r === undefined) return '<p class="small muted">Carico…</p>';
  if (r === null) return `<div class="a-sec"><b>Titan Deck</b><span>da attivare</span></div><p class="small muted" style="margin:0 2px">Serve la SQL <b>014</b> del gioco (repository fantatitano-gioco).</p>`;
  const g = r.giocatori || {}, pa = r.partite || {}, sq = r.squadre || {};
  const totali = r.totali || [], acquisti = r.acquisti || [], usciti = r.per_giocatore || [];
  const eur = totali.find((t) => t.valuta === 'EUR') || { acquisti: 0, incassato: 0, giocatori: 0, alex: 0 };
  const finite = Object.entries(pa.finite || {});
  const tutteFinite = finite.reduce((a, [, n]) => a + n, 0);
  const kpi = [
    ['Giocatori', g.beta ?? 0, `nella beta · ${g.sette || 0} attivi in 7 giorni · ${g.oggi || 0} oggi`],
    ['Partite', tutteFinite, `finite · ${pa.sfide || 0} sfide fra amici`],
    ['Squadre', sq.squadre ?? 0, `${sq.membri || 0} giocatori dentro`],
    ['Incassato', soldi(eur.incassato, 'EUR'), plurale(eur.acquisti || 0, 'acquisto vero', 'acquisti veri')],
    ['Ai giocatori', soldi(eur.giocatori, 'EUR'), 'per l\'Associazione Sammarinese Calciatori'],
    ['A te', soldi(eur.alex, 'EUR'), 'il resto dell\'incassato'],
  ];
  const riga = (a) => `<tr${a.prova ? ' class="adm-prova"' : ''}><td>${esc(quando(a.quando))}${a.prova ? '<br><small class="badge badge--froz" style="padding:1px 6px">prova</small>' : ''}${a.stato === 'rimborsato' ? '<br><small class="muted">rimborsato</small>' : ''}</td>
    <td>${esc(CASSE[a.cassa] || a.cassa || '—')}<br><small class="muted">${esc(STORE[a.piattaforma] || a.piattaforma)}${a.paese ? ` · ${esc(a.paese)}` : ''}</small></td>
    <td><b>${soldi(a.prezzo, a.valuta)}</b></td>
    <td>${a.prova || a.prezzo == null ? '<small class="muted">—</small>' : `${soldi(Math.round((a.prezzo * (a.quota || 0)) / 100), a.valuta)}<br><small class="muted">${a.quota ?? 0}%</small>`}</td>
    <td><small>${esc(a.squadra || '—')}</small></td></tr>`;
  return `<div class="adm-att adm-titan">
    <div class="adm-numeri">${kpi.map(([e, v, s]) => `<div class="adm-n"><span class="et">${e}</span><b>${v ?? '—'}</b><span class="sotto">${esc(s)}</span></div>`).join('')}</div>

    <div class="a-sec"><b>Incassi divisi</b><span>solo acquisti veri</span></div>
    ${totali.length ? `<div class="a-card adm-gioco"><table><thead><tr><th>Valuta</th><th>Acquisti</th><th>Incassato</th><th>Ai giocatori</th><th>A te</th></tr></thead>
      <tbody>${totali.map((t) => `<tr><td>${esc(t.valuta)}</td><td>${t.acquisti}${t.senza_prezzo ? `<br><small class="muted">${t.senza_prezzo} senza prezzo</small>` : ''}</td><td><b>${soldi(t.incassato, t.valuta)}</b></td><td>${soldi(t.giocatori, t.valuta)}</td><td>${soldi(t.alex, t.valuta)}</td></tr>`).join('')}</tbody></table></div>`
      : '<p class="small muted" style="margin:0 2px">Ancora nessun acquisto vero.</p>'}
    <p class="small muted" style="margin:-4px 2px 0">La parte dei giocatori è la percentuale scritta su ogni acquisto quando è stato consegnato, oggi il 10% del prezzo pagato da chi compra. Cambiarla vale dagli acquisti dopo. Il prezzo è quello che dice Apple; per Google è il listino del paese. Le prove degli store non contano: ${plurale(r.prove || 0, 'acquisto', 'acquisti')} di prova.</p>

    <div class="a-sec"><b>Acquisti</b><span>gli ultimi ${acquisti.length}</span></div>
    ${acquisti.length ? `<div class="a-card adm-gioco adm-acquisti"><table><thead><tr><th>Quando</th><th>Cosa</th><th>Prezzo</th><th>Ai giocatori</th><th>Squadra</th></tr></thead>
      <tbody>${acquisti.map(riga).join('')}</tbody></table></div>` : '<p class="small muted" style="margin:0 2px">Nessun acquisto, per ora.</p>'}

    <div class="a-sec"><b>Giocatori usciti nelle casse a pagamento</b><span>solo acquisti veri</span></div>
    ${usciti.length ? `<div class="a-card adm-gioco adm-usciti"><table><thead><tr><th>Giocatore</th><th>Casse</th><th>Copie</th></tr></thead>
      <tbody>${usciti.map((u) => `<tr><td>${esc(u.nome || u.player_id)}</td><td>${u.casse}</td><td><b>${u.copie}</b></td></tr>`).join('')}</tbody></table></div>` : '<p class="small muted" style="margin:0 2px">Ancora nessuno.</p>'}
    <p class="small muted" style="margin:-4px 2px 0">Serve se un giorno la parte dei giocatori si divide fra loro: quante casse vere hanno dato la sua carta e quante copie.</p>

    <div class="a-sec"><b>Partite</b><span>finite, dai momenti del gioco</span></div>
    ${finite.length ? `<div class="a-card adm-gioco adm-partite"><table><thead><tr><th>Tipo</th><th>Partite</th></tr></thead>
      <tbody>${finite.sort((a, b) => b[1] - a[1]).map(([t, n]) => `<tr><td>${esc(TIPI_PARTITA[t] || t)}</td><td><b>${n}</b></td></tr>`).join('')}</tbody></table></div>` : '<p class="small muted" style="margin:0 2px">Ancora nessuna partita.</p>'}
    <p class="small muted" style="margin:-4px 2px 0">Giocatori con un progresso salvato: ${g.progresso || 0}; attivi in 30 giorni: ${g.trenta || 0}.</p>
  </div>`;
}

function attivita(r) {
  if (r === undefined) return '<p class="small muted">Carico…</p>';
  if (r === null) return `<div class="a-sec"><b>Cosa fanno le persone</b><span>da attivare</span></div><p class="small muted" style="margin:0 2px">Serve la SQL <b>076</b>.</p>`;
  const pc = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '—');
  const fs = r.futsal || {}, pe = r.percorso || {}, du = r.duello, cp = r.coppa;
  const kpi = [
    ['Aprono l\'app', r.aperto_7, 'persone, ultimi 7 giorni'],
    ['Ci fanno qualcosa', r.fatto_7, `${pc(r.fatto_7, r.aperto_7)} di chi apre · 7 giorni`],
    ...(du ? [['Duello', du.sette ?? 0, `persone, 7 giorni · ${du.oggi || 0} oggi · ${du.persone || 0} in tutto`]] : []),
    ...(cp ? [((t) => ['Coppa Fantatitano', t ? t.formazioni : 0, t ? `formazioni · ${TURNI_COPPA.find((x) => x.n === t.turno)?.fanta || `turno ${t.turno}`}` : 'nessuna formazione'])((cp.turni || []).slice(-1)[0])] : []),
    ['Futsal iscritti', fs.iscritti ?? 0, `${fs.oggi || 0} oggi`],
    ['Futsal in una lega', fs.in_lega ?? 0, `${plurale(fs.leghe || 0, 'lega', 'leghe')}, ${fs.leghe_private || 0} private`],
  ];
  const giorni = r.giorni || [];
  const max = Object.fromEntries(COSE.map(([k]) => [k, Math.max(1, ...giorni.map((g) => g[k] || 0))]));
  const cella = (g, k) => { const v = g[k] || 0; return `<td style="--q:${(v / max[k]).toFixed(2)}">${v ? `<b>${v}</b>` : '<small>·</small>'}</td>`; };
  const sez = r.sezioni || [];
  const maxSez = Math.max(1, ...sez.map((x) => x.sette));
  const passi = [
    ['Iscritti', pe.iscritti], ['In una lega', pe.in_lega], ['Con la rosa', pe.rosa], ['Con una formazione', pe.formazione], ['Notifiche accese', pe.notifiche],
    ...(pe.duello !== undefined ? [['Hanno giocato a Duello', pe.duello]] : []),
    ['Iscritti al futsal', pe.futsal], ['Formazione futsal', pe.futsal_formazione],
  ];
  const ore = r.ore || [];
  const maxOra = Math.max(1, ...ore);
  return `<div class="adm-att">
    <div class="adm-numeri">${kpi.map(([e, v, s]) => `<div class="adm-n"><span class="et">${e}</span><b>${v ?? '—'}</b><span class="sotto">${esc(s)}</span></div>`).join('')}</div>

    ${natale(r.natale)}
    ${coppieNatale(r.coppie)}

    <div class="a-sec"><b>Giorno per giorno</b><span>persone diverse per cosa</span></div>
    <div class="a-card adm-gioco adm-giorni"><table>
      <thead><tr><th>Giorno</th>${COSE.map(([, e]) => `<th>${e}</th>`).join('')}</tr></thead>
      <tbody>${giorni.map((g) => `<tr><td>${esc(dateIt(`${g.giorno}T12:00:00`))}</td>${COSE.map(([k]) => cella(g, k)).join('')}</tr>`).join('')}</tbody>
    </table></div>
    <p class="small muted" style="margin:-4px 2px 0">Formazioni e Coppa contano chi le ha salvate o cambiate quel giorno; Duello = chi ha giocato; mercato = offerte e scambi proposti; bacheca = messaggi nelle leghe.</p>

    <div class="a-sec"><b>Sezioni più aperte</b><span>${r.sezioni_dal ? `ultimi 7 giorni · si conta dal ${dateIt(`${r.sezioni_dal}T12:00:00`)}` : 'si comincia a contare da adesso'}</span></div>
    ${sez.length ? `<div class="a-card adm-barre">${sez.slice(0, 25).map((x) => `<div class="riga"><span class="nm">${esc(SEZIONI[x.sezione] || x.sezione)}</span>
      <span class="barra"><i style="width:${Math.round((x.sette / maxSez) * 100)}%"></i></span><b>${x.sette}</b><small>${x.oggi ? `oggi ${x.oggi}` : ''}</small></div>`).join('')}</div>`
      : '<p class="small muted" style="margin:0 2px">Ancora niente: le sezioni compaiono appena qualcuno apre l\'app.</p>'}
    <p class="small muted" style="margin:-4px 2px 0">Ogni telefono conta una volta al giorno per sezione. Si salva solo il totale, non chi.</p>

    <div class="a-sec"><b>Da iscritto a giocatore</b><span>di ${pe.iscritti ?? 0} iscritti</span></div>
    <div class="a-card adm-barre">${passi.map(([e, v]) => `<div class="riga"><span class="nm">${e}</span>
      <span class="barra"><i style="width:${pe.iscritti ? Math.round(((v || 0) / pe.iscritti) * 100) : 0}%"></i></span><b>${v ?? 0}</b><small>${pc(v || 0, pe.iscritti)}</small></div>`).join('')}</div>

    ${provenienza(r.provenienza)}
    ${arrivi(r.arrivi)}

    ${cp ? `<div class="a-sec"><b>Coppa Fantatitano</b><span>formazioni per turno</span></div>
    ${(cp.turni || []).length ? `<div class="a-card adm-gioco"><table><thead><tr><th>Turno</th><th>Formazioni</th><th>Degli iscritti</th></tr></thead>
      <tbody>${cp.turni.map((t) => `<tr><td>${esc(TURNI_COPPA.find((x) => x.n === t.turno)?.fanta || `Turno ${t.turno}`)}</td><td><b>${t.formazioni}</b></td><td>${pc(t.formazioni, pe.iscritti)}</td></tr>`).join('')}</tbody></table></div>`
      : '<p class="small muted" style="margin:0 2px">Ancora nessuna formazione di Coppa.</p>'}` : ''}

    <div class="a-sec"><b>Futsal</b><span>formazioni per giornata</span></div>
    ${(fs.giornate || []).length ? `<div class="a-card adm-gioco"><table><thead><tr><th>Giornata</th><th>Formazioni</th><th>Degli iscritti</th></tr></thead>
      <tbody>${fs.giornate.map((g) => `<tr><td>${g.giornata}ª</td><td><b>${g.formazioni}</b></td><td>${pc(g.formazioni, fs.iscritti)}</td></tr>`).join('')}</tbody></table></div>`
      : '<p class="small muted" style="margin:0 2px">Ancora nessuna formazione futsal.</p>'}

    <div class="a-sec"><b>Quando si salvano le formazioni</b><span>ora, 30 giorni</span></div>
    <div class="a-card adm-graf ore">${ore.map((v, h) => `<span class="col" title="${h}:00 · ${v}"><i style="height:${Math.round((v / maxOra) * 100)}%"></i><small>${h % 6 === 0 ? `${h}` : ''}</small>${v ? `<b>${v}</b>` : ''}</span>`).join('')}</div>
    <p class="small muted" style="margin:-4px 2px 0">Calcio e futsal insieme; l'ora è quella dell'ultimo salvataggio di ogni formazione.</p>
  </div>`;
}

/**
 * I giochi di Natale (089, Alex 03/12: «un dato della gente che gioca ai
 * giochi di Natale»). Persone diverse per sfida, di oggi e in tutto; le
 * partite di prova di chi amministra non contano. Solo totali, mai nomi.
 */
function natale(n) {
  if (n === undefined) return '';
  if (!n) return `<div class="a-sec"><b>Giochi di Natale</b><span>da attivare</span></div><p class="small muted" style="margin:0 2px">Serve la SQL <b>089</b>.</p>`;
  const pc = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '—');
  const ora = Date.now();
  const stato = (x) => (Date.parse(x.apre_at) > ora ? `apre il ${dateIt(x.apre_at)}` : x.chiude_at && Date.parse(x.chiude_at) < ora ? 'chiusa' : 'aperta');
  const dettaglio = (x) => (x.sfida === 4
    ? `${plurale(x.partite || 0, 'partita', 'partite')}${x.record ? ` · record ${x.record}` : ''}`
    : `${plurale(x.pacchi || 0, 'pacco aperto', 'pacchi aperti')} · ${plurale(x.scelte || 0, 'carta scelta', 'carte scelte')}`);
  const giorni = n.giorni || [];
  const max = Math.max(1, ...giorni.map((g) => g.persone));
  return `<div class="a-sec"><b>Giochi di Natale</b><span>persone diverse, prove escluse</span></div>
    <div class="adm-numeri">${[
      ['Hanno giocato', n.persone, `${pc(n.persone || 0, n.iscritti)} degli iscritti`],
      ['Oggi', n.oggi, 'persone diverse'],
    ].map(([e, v, s2]) => `<div class="adm-n"><span class="et">${e}</span><b>${v ?? 0}</b><span class="sotto">${esc(s2)}</span></div>`).join('')}</div>
    ${(n.sfide || []).length ? `<div class="a-card adm-gioco"><table><thead><tr><th>Sfida</th><th>Persone</th><th>Oggi</th></tr></thead>
      <tbody>${n.sfide.map((x) => `<tr><td>${esc(x.nome)}<br><small class="muted">${esc(stato(x))} · ${esc(dettaglio(x))}</small></td><td><b>${x.persone || 0}</b></td><td>${x.oggi || 0}</td></tr>`).join('')}</tbody></table></div>` : ''}
    ${giorni.length ? `<div class="a-card adm-barre">${giorni.map((g) => `<div class="riga"><span class="nm">${esc(dateIt(`${g.giorno}T12:00:00`))}</span>
      <span class="barra"><i style="width:${Math.round((g.persone / max) * 100)}%"></i></span><b>${g.persone}</b><small></small></div>`).join('')}</div>`
      : '<p class="small muted" style="margin:0 2px">Ancora nessuno ha giocato.</p>'}`;
}

/**
 * La Coppia di Natale (104, Alex 15/12: «che si capisca chi ha invitato chi e
 * che stanno giocando insieme»). Qui i nomi servono: chi invita, chi è
 * entrato col suo link e quando, e se hanno già tenuto il giocatore; sotto,
 * chi ha aperto il pacco da solo (105), per ricordargli di fare coppia.
 */
function coppieNatale(c) {
  if (c === undefined) return '';
  if (!c) return `<div class="a-sec"><b>Coppia di Natale</b><span>da attivare</span></div><p class="small muted" style="margin:0 2px">Serve la SQL <b>104</b>.</p>`;
  const nome = (id) => (id ? S.base.players.find((p) => p.id === id)?.name || id : null);
  const quando = (x) => (x ? `${dateIt(x)} ${timeIt(x)}` : '');
  const scelta = (id) => (id ? `✓ ${esc(nome(id))}` : '<span class="muted">non ha ancora scelto</span>');
  const coppie = c.coppie || [];
  const soli = c.soli || [];
  return `<div class="a-sec"><b>Coppia di Natale</b><span>chi ha invitato chi</span></div>
    <div class="adm-numeri">${[
      ['Coppie fatte', c.complete, 'amico entrato col link'],
      ['Pronte', c.pronte, 'tutti e due hanno scelto'],
      ['In attesa', c.in_attesa, 'link mandato, amico non entrato'],
      ['Senza coppia', c.senza_coppia, 'pacco aperto, da soli'],
    ].map(([e, v, s2]) => `<div class="adm-n"><span class="et">${e}</span><b>${v ?? 0}</b><span class="sotto">${esc(s2)}</span></div>`).join('')}</div>
    ${coppie.length ? `<div class="a-card adm-gioco adm-coppie"><table><thead><tr><th>Ha invitato</th><th>È entrato</th></tr></thead>
      <tbody>${coppie.map((k) => `<tr><td><b>${esc(k.invita)}</b><br><small>${scelta(k.scelta_a)}</small><br><small class="muted">codice ${esc(k.codice)} · ${esc(quando(k.creata_at))}</small></td>
        <td>${k.invitato ? `<b>${esc(k.invitato)}</b><br><small>${scelta(k.scelta_b)}</small><br><small class="muted">entrato ${esc(quando(k.unita_at))}</small>` : '<span class="muted">aspetta l\'amico</span>'}</td></tr>`).join('')}</tbody></table></div>`
      : '<p class="small muted" style="margin:0 2px">Ancora nessuna coppia.</p>'}
    ${soli.length ? `<div class="a-card adm-gioco adm-soli"><table><thead><tr><th>Senza coppia</th><th>Ha aperto il pacco</th></tr></thead>
      <tbody>${soli.map((x) => `<tr><td><b>${esc(x.nome)}</b><br><small>${scelta(x.scelta)}</small></td><td><small class="muted">${esc(quando(x.aperto_at))}</small></td></tr>`).join('')}</tbody></table></div>
      <p class="small muted" style="margin:-4px 2px 0">Hanno scartato il pacco ma non hanno creato né aperto una coppia: da soli non vincono, ricordagli di mandare il link a un amico.</p>` : ''}`;
}

/**
 * App Store, app Android o sito (077, Alex 30/11). «Usano»: chi ha aperto il
 * gioco almeno una volta da li' (una persona puo' stare in piu' righe), anche
 * gli iscritti di prima. «Iscritti da»: dove hanno compilato l'iscrizione.
 */
function provenienza(p) {
  if (p === undefined) return '';
  if (!p) return `<div class="a-sec"><b>Da dove arrivano</b><span>da attivare</span></div><p class="small muted" style="margin:0 2px">Serve la SQL <b>077</b>.</p>`;
  const us = p.usano || {}, da = p.iscritti_da || {};
  const chiavi = ['app-ios', 'app-android', 'sito-home', 'sito'];
  const pc = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '—');
  const righeDa = [...chiavi, '?'].filter((k) => (da.tutti || {})[k]);
  return `<div class="a-sec"><b>Da dove arrivano</b><span>${p.dal ? `${p.visti} di ${p.iscritti} visti · si conta dal ${esc(dateIt(p.dal))}` : 'si comincia a contare da adesso'}</span></div>
    <div class="a-card adm-barre">${chiavi.map((k) => `<div class="riga"><span class="nm">${ORIGINI[k]}</span>
      <span class="barra"><i style="width:${p.visti ? Math.round(((us[k] || 0) / p.visti) * 100) : 0}%"></i></span><b>${us[k] || 0}</b><small>${pc(us[k] || 0, p.visti)}</small></div>`).join('')}</div>
    <p class="small muted" style="margin:-4px 2px 0">Persone che hanno aperto il gioco almeno una volta da lì, anche se iscritte da prima. Solo dal sito: <b>${p.solo_sito ?? 0}</b>.</p>
    ${righeDa.length ? `<div class="a-card adm-gioco"><table><thead><tr><th>Iscritti da</th><th>7 giorni</th><th>30 giorni</th><th>In tutto</th></tr></thead>
      <tbody>${righeDa.map((k) => `<tr><td>${ORIGINI[k]}</td><td>${(da.sette || {})[k] || 0}</td><td>${(da.trenta || {})[k] || 0}</td><td><b>${(da.tutti || {})[k] || 0}</b></td></tr>`).join('')}</tbody></table></div>
      <p class="small muted" style="margin:-4px 2px 0">Dove hanno compilato l'iscrizione. «Non si sa» = iscritti prima di questa funzione.</p>` : ''}`;
}

/** Arrivi dai link dei siti amici (095): totali per fonte e pagina d'arrivo. */
const FONTI = { titanpulse: 'Titan Pulse' };
function arrivi(a) {
  if (a === undefined) return '';
  if (!a) return `<div class="a-sec"><b>Arrivi dai siti amici</b><span>da attivare</span></div><p class="small muted" style="margin:0 2px">Serve la SQL <b>095</b>.</p>`;
  const righe = a.righe || [];
  return `<div class="a-sec"><b>Arrivi dai siti amici</b><span>${a.dal ? `si conta dal ${esc(dateIt(`${a.dal}T12:00:00`))}` : 'si comincia a contare da adesso'}</span></div>
    ${righe.length ? `<div class="a-card adm-gioco"><table><thead><tr><th>Da</th><th>Oggi</th><th>7 giorni</th><th>30 giorni</th><th>In tutto</th></tr></thead>
      <tbody>${righe.map((x) => `<tr><td>${esc(FONTI[x.fonte] || x.fonte)} · ${esc(x.pagina)}</td><td>${x.oggi || 0}</td><td>${x.sette || 0}</td><td>${x.trenta || 0}</td><td><b>${x.tutti || 0}</b></td></tr>`).join('')}</tbody></table></div>`
      : '<p class="small muted" style="margin:0 2px">Ancora nessun arrivo dai link.</p>'}
    <p class="small muted" style="margin:-4px 2px 0">Aperture dell'app dal link, anche senza iscriversi: una per volta che si apre. Si salva solo il totale, non chi.</p>`;
}

function andamento(persone) {
  if (!persone) return '';
  const GIORNI = 14;
  const oggi = new Date(); oggi.setHours(0, 0, 0, 0);
  const conta = new Array(GIORNI).fill(0);
  for (const u of persone) {
    if (!u.iscritto) continue;
    const d = new Date(u.iscritto); d.setHours(0, 0, 0, 0);
    const fa = Math.round((oggi - d) / 86400000);
    if (fa >= 0 && fa < GIORNI) conta[GIORNI - 1 - fa]++;
  }
  const max = Math.max(1, ...conta);
  const totale = conta.reduce((a, b) => a + b, 0);
  const et = (i) => { const d = new Date(oggi); d.setDate(d.getDate() - (GIORNI - 1 - i)); return `${d.getDate()}/${d.getMonth() + 1}`; };
  return `<div class="a-sec"><b>Iscrizioni</b><span>${totale} in ${GIORNI} giorni</span></div>
    <div class="a-card adm-graf iscrizioni">${conta.map((v, i) => `<span class="col" title="${et(i)}: ${v}">
      <i style="height:${Math.round(v / max * 100)}%"></i><small>${i === 0 || i === GIORNI - 1 ? et(i) : ''}</small>
      ${v ? `<b>${v}</b>` : ''}</span>`).join('')}</div>
    <p class="small muted" style="margin:-4px 2px 0">Contate sulle persone in elenco (le 100 più recenti). Se una colonna è vuota, quel giorno non si è iscritto nessuno.</p>`;
}

/**
 * CHI CONSEGNA, GIORNATA PER GIORNATA — il numero del §7 di MONETIZZAZIONE.md.
 *
 * «Formazioni consegnate» qui sopra e' un totale che sale e basta: dopo dieci
 * giornate dice 900 sia che stiano giocando in novanta ogni domenica, sia che
 * fossero trecento alla prima e trenta all'ultima. I due casi sono l'opposto
 * l'uno dell'altro, ed e' quella differenza che uno sponsor compra.
 *
 * Il denominatore e' le squadre che esistevano QUANDO quella giornata si e'
 * chiusa, non quelle di oggi: se no chi si iscrive a dicembre fa sembrare
 * deserte le giornate di settembre e la curva racconta una crescita al
 * contrario. Lo calcola la 020, qui si disegna e basta.
 */
function consegne(r) {
  // Chi ha consegnato c'era, anche se oggi risulta entrato dopo: la
  // ripartenza della lega pubblica (14/10) ha spostato in avanti l'ingresso
  // di tutti, e la 5ª diceva "3 squadre su 2 (150%)".
  const serie = (Array.isArray(r?.consegne) ? r.consegne : [])
    .map((g) => ({ ...g, squadre: Math.max(g.squadre || 0, g.consegne || 0) }));
  if (!serie.length) {
    return `<div class="a-sec"><b>Chi consegna</b><span>niente ancora</span></div>
      <p class="small muted" style="margin:0 2px">La prima colonna compare quando una giornata chiude: finché la chiusura non è passata si consegna ancora, e contarla direbbe un calo che non c'è.</p>`;
  }
  const quota = (g) => (g.squadre ? Math.round((g.consegne / g.squadre) * 100) : 0);
  const max = Math.max(1, ...serie.map((g) => g.consegne));
  const ultima = serie[serie.length - 1];
  // il confronto si fa con la prima giornata che aveva gia' qualcuno dentro:
  // "contro lo 0% della 1a" su una giornata senza squadre sarebbe un +50 falso
  const prima = serie.find((g) => g.squadre > 0) || serie[0];
  const passo = prima !== ultima && prima.squadre > 0 ? quota(ultima) - quota(prima) : null;
  return `<div class="a-sec"><b>Chi consegna</b><span>ultime ${plurale(serie.length, 'giornata', 'giornate')}</span></div>
    <div class="a-card adm-graf consegne">${serie.map((g) => `<span class="col" title="${g.giornata}ª: ${g.consegne} su ${g.squadre}">
      <i style="height:${Math.round((g.consegne / max) * 100)}%"></i><small>${g.giornata}</small>
      ${g.consegne ? `<b>${g.consegne}</b>` : ''}</span>`).join('')}</div>
    <p class="small muted" style="margin:-4px 2px 0">${!ultima.squadre
    // una percentuale su zero squadre non vuol dire niente: si dice perche'
    ? `Alla <b>${ultima.giornata}ª</b> non c'era ancora nessuna squadra: la serie comincia a contare dalla prima giornata chiusa con qualcuno dentro.`
    : `Alla <b>${ultima.giornata}ª</b> ${ultima.consegne === 1
    ? 'ha consegnato <b>1</b> squadra' : `hanno consegnato <b>${ultima.consegne}</b> squadre`} su ${ultima.squadre} (${quota(ultima)}%)${passo === null ? ''
    : passo === 0 ? `, come alla ${prima.giornata}ª`
      : `, contro il ${quota(prima)}% della ${prima.giornata}ª: ${passo > 0 ? '+' : ''}${passo} punti`}.
    È questo il numero da portare a uno sponsor — non gli iscritti, che non se ne vanno mai dall'elenco.`}</p>`;
}

/**
 * GLI ERRORI DEI TELEFONI (022). Prima restavano sul telefono dove
 * succedevano, e arrivavano qui solo se qualcuno copiava la segnalazione e la
 * mandava. I piu' frequenti in cima: lo stesso difetto su cento telefoni e'
 * una riga "×100", ed e' quella da guardare per prima.
 *
 * undefined = non ancora chiesti; null = la 022 non c'e' ancora nel database.
 */
/**
 * Duello (093/094/100), il gioco del giorno che dal 06/12 ha preso il posto di
 * «Chi è?». Alex, 10/12: «adesso c'è duello, quindi le statistiche su chi
 * gioca quello». Per giorno: persone, media e record di risposte di fila (il
 * tentativo migliore), chi ha riprovato e chi giocava per la prima volta.
 * riprovano e nuovi arrivano con la 100 (admin_duello_giorni): prima si vede «—».
 */
function duello(righe) {
  const titolo = (dx) => `<div class="a-sec"><b>Duello</b><span>${dx}</span></div>`;
  if (righe === undefined) return '';
  if (righe === null) return `${titolo('da attivare')}<p class="small muted" style="margin:0 2px">Serve la SQL <b>093</b>.</p>`;
  if (!righe.length) return `${titolo('ultimi 14 giorni')}<p class="small muted" style="margin:0 2px">Ancora nessuno: le partite compaiono qui appena qualcuno gioca.</p>`;
  const sette = righe.slice(0, 7);
  const media = Math.round(sette.reduce((a, r) => a + r.giocatori, 0) / sette.length);
  const n = (v) => (v == null ? '—' : v);
  return `${titolo(`${plurale(media, 'persona', 'persone')} al giorno, in media`)}
    <div class="a-card adm-gioco adm-duello"><table>
      <thead><tr><th>Giorno</th><th>Giocano</th><th>Nuovi</th><th>Riprov.</th><th>Media</th><th>Max</th></tr></thead>
      <tbody>${righe.map((r) => `<tr><td>${esc(dateIt(`${r.giorno}T12:00:00`))}</td><td><b>${r.giocatori}</b></td>
        <td>${n(r.nuovi)}</td><td>${n(r.riprovano)}</td>
        <td>${r.media_fila == null ? '—' : fmt(Number(r.media_fila))}</td><td>${n(r.migliore)}</td></tr>`).join('')}</tbody>
    </table></div>
    <p class="small muted" style="margin:-4px 2px 0">Media e Max = risposte giuste di fila, contando il tentativo migliore di ognuno; Riprov. = hanno usato il 2° o 3° tentativo.</p>`;
}

/**
 * Il traguardo inviti (070, docs/CRESCITA.md): chi ha portato amici che
 * giocano davvero. Serve a sapere chi ha raggiunto i 3 amici attivi e a chi
 * consegnare il premio quando partira'.
 */
function inviti(righe) {
  const titolo = (dx) => `<div class="a-sec"><b>Traguardo inviti</b><span>${dx}</span></div>`;
  if (righe === undefined) return '';
  if (righe === null) return `${titolo('da attivare')}<p class="small muted" style="margin:0 2px">Serve la SQL <b>070</b>.</p>`;
  if (!righe.length) return `${titolo('3 amici attivi')}<p class="small muted" style="margin:0 2px">Ancora nessun amico arrivato da un invito.</p>`;
  const fatti = righe.filter((r) => r.attivi >= 3).length;
  return `${titolo(fatti ? `${plurale(fatti, 'persona ha', 'persone hanno')} raggiunto i 3 amici attivi` : 'nessuno ancora a 3 amici attivi')}
    <div class="a-card adm-gioco"><table>
      <thead><tr><th>Chi invita</th><th>Amici</th><th>Attivi</th></tr></thead>
      <tbody>${righe.slice(0, 30).map((r) => `<tr><td>${esc(r.nome || '—')}${r.attivi >= 3 ? ' ✓' : ''}</td><td>${r.amici}</td><td><b>${r.attivi}</b></td></tr>`).join('')}</tbody>
    </table></div>
    <p class="small muted" style="margin:0 2px">Attivo: arrivato dal link e ha confermato la formazione in 2 giornate diverse.</p>`;
}

/** Il traguardo inviti del FantaFutsal (futsal-15): 3 amici l'Aura del Titano (da sola), 10 la maglietta da consegnare. */
function invitiFutsal(righe) {
  const titolo = (dx) => `<div class="a-sec"><b>Traguardo inviti futsal</b><span>${dx}</span></div>`;
  if (righe === undefined) return '';
  if (righe === null) return `${titolo('da attivare')}<p class="small muted" style="margin:0 2px">Serve la SQL <b>futsal-15</b>.</p>`;
  if (!righe.length) return `${titolo('3 aura · 10 maglietta')}<p class="small muted" style="margin:0 2px">Ancora nessun amico iscritto al futsal da un invito.</p>`;
  const maglie = righe.filter((r) => r.attivi >= 10).length, aure = righe.filter((r) => r.attivi >= 3).length;
  return `${titolo(maglie ? `${plurale(maglie, 'maglietta', 'magliette')} da consegnare` : aure ? `${plurale(aure, 'aura', 'aure')} del Titano` : 'nessuno ancora a 3 amici attivi')}
    <div class="a-card adm-gioco adm-inv-fs"><table>
      <thead><tr><th>Chi invita</th><th>Amici</th><th>Attivi</th></tr></thead>
      <tbody>${righe.slice(0, 30).map((r) => `<tr><td>${esc(r.nome || '—')}${r.squadra ? ` <span class="muted">«${esc(r.squadra)}»</span>` : ''}${r.attivi >= 10 ? ' · <b>maglietta</b>' : r.attivi >= 3 ? ' · aura' : ''}</td><td>${r.amici}</td><td><b>${r.attivi}</b></td></tr>`).join('')}</tbody>
    </table></div>
    <p class="small muted" style="margin:0 2px">Attivo: iscritto al futsal dal link e con la squadra in campo in almeno una giornata chiusa. A 3 l'Aura del Titano arriva da sola; a 10 la maglietta Fantatitano x SanderBV la consegni tu.</p>`;
}

function errori(lista) {
  const titolo = (dx) => `<div class="a-sec"><b>Errori sui telefoni</b><span>${dx}</span></div>`;
  if (lista === undefined) return '';
  if (lista === null) {
    return `${titolo('da attivare')}<p class="small muted" style="margin:0 2px">Serve la SQL <b>022</b>, da eseguire una volta nell'SQL Editor.</p>`;
  }
  if (!lista.length) return `${titolo('ultimi 7 giorni')}<p class="small muted" style="margin:0 2px">Nessuno. Quando un telefono va in errore, compare qui entro pochi secondi.</p>`;
  const totale = lista.reduce((a, e) => a + (e.quante || 1), 0);
  return `${titolo(`${plurale(totale, 'volta', 'volte')} in 7 giorni`)}
    <div class="vlist adm-err">${lista.map((e) => {
    // Chiuso basta il titolo, tagliato; APERTO si deve poter leggere tutto,
    // e il messaggio intero e' la prima cosa. Il dettaglio si mostra solo se
    // dice qualcosa: ":1" (file vuoto, riga 1) e' il browser che non sa dove.
    const dettaglio = /^\s*:?\d*\s*$/.test(e.dettaglio || '') ? '' : e.dettaglio;
    return `<details class="adm-u">
      <summary class="riga"><span class="nm"><b>${esc(e.messaggio)}</b>
        <span>${esc(e.schermata || '—')} · ${esc(e.dispositivo || '—')}</span></span>
        <span class="tag"><i class="${e.quante > 9 ? 'sos' : ''}">×${e.quante}</i></span></summary>
      <div class="adm-err-dentro">
        <p>${esc(e.messaggio)}</p>
        <dl>
          <dt>Dove</dt><dd>${esc(e.schermata || '—')}</dd>
          <dt>Telefono</dt><dd>${esc(e.dispositivo || '—')}</dd>
          <dt>Versione</dt><dd>${esc((e.versione || '').replace('fcs-', '') || '—')}</dd>
          <dt>Quando</dt><dd>${e.quante > 1 ? `${quando(e.primo)} → ${quando(e.ultimo)}` : quando(e.ultimo)}</dd>
        </dl>
        ${dettaglio ? `<pre class="sm-link">${esc(dettaglio)}</pre>` : ''}
        <div class="azioni"><button class="chip" data-risolto="${esc(String(e.id))}">Risolto: togli dalla lista</button></div>
      </div>
    </details>`;
  }).join('')}</div>
    <p class="small muted" style="margin:-4px 2px 0">Senza nomi né account: messaggio, schermata, tipo di telefono e versione. Si cancellano da soli dopo 30 giorni; quelli corretti li togli tu con «Risolto». Se un errore torna, ricompare.</p>`;
}

/**
 * L'interruttore della modalita' prudente (032). Sta in cima ai numeri perche'
 * se serve, serve in fretta: una richiesta della FSGC o dei calciatori si
 * soddisfa da qui, dal telefono, senza un rilascio.
 */
function prudenza() {
  // la accende e la spegne solo il proprietario (033)
  if (!S.isOwner()) return '';
  const on = S.prudente();
  return `<div class="a-card prudente${on ? ' on' : ''}">
    <b>Modalità prudente: ${on ? 'accesa' : 'spenta'}</b>
    <span class="small muted">${on
    ? 'Import dal sito FSGC fermo (i dati li inserisce il Giudice), highlights solo su YouTube, sponsor nascosto. Leghe, squadre e punti restano.'
    : 'Se la FSGC o i calciatori chiedono di togliere qualcosa: ferma l\'import dal sito FSGC, apre gli highlights solo su YouTube e nasconde lo sponsor. Leghe, squadre e punti restano.'}</span>
    <div class="azioni"><button class="chip" data-prudente="${on ? 'off' : 'on'}">${on ? 'Spegni' : 'Accendi'}</button></div>
  </div>`;
}

/**
 * I NOMI DEI GIOCATORI (041), sotto la modalita' prudente e per la stessa
 * ragione: se un calciatore o la FSGC chiede qualcosa sui nomi, si risponde
 * da qui, dal telefono, senza un rilascio. Tre cose: l'interruttore dei nomi
 * brevi, chi ha chiesto di non comparire, e le richieste arrivate dalla
 * pagina #/giocatori.
 */
let cercaEscluso = '';
function riservatezza(adesioni) {
  if (!S.isOwner()) return '';
  const brevi = S.nomiBrevi();
  const esclusi = S.giocatoriEsclusi().map((id) => S.playersById.get(id)).filter(Boolean);
  const q = cercaEscluso.trim().toLowerCase();
  const trovati = q.length < 2 ? [] : S.base.players
    .filter((p) => !p.doppioneDi && !esclusi.includes(p) && `${S.nomeVero(p).firstName} ${S.nomeVero(p).lastName}`.toLowerCase().includes(q)).slice(0, 8);
  const vero = (p) => `${esc(S.nomeVero(p).firstName)} ${esc(S.nomeVero(p).lastName)}`;
  const club = (p) => esc(S.clubsById.get(p.clubId)?.name || '');
  return `<div class="a-card prudente${brevi ? ' on' : ''}">
    <b>Nomi brevi: ${brevi ? 'accesi' : 'spenti'}</b>
    <span class="small muted">${brevi
    ? 'Tutti i giocatori compaiono con le iniziali («G.V.»). Formazioni e punti non cambiano.'
    : 'Se chiedono di non mostrare i nomi: tutti i giocatori compaiono con le iniziali («G.V.»). Formazioni e punti non cambiano. Si spegne quando vuoi.'}</span>
    <div class="azioni"><button class="chip" data-brevi="${brevi ? 'off' : 'on'}">${brevi ? 'Spegni' : 'Accendi'}</button></div>
  </div>
  <div class="a-card">
    <b>Chi ha chiesto di non comparire</b>
    <span class="small muted" style="display:block;margin:2px 0 8px">Nell'app diventa «Giocatore N», con ruolo e squadra. Formazioni e punti restano.</span>
    ${esclusi.length ? `<div class="vlist">${esclusi.map((p) => `<div class="adm-u"><span><b>${vero(p)}</b> <span class="small muted">${club(p)} · ${esc(p.lastName)}</span></span>
      <button class="chip" data-riammetti="${esc(p.id)}">Rimetti il nome</button></div>`).join('')}</div>` : '<p class="small muted" style="margin:0 0 8px">Nessuno, per ora.</p>'}
    <input class="field-input" id="adm-escludi" placeholder="Cerca il giocatore da escludere" value="${esc(cercaEscluso)}" autocomplete="off">
    ${trovati.length ? `<div class="vlist">${trovati.map((p) => `<div class="adm-u"><span><b>${vero(p)}</b> <span class="small muted">${club(p)}</span></span>
      <button class="chip" data-escludi="${esc(p.id)}">Escludi</button></div>`).join('')}</div>` : ''}
  </div>
  ${rimandoConsensi(adesioni)}`;
}

/**
 * IL CONSENSO DEI CALCIATORI (044). Ogni richiesta arriva «in attesa»: vale
 * solo quando la verifichi. Il codice e' quello che il calciatore ti manda in
 * DM dal suo Instagram (o che ti scrive la sua societa'): lo cerchi qui, scegli
 * il giocatore del listone e premi come l'hai verificato. Un si' da' il
 * bollino «Ha aderito»; un no lo mette fra gli esclusi.
 */
/**
 * Quello che si e' scelto su una richiesta da verificare (giocatore e
 * screenshot), tenuto qui e non solo nel modulo. La console si ridisegna da
 * sola a ogni aggiornamento dal server, e il venerdi' mattina arriva una
 * formazione al minuto: a ogni ridisegno il campo del file tornava vuoto e
 * «Verificato» rispondeva che mancava lo screenshot (Alex, 23/10).
 */
const scelti = new Map();
let ultimaScheda = '';      // l'ultima richiesta toccata: lì va lo screenshot incollato
let incolla = null; let incollaMontato = false;

/**
 * I personaggi del futsal (Alex, 15/12: si fanno da mercoledì 16/12): la
 * richiesta ha la squadra «… Futsal» dal modulo, o un id del futsal («f…»)
 * segnato a mano (Rossini, 02/12). Il giocatore si sceglie dal listone del
 * futsal (src/futsal-dati.js) e la chiave e' il suo id, come in PERSONAGGI_ATTIVI.
 */
const delFutsal = (a) => / Futsal$/.test(a.squadra || '') || /^f\d+$/.test(a.player_id || '');
const nomeSqFutsal = (club) => SQUADRE_FUTSAL.find((q) => q.id === club)?.nome || club;
/** Nome, cognome e squadra di un id del listone, del calcio o del futsal; null se non c'e'. */
function chiE(id) {
  const f = /^f\d+$/.test(id || '') ? giocatoreFutsal(id) : null;
  if (f) return { id: f.id, nome: f.nome, cognome: f.cognome, squadra: `${nomeSqFutsal(f.club)} Futsal`, numero: f.numero };
  const p = id && S.playersById.get(id);
  return p ? { id: p.id, nome: S.nomeVero(p).firstName, cognome: S.nomeVero(p).lastName, squadra: S.clubsById.get(p.clubId)?.name || '' } : null;
}

function candidati(a) {
  const parole = String(a.nome || '').toLowerCase().split(/\s+/).filter((w) => w.length > 1);
  const punti = (x) => { const n = `${x.nome} ${x.cognome}`.toLowerCase(); return parole.filter((w) => n.includes(w)).length; };
  // dal 13/12 il modulo del personaggio sceglie il giocatore dalla rosa: e' nella nota
  const scelto = (String(a.nota || '').match(/^Personaggio · giocatore (\S+)/) || [])[1] || (/^f\d+$/.test(a.player_id || '') ? a.player_id : '');
  let tutti; let club;
  if (delFutsal(a)) {
    const fis = /^f\d+$/.test(a.player_id || '') ? giocatoreFutsal(a.player_id) : null;
    club = fis?.club || SQUADRE_FUTSAL.find((q) => `${q.nome} Futsal` === a.squadra || q.nome === a.squadra)?.id;
    // il numero di maglia scritto nel modulo («Personaggio · maglia 44») aiuta a trovarlo
    const maglia = Number((String(a.nota || '').match(/maglia (\d+)/) || [])[1]);
    tutti = GIOCATORI_FUTSAL.filter((g) => !club || g.club === club).map((g) => ({ ...chiE(g.id), bonus: maglia && Number(g.numero) === maglia ? 2 : 0 }));
  } else {
    club = S.base.clubs.find((c) => c.name === a.squadra);
    tutti = S.base.players.filter((p) => !p.doppioneDi && (!club || p.clubId === club.id)).map((p) => ({ ...chiE(p.id), bonus: 0 }));
  }
  return tutti.map((x) => ({ p: x, n: x.id === scelto ? 99 : punti(x) + x.bonus })).sort((x, y) => y.n - x.n || x.p.cognome.localeCompare(y.p.cognome)).slice(0, club ? 40 : 15);
}
/**
 * Allenatori e staff (p2, 102): la richiesta ha la nota «Personaggio · staff ·
 * <ruolo>» e non ha un giocatore del listone. Si verifica con una chiave
 * proposta qui (staff_<club>_<cognome>, si puo' correggere): e' quella da
 * usare in STAFF_ATTIVI (src/config.js) e per il file nel bucket.
 */
const ruoloStaff = (a) => (String(a.nota || '').match(/^Personaggio · staff · (.+)$/) || [])[1] || '';
function chiaveStaff(a) {
  const club = S.base.clubs.find((c) => c.name === a.squadra);
  const cognome = String(a.nome || '').trim().split(/\s+/).at(-1).normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase();
  return `staff_${club?.id || 'x'}_${cognome || 'x'}`;
}
const chiaveStaffOk = (k) => /^staff_[a-z0-9]+_[a-z0-9]+$/.test(k || '');
/**
 * Ex giocatori (19/12, Liverani): la nota e' «Personaggio · ex giocatore»
 * (prima del 20/12 «... o collaboratore», vale ancora), senza listone ne' squadra per forza. La chiave
 * proposta e' leggenda_<cognome> (si puo' correggere): quella del file nel
 * bucket e del gioco.
 */
const exDi = (a) => a.nota === 'Personaggio · ex giocatore' || a.nota === 'Personaggio · ex giocatore o collaboratore';
const EX = 'Ex giocatore';
const chiaveEx = (a) => `leggenda_${String(a.nome || '').trim().split(/\s+/).at(-1).normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase() || 'x'}`;
const chiaveExOk = (k) => /^leggenda_[a-z0-9]+$/.test(k || '');
const statoAdes = (a) => (a.ritirato_at ? 'ritirato' : a.stato || 'attesa');
// senza verifica da piu' di 7 giorni: il codice non e' mai arrivato (13/12, i nomi a caso). Non si
// cancellano (il registro dei consensi resta intero): scendono in fondo, chiuse
const vecchiaAdes = (a) => statoAdes(a) === 'attesa' && Date.now() - new Date(a.created_at).getTime() > 7 * 864e5;
const daVerificareN = (adesioni) => (adesioni || []).filter((a) => statoAdes(a) === 'attesa' && !vecchiaAdes(a)).length;

/**
 * Nei Numeri resta solo un rimando: i consensi hanno la loro scheda (Alex,
 * 16/12: «dal computer faccio fatica a capire chi devo verificare»).
 */
function rimandoConsensi(adesioni) {
  if (!Array.isArray(adesioni)) return '';
  const n = daVerificareN(adesioni);
  const si = adesioni.filter((a) => statoAdes(a) === 'verificato' && a.scelta === 'aderisco').length;
  return `<div class="a-card ades-rimando${n ? ' on' : ''}"><b>Consensi dei giocatori</b>
    <span class="small muted">${n ? `<b>${n}</b> da verificare · ` : 'Niente da verificare · '}${si} ci stanno</span>
    <div class="azioni"><button class="chip" data-atab="consensi">Apri i consensi</button></div></div>`;
}

/**
 * LA SCHEDA DEI CONSENSI (Alex, 16/12: «ristrutturiamo, soprattutto dal
 * computer: chi devo verificare, chi ha dato l'approvazione, dove metto lo
 * screenshot di Instagram»). Dall'alto: i numeri, la ricerca (il codice del
 * DM), le richieste DA VERIFICARE una per scheda coi tre passi (chi è, lo
 * screenshot, come l'hai verificato), poi gli APPROVATI in tabella, i chiusi,
 * le mai confermate, e in fondo copertura del listone, banner e registro.
 * Lo screenshot si trascina sulla scheda o si incolla (⌘V / Ctrl+V).
 */
let cercaAdes = '';
function consensi(adesioni) {
  const intest = '<div class="a-sec adm-titolo"><b>Consensi dei giocatori</b><span>calcio e futsal</span></div><p class="small muted ades-intro">Arrivano da <b>fantatitano.site/#/giocatori</b> e dal banner in Home. Vale solo quello che verifichi tu: il codice arriva in DM a @fantatitano dal profilo del calciatore, o te lo scrive la sua società.</p>';
  if (adesioni === null) return `<div class="ades-pagina">${intest}<p class="small muted">Per vederle esegui nell'SQL Editor la SQL <b>041</b>.</p></div>`;
  if (!adesioni) return `<div class="ades-pagina">${intest}<p class="small muted">Sto guardando…</p></div>`;
  const stato = statoAdes; const vecchia = vecchiaAdes;
  const attesa = adesioni.filter((a) => stato(a) === 'attesa' && !vecchia(a));
  const fatti = adesioni.filter((a) => stato(a) === 'verificato');
  const chiusi = adesioni.filter((a) => stato(a) === 'ritirato' || stato(a) === 'respinto');
  const vecchie = adesioni.filter(vecchia);
  const conta = `<div class="ades-conta ades-conta4 ades-kpi">
    <div class="att"><b>${attesa.length}</b><span>da verificare</span></div>
    <div><b>${fatti.filter((a) => a.scelta === 'aderisco').length}</b><span>ci stanno</span></div>
    <div><b>${fatti.filter((a) => a.scelta === 'escludimi').length}</b><span>non vogliono</span></div>
    <div><b>${chiusi.length}</b><span>ritirati o respinti</span></div></div>`;
  const cerca = `<input class="field-input ades-cerca" id="ades-cerca" type="search" placeholder="Cerca per codice, nome, Instagram o squadra" value="${esc(cercaAdes)}" autocomplete="off" spellcheck="false">`;
  const sez = (titolo, n, sotto, corpo, cls = '') => `<section class="ades-sez ${cls}"><div class="a-sec"><b>${titolo}</b><span>${n}${sotto ? ` · ${sotto}` : ''}</span></div>${corpo}</section>`;
  const da = sez('Da verificare', attesa.length, attesa.length ? 'le più recenti prima' : '',
    attesa.length ? `<div class="ades-griglia">${attesa.map((a) => schedaAdes(a)).join('')}</div>`
      : '<p class="small muted ades-vuoto">Nessuna richiesta da verificare. Quando arriva un codice in DM, cercalo qui sopra.</p>', 'ades-da');
  const ok = sez('Approvati', fatti.length, 'verificati da te', fatti.length ? tabellaAdes(fatti) : '<p class="small muted ades-vuoto">Nessuno, per ora.</p>', 'ades-ok');
  const chiusiH = chiusi.length ? `<details class="ades-chiusi"><summary class="small">Ritirati o respinti: <b>${chiusi.length}</b></summary>${tabellaAdes(chiusi, adesioni)}</details>` : '';
  const mai = vecchie.length ? `<details class="ades-mai"><summary class="small">Mai confermate: <b>${vecchie.length}</b> ${vecchie.length === 1 ? 'richiesta' : 'richieste'} senza codice da più di 7 giorni</summary><div class="ades-griglia">${vecchie.slice(0, 40).map((a) => schedaAdes(a)).join('')}</div></details>` : '';
  const reg = cache.registro; const integro = cache.integro;
  const registro = `<div class="a-card ades-reg"><b>Registro dei consensi</b><span class="small">${reg == null ? 'Esegui la SQL <b>044</b>'
    : `<b>${reg.length}</b> ${reg.length === 1 ? 'passaggio' : 'passaggi'} · ${integro ? (integro.integro ? '<b class="ok">catena integra</b>' : `<b class="ko">catena rotta alla riga ${integro.prima_rotta}</b>`) : 'verifica non disponibile'}`}</span>
    <div class="azioni"><button class="chip" data-ades-csv="consensi">Scarica consensi (CSV)</button><button class="chip" data-ades-csv="registro">Scarica registro (CSV)</button></div></div>`;
  return `<div class="ades-pagina">${intest}${conta}${cerca}${da}${ok}${chiusiH}${mai}
    <div class="ades-fondo"><div class="a-card"><b>Sul listone</b>${copertura(adesioni.filter((a) => !vecchia(a)), stato)}</div>
      <div class="ades-fondo-dx"><div class="a-card">${statBanner(adesioni)}</div>${registro}</div></div></div>`;
}

/** Il testo su cui si cerca: nome, codice, Instagram, squadra e il giocatore legato. */
function testoAdes(a) {
  const l = a.player_id && chiE(a.player_id);
  return [a.nome, a.codice, a.instagram, a.squadra, l && `${l.cognome} ${l.nome}`].filter(Boolean).join(' ').toLowerCase();
}
const nascostaAdes = (a) => (cercaAdes.trim() && !testoAdes(a).includes(cercaAdes.trim().toLowerCase()) ? ' hidden' : '');
/** Il profilo Instagram scritto nel modulo, come indirizzo (solo lettere, numeri, punto e trattino basso). */
function profiloIg(ig) {
  const u = String(ig || '').trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/\/.*$/, '');
  return /^[A-Za-z0-9._]{1,30}$/.test(u) ? u : '';
}

/** Una richiesta da verificare: chi è, i tre passi, la conferma. */
function schedaAdes(a) {
  const st = statoAdes(a);
  const memo = scelti.get(String(a.id)) || {};
  const ex = exDi(a);
  const staff = ruoloStaff(a) || (ex ? EX : '') || (memo.staff ? 'Staff' : '');
  const futsal = delFutsal(a);
  const tags = [futsal && !/ Futsal$/.test(a.squadra || '') ? `${a.squadra} Futsal` : a.squadra, a.scelta === 'aderisco' ? 'Ci sto' : 'Non vuole comparire',
    a.scelta === 'aderisco' ? (a.sponsor ? 'Sponsor sì' : 'Sponsor no') : '',
    a.maggiorenne === false ? `Minorenne · genitore ${a.genitore || '?'}` : a.maggiorenne ? 'Maggiorenne' : '',
    /^Personaggio/.test(a.nota || '') ? 'Personaggio' : ''].filter(Boolean);
  const ig = profiloIg(a.instagram);
  const lista = candidati(a); const voluto = lista.some(({ p }) => p.id === memo.pid) ? memo.pid : lista[0]?.p.id;
  const chi = staff ? `<label class="lbl" for="ades-staff-${a.id}">${esc(staff)}: la chiave del suo personaggio</label>
      <input class="field-input mono" id="ades-staff-${a.id}" data-ades-gioc="${a.id}" data-staff="1" value="${esc(memo.pid || (ex ? chiaveEx(a) : chiaveStaff(a)))}" autocomplete="off" spellcheck="false">
      <span class="small muted">${ex ? 'Non è nel listone né nello staff: con questa chiave va il file nel bucket e il personaggio nel gioco.' : 'Non è nel listone: con questa chiave va in STAFF_ATTIVI (src/config.js) e compare nella scheda della squadra.'}</span>
      ${ruoloStaff(a) || ex ? '' : `<span class="small">Ha usato il modulo da giocatore (testo ${esc((a.versione || '').split(' · ')[0] || '?')}): il ruolo nello staff lo scrivi tu in STAFF_ATTIVI. <button class="chip" type="button" data-ades-giocatore="${a.id}">È un giocatore</button></span>`}`
    : `<label class="lbl" for="ades-gioc-${a.id}">Quale giocatore del listone è</label>
      <select class="field-input" id="ades-gioc-${a.id}" data-ades-gioc="${a.id}">${lista.map(({ p }) =>
    `<option value="${esc(p.id)}"${p.id === voluto ? ' selected' : ''}>${esc(p.cognome)} ${esc(p.nome)}${p.numero ? ` · ${esc(p.numero)}` : ''} · ${esc(p.squadra)}</option>`).join('')}${/^Personaggio/.test(a.nota || '') && !futsal ? '<option value="__staff">Non è nel listone: allenatore o staff</option>' : ''}</select>
      ${futsal ? '<span class="small muted">Giocatore del futsal: la chiave del personaggio è il suo id (per PERSONAGGI_ATTIVI e il file nel bucket).</span>' : ''}`;
  const passi = st === 'attesa' ? `<ol class="ades-passi">
      <li><span class="n">1</span><div>${chi}</div></li>
      <li><span class="n">2</span><div><span class="lbl">Screenshot del messaggio (obbligatorio)</span>
        <label class="ades-drop${memo.file ? ' pieno' : ''}" data-ades-drop="${a.id}" tabindex="0">
          <input type="file" accept="image/*" id="ades-file-${a.id}" data-ades-file="${a.id}">
          ${memo.file ? `${memo.url ? `<img src="${esc(memo.url)}" alt="">` : ''}<span><b>${esc(memo.file.name || 'screenshot')} ✓</b><small>Allegato · tocca per cambiarlo</small></span>`
    : `<span>${icon('img', 'ic')}<b>Trascina qui lo screenshot</b><small>o incollalo (⌘V / Ctrl+V) dopo aver toccato la scheda, o tocca per sceglierlo</small></span>`}
        </label></div></li>
      <li><span class="n">3</span><div><span class="lbl">Come l'hai verificato</span>
        <div class="azioni"><button class="chip primario" data-ades-ver="${a.id}|instagram">Verificato via Instagram</button><button class="chip" data-ades-ver="${a.id}|societa">Dalla società</button><button class="chip" data-ades-resp="${a.id}">Non è lui</button></div></div></li>
    </ol>` : '';
  return `<div class="adm-ades ades-scheda" data-ades-scheda="${a.id}"${nascostaAdes(a)}>
      <div class="riga1"><b>${esc(a.nome)}</b><span class="stato-ades ${st}">${vecchiaAdes(a) ? 'Senza codice da 7 giorni' : 'Da verificare'}</span></div>
      <div class="ades-cod">${a.codice ? `<span>Codice <b class="mono">${esc(a.codice)}</b></span>` : '<span class="muted">Senza codice</span>'}
        ${ig ? `<a href="https://www.instagram.com/${esc(ig)}/" target="_blank" rel="noopener">@${esc(ig)}</a>` : a.instagram ? `<span>${esc(a.instagram)}</span>` : '<span class="muted">senza Instagram</span>'}
        <span class="muted">${new Date(a.created_at).toLocaleDateString('it-IT')}${a.versione ? ` · testo ${esc(a.versione.split(' · ')[0])}` : ''}</span></div>
      <div class="tags">${tags.map((t) => `<span>${esc(t)}</span>`).join('')}</div>
      ${a.contatto || a.nota ? `<span class="small">${esc([a.contatto, a.nota].filter(Boolean).join(' · '))}</span>` : ''}
      ${passi}
      <div class="azioni"><a class="chip" href="#/consenso/${a.id}">Attestato</a></div>
    </div>`;
}

/** Approvati e chiusi: una riga ciascuno, colonne dal computer. */
function tabellaAdes(lista, tutte = lista) {
  // un'altra richiesta valida per lo stesso giocatore (Parisi, 16/12): il personaggio resta
  const rifatta = (a) => tutte.some((b) => b !== a && b.player_id === a.player_id && statoAdes(b) === 'verificato' && /^Personaggio/.test(b.nota || ''));
  const riga = (a) => {
    const st = statoAdes(a);
    const l = a.player_id && chiE(a.player_id);
    const staff = ruoloStaff(a);
    const ex = exDi(a);
    const come = a.verificato_come ? (a.verificato_come === 'societa' ? 'dalla società' : 'via Instagram') : '';
    const pill = { verificato: 'Verificato', respinto: 'Non è lui', ritirato: 'Ritirato' }[st];
    const togli = st === 'ritirato' && /^Personaggio/.test(a.nota || '') && !rifatta(a) && (PERSONAGGI_ATTIVI[a.player_id] || STAFF_ATTIVI[a.player_id])
      ? `<span class="small pg-togli">${icon('warn', 'ic sm')} Il personaggio è ancora nell'app: togli la riga da ${STAFF_ATTIVI[a.player_id] ? 'STAFF_ATTIVI' : 'PERSONAGGI_ATTIVI'} (src/config.js) e il file dal bucket, entro 7 giorni dal ritiro (${new Date(a.ritirato_at).toLocaleDateString('it-IT')})</span>` : '';
    return `<div class="adm-ades ades-riga" data-ades-riga="${a.id}"${nascostaAdes(a)}>
      <div class="c-nome"><b>${esc(a.nome)}</b><span class="small muted">${a.codice ? `<span class="mono">${esc(a.codice)}</span> · ` : ''}${esc(a.instagram || 'senza Instagram')}</span></div>
      <div class="c-gioc">${l ? `<b>${esc(l.cognome)} ${esc(l.nome)}</b><span class="small muted">${esc(l.squadra)}${/^f\d+$/.test(l.id) ? ` · <span class="mono">${esc(l.id)}</span>` : ''}</span>`
    : ex ? `<b>${EX}</b><span class="small muted mono">${esc(a.player_id || '')}</span>`
    : staff || a.player_id ? `<b>Staff</b><span class="small muted mono">${esc(a.player_id || '')}</span>` : `<span class="small muted">${esc(a.squadra || '')}</span>`}</div>
      <div class="c-scelta"><span class="tag-sc ${a.scelta === 'aderisco' ? 'si' : 'no'}">${a.scelta === 'aderisco' ? 'Ci sto' : 'Non vuole'}</span>${/^Personaggio/.test(a.nota || '') ? '<span class="small muted">personaggio</span>' : ''}</div>
      <div class="c-quando"><span class="stato-ades ${st}">${pill}</span><span class="small muted">${come}${a.verificato_at ? ` · ${new Date(a.verificato_at).toLocaleDateString('it-IT')}` : ''}${st === 'ritirato' ? ` · ritirato il ${new Date(a.ritirato_at).toLocaleDateString('it-IT')}` : ''}</span></div>
      <div class="azioni c-az"><a class="chip" href="#/consenso/${a.id}">Attestato</a>${st === 'verificato' ? `<button class="chip" data-ades-rit="${a.id}">Ha ritirato il consenso</button>` : ''}</div>
      ${togli}
    </div>`;
  };
  return `<div class="ades-tabella"><div class="ades-th"><span>Richiesta</span><span>Giocatore</span><span>Scelta</span><span>Verifica</span><span></span></div>${lista.map(riga).join('')}</div>`;
}

/**
 * Quanti del listone hanno detto si', e quanti ne mancano (Alex, 20/10:
 * «inserisci magari una % sul totale, cosi' da sapere quanti ne mancano»).
 * Conta i giocatori, non le richieste: due richieste per lo stesso
 * giocatore valgono uno. Le richieste in attesa non hanno ancora un
 * giocatore e si contano a parte, per squadra.
 */
function copertura(adesioni, stato) {
  // calcio e futsal insieme (Alex, 15/12): il totale e' la somma dei due listoni
  const listone = [...S.base.players.filter((p) => !p.doppioneDi).map((p) => ({ id: p.id, club: p.clubId, futsal: false })),
    ...GIOCATORI_FUTSAL.map((g) => ({ id: g.id, club: g.club, futsal: true }))];
  const si = new Set(adesioni.filter((a) => stato(a) === 'verificato' && a.scelta === 'aderisco' && a.player_id).map((a) => a.player_id));
  const attesa = adesioni.filter((a) => stato(a) === 'attesa' && a.scelta === 'aderisco');
  const tot = listone.length; const n = listone.filter((p) => si.has(p.id)).length;
  const pct = (x) => (tot ? Math.round((x / tot) * 1000) / 10 : 0);
  const parte = (futsal) => { const l = listone.filter((p) => p.futsal === futsal); return `${l.filter((p) => si.has(p.id)).length}/${l.length}`; };
  const attDi = (nome, futsal) => attesa.filter((a) => (futsal ? delFutsal(a) && (a.squadra === `${nome} Futsal` || chiE(a.player_id)?.squadra === `${nome} Futsal`) : !delFutsal(a) && a.squadra === nome)).length;
  const club = [...S.base.clubs.map((c) => ({ id: c.id, nome: c.name, futsal: false })), ...SQUADRE_FUTSAL.map((q) => ({ id: q.id, nome: q.nome, futsal: true }))].map((c) => {
    const suoi = listone.filter((p) => p.futsal === c.futsal && p.club === c.id);
    return { nome: c.futsal ? `${c.nome} Futsal` : c.nome, n: suoi.filter((p) => si.has(p.id)).length, tot: suoi.length, att: attDi(c.nome, c.futsal) };
  }).filter((c) => c.tot).sort((a, b) => b.n - a.n || b.att - a.att || a.nome.localeCompare(b.nome));
  return `<div class="ades-tot">
    <span class="small">Sul listone: <b>${n}</b> su <b>${tot}</b> giocatori (<b>${String(pct(n)).replace('.', ',')}%</b>) · ne mancano <b>${tot - n}</b>${attesa.length ? ` · altri <b>${attesa.length}</b> in attesa` : ''}</span>
    <span class="small muted" style="display:block">Calcio <b>${parte(false)}</b> · Futsal <b>${parte(true)}</b></span>
    <div class="ades-barra" role="img" aria-label="${pct(n)}% del listone"><i style="width:${pct(n)}%"></i><i class="att" style="width:${pct(attesa.length)}%"></i></div>
    <div class="ades-club">${club.map((c) => `<span${c.n ? ' class="si"' : ''}>${esc(c.nome)} <b>${c.n}/${c.tot}</b>${c.att ? ` <small>+${c.att}</small>` : ''}</span>`).join('')}</div>
  </div>`;
}

/**
 * La statistica interna del banner (045): telefoni che l'hanno visto, cosa
 * hanno scelto, chi non ha scelto niente, e quanti sono arrivati alla pagina
 * e hanno mandato la richiesta. Solo numeri, nessun nome.
 */
function statBanner(adesioni) {
  const b = cache.banner;
  if (b == null) return '<p class="small muted" style="margin:0 0 8px">Statistiche del banner: esegui la SQL <b>045</b>.</p>';
  const tot = (ev) => b.filter((r) => r.evento === ev).reduce((s, r) => s + r.n, 0);
  const visto = tot('visto'), si = tot('ci_gioco'), no = tot('non_gioco');
  const nulla = Math.max(0, visto - si - no);
  const pct = (x) => (visto ? ` <small>${Math.round((x / visto) * 100)}%</small>` : '');
  return `<div class="ades-stat"><span class="small muted">Banner in Home, da quando si conta (un telefono conta una volta)</span>
    <div class="ades-conta ades-conta4"><div><b>${visto}</b><span>l'hanno visto</span></div><div><b>${si}${pct(si)}</b><span>«Ci gioco»</span></div>
    <div><b>${no}${pct(no)}</b><span>«Non gioco»</span></div><div><b>${nulla}${pct(nulla)}</b><span>non hanno scelto</span></div></div>
    <span class="small">Pagina dei calciatori aperta da <b>${tot('pagina')}</b> telefoni · richieste inviate <b>${(adesioni || []).length}</b></span></div>`;
}

/**
 * I due fogli per un ente o un avvocato: le richieste (una riga ciascuna, con
 * tutto quello che serve a dimostrare il consenso) e il registro dei
 * passaggi con le impronte. CSV col punto e virgola: Excel italiano lo apre
 * diviso in colonne.
 */
function scaricaCsv(quale) {
  const cella = (v) => { const t = v == null ? '' : String(v); return /[;"\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const data = (t) => (t ? new Date(t).toLocaleString('it-IT', { timeZone: 'Europe/Rome' }) : '');
  const gioc = (id) => { const p = id && S.playersById.get(id); return p ? `${S.nomeVero(p).lastName} ${S.nomeVero(p).firstName} (${id})` : (id || ''); };
  let righe;
  if (quale === 'registro') {
    righe = [['riga', 'richiesta', 'passaggio', 'quando (ora di San Marino)', 'quando (UTC)', 'chi', 'impronta precedente', 'impronta']]
      .concat((cache.registro || []).map((r) => [r.id, r.adesione_id, r.evento, data(r.quando), r.quando, r.chi || 'il calciatore (senza account)', r.impronta_prec || '', r.impronta]));
  } else {
    righe = [['richiesta', 'inviata il', 'nome', 'squadra', 'scelta', 'sponsor', 'maggiorenne', 'genitore', 'instagram', 'codice', 'versione del testo',
      'indirizzo IP', 'dispositivo', 'stato', 'verificato come', 'verificato il', 'verificato da', 'screenshot', 'giocatore', 'ritirato il']]
      .concat((cache.adesioni || []).map((a) => [a.id, data(a.created_at), a.nome, a.squadra, a.scelta === 'aderisco' ? 'ci sta' : 'non vuole comparire',
        a.sponsor ? 'sì' : 'no', a.maggiorenne == null ? '' : a.maggiorenne ? 'sì' : 'no', a.genitore, a.instagram, a.codice, a.versione,
        a.ip, a.dispositivo, a.stato || 'attesa', a.verificato_come === 'societa' ? 'società' : a.verificato_come, data(a.verificato_at),
        a.verificato_da, a.prova, gioc(a.player_id), data(a.ritirato_at)]));
  }
  const testo = '\ufeff' + righe.map((r) => r.map(cella).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([testo], { type: 'text/csv;charset=utf-8' }));
  const l = document.createElement('a'); l.href = url;
  l.download = `fantatitano-${quale === 'registro' ? 'registro-consensi' : 'consensi'}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function numeri(r) {
  if (!r) return `<p class="small muted">Sto contando…</p>`;
  const q = [
    ['Iscritti', r.utenti, `${r.iscritti_7_giorni || 0} negli ultimi 7 giorni`],
    ['Leghe', r.leghe, `${r.leghe_pubbliche || 0} pubbliche`],
    ['Squadre', r.squadre, `${r.rose_complete || 0} con la rosa completa`],
    ['Formazioni consegnate', r.formazioni, 'in tutto, da sempre'],
    ...(() => {
      // la percentuale dell'ultima giornata chiusa: il numero che si porta a uno sponsor (vedi consegne())
      const g = (Array.isArray(r.consegne) ? r.consegne : []).filter((x) => x.squadre || x.consegne).at(-1);
      if (!g) return [];
      const su = Math.max(g.squadre || 0, g.consegne || 0);
      return [['Consegnano', su ? `${Math.round((g.consegne / su) * 100)}%` : '—', `alla ${g.giornata}ª: ${g.consegne} su ${su}`]];
    })(),
    ['Telefoni col push', r.telefoni_push, ''],
    ['Contestazioni aperte', r.contestazioni_aperte, r.contestazioni_aperte ? 'da guardare' : 'nessuna'],
    ['Giornate calcolate', r.giornate_congelate, ''],
    ['Con poteri', (r.amministratori || 0) + (r.giudici || 0), `${r.amministratori || 0} admin · ${r.giudici || 0} giudici`],
  ];
  return `<div class="adm-numeri">${q.map(([et, v, sotto]) => `<div class="adm-n">
    <span class="et">${et}</span><b>${v ?? '—'}</b>${sotto ? `<span class="sotto">${esc(sotto)}</span>` : ''}</div>`).join('')}</div>`;
}

/**
 * CHI NON RIESCE A ENTRARE (Alex, 12/10: «il miglior giocatore del
 * campionato non riceve la mail di conferma»). Chi non conferma non ha
 * ancora un profilo, quindi nell'elenco qui sotto non c'era: l'unico rimedio
 * era l'SQL Editor. Qui lo si vede, e con «Conferma io» entra: il database
 * gli manda una mail che gli dice che l'account e' attivo e che non serve
 * crearne un altro (030).
 */
function daConfermare(list) {
  if (list === undefined || list === null) return '';
  if (list === 'assente') {
    return `<div class="a-card avviso-console"><b>Iscritti da confermare</b><span>Per vederli e confermarli da qui esegui nell'SQL Editor la SQL <b>030</b>.</span></div>`;
  }
  if (!list.length) return '';
  return `<div class="a-sec"><b>Da confermare</b><span>${list.length} ${list.length === 1 ? 'iscritto' : 'iscritti'} senza conferma</span></div>
    <div class="vlist">${list.map((u) => `<div class="adm-u">
      <div class="riga"><span class="nm"><b>${esc(u.nome || '—')}</b><span>${esc(u.email || '')}</span></span>
        <span class="tag"><i class="sos">da confermare</i></span></div>
      <div class="dati"><span>iscritto ${quando(u.iscritto)}</span><span>ultima mail ${quando(u.mail_inviata)}</span></div>
      ${suggerisciEmail(u.email) ? `<p class="small refuso-mail">E-mail scritta male? Forse <b>${esc(suggerisciEmail(u.email))}</b>: a questo indirizzo non arriva niente. «Conferma io» lo fa entrare lo stesso, con l'e-mail come l'ha scritta.</p>` : ''}
      <div class="azioni"><button class="chip" data-conferma="${esc(u.id)}" data-mail="${esc(u.email || '')}">Conferma io</button></div>
    </div>`).join('')}</div>
    <p class="small muted">«Conferma io» attiva l'account senza la mail di conferma e gli scrive che può entrare con la sua e-mail e la sua password, senza crearne un altro.</p>
    <div class="a-sec"><b>Tutti</b><span></span></div>`;
}

/*
 * IL PROPRIETARIO (033). Sopra gli amministratori c'e' una persona sola, che
 * si nomina da SQL e mai da qui. Solo lui nomina o toglie gli amministratori,
 * vede le e-mail intere (agli altri arrivano mascherate), manda il link per
 * la password, sospende un amministratore. Sulla sua riga non c'e' nessun
 * tasto: il database li rifiuterebbe tutti. Qui si nascondono soltanto i
 * tasti che non servono: a decidere resta il database.
 */
/** A che gioco gioca (078, Alex 01/12): leghe del calcio, squadra e leghe del futsal. */
function giochiDi(u) {
  const calcio = `calcio: ${u.leghe ? plurale(u.leghe, 'lega', 'leghe') : 'nessuna lega'}`;
  const futsal = u.futsal_squadra === undefined ? '' : u.futsal_squadra
    ? ` · futsal: «${esc(u.futsal_squadra)}»${u.futsal_leghe ? `, ${plurale(u.futsal_leghe, 'lega', 'leghe')}` : ''}` : ' · futsal: no';
  return calcio + futsal;
}
/** Quante persone per gioco, su tutti gli iscritti all'app. */
function giochiConteggi(c) {
  if (c === undefined) return '';
  if (c === null) return '<p class="small muted">Per i numeri di calcio e futsal serve la SQL <b>078</b>.</p>';
  const v = [['Iscritti', c.persone], ['Calcio', c.calcio], ['Futsal', c.futsal], ['Tutti e due', c.entrambi], ['Nessuno', c.nessuno]];
  return `<div class="adm-giochi">${v.map(([k, n]) => `<span><b>${n ?? 0}</b>${k}</span>`).join('')}</div>
    <p class="small muted" style="margin:-2px 2px 8px">Calcio = in almeno una lega del fantacalcio; futsal = ha la squadra del FantaFutsal.</p>`;
}
function persone(list) {
  if (!list) return `<p class="small muted">Sto cercando…</p>`;
  if (!list.length) return `<p class="small muted">Nessuno con questo nome${S.isOwner() ? ' o indirizzo' : ''}.</p>`;
  const io = S.isOwner(), prop = cache.proprietario;
  return `<div class="vlist">${list.map((u) => `<div class="adm-u">
    <div class="riga">
      <span class="nm"><b>${esc(u.nome || '—')}</b><span>${esc(u.email || 'e-mail non disponibile')}</span></span>
      <span class="tag">${u.leghe ? '<i class="calcio">calcio</i>' : ''}${u.futsal_squadra ? '<i class="futsal">futsal</i>' : ''}${u.id === prop ? '<i class="adm">proprietario</i>' : ''}${u.is_admin && u.id !== prop ? '<i class="adm">admin</i>' : ''}${u.is_judge ? '<i class="giu">giudice</i>' : ''}${u.sospeso ? '<i class="sos">sospeso</i>' : ''}</span>
    </div>
    <div class="dati">
      <span>iscritto ${quando(u.iscritto)}</span>
      <span>ultimo accesso ${quando(u.ultimo_accesso)}</span>
      <span>${u.email_confermata ? 'e-mail confermata' : '<b>e-mail NON confermata</b>'}</span>
      <span>${giochiDi(u)}</span>
    </div>
    ${u.id === prop ? '' : `<div class="azioni">
      <button class="chip" data-ruolo="is_judge:${esc(u.id)}:${u.is_judge ? 'off' : 'on'}">${u.is_judge ? 'Togli giudice' : 'Fai giudice'}</button>
      ${io ? `<button class="chip" data-ruolo="is_admin:${esc(u.id)}:${u.is_admin ? 'off' : 'on'}">${u.is_admin ? 'Togli admin' : 'Fai admin'}</button>` : ''}
      ${io && u.email ? `<button class="chip" data-reset="${esc(u.email)}">Link password</button>` : ''}
      ${io || !u.is_admin ? `<button class="chip" data-sosp="${esc(u.id)}:${u.sospeso ? 'off' : 'on'}">${u.sospeso ? 'Riattiva' : 'Sospendi'}</button>` : ''}
    </div>`}</div>`).join('')}</div>
    ${io ? '' : '<p class="small muted">Le e-mail si vedono intere, e gli amministratori si nominano, solo dal proprietario dell\'app.</p>'}`;
}

/**
 * Le squadre, che e' dove stanno i nomi che si vedono in giro.
 *
 * Servono qui perche' il nome di una squadra e quello del fantallenatore li
 * scrive chi gioca e li leggono gli altri — in classifica, sullo scontro,
 * nella scheda che si condivide fuori dall'app. Per moderarne uno bisogna
 * prima trovarlo, e prima di questa scheda l'unico modo era indovinare in
 * quale lega stesse.
 */
function squadre(list) {
  if (!list) return `<p class="small muted">Sto cercando…</p>`;
  if (!list.length) return `<p class="small muted">Nessuna squadra con questo nome.</p>`;
  return `<div class="vlist">${list.map((m) => `<div class="adm-u">
    <div class="riga">
      <span class="nm"><b>${esc(m.squadra || '—')}</b><span>${esc(m.fantallenatore || '—')} · ${esc(m.lega || '—')}</span></span>
      <span class="tag">${m.sospeso ? '<i class="sos">sospeso</i>' : `<i class="giu">${esc(m.iniziali || '')}</i>`}</span>
    </div>
    <div class="dati"><span>creata ${quando(m.creata)}</span></div>
    <div class="azioni">
      <button class="chip" data-rinomina="${esc(m.member_id)}">Rinomina</button>
      <button class="chip" data-sosp="${esc(m.user_id)}:${m.sospeso ? 'off' : 'on'}">${m.sospeso ? 'Riattiva' : 'Sospendi'}</button>
    </div></div>`).join('')}</div>`;
}

function leghe(list) {
  if (!list) return `<p class="small muted">Sto guardando…</p>`;
  if (!list.length) return `<p class="small muted">Nessuna lega.</p>`;
  return `<div class="vlist">${list.map((l) => {
    const premio = (l.premi || []).slice().sort((a, b) => a.posto - b.posto)[0];
    return `<div class="adm-u">
      <div class="riga"><span class="nm"><b>${esc(l.nome)}</b><span>${esc(l.creatore || '—')} · ${quando(l.creata)}</span></span>
        <span class="tag">${l.pubblica ? '<i class="adm">pubblica</i>' : '<i class="giu">privata</i>'}</span></div>
      <div class="dati"><span>${l.membri}${l.pubblica ? `/${l.max_membri}` : ''} squadre</span>
        <span>${l.budget} crediti</span>
        <span>${l.started ? 'rose assegnate' : 'in attesa delle rose'}</span>
        ${premio ? `<span>in palio: ${esc(premio.premio)}</span>` : ''}</div></div>`;
  }).join('')}</div>`;
}

/**
 * LE LEGHE DEL FANTAFUTSAL (079). Alex, 01/12: «vedere anche sul futsal chi
 * crea leghe e se ce ne sono di private». Sopra quelle del calcio, perché
 * sono poche: quante sono, quante private, chi le ha create.
 */
const plur = (n, uno, molti) => `${n} ${n === 1 ? uno : molti}`;

/**
 * I PREMI DELLE CLASSIFICHE DEL FUTSAL (futsal-17, Alex 10/12: «non riesco a
 * modificarli»). Il riquadro «Premi» della generale, delle Serie e della Coppa
 * si riempie da qui; finché una classifica non ne ha, nell'app resta «Premi in
 * arrivo a breve». Stesso posto della stessa classifica = si sostituisce.
 */
const CLASSIFICHE_FS = [['generale', 'Classifica generale'], ['guaita', 'Serie Guaita'], ['cesta', 'Serie Cesta'], ['montale', 'Serie Montale'], ['coppa', 'Coppa FantaFutsal']];
let pfBozza = null;
function premiFutsal(list) {
  const testa = `<div class="a-sec"><b>Premi futsal</b><span>${Array.isArray(list) ? plur(list.length, 'premio', 'premi') : ''}</span></div>`;
  if (list === undefined) return `${testa}<p class="small muted">Sto guardando…</p>`;
  if (list === 'assente') return `${testa}<p class="small muted">Manca la tabella sul database (futsal-17): i premi si scrivono appena è applicata.</p>`;
  if (!Array.isArray(list)) return `${testa}<p class="small muted">I premi non si leggono, per ora: riprova più tardi.</p>`;
  const b = pfBozza || {};
  const righe = CLASSIFICHE_FS.map(([k, nome]) => {
    const sue = list.filter((x) => x.classifica === k).sort((x, y) => x.posto - y.posto);
    return `<div class="adm-u"><div class="riga"><span class="nm"><b>${nome}</b><span>${sue.length ? plur(sue.length, 'premio', 'premi') : 'nell\'app: «Premi in arrivo a breve»'}</span></span></div>
      ${sue.map((x) => `<div class="dati"><span><b>${x.posto}º posto</b> · ${esc(x.premio)}${x.offerto_da ? ` · offerto da ${esc(x.offerto_da)}` : ''}</span></div>
        <div class="azioni"><button class="chip" data-pf-mod="${k}|${x.posto}">Modifica</button><button class="chip" data-pf-del="${k}|${x.posto}">Togli</button></div>`).join('')}</div>`;
  }).join('');
  return `${testa}<div class="vlist adm-pf">${righe}</div>
    <div class="a-card adm-pf-form"><b>${pfBozza ? 'Modifica il premio' : 'Aggiungi un premio'}</b>
      <label class="lbl" for="pf-cl">Classifica</label>
      <select class="select" id="pf-cl">${CLASSIFICHE_FS.map(([k, nome]) => `<option value="${k}"${b.classifica === k ? ' selected' : ''}>${nome}</option>`).join('')}</select>
      <label class="lbl" for="pf-posto">Posto</label>
      <input class="field-input" id="pf-posto" type="number" min="1" max="10" inputmode="numeric" value="${esc(String(b.posto || 1))}">
      <label class="lbl" for="pf-premio">Premio</label>
      <input class="field-input" id="pf-premio" maxlength="120" placeholder="es. una cena per due" value="${esc(b.premio || '')}" autocomplete="off">
      <label class="lbl" for="pf-da">Offerto da <span class="muted">(facoltativo)</span></label>
      <input class="field-input" id="pf-da" maxlength="80" placeholder="es. il nome del locale" value="${esc(b.offerto_da || '')}" autocomplete="off">
      <div class="azioni"><button class="a-btn" id="pf-salva">Salva</button>${pfBozza ? '<button class="a-btn sec" id="pf-annulla">Annulla</button>' : ''}</div>
    </div>
    <p class="small muted">Lo stesso posto della stessa classifica si sostituisce. Il premio compare nell'app alla prossima apertura del futsal; i premi sono una promessa fra persone: l'app li mostra, non li consegna.</p>`;
}

function legheFutsal(list) {
  const testa = `<div class="a-sec"><b>FantaFutsal</b><span>${Array.isArray(list) ? plur(list.length, 'lega', 'leghe') : ''}</span></div>`;
  if (list == null) return `${testa}<p class="small muted">Sto guardando…</p>`;
  if (list === 'assente') return `${testa}<p class="small muted">Manca la funzione sul database (079): le leghe del futsal compaiono appena è applicata.</p>`;
  if (!Array.isArray(list)) return `${testa}<p class="small muted">Le leghe del futsal non si leggono, per ora: riprova più tardi.</p>`;
  if (!list.length) return `${testa}<p class="small muted">Nessuna lega del futsal, per ora.</p>`;
  const private_ = list.filter((l) => !l.pubblica).length;
  const creatori = new Set(list.map((l) => l.creatore || '—')).size;
  const stato = (l) => (l.tipo === 'testa' ? (l.avvio_giornata ? `scontri dalla ${l.avvio_giornata}ª` : `parte dalla ${l.dalla_giornata || 1}ª`) : `punti dalla ${l.dalla_giornata || 1}ª`);
  return `${testa}<p class="small muted adm-fs-conti">${plur(private_, 'privata', 'private')} · ${plur(list.length - private_, 'pubblica', 'pubbliche')} · create da ${plur(creatori, 'persona', 'persone')}</p>
    <div class="vlist adm-fs-leghe">${list.map((l) => {
    const premio = (l.premi || []).slice().sort((a, b) => a.posto - b.posto)[0];
    return `<div class="adm-u">
      <div class="riga"><span class="nm"><b>${esc(l.nome)}</b><span>creata da ${esc(l.creatore || '—')}${l.creatore_squadra ? ` («${esc(l.creatore_squadra)}»)` : ''} · ${quando(l.creata)}</span></span>
        <span class="tag">${l.pubblica ? '<i class="adm">pubblica</i>' : '<i class="giu">privata</i>'}</span></div>
      <div class="dati"><span>${plur(l.membri, 'squadra', 'squadre')}${l.pubblica ? ` su ${l.max_membri}` : ''}</span>
        <span>${l.tipo === 'testa' ? 'testa a testa' : 'a somma di punti'}</span>
        <span>${stato(l)}</span>
        ${premio ? `<span>in palio: ${esc(premio.premio)}</span>` : ''}</div></div>`;
  }).join('')}</div>`;
}

/**
 * Gli sponsor, dalla console.
 *
 * Il modulo e' uno solo: vuoto crea, con un id modifica. Due moduli separati
 * vorrebbero dire due volte gli stessi campi e due volte gli stessi errori.
 */
let spBozza = null;
const oggiISO = () => new Date().toISOString().slice(0, 10);
/**
 * Il rendiconto sotto il nome: e' quello che si porta al rinnovo.
 *
 * Le viste sono giorni-dispositivo, non disegni della schermata: chi apre
 * l'app dieci volte in un giorno vale uno. E' un numero piu' piccolo e piu'
 * difendibile — al primo controllo di uno sponsor serio, l'altro si sgonfia.
 */
function rendiconto(x) {
  const r = S.rendicontoSponsor(x.id);
  if (!r.viste && !r.tocchi) return '<span class="sp-conti muted">nessuna vista ancora registrata</span>';
  const pct = (c) => (c === null ? '—' : `${(c * 100).toFixed(1).replace('.', ',')}%`);
  const pl = (n, uno, molti) => `<b>${n}</b> ${n === 1 ? uno : molti}`;
  // PER POSTO (081): chi paga vuole sapere quale spazio rende. Il totale
  // resta in cima, sotto la Home e la cornice (formazione del calcio e
  // squadra del futsal).
  const posto = (chiave, nome) => {
    const p = S.rendicontoSponsor(x.id, chiave);
    return `<span class="sp-conti sp-posto">${nome}: ${pl(p.viste, 'vista', 'viste')} · ${pl(p.tocchi, 'tocco', 'tocchi')} · ${pct(p.ctr)}
      <span class="muted">(7 giorni: ${p.viste7} / ${p.tocchi7})</span></span>`;
  };
  return `<span class="sp-conti">Totale: ${pl(r.viste, 'vista', 'viste')} · ${pl(r.tocchi, 'tocco', 'tocchi')} · ${pct(r.ctr)}
    <span class="muted">(7 giorni: ${r.viste7} / ${r.tocchi7} · ${r.giorni} ${r.giorni === 1 ? 'giorno' : 'giorni'} con dati)</span></span>
    ${x.livello === 'partner'
    // i partner (101): la fila in Home e nel futsal; poi la pagina, per tutti
    ? `${x.soloFutsal ? '' : posto('fila', 'Fila in Home')}${posto('fila_futsal', 'Fila nel futsal')}${x.cornice ? `${posto('formazione', 'Cornice formazione (a turno)')}${posto('futsal', 'Cornice futsal (a turno)')}` : ''}`
    : `${posto('home', 'Home')}${['formazione', 'futsal'].map((k) => (x.cornice || S.rendicontoSponsor(x.id, k).viste ? posto(k, k === 'futsal' ? 'Futsal' : 'Formazione') : '')).join('')}`}${S.rendicontoSponsor(x.id, 'pagina').viste ? posto('pagina', 'Pagina sponsor') : ''}`;
}
function sponsor() {
  const elenco = S.sponsorTutti();
  const b = spBozza || { nome: '', claim: '', logo: '', link: '', dal: oggiISO(), al: '', attivo: true, lega: '', livello: 'principale', cornice: false, colore: '', scritta: '', simbolo: '', simboloSx: '' };
  const oggi = oggiISO();
  const stato = (x) => (!x.attivo ? ['spento', 'sos'] : x.dal > oggi ? ['programmato', ''] : x.al && x.al < oggi ? ['scaduto', 'sos'] : ['in corso', 'ok']);
  // A CHI APPARTIENE LO SPAZIO (021). Nell'elenco conta piu' di quello che
  // c'e' scritto sotto il nome: due righe uguali con due prezzi diversi si
  // distinguono solo da qui.
  const elencoLeghe = cache.leghe || [];
  const nomeLega = (id) => elencoLeghe.find((l) => l.id === id)?.nome || 'una lega';
  const dove = (x) => (x.lega ? `solo in «${nomeLega(x.lega)}»` : 'tutta l\'app') + (x.livello === 'partner' ? ` · partner: fila piccola + pagina sponsor${x.soloFutsal ? ' · solo futsal' : ''}${x.cornice ? ` · cornice a turno${x.corniceGiorni ? ` (${x.corniceGiorni} giorni)` : ''}` : ''}` : x.cornice ? ' · Home + formazione + futsal' : ' · Home') + (x.claim ? ` · ${x.claim}` : '');
  return `<div class="adm-sp">
    ${elenco.length ? elenco.map((x) => { const [testo, cls] = stato(x); return `<div class="adm-u">
      <div class="riga">
        <div class="nm"><b>${esc(x.nome)}</b><span>${esc(dove(x))} · dal ${esc(x.dal)}${x.al ? ` al ${esc(x.al)}` : ' (senza scadenza)'}</span></div>
        <span class="tag"><i class="${cls}">${testo}</i></span>
      </div>
      ${rendiconto(x)}
      ${S.isOwner() ? `<div class="azioni">
        <button class="chip" data-sp-mod="${esc(x.id)}">Modifica</button>
        <button class="chip" data-sp-del="${esc(x.id)}">Elimina</button>
      </div>` : ''}
    </div>`; }).join('') : '<p class="small muted">Nessuno spazio venduto, per ora.</p>'}
    ${S.isOwner() ? `<div class="a-sec"><b>${b.id ? 'Modifica' : 'Nuovo'}</b><span>${b.id ? esc(b.nome) : 'spazio sponsor'}</span></div>
    <label class="lbl" for="sp-nome">Nome</label><input class="field-input" id="sp-nome" value="${esc(b.nome)}" maxlength="40" placeholder="Come si chiama">
    <label class="lbl" for="sp-claim">Una riga sotto</label><input class="field-input" id="sp-claim" value="${esc(b.claim)}" maxlength="60" placeholder="es. Dal 1972 a Borgo Maggiore">
    <label class="lbl" for="sp-logo">Logo (indirizzo)</label><input class="field-input" id="sp-logo" value="${esc(b.logo)}" placeholder="/media/sponsor/nome.png">
    <label class="lbl" for="sp-link">Dove porta</label><input class="field-input" id="sp-link" value="${esc(b.link)}" placeholder="https://…">
    <div class="sp-date">
      <span><label class="lbl" for="sp-dal">Dal</label><input class="field-input" id="sp-dal" type="date" value="${esc(b.dal)}"></span>
      <span><label class="lbl" for="sp-al">Al (vuoto = sempre)</label><input class="field-input" id="sp-al" type="date" value="${esc(b.al || '')}"></span>
    </div>
    <label class="lbl" for="sp-lega">Dove si vede</label>
    <select class="field-input" id="sp-lega">
      <option value=""${b.lega ? '' : ' selected'}>Tutta l'app</option>
      ${elencoLeghe.map((l) => `<option value="${esc(l.id)}"${b.lega === l.id ? ' selected' : ''}>Solo in ${esc(l.nome)}</option>`).join('')}
    </select>
    <p class="small muted" style="margin:4px 2px 0">Legato a una lega, lo vede solo chi ci gioca dentro — è quello che compra chi paga per la propria lega. «Tutta l'app» è il banner di sempre.</p>
    <label class="lbl" for="sp-livello">Livello</label>
    <select class="field-input" id="sp-livello">
      <option value="principale"${b.livello === 'partner' ? '' : ' selected'}>Principale: fascia grande in Home (e cornice, se accesa)</option>
      <option value="partner"${b.livello === 'partner' ? ' selected' : ''}>Partner: fila piccola «Con il sostegno di» in Home e futsal</option>
    </select>
    <p class="small muted" style="margin:4px 2px 0">Il principale è uno alla volta (il più recente). I partner possono essere quanti si vuole: stanno tutti nella fila, che cambia ordine ogni giorno. Tutti compaiono nella pagina «I nostri sponsor» e nel menu. Per i partner il logo va quadrato.</p>
    <label class="lbl"><input type="checkbox" id="sp-cornice" ${b.cornice ? 'checked' : ''}> Anche intorno al campo (calcio e futsal; con più sponsor gira a giorni)</label>
    <div class="sp-date">
      <span><label class="lbl" for="sp-colore">Colore della cornice</label><input class="field-input" id="sp-colore" value="${esc(b.colore || '')}" maxlength="7" placeholder="#111111"></span>
      <span><label class="lbl" for="sp-scritta">Scritta (immagine chiara)</label><input class="field-input" id="sp-scritta" value="${esc(b.scritta || '')}" placeholder="/media/sponsor/nome-scritta.png"></span>
    </div>
    <div class="sp-date">
      <span><label class="lbl" for="sp-simbolo-sx">Prodotto a sinistra</label><input class="field-input" id="sp-simbolo-sx" value="${esc(b.simboloSx || '')}" placeholder="vuoto = come a destra"></span>
      <span><label class="lbl" for="sp-simbolo">Prodotto a destra</label><input class="field-input" id="sp-simbolo" value="${esc(b.simbolo || '')}" placeholder="/media/sponsor/nome-prodotto.png"></span>
    </div>
    <p class="small muted" style="margin:4px 2px 0">La cornice ha la scritta sopra (o il nome, se manca), il nome sui lati con un prodotto a metà (immagine orizzontale, sfondo trasparente, entra un po' nel campo) e la riga sotto. Su un colore chiaro le scritte diventano nere: la scritta allora va scura. Viste e tocchi si contano a parte.</p>
    <label class="lbl"><input type="checkbox" id="sp-attivo" ${b.attivo ? 'checked' : ''}> Acceso</label>
    <div class="chips" style="margin-top:10px"><button class="a-btn" id="sp-salva">${b.id ? 'Salva le modifiche' : 'Aggiungi'}</button>
      ${b.id ? '<button class="chip" id="sp-annulla">Annulla</button>' : ''}</div>`
    : '<p class="small muted">Gli sponsor li aggiunge e li modifica il proprietario dell\'app: qui si vedono e basta.</p>'}
  </div>`;
}

/**
 * FORMAZIONI (046). Per la giornata da schierare, squadra per squadra:
 * consegnata, solo preparata (la bozza che l'app salva da sola) o niente. E
 * il tasto per consegnarla a nome della squadra, prima della chiusura: la
 * bozza, oppure la stessa formazione dell'ultima giornata consegnata.
 * Alex, 23/10: «vedere se l'hanno confermata e in caso confermargliela io».
 */
function statoFormazione(s) {
  const cons = s.consegnata_at ? new Date(s.consegnata_at).getTime() : 0;
  const boz = s.bozza_at ? new Date(s.bozza_at).getTime() : 0;
  if (cons && boz > cons + 60000) return 'modificata';
  if (cons) return 'consegnata';
  if (boz) return 'bozza';
  return 'niente';
}
function formazioni(r) {
  if (r === null) return '<div class="a-card"><p class="small muted" style="margin:0">Sto leggendo le formazioni…</p></div>';
  if (r && r.errore) return `<div class="a-card"><p class="small" style="margin:0">${esc(r.errore)}</p></div>`;
  const tutte = r.squadre || []; const n = r.giornata;
  const chiusa = r.chiusura && new Date(r.chiusura) <= new Date();
  const conta = { consegnata: 0, modificata: 0, bozza: 0, niente: 0 };
  tutte.forEach((s) => { conta[statoFormazione(s)]++; });
  const vedi = soloDaSistemare ? tutte.filter((s) => statoFormazione(s) !== 'consegnata') : tutte;
  const leghe = new Map(); vedi.forEach((s) => { if (!leghe.has(s.lega_id)) leghe.set(s.lega_id, { nome: s.lega, righe: [] }); leghe.get(s.lega_id).righe.push(s); });
  const riga = (s) => {
    const st = statoFormazione(s); const k = `${s.lega_id}|${s.squadra_id}`;
    const pill = { consegnata: ['verificato', `Consegnata ${quando(s.consegnata_at)}`], modificata: ['attesa', 'Cambiata dopo la consegna, non riconfermata'],
      bozza: ['attesa', `Preparata ${quando(s.bozza_at)}, non confermata`], niente: ['ritirato', 'Niente'] }[st];
    const tasti = chiusa ? '' : [
      st === 'bozza' || st === 'modificata' ? `<button class="chip" data-form-conf="${k}|bozza">${st === 'modificata' ? 'Conferma la modifica' : 'Conferma per lui'}</button>` : '',
      (st === 'niente' || st === 'bozza') && s.ultima ? `<button class="chip" data-form-conf="${k}|ultima">Come la ${s.ultima}ª</button>` : '',
    ].join('');
    return `<div class="adm-ades"><div class="riga1"><b>${esc(s.squadra)}</b><span class="stato-ades ${pill[0]}">${esc(pill[1])}</span></div>
      <span class="small muted">${esc(s.allenatore || '')}${st === 'niente' && !s.ultima ? ' · non ha mai consegnato' : ''}</span>
      ${tasti ? `<div class="azioni">${tasti}</div>` : ''}</div>`;
  };
  return `<div class="a-card"><b>Formazioni · ${n}ª giornata</b>
    <span class="small muted" style="display:block;margin:2px 0 8px">${r.chiusura ? `${chiusa ? 'Chiusa' : 'Si chiude'} ${quando(r.chiusura)}` : ''}${chiusa ? ': dopo la chiusura non si consegna per conto di nessuno.' : '. «Conferma per lui» consegna la formazione che ha preparato; «Come la …ª» ripete l\'ultima che ha consegnato. Valgono i controlli di sempre (rosa, modulo, capitano) e la conferma resta nel registro.'}</span>
    <div class="ades-stat"><span><b>${conta.consegnata}</b> consegnate</span><span><b>${conta.bozza + conta.modificata}</b> preparate e non confermate</span><span><b>${conta.niente}</b> senza niente</span><span>su <b>${tutte.length}</b> squadre</span></div>
    <div class="chips" style="margin:8px 0"><button class="chip${soloDaSistemare ? ' on' : ''}" data-form-filtro="da">Da sistemare</button><button class="chip${soloDaSistemare ? '' : ' on'}" data-form-filtro="tutte">Tutte</button></div>
    ${vedi.length ? [...leghe.values()].map((l) => `<div class="a-sec"><b>${esc(l.nome)}</b><span>${l.righe.length}</span></div><div>${l.righe.map(riga).join('')}</div>`).join('') : '<p class="small muted" style="margin:0">Niente da sistemare: tutte le squadre hanno consegnato.</p>'}
  </div>`;
}

/**
 * Gli ordini dello shop (056, Alex 12/11). Si scrive a chi ha ordinato al
 * recapito che ha lasciato, si concorda il pagamento, poi si segna lo stato:
 * nuovo -> pagato -> spedito o consegnato (al ritiro allo stadio), o annullato.
 */
const SHOP_STATI = { nuovo: ['attesa', 'Nuovo'], pagato: ['verificato', 'Pagato'], spedito: ['verificato', 'Spedito'], consegnato: ['verificato', 'Consegnato'], annullato: ['ritirato', 'Annullato'] };
const SHOP_PROSSIMI = { nuovo: ['pagato', 'annullato'], pagato: ['spedito', 'consegnato', 'annullato'], spedito: ['consegnato'], consegnato: [], annullato: ['nuovo'] };
const centEuro = (c) => `${(c / 100).toFixed(2).replace('.', ',')} €`;
function shopOrdini(r) {
  if (r === undefined) return '<div class="a-card"><p class="small muted" style="margin:0">Sto leggendo gli ordini…</p></div>';
  if (r === 'assente') return '<div class="a-card"><p class="small" style="margin:0">Gli ordini non si possono ancora salvare: manca la migrazione <code>056-shop.sql</code> sul database.</p></div>';
  if (r && r.errore) return `<div class="a-card"><p class="small" style="margin:0">${esc(r.errore)}</p></div>`;
  const aperti = r.filter((o) => o.stato !== 'consegnato' && o.stato !== 'annullato');
  const daIncassare = r.filter((o) => o.stato === 'nuovo').reduce((n, o) => n + o.totale_cent, 0);
  return `<div class="a-card"><b>Ordini dello shop</b>
    <div class="ades-stat"><span><b>${r.filter((o) => o.stato === 'nuovo').length}</b> nuovi</span><span><b>${aperti.length}</b> aperti</span><span><b>${centEuro(daIncassare)}</b> da incassare</span></div>
    <div class="chips" style="margin:8px 0"><button class="chip${shopTutti ? '' : ' on'}" data-shop-filtro="aperti">Aperti</button><button class="chip${shopTutti ? ' on' : ''}" data-shop-filtro="tutti">Tutti</button></div>
    ${r.length ? r.map((o) => {
    const [cl, lab] = SHOP_STATI[o.stato] || ['attesa', o.stato];
    return `<div class="adm-ades"><div class="riga1"><b>n. ${o.id} · ${o.quantita} × Top ${esc(o.taglia)}</b><span class="stato-ades ${cl}">${esc(lab)}</span></div>
      <span class="small">${esc(o.nome)} · <b>${esc(o.contatto)}</b>${o.email ? ` · ${esc(o.email)}` : ''}</span>
      <span class="small muted">${o.consegna === 'ritiro' ? 'Ritiro allo stadio' : `Spedizione: ${esc(o.indirizzo || '')}`} · ${centEuro(o.totale_cent)} · ${timeIt(o.creato_at)} ${dateIt(o.creato_at)}</span>
      ${o.note ? `<span class="small muted">«${esc(o.note)}»</span>` : ''}
      ${(SHOP_PROSSIMI[o.stato] || []).length ? `<div class="azioni">${SHOP_PROSSIMI[o.stato].map((st) => `<button class="chip" data-shop-stato="${o.id}|${st}">${st === 'nuovo' ? 'Riapri' : `Segna ${SHOP_STATI[st][1].toLowerCase()}`}</button>`).join('')}</div>` : ''}
    </div>`;
  }).join('') : `<p class="small muted" style="margin:0">${shopTutti ? 'Nessun ordine, per ora.' : 'Nessun ordine aperto.'}</p>`}
  </div>
  <p class="small muted">Ad ogni ordine nuovo arriva anche un'e-mail, se l'avviso dei nuovi iscritti è configurato. Il pagamento si concorda con chi ha ordinato; l'e-mail dell'account la vede intera solo il proprietario dell'app.</p>`;
}

export const adminConsole = {
  title: 'Console', appbar: 'back', sub: () => 'Amministrazione dell\'app',
  // Dal computer la console si apre in largo (Alex, 23/10: «la dashboard da
  // admin da desktop, in grande»): menu a sinistra, cruscotto a griglia. Sul
  // telefono resta com'era: lo decide il CSS, sopra i 1100px.
  largo: true,
  render() {
    if (!S.isAdmin()) {
      return `<main class="a-body"><div class="empty">${icon('lock')}<p>Questa console è di chi amministra l'app.</p>
        <p class="small muted">Il primo amministratore si nomina dal database, non da qui: se si potesse dall'app, chiunque si darebbe i poteri da solo.</p></div></main>`;
    }
    const barra = `<div class="segwrap adm-tabs"><div class="seg seg-cls">
      <button class="${aTab === 'numeri' ? 'on' : ''}" data-atab="numeri">Numeri</button>${S.isOwner() ? `
      <button class="${aTab === 'consensi' ? 'on' : ''}" data-atab="consensi">Consensi${daVerificareN(cache.adesioni) ? ` <small class="adm-tab-n">${daVerificareN(cache.adesioni)}</small>` : ''}</button>` : ''}
      <button class="${aTab === 'formazioni' ? 'on' : ''}" data-atab="formazioni">Consegne</button>
      <button class="${aTab === 'persone' ? 'on' : ''}" data-atab="persone">Persone</button>
      <button class="${aTab === 'squadre' ? 'on' : ''}" data-atab="squadre">Squadre</button>
      <button class="${aTab === 'leghe' ? 'on' : ''}" data-atab="leghe">Leghe</button>
      <button class="${aTab === 'sponsor' ? 'on' : ''}" data-atab="sponsor">Sponsor</button>
      <button class="${aTab === 'shop' ? 'on' : ''}" data-atab="shop">Shop</button>${S.isOwner() ? `
      <button class="${aTab === 'attivita' ? 'on' : ''}" data-atab="attivita">Attività</button>
      <button class="${aTab === 'titan' ? 'on' : ''}" data-atab="titan">Titan Deck</button>` : ''}</div></div>`;
    let corpo = '';
    // Sul telefono i blocchi restano in colonna, nell'ordine di sempre (lo
    // dice il CSS con `order`); dal computer diventano un cruscotto: i numeri
    // in alto, i due grafici affiancati, gli errori accanto agli interruttori.
    if (aTab === 'numeri') {
      corpo = `<div class="adm-dash">
        <section class="d-cfg">${prudenza()}${riservatezza(cache.adesioni)}</section>
        <section class="d-kpi">${numeri(cache.numeri)}</section>
        <section class="d-acc">${accessi(cache.accessi)}</section>
        <section class="d-con">${consegne(cache.numeri)}</section>
        <section class="d-gio">${duello(cache.duello)}${inviti(cache.inviti)}${invitiFutsal(cache.invitiFs)}</section>
        <section class="d-err">${errori(cache.errori)}</section>
        <section class="d-isc">${andamento(cache.persone)}</section>
      </div>`;
    }
    else if (aTab === 'consensi') corpo = S.isOwner() ? consensi(cache.adesioni) : '';
    else if (aTab === 'formazioni') corpo = formazioni(cache.formazioni ?? null);
    else if (aTab === 'persone') {
      corpo = `${giochiConteggi(cache.giochi)}${daConfermare(cache.daConfermare)}<input class="field-input" id="adm-cerca" placeholder="Cerca per nome o e-mail" value="${esc(cerca)}" autocomplete="off">
        ${persone(cache.persone)}`;
    } else if (aTab === 'squadre') {
      corpo = `<input class="field-input" id="adm-cerca" placeholder="Cerca per squadra, fantallenatore o lega" value="${esc(cerca)}" autocomplete="off">
        ${squadre(cache.squadre)}`;
    } else if (aTab === 'sponsor') corpo = sponsor();
    else if (aTab === 'shop') corpo = shopOrdini(cache.shop);
    else if (aTab === 'attivita') corpo = S.isOwner() ? attivita(cache.attivita) : '';
    else if (aTab === 'titan') corpo = S.isOwner() ? titanDeck(cache.titan) : '';
    else corpo = `${premiFutsal(cache.premiFs)}${legheFutsal(cache.legheFutsal)}<div class="a-sec"><b>Fantacalcio</b><span>${cache.leghe ? plur(cache.leghe.length, 'lega', 'leghe') : ''}</span></div>${leghe(cache.leghe)}`;
    return `<main class="a-body adm-console">${barra}
      ${aTab === 'numeri' ? `<div class="a-sec adm-titolo"><b>Come va</b><span>adesso · ${timeIt(new Date().toISOString())}</span></div>` : ''}
      ${corpo}
      ${aTab === 'persone' ? `<p class="small muted">«Link password» manda alla persona un messaggio per reimpostarla da sé: la password non la può leggere né scrivere nessuno, nemmeno da qui. «Sospendi» le impedisce di schierare, contestare ed entrare in altre leghe: le squadre e i punti restano.</p>` : ''}
      ${aTab === 'sponsor' ? `<p class="small muted">Una <b>vista</b> è un dispositivo in un giorno, non un disegno della schermata: chi apre l'app dieci volte oggi conta uno. Non si registra chi guarda: per ogni sponsor c'è una riga al giorno con due numeri, e nient'altro.</p>
        <p class="small muted">Le date fanno il lavoro da sole: lo sponsor compare il giorno che comincia e sparisce il giorno dopo la scadenza, senza che nessuno debba ricordarsene. Il logo può stare nel repository (<code>/media/sponsor/nome.png</code>) o essere un indirizzo esterno.</p>` : ''}
      ${aTab === 'squadre' ? `<p class="small muted">Si comincia sempre da «Rinomina»: toglie subito il nome da tutte le schermate e chi l'ha scritto continua a giocare. «Sospendi» è per chi ne scrive un altro.</p>` : ''}
    </main>`;
  },
  mount(root, ctx) {
    if (!S.isAdmin()) return;
    const carica = async () => {
      try {
        if (aTab === 'numeri' && !cache.numeri) { cache.numeri = await S.adminRiepilogo(); ctx.render(); }
        if ((aTab === 'numeri' || aTab === 'consensi') && cache.adesioni === undefined && S.isOwner()) { await ricaricaConsensi(); ctx.render(); }
        if (aTab === 'numeri' && cache.errori === undefined) { cache.errori = await S.caricaErrori(7); ctx.render(); }
        if (aTab === 'numeri' && cache.duello === undefined) { cache.duello = await S.adminDuelloConteggi(14); ctx.render(); }
        if (aTab === 'numeri' && cache.inviti === undefined) { cache.inviti = await S.adminTraguardoInviti(); ctx.render(); }
        if (aTab === 'numeri' && cache.invitiFs === undefined) { cache.invitiFs = await S.adminFutsalTraguardo(); ctx.render(); }
        if (aTab === 'numeri' && cache.accessi === undefined) { cache.accessi = await S.adminAccessi(14); ctx.render(); }
        // l'andamento si disegna sull'elenco delle persone: la scheda dei
        // numeri lo chiede una volta e poi resta in cache come le altre
        if (aTab === 'numeri' && !cache.persone) { cache.persone = await S.adminPersone(null, 100); ctx.render(); }
        if (aTab === 'formazioni' && cache.formazioni === undefined) {
          cache.formazioni = null;
          try { cache.formazioni = await S.adminFormazioni(S.giornataDaSchierare()); } catch (e) { cache.formazioni = { errore: e.message }; }
          ctx.render();
        }
        if (aTab === 'attivita' && cache.attivita === undefined && S.isOwner() && !caricoAttivita) {
          caricoAttivita = true;
          try {
            const [att, prov, nat, arr, cop] = await Promise.all([S.adminAttivita(14), S.adminProvenienza().catch(() => null), S.adminNatale().catch(() => null), S.adminArrivi().catch(() => null), S.adminNataleCoppie().catch(() => null)]);
            cache.attivita = att && { ...att, provenienza: prov, natale: nat, arrivi: arr, coppie: cop };
          } finally { caricoAttivita = false; }
          ctx.render();
        }
        if (aTab === 'titan' && cache.titan === undefined && S.isOwner() && !caricoTitan) {
          caricoTitan = true;
          try { cache.titan = await S.adminTitanDeck().catch(() => null); } finally { caricoTitan = false; }
          ctx.render();
        }
        if ((aTab === 'leghe' || aTab === 'sponsor') && !cache.leghe) { cache.leghe = await S.adminLeghe(200); ctx.render(); }
        if (aTab === 'leghe' && cache.premiFs === undefined) {
          cache.premiFs = null;
          try { cache.premiFs = await S.futsalPremi(); } catch (e) { cache.premiFs = /futsal_premi|does not exist|schema cache/i.test(e.message || '') ? 'assente' : { errore: e.message }; }
          ctx.render();
        }
        if (aTab === 'leghe' && cache.legheFutsal === undefined) {
          cache.legheFutsal = null;
          try { cache.legheFutsal = await S.adminFutsalLeghe(200); } catch (e) { cache.legheFutsal = /admin_futsal_leghe|function|schema cache/i.test(e.message || '') ? 'assente' : { errore: e.message }; }
          ctx.render();
        }
        if (aTab === 'persone' && cache.proprietario === undefined) { cache.proprietario = await S.proprietarioApp(); ctx.render(); }
        if (aTab === 'persone' && !cache.persone) { cache.persone = await S.adminPersone(cerca, 100); ctx.render(); }
        if (aTab === 'persone' && cache.giochi === undefined) {
          // senza la 078 la funzione non c'e': lo si dice, non e' un errore
          try { cache.giochi = await S.adminGiochiConteggi(); } catch { cache.giochi = null; }
          ctx.render();
        }
        if (aTab === 'persone' && cache.daConfermare === undefined) {
          // senza la 030 la funzione non c'e': lo si dice, non e' un errore
          try { cache.daConfermare = await S.adminDaConfermare(); } catch (e) { cache.daConfermare = /admin_da_confermare|function|schema cache/i.test(e.message || '') ? 'assente' : null; }
          ctx.render();
        }
        if (aTab === 'squadre' && !cache.squadre) { cache.squadre = await S.adminSquadre(cerca, 100); ctx.render(); }
        // senza la 056 la funzione non c'e': lo si dice, non e' un errore
        if (aTab === 'shop' && cache.shop === undefined) {
          try { cache.shop = await S.adminShopOrdini(shopTutti); } catch (e) { cache.shop = /admin_shop_ordini|function|schema cache/i.test(e.message || '') ? 'assente' : { errore: e.message }; }
          ctx.render();
        }
        // I conteggi (018): una volta per apertura della console. Se la
        // migrazione non c'e' ancora tornano vuoti e la scheda funziona lo
        // stesso — si vede "nessuna vista", non un errore.
        if (aTab === 'sponsor' && !cache.conteggi) { cache.conteggi = await S.caricaConteggiSponsor(); ctx.render(); }
      } catch (e) { ctx.toast(e.message || 'Non è stato possibile leggere'); }
    };
    carica();
    const inp = root.querySelector('#adm-cerca');
    if (inp) {
      // Si cerca alla pressione di Invio, non a ogni lettera: ogni ricerca e'
      // una richiesta al database e scrivere "Alessandro" ne farebbe undici.
      inp.onkeydown = async (e) => {
        if (e.key !== 'Enter') return;
        cerca = inp.value; cache.persone = null; cache.squadre = null;
        try {
          if (aTab === 'squadre') cache.squadre = await S.adminSquadre(cerca, 100);
          else cache.persone = await S.adminPersone(cerca, 100);
        } catch (err) { ctx.toast(err.message); }
        ctx.render();
      };
    }
    // la ricerca del giocatore da escludere e' locale (il listone sta gia'
    // nell'app): si cerca alla pressione di Invio, come qui sopra
    const inpEs = root.querySelector('#adm-escludi');
    if (inpEs) inpEs.onkeydown = (e) => { if (e.key === 'Enter') { cercaEscluso = inpEs.value; ctx.render(); } };
    root.querySelector('main').addEventListener('change', (e) => {
      const f = e.target.closest('[data-ades-file]'); const g = e.target.closest('[data-ades-gioc]');
      const id = f?.dataset.adesFile || g?.dataset.adesGioc; if (!id) return;
      const memo = scelti.get(id) || {};
      if (f && f.files?.[0]) { metti(id, f.files[0]); return; }
      if (g) memo.pid = g.value;
      // «allenatore o staff» dal menu: la riga diventa quella dello staff, con la chiave proposta
      if (g && g.value === '__staff') { memo.staff = true; memo.pid = undefined; scelti.set(id, memo); ctx.render(); return; }
      scelti.set(id, memo);
    });
    // LO SCREENSHOT DAL COMPUTER (Alex, 16/12): si trascina sulla scheda o si
    // incolla (⌘V / Ctrl+V) dopo averla toccata; con una sola richiesta da
    // verificare va a quella. Si vede subito in piccolo, prima di confermare.
    function metti(id, file) {
      if (!file || !/^image\//.test(file.type || '')) { ctx.toast('Serve un\'immagine: lo screenshot del messaggio'); return; }
      const memo = scelti.get(id) || {};
      if (memo.url) URL.revokeObjectURL(memo.url);
      memo.file = file; memo.url = URL.createObjectURL(file);
      // il giocatore scelto nel menu resta quello, anche dopo il ridisegno
      const g = root.querySelector(`[data-ades-gioc="${id}"]`); if (g && g.value && g.value !== '__staff') memo.pid = g.value;
      scelti.set(id, memo); ultimaScheda = id; ctx.render();
    }
    const corpoMain = root.querySelector('main');
    corpoMain.addEventListener('dragover', (e) => { const z = e.target.closest('[data-ades-drop]'); if (!z) return; e.preventDefault(); z.classList.add('sopra'); });
    corpoMain.addEventListener('dragleave', (e) => { e.target.closest('[data-ades-drop]')?.classList.remove('sopra'); });
    corpoMain.addEventListener('drop', (e) => {
      const z = e.target.closest('[data-ades-drop]'); if (!z) return;
      e.preventDefault(); metti(z.dataset.adesDrop, e.dataTransfer?.files?.[0]);
    });
    corpoMain.addEventListener('focusin', (e) => { const sc = e.target.closest('[data-ades-scheda]'); if (sc) ultimaScheda = sc.dataset.adesScheda; });
    corpoMain.addEventListener('pointerdown', (e) => { const sc = e.target.closest('[data-ades-scheda]'); if (sc) ultimaScheda = sc.dataset.adesScheda; });
    incolla = (e) => {
      if (aTab !== 'consensi' || !root.isConnected) return;
      const file = [...(e.clipboardData?.files || [])].find((x) => /^image\//.test(x.type));
      if (!file) return;
      const schede = [...root.querySelectorAll('[data-ades-scheda]')].filter((x) => !x.hidden && x.querySelector('[data-ades-drop]'));
      const id = schede.some((x) => x.dataset.adesScheda === ultimaScheda) ? ultimaScheda : schede.length === 1 ? schede[0].dataset.adesScheda : '';
      if (!id) { ctx.toast('Tocca prima la richiesta a cui va lo screenshot, poi incollalo'); return; }
      e.preventDefault(); metti(id, file);
    };
    if (!incollaMontato) { document.addEventListener('paste', (e) => incolla?.(e)); incollaMontato = true; }
    // la ricerca filtra subito, senza ridisegnare (il cursore resta nel campo)
    const ca = root.querySelector('#ades-cerca');
    if (ca) {
      ca.oninput = () => {
        cercaAdes = ca.value; const q = cercaAdes.trim().toLowerCase();
        for (const el of root.querySelectorAll('[data-ades-scheda],[data-ades-riga]')) {
          const a = (cache.adesioni || []).find((x) => String(x.id) === (el.dataset.adesScheda || el.dataset.adesRiga));
          el.hidden = !!q && !!a && !testoAdes(a).includes(q);
        }
      };
    }
    root.querySelector('main').addEventListener('click', async (e) => {
      const t = e.target.closest('[data-atab]');
      // Attività si rilegge a ogni tocco: il giorno del lancio i numeri cambiano di minuto in minuto
      if (t) { aTab = t.dataset.atab; if (aTab === 'formazioni') cache.formazioni = undefined; if (aTab === 'attivita') cache.attivita = undefined; if (aTab === 'titan') cache.titan = undefined; if (aTab === 'consensi' && Array.isArray(cache.adesioni)) ricaricaConsensi().then(() => ctx.render()).catch(() => {}); ctx.render(); return; }
      const sf = e.target.closest('[data-shop-filtro]');
      if (sf) { shopTutti = sf.dataset.shopFiltro === 'tutti'; cache.shop = undefined; ctx.render(); return; }
      const ss = e.target.closest('[data-shop-stato]');
      if (ss) {
        const [id, stato] = ss.dataset.shopStato.split('|');
        if (stato === 'annullato' && !confirm(`Annullare l'ordine n. ${id}?`)) return;
        ss.disabled = true;
        try { await S.adminShopStato(Number(id), stato); cache.shop = await S.adminShopOrdini(shopTutti); ctx.render(); } catch (err) { ctx.toast(err.message || 'Non è stato possibile'); ss.disabled = false; }
        return;
      }
      const ff = e.target.closest('[data-form-filtro]');
      if (ff) { soloDaSistemare = ff.dataset.formFiltro === 'da'; ctx.render(); return; }
      const fc = e.target.closest('[data-form-conf]');
      if (fc) {
        const [lega, squadra, da] = fc.dataset.formConf.split('|');
        const s = (cache.formazioni?.squadre || []).find((x) => x.squadra_id === squadra); if (!s) return;
        const n = cache.formazioni.giornata;
        const cosa = da === 'ultima' ? `la stessa formazione della ${s.ultima}ª giornata` : 'la formazione che ha preparato';
        if (!confirm(`Consegnare a nome di ${s.squadra} ${cosa}, per la ${n}ª giornata? Vale come se l'avesse confermata lui.`)) return;
        fc.disabled = true;
        try {
          await S.adminConfermaFormazione(lega, squadra, n, da);
          ctx.toast(`Consegnata per ${s.squadra}`);
          cache.formazioni = await S.adminFormazioni(n); ctx.render();
          S.refresh();
        } catch (err) { ctx.toast(err.message || 'Non è stato possibile'); fc.disabled = false; }
        return;
      }
      const pfm = e.target.closest('[data-pf-mod]');
      if (pfm) {
        const [cl, posto] = pfm.dataset.pfMod.split('|');
        pfBozza = { ...(Array.isArray(cache.premiFs) ? cache.premiFs : []).find((x) => x.classifica === cl && String(x.posto) === posto) };
        ctx.render(); root.querySelector('#pf-premio')?.focus(); return;
      }
      if (e.target.closest('#pf-annulla')) { pfBozza = null; ctx.render(); return; }
      const pfd = e.target.closest('[data-pf-del]');
      if (pfd) {
        const [cl, posto] = pfd.dataset.pfDel.split('|');
        const nome = (CLASSIFICHE_FS.find(([k]) => k === cl) || [])[1] || cl;
        if (!confirm(`Togliere il premio del ${posto}º posto (${nome})? Sparisce dall'app.`)) return;
        try { await S.togliPremioFutsal(cl, Number(posto)); cache.premiFs = await S.futsalPremi(); ctx.toast('Tolto'); ctx.render(); }
        catch (err) { ctx.toast(err.message || 'Non è stato possibile'); }
        return;
      }
      if (e.target.closest('#pf-salva')) {
        const v = (id) => root.querySelector(id)?.value.trim() || '';
        const dati = { classifica: v('#pf-cl'), posto: Number(v('#pf-posto')), premio: v('#pf-premio'), offerto_da: v('#pf-da') };
        if (!CLASSIFICHE_FS.some(([k]) => k === dati.classifica)) { ctx.toast('Scegli la classifica'); return; }
        if (!Number.isInteger(dati.posto) || dati.posto < 1 || dati.posto > 10) { ctx.toast('Il posto va da 1 a 10'); return; }
        if (!dati.premio) { ctx.toast('Scrivi il premio'); return; }
        try { await S.salvaPremioFutsal(dati); pfBozza = null; cache.premiFs = await S.futsalPremi(); ctx.toast('Premio salvato'); ctx.render(); }
        catch (err) { ctx.toast(err.message || 'Non è stato possibile salvare'); }
        return;
      }
      const mod = e.target.closest('[data-sp-mod]');
      if (mod) { spBozza = { ...S.sponsorTutti().find((x) => x.id === mod.dataset.spMod) }; ctx.render(); return; }
      const del = e.target.closest('[data-sp-del]');
      if (del) {
        const chi = S.sponsorTutti().find((x) => x.id === del.dataset.spDel);
        if (!confirm(`Eliminare lo spazio di ${chi ? chi.nome : 'questo sponsor'}? Sparisce dall'app subito.`)) return;
        try { await S.eliminaSponsor(del.dataset.spDel); spBozza = null; ctx.toast('Eliminato'); ctx.render(); }
        catch (err) { ctx.toast(err.message || 'Non è stato possibile'); }
        return;
      }
      if (e.target.closest('#sp-annulla')) { spBozza = null; ctx.render(); return; }
      if (e.target.closest('#sp-salva')) {
        const v = (id) => root.querySelector(id)?.value.trim() || '';
        const dati = { id: spBozza?.id, nome: v('#sp-nome'), claim: v('#sp-claim'), logo: v('#sp-logo'),
          link: v('#sp-link'), dal: v('#sp-dal') || oggiISO(), al: v('#sp-al'), attivo: !!root.querySelector('#sp-attivo')?.checked,
          lega: v('#sp-lega'), livello: v('#sp-livello') === 'partner' ? 'partner' : 'principale', haLivello: !!spBozza?.haLivello, cornice: !!root.querySelector('#sp-cornice')?.checked, colore: v('#sp-colore'), scritta: v('#sp-scritta'), simbolo: v('#sp-simbolo'), simboloSx: v('#sp-simbolo-sx') };
        if (!dati.nome) { ctx.toast('Serve almeno il nome'); return; }
        if (dati.colore && !/^#[0-9a-f]{6}$/i.test(dati.colore)) { ctx.toast('Il colore va scritto come #111111'); return; }
        if (dati.al && dati.al < dati.dal) { ctx.toast('La fine viene prima dell\'inizio'); return; }
        try { await S.salvaSponsor(dati); spBozza = null; ctx.toast('Salvato'); ctx.render(); }
        catch (err) { ctx.toast(err.message || 'Non è stato possibile salvare'); }
        return;
      }
      const r = e.target.closest('[data-ruolo]');
      if (r) {
        const [ruolo, id, verso] = r.dataset.ruolo.split(':');
        const nome = (cache.persone || []).find((u) => u.id === id)?.nome || 'questa persona';
        const che = ruolo === 'is_admin' ? 'amministratore dell\'app' : 'Giudice Dati';
        if (!confirm(`${verso === 'on' ? 'Dare' : 'Togliere'} a ${nome} i poteri di ${che}?`)) return;
        r.disabled = true;
        try {
          await S.adminImpostaRuolo(id, ruolo, verso === 'on');
          cache.persone = await S.adminPersone(cerca, 100); cache.numeri = null;
          ctx.toast('Fatto'); ctx.render();
        } catch (err) { ctx.toast(err.message || 'Non è stato possibile'); r.disabled = false; }
        return;
      }
      // Sospendere e riattivare. La conferma dice cosa comporta, perche'
      // "sospendi" da solo non dice se l'account viene cancellato.
      const sp = e.target.closest('[data-sosp]');
      if (sp) {
        const [id, verso] = sp.dataset.sosp.split(':');
        const chi = (cache.persone || []).find((u) => u.id === id)?.nome
          || (cache.squadre || []).find((m) => m.user_id === id)?.fantallenatore || 'questa persona';
        const domanda = verso === 'on'
          ? `Sospendere ${chi}? Non potrà più schierare, contestare né entrare in altre leghe. Le squadre e i punti restano, e la sospensione si può togliere.`
          : `Riattivare ${chi}?`;
        if (!confirm(domanda)) return;
        sp.disabled = true;
        try {
          await S.adminSospendi(id, verso === 'on');
          if (cache.persone) cache.persone = await S.adminPersone(cerca, 100);
          if (cache.squadre) cache.squadre = await S.adminSquadre(cerca, 100);
          ctx.toast(verso === 'on' ? 'Sospeso' : 'Riattivato'); ctx.render();
        } catch (err) { ctx.toast(err.message || 'Non è stato possibile'); sp.disabled = false; }
        return;
      }
      // Rinominare: il nome nuovo si chiede col prompt del sistema e non con
      // un foglio, perche' e' un campo solo e va fatto in fretta — un nome
      // offensivo sta online mentre si cerca il bottone.
      const rn = e.target.closest('[data-rinomina]');
      if (rn) {
        const id = rn.dataset.rinomina;
        const sq = (cache.squadre || []).find((m) => m.member_id === id);
        const nome = prompt(`Nuovo nome per «${sq?.squadra || 'questa squadra'}»`, sq?.squadra || '');
        if (nome === null || !nome.trim()) return;
        rn.disabled = true;
        try {
          await S.adminRinomina(id, nome.trim());
          cache.squadre = await S.adminSquadre(cerca, 100);
          ctx.toast('Rinominata'); ctx.render();
        } catch (err) { ctx.toast(err.message || 'Non è stato possibile'); rn.disabled = false; }
        return;
      }
      const br = e.target.closest('[data-brevi]');
      if (br) {
        const acceso = br.dataset.brevi === 'on';
        if (!confirm(acceso
          ? 'Accendere i nomi brevi? Tutti i giocatori compariranno con le iniziali, per tutti gli utenti. Si spegne da qui quando vuoi.'
          : 'Spegnere i nomi brevi? Tornano i nomi dei giocatori.')) return;
        br.disabled = true;
        try { await S.impostaNomiBrevi(acceso); ctx.toast(acceso ? 'Nomi brevi accesi' : 'Nomi brevi spenti'); ctx.render(); }
        catch (err) { ctx.toast(err.message || 'Non è stato possibile'); br.disabled = false; }
        return;
      }
      const es = e.target.closest('[data-escludi]');
      if (es) {
        const p = S.playersById.get(es.dataset.escludi);
        if (!p || !confirm(`Escludere ${S.nomeVero(p).firstName} ${S.nomeVero(p).lastName}? Nell'app comparirà come «Giocatore», con ruolo e squadra.`)) return;
        es.disabled = true;
        try { await S.escludiGiocatore(p.id); cercaEscluso = ''; ctx.toast('Escluso'); ctx.render(); }
        catch (err) { ctx.toast(/giocatori_esclusi|relation|schema cache/i.test(err.message || '') ? 'Prima va eseguita la 041 nell\'SQL Editor' : (err.message || 'Non è stato possibile')); es.disabled = false; }
        return;
      }
      const ri = e.target.closest('[data-riammetti]');
      if (ri) {
        ri.disabled = true;
        try { await S.riammettiGiocatore(ri.dataset.riammetti); ctx.toast('Nome rimesso'); ctx.render(); }
        catch (err) { ctx.toast(err.message || 'Non è stato possibile'); ri.disabled = false; }
        return;
      }
      const tg = e.target.closest('[data-ades-giocatore]');
      if (tg) { const memo = scelti.get(tg.dataset.adesGiocatore) || {}; memo.staff = false; memo.pid = undefined; scelti.set(tg.dataset.adesGiocatore, memo); ctx.render(); return; }
      const av = e.target.closest('[data-ades-ver]');
      if (av) {
        const [id, come] = av.dataset.adesVer.split('|');
        const a = (cache.adesioni || []).find((x) => String(x.id) === id); if (!a) return;
        const memo = scelti.get(id) || {};
        const pid = (root.querySelector(`[data-ades-gioc="${id}"]`)?.value || memo.pid || '').trim();
        const ex = exDi(a);
        const staff = ruoloStaff(a) || (ex ? EX : '') || (memo.staff ? 'Staff' : '');
        const p = !staff && pid && chiE(pid);
        if (ex ? !chiaveExOk(pid) : staff ? !chiaveStaffOk(pid) : !p) { ctx.toast(ex ? 'La chiave è leggenda_cognome, minuscole senza spazi' : staff ? 'La chiave dello staff è staff_società_cognome, minuscole senza spazi' : 'Scegli prima quale giocatore è'); return; }
        const file = root.querySelector(`[data-ades-file="${id}"]`)?.files?.[0] || memo.file;
        if (!file) { ctx.toast('Allega lo screenshot del messaggio: è la prova della verifica'); return; }
        if (file.size > 20 * 1024 * 1024) { ctx.toast('Lo screenshot supera 20 MB'); return; }
        const via = come === 'societa' ? 'dalla società' : 'via Instagram';
        const domanda = ex ? `Confermi che ${a.nome} è ex giocatore${a.squadra ? ` (${a.squadra})` : ''}, verificato ${via}? La chiave del personaggio sarà ${pid}.`
          : staff ? `Confermi che ${a.nome} è ${ruoloStaff(a) ? staff.toLowerCase() : 'dello staff'} (${a.squadra}), verificato ${via}? La chiave del personaggio sarà ${pid}.`
          : `Confermi che ${a.nome} è ${p.nome} ${p.cognome} (${p.squadra}), verificato ${via}? ${a.scelta === 'aderisco' ? (/^f\d+$/.test(p.id) ? `La chiave del personaggio sarà ${p.id}.` : 'Avrà il bollino «Ha aderito».') : 'Nell\'app comparirà come «Giocatore».'}`;
        if (!confirm(domanda)) return;
        av.disabled = true;
        try {
          await S.verificaAdesione(a, come, staff ? pid : p.id, file);
          scelti.delete(id);
          // un «non voglio comparire» verificato chiude i «ci sto» di prima dello stesso giocatore
          if (a.scelta === 'escludimi') {
            for (const x of cache.adesioni || []) {
              if (x.id !== a.id && x.player_id === p.id && x.scelta === 'aderisco' && x.stato === 'verificato' && !x.ritirato_at) await S.ritiraAdesione(x);
            }
          }
          await ricaricaConsensi(); ctx.toast('Verificato'); ctx.render();
        }
        catch (err) { ctx.toast(/stato|verificato|column/i.test(err.message || '') ? 'Prima va eseguita la 044 nell\'SQL Editor' : (err.message || 'Non è stato possibile')); av.disabled = false; }
        return;
      }
      const rt = e.target.closest('[data-ades-rit]');
      if (rt) {
        const a = (cache.adesioni || []).find((x) => String(x.id) === rt.dataset.adesRit); if (!a) return;
        if (!confirm(`${a.nome} ritira il consenso? Resta nel registro con la data di oggi${a.scelta === 'aderisco' ? ', perde il bollino e nell\'app comparirà come «Giocatore»' : ''}.`)) return;
        rt.disabled = true;
        try { await S.ritiraAdesione(a); await ricaricaConsensi(); ctx.toast('Ritiro registrato'); ctx.render(); }
        catch (err) { ctx.toast(err.message || 'Non è stato possibile'); rt.disabled = false; }
        return;
      }
      const cv = e.target.closest('[data-ades-csv]');
      if (cv) { scaricaCsv(cv.dataset.adesCsv); return; }
      const ar = e.target.closest('[data-ades-resp]');
      if (ar) {
        if (!confirm('Segnare questa richiesta come «non è lui»? Non conta e resta solo nello storico.')) return;
        ar.disabled = true;
        try { await S.respingiAdesione(+ar.dataset.adesResp); await ricaricaConsensi(); ctx.render(); }
        catch (err) { ctx.toast(err.message || 'Non è stato possibile'); ar.disabled = false; }
        return;
      }
      const pr = e.target.closest('[data-prudente]');
      if (pr) {
        const acceso = pr.dataset.prudente === 'on';
        if (!confirm(acceso
          ? 'Accendere la modalità prudente? L\'import dal sito FSGC si ferma (i dati li inserisce il Giudice), gli highlights si aprono solo su YouTube e lo sponsor sparisce. Si spegne da qui quando vuoi.'
          : 'Spegnere la modalità prudente? L\'import dal sito FSGC riparte al prossimo giro, tornano gli highlights nell\'app e lo sponsor.')) return;
        pr.disabled = true;
        try { await S.impostaPrudente(acceso); ctx.toast(acceso ? 'Modalità prudente accesa' : 'Modalità prudente spenta'); ctx.render(); }
        catch (err) {
          ctx.toast(/app_interruttori|relation|schema cache/i.test(err.message || '') ? 'Prima va eseguita la 032 nell\'SQL Editor' : (err.message || 'Non è stato possibile'));
          pr.disabled = false;
        }
        return;
      }
      // Alex, 12/10: «quando verranno risolti eliminali da questa dashboard» (031)
      const rv = e.target.closest('[data-risolto]');
      if (rv) {
        if (!confirm('Togliere questo errore dalla lista? Se si ripresenta, ricompare da solo.')) return;
        rv.disabled = true;
        try {
          await S.adminRisolviErrore(rv.dataset.risolto);
          cache.errori = await S.caricaErrori(7); ctx.toast('Tolto dalla lista'); ctx.render();
        } catch (err) {
          ctx.toast(/admin_risolvi_errore|function|schema cache/i.test(err.message || '') ? 'Prima va eseguita la 031 nell\'SQL Editor' : (err.message || 'Non è stato possibile'));
          rv.disabled = false;
        }
        return;
      }
      const cf = e.target.closest('[data-conferma]');
      if (cf) {
        const mail = cf.dataset.mail;
        if (!confirm(`Confermare l'account di ${mail}? Potrà entrare subito con la sua password, e gli arriva una mail che glielo dice.`)) return;
        cf.disabled = true;
        try {
          const r = await S.adminConfermaEmail(cf.dataset.conferma);
          ctx.toast(r?.gia ? 'Era già confermato' : r?.avvisato ? 'Confermato: gli è partita la mail' : 'Confermato (la mail non è partita: scrivigli tu che può entrare)');
          cache.daConfermare = undefined; cache.persone = null; ctx.render();
        } catch (err) { ctx.toast(err.message || 'Non è stato possibile'); cf.disabled = false; }
        return;
      }
      const rs = e.target.closest('[data-reset]');
      if (rs) {
        const mail = rs.dataset.reset;
        if (!confirm(`Mandare a ${mail} il link per reimpostare la password?`)) return;
        rs.disabled = true;
        try { await S.mandaResetPassword(mail); ctx.toast('Link mandato'); }
        catch (err) { ctx.toast(err.message || 'Non è stato possibile mandarlo'); }
        rs.disabled = false;
      }
    });
  },
};
