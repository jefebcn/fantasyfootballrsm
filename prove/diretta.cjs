/**
 * LA DIRETTA DEL CAMPIONATO (083, Alex 01/12: «risultati live solo per le
 * partite del campionato», con i fantapunti provvisori).
 *
 * Le tre partite vere delle 21:15 del 01/12, come le ha lette dalla FSGC il
 * turno dei gol (Faetano-Folgore 0-2, Murata-Fiorentino 1-0 al 43',
 * San Giovanni-Juvenes 0-0), messe in partite_live nel finto database. Qui:
 * Home con lo scontro «se finisse adesso» e le partite in corso, la pagina
 * dello scontro col bollino LIVE e i voti col bordo rosso, il calendario col
 * punteggio in diretta; e quando arriva il referto ufficiale la diretta sparisce.
 *
 * L'orologio e' fermo alle 22:00 di quella sera, e le partite della 11ª
 * tornano «da giocare» qualunque cosa dica il calendario di oggi: la prova
 * non dipende dal giorno in cui gira.
 *
 * FOTO=cartella salva anche gli screenshot (a 2x).
 */
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:4173';
const FOTO = process.env.FOTO || '';
const ok = [], ko = []; const et = (c, t) => (c ? ok : ko).push(t);

const ADESSO = '2026-12-01T21:00:00Z';
const RIGHE = [
  { giornata: 11, casa: 'faetano', ospite: 'folgore', gc: 0, go: 2, stato: 'live', aggiornato_at: '2026-12-01T20:59:30Z',
    referto: { titolari: [['faetano_1', 'faetano_25', 'faetano_16', 'faetano_17', 'faetano_24', 'faetano_20', 'faetano_6', 'faetano_26', 'faetano_8', 'faetano_14', 'faetano_18'],
      ['folgore_1', 'folgore_19', 'folgore_17', 'folgore_23', 'folgore_12', 'folgore_27', 'folgore_11', 'folgore_18', 'folgore_4', 'folgore_22', 'folgore_9']],
    eventi: [['folgore_12', 18, 'assist'], ['folgore_18', 18, 'goal'], ['folgore_12', 17, 'assist'], ['folgore_22', 17, 'goal']], cambi: [] } },
  { giornata: 11, casa: 'murata', ospite: 'fiorentino', gc: 1, go: 0, stato: 'live', aggiornato_at: '2026-12-01T20:59:30Z',
    referto: { titolari: [['murata_2', 'murata_10', 'murata_16', 'murata_26', 'murata_18', 'murata_6', 'murata_14', 'murata_11', 'murata_9', 'murata_20', 'murata_21'],
      ['fiorentino_1', 'fiorentino_3', 'fiorentino_15', 'fiorentino_23', 'fiorentino_13', 'fiorentino_6', 'fiorentino_9', 'fiorentino_7', 'fiorentino_10', 'fiorentino_11', 'fiorentino_8']],
    eventi: [['murata_26', 43, 'assist'], ['murata_21', 43, 'goal']], cambi: [] } },
  { giornata: 11, casa: 'sangiovanni', ospite: 'juvenes', gc: 0, go: 0, stato: 'live', aggiornato_at: '2026-12-01T20:59:30Z',
    referto: { titolari: [['sangiovanni_2', 'sangiovanni_7', 'sangiovanni_5', 'sangiovanni_22', 'sangiovanni_19', 'sangiovanni_12', 'sangiovanni_26', 'sangiovanni_25', 'sangiovanni_21', 'sangiovanni_16', 'sangiovanni_13'],
      ['juvenes_2', 'juvenes_6', 'juvenes_19', 'juvenes_21', 'juvenes_20', 'juvenes_23', 'juvenes_7', 'juvenes_10', 'juvenes_9', 'juvenes_11', 'juvenes_8']],
    eventi: [], cambi: [] } },
];

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }).catch(() => chromium.launch());
  const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: FOTO ? 2 : 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await ctx.addInitScript(() => {
    window.__SUPABASE_JS__ = '/tests/mock-supabase.js';
    localStorage.setItem('fcs:auth', 'supabase');
    localStorage.setItem('fcs:prefs', JSON.stringify({ onboarded: true, guidaVista: true, theme: 'light' }));
    localStorage.setItem('fcs:supabase', JSON.stringify({ url: 'https://mock.supabase.co', key: 'mock-key-mock-key-mock' }));
  });
  const p = await ctx.newPage(); p.on('dialog', (d) => d.accept());
  await p.clock.setFixedTime(new Date(ADESSO));
  const errori = []; p.on('pageerror', (e) => errori.push(e.message));
  const w = (ms = 450) => p.waitForTimeout(ms);
  const testo = () => p.evaluate(() => document.querySelector('main')?.innerText || '');
  const foto = async (nome) => { if (FOTO) { fs.mkdirSync(FOTO, { recursive: true }); await p.screenshot({ path: `${FOTO}/${nome}.png`, fullPage: false }); } };

  await p.goto(`${BASE}/#/`, { waitUntil: 'load' }); await w(1200);
  await p.click('[data-tab="up"]'); await p.fill('#email', 'diretta@e.it'); await p.fill('#name', 'Alex'); await p.fill('#password', 'password123'); await p.click('#primary'); await w(1000);
  await p.click('[data-form="create"]'); await p.fill('#lname', 'Lega del Titano'); await p.fill('#team', 'Hasta El Roxy'); await p.click('#go-create'); await w(1500);

  // la lega dal 1° settembre, io e Bruno, le formazioni dell'11ª coi titolari veri di stasera
  await p.evaluate(async (righe) => {
    const S = await import('/src/state.js');
    const s = JSON.parse(localStorage.getItem('fcs:mock'));
    const me = s.tables.league_members.find((m) => m.user_id === s.userId);
    const lega = me.league_id; const mio = me.id;
    s.tables.leagues.find((l) => l.id === lega).created_at = '2026-09-01T10:00:00Z';
    s.tables.profiles.push({ id: 'u_bruno', display_name: 'Bruno', created_at: '2026-09-01T10:00:00Z' });
    s.tables.league_members.push({ id: 'm_bruno', league_id: lega, user_id: 'u_bruno', role: 'fantallenatore', team_name: 'Bruno United', owner_name: 'Bruno', credits: 0, created_at: '2026-09-01T10:00:00Z' });
    const titolari = (casa) => righe.find((r) => r.casa === casa || r.ospite === casa).referto.titolari.flat().filter((id) => id.startsWith(`${casa}_`));
    const ruolo = (id) => S.playersById.get(id)?.role;
    const undici = (pool, capitano) => {
      const of = (r) => pool.filter((id) => ruolo(id) === r);
      const starters = [...of('P').slice(0, 1), ...of('D').slice(0, 4), ...of('C').slice(0, 4), ...of('A').slice(0, 2)];
      return { formation: '4-4-2', starters, bench: pool.filter((id) => ruolo(id) && !starters.includes(id)).slice(0, 4),
        captainId: starters.includes(capitano) ? capitano : starters[10], viceCaptainId: starters[5] };
    };
    // io: Murata (il gol del 43' e l'assist) e Folgore; Bruno: Fiorentino, Faetano e San Giovanni
    const mioPool = ['murata_21', 'murata_26', ...titolari('murata'), ...titolari('folgore')].filter((x, i, a) => a.indexOf(x) === i && ruolo(x));
    const suoPool = [...titolari('fiorentino'), ...titolari('faetano'), ...titolari('sangiovanni')].filter((x) => ruolo(x));
    const l1 = undici(mioPool, 'murata_21'), l2 = undici(suoPool, null);
    const ora = '2026-12-01T19:00:00Z';
    for (const [m, l] of [[mio, l1], ['m_bruno', l2]]) {
      [...l.starters, ...l.bench].forEach((pid, i) => (s.tables.rosters ||= []).push({ id: `r_${m}_${i}`, league_id: lega, member_id: m, player_id: pid, price_paid: 1, acquired_at: ora, released_at: null }));
      (s.tables.lineups ||= []).push({ league_id: lega, member_id: m, matchday: 11, lineup: l, submitted_at: ora });
    }
    s.tables.partite_live = righe;
    // la prova e' «alle 22:00 del 01/12», prima del referto: se nel frattempo
    // l'import ha portato i referti veri dell'11ª, qui non ci sono ancora (e
    // chi prova non e' il Giudice, cosi' l'app non li ricarica da sola)
    const md11 = (r) => /^md11_/.test(r.match_id || '');
    s.tables.match_events = (s.tables.match_events || []).filter((r) => !md11(r));
    s.tables.match_appearances = (s.tables.match_appearances || []).filter((r) => !md11(r));
    s.tables.profiles.filter((x) => x.id === s.userId).forEach((x) => { x.is_judge = false; });
    localStorage.setItem('fcs:mock', JSON.stringify(s));
    localStorage.setItem('fcs:prova-capitano', l1.captainId);
  }, RIGHE);
  await p.reload({ waitUntil: 'load' }); await w(1800);
  // l'11ª «da giocare» com'era alle 22:00 del 01/12, qualunque cosa dica oggi il calendario
  const dopo = async () => p.evaluate(async () => {
    const S = await import('/src/state.js');
    for (const m of S.base.matches.filter((x) => x.matchday === 11)) Object.assign(m, { realStatus: 'scheduled', status: 'scheduled', realHomeGoals: null, realAwayGoals: null, homeGoals: null, awayGoals: null });
    await S.refresh();
  });
  await dopo(); await w(800);

  // ---- Home
  const stato = await p.evaluate(async () => { const S = await import('/src/state.js'); return { inGioco: S.giornataInGioco(), vivi: S.inDiretta(11), st: S.matchdayStatus(11) }; });
  et(stato.inGioco === 11 && stato.vivi === 3 && stato.st === 'live', `si gioca l'11ª, tre partite in diretta (${JSON.stringify(stato)})`);
  await p.evaluate(() => { location.hash = '#/'; }); await w(900);
  const home = await testo();
  et(/Si gioca adesso/i.test(home), 'in Home la scheda «Si gioca adesso»');
  et(/Murata — Fiorentino[\s\S]*43' [^\n]*[\s\S]*1 – 0/.test(home) || /Murata — Fiorentino[\s\S]*1 – 0/.test(home), 'con Murata-Fiorentino 1-0');
  et(/17' [^,\n]+, 18' /.test(home), 'e i marcatori col minuto (Folgore: 17\' e 18\')');
  et(/ancora nessun gol/.test(home), 'chi e\' sullo 0-0 dice «ancora nessun gol»');
  et(!!(await p.$('.mcard .score.live')), 'lo scontro di lega mostra il risultato «se finisse adesso» col puntino rosso');
  et(!!(await p.$('.mcard a[href^="#/live/"].a-btn')) && /Segui la diretta/i.test(home), 'e il tasto «Segui la diretta»');
  et(/Fantapunti provvisori/.test(home), 'con la nota: provvisori, contano quelli del referto');
  et(!/Giornata precedente\s*11ª/i.test(home), 'e la giornata in diretta non e\' anche «Giornata precedente»');
  await p.evaluate(() => document.querySelector('.mcard')?.scrollIntoView({ block: 'start' })); await p.evaluate(() => window.scrollBy(0, -60)); await w(300);
  await foto('1-home');

  // ---- lo scontro
  const fx = await p.evaluate(() => document.querySelector('.mcard a[href^="#/live/"]')?.getAttribute('href'));
  await p.evaluate((h) => { location.hash = h; }, fx); await w(1200);
  const sc = await testo();
  et(/Live/i.test(await p.evaluate(() => document.querySelector('.l-sub')?.innerText || '')) && !!(await p.$('.l-sub .live-dot')), 'nella testata dello scontro il bollino Live');
  const pillole = await p.evaluate(() => ({ live: document.querySelectorAll('.field .pill.live').length, tutte: document.querySelectorAll('.field .pill').length }));
  et(pillole.live >= 20, `sul campo i voti in diretta hanno il bordo rosso (${pillole.live} su ${pillole.tutte})`);
  const cap = await p.evaluate(async () => {
    const S = await import('/src/state.js'); const id = localStorage.getItem('fcs:prova-capitano');
    const r = S.ratingsOf(11).get(id); return r && { live: r.live, gol: r.breakdown.some((l) => /^Gol/.test(l.label)), fv: r.fantaVote };
  });
  et(cap?.live && cap.gol, `il gol del 43' vale gia' (${JSON.stringify(cap)})`);
  et(/Provvisorio · se finisse adesso/.test(sc), 'il totale dice «Provvisorio · se finisse adesso»');
  const gol = await p.evaluate(() => document.querySelectorAll('.field .ind .ev, .field .ind i:not(.segno)').length);
  et(gol >= 1, `accanto al marcatore l'icona del gol (${gol})`);
  await foto('2-scontro');
  await p.click('[data-tab="campionato"]'); await w(500);
  const camp = await testo();
  et(/Faetano — Folgore[\s\S]*0 – 2[\s\S]*LIVE/.test(camp), 'nella scheda del campionato il punteggio in diretta');
  await foto('3-campionato');
  await p.click('[data-tab="campo"]'); await w(300);

  // ---- calendario
  await p.evaluate(() => { location.hash = '#/calendario/11'; }); await w(1000);
  et((await p.$$('.daygroup .sc.live')).length === 3, 'nel calendario le tre partite in diretta');
  await p.evaluate(() => document.querySelector('.daygroup')?.scrollIntoView({ block: 'center' })); await w(300);
  await foto('4-calendario');

  // ---- la riga finita: «FINALE» finche' il referto non c'e'
  await p.evaluate(async () => {
    const s = JSON.parse(localStorage.getItem('fcs:mock'));
    s.tables.partite_live.find((r) => r.casa === 'murata').stato = 'finished';
    localStorage.setItem('fcs:mock', JSON.stringify(s));
  });
  await p.reload({ waitUntil: 'load' }); await w(1500); await dopo(); await w(600);
  await p.evaluate(() => { location.hash = '#/calendario/11'; }); await w(800);
  et(/FINALE/.test(await testo()), 'a fischio finale, senza referto: «FINALE»');

  // ---- arriva il referto ufficiale: la diretta non si guarda piu'
  const via = await p.evaluate(async () => {
    const S = await import('/src/state.js');
    const m = S.matchesOf(11).find((x) => x.homeClubId === 'murata');
    const s = JSON.parse(localStorage.getItem('fcs:mock'));
    (s.tables.match_events ||= []).push({ id: 'ev_vero', match_id: m.id, player_id: 'murata_21', club_id: 'murata', minute: 43, type: 'goal', created_by: s.userId });
    localStorage.setItem('fcs:mock', JSON.stringify(s));
    return m.id;
  });
  await p.reload({ waitUntil: 'load' }); await w(1500); await dopo(); await w(600);
  const dopoRef = await p.evaluate(async (id) => { const S = await import('/src/state.js'); return { live: !!S.liveDi(S.match(id)), vivi: S.inDiretta(11), ev: S.eventiDi(id).map((e) => e.id) }; }, via);
  et(!dopoRef.live && dopoRef.vivi === 2 && dopoRef.ev.join() === 'ev_vero', `col referto in lega quella partita esce dalla diretta (${JSON.stringify(dopoRef)})`);

  et(!errori.length, `nessun errore in pagina${errori.length ? ': ' + errori.join(' | ') : ''}`);
  await b.close();
  ok.forEach((t) => console.log('  ok ', t)); ko.forEach((t) => console.log('  KO ', t));
  console.log(ko.length ? `${ko.length} problemi` : 'nessun problema');
  process.exit(ko.length ? 1 : 0);
})();
