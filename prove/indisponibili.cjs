/**
 * Gli indisponibili (091). Alex, 04/12: nella formazione consigliata erano
 * finiti due infortunati, e gli infortuni non li pubblica nessuno.
 * - Il Giudice Dati segna un infortunato dal pannello, anche per più giornate:
 *   il bollino si vede nella scheda del giocatore.
 * - Il calciatore col personaggio verificato si segna fuori da #/fuori col
 *   suo codice, anche senza account; un codice sbagliato non segna nessuno.
 * - «Ci sono di nuovo» toglie le sue segnalazioni.
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:4173';
const ok = [], ko = []; const et = (c, t) => (c ? ok : ko).push(t);

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }).catch(() => chromium.launch());
  const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await ctx.addInitScript(() => {
    window.__SUPABASE_JS__ = '/tests/mock-supabase.js';
    localStorage.setItem('fcs:auth', 'supabase');
    localStorage.setItem('fcs:prefs', JSON.stringify({ onboarded: true, guidaVista: true, theme: 'system' }));
    localStorage.setItem('fcs:supabase', JSON.stringify({ url: 'https://mock.supabase.co', key: 'mock-key-mock-key-mock' }));
  });
  const p = await ctx.newPage();
  const risposte = ['2', 'distorsione alla caviglia'];
  p.on('dialog', (d) => d.accept(d.type() === 'prompt' ? risposte.shift() : undefined));
  const errori = []; p.on('pageerror', (e) => errori.push(e.message));
  const w = (ms = 450) => p.waitForTimeout(ms);
  const toast = (re) => p.waitForFunction((s) => new RegExp(s).test(document.getElementById('toast')?.textContent || ''), re.source, { timeout: 8000 }).catch(() => {});

  await p.goto(`${BASE}/#/`, { waitUntil: 'load' }); await w(1300);
  await p.click('[data-tab="up"]'); await w(250);
  await p.fill('#email', 'g@e.it'); await p.fill('#name', 'Giudice'); await p.fill('#password', 'password123'); await p.click('#primary'); await w(1000);
  await p.click('[data-form="create"]'); await w(250);
  await p.fill('#lname', 'Torneo'); await p.fill('#team', 'Ducks'); await p.click('#go-create'); await w(1400);

  // il Giudice; e un calciatore col personaggio verificato, codice FT-AB12
  const g = await p.evaluate(async () => {
    const S = await import('/src/state.js');
    const n = S.giornataDaSchierare();
    const pl = S.base.players.filter((x) => !x.doppioneDi);
    const s = JSON.parse(localStorage.getItem('fcs:mock'));
    Object.assign(s.tables.profiles.find((x) => x.id === s.userId), { is_judge: true });
    (s.tables.adesioni_giocatori ||= []).push({ id: 'ad_pg', codice: 'FT-AB12', nota: 'Personaggio · maglia 9', stato: 'verificato', player_id: pl[1].id, scelta: 'aderisco' });
    localStorage.setItem('fcs:mock', JSON.stringify(s));
    return { n, rotto: pl[0].id, cognome: pl[0].lastName, calciatore: pl[1].id };
  });
  await p.reload({ waitUntil: 'load' }); await w(1800);

  // 1. il Giudice segna un infortunato per due giornate
  await p.evaluate(() => { location.hash = '#/admin'; }); await w(1000);
  const card = await p.evaluate(() => document.querySelector('main')?.innerText || '');
  et(new RegExp(`Infortunati e fuori per la ${g.n}`).test(card), 'il pannello ha gli infortunati della prossima giornata');
  await p.fill('#ind-cerca', g.cognome); await p.press('#ind-cerca', 'Enter'); await w(500);
  await p.click(`[data-ind-add="${g.rotto}"]`); await toast(/infortunato/);
  const due = await p.evaluate(async ({ id, n }) => { const S = await import('/src/state.js'); return [S.fuori(id, n), S.fuori(id, n + 1), S.fuori(id, n + 2)]; }, { id: g.rotto, n: g.n });
  et(due[0]?.tipo === 'inf' && due[1] && !due[2], `infortunato la ${g.n}ª e la ${g.n + 1}ª, non la ${g.n + 2}ª (${JSON.stringify(due.map((x) => x?.tipo || null))})`);
  await p.evaluate((id) => { location.hash = `#/giocatore/${id}`; }, g.rotto); await w(900);
  const scheda = await p.evaluate(() => document.querySelector('main')?.innerText || '');
  et(/INFORTUNATO/.test(scheda) && /caviglia/.test(scheda), 'nella scheda del giocatore c\'e\' il bollino con la nota');

  // 2. il calciatore si segna fuori da #/fuori
  await p.evaluate(() => { location.hash = '#/fuori'; }); await w(900);
  await p.fill('#fu-codice', 'FT-ZZ99'); await p.click('#fu [data-quante="1"]'); await toast(/non trovato/);
  const nessuno = await p.evaluate(async (id) => { const S = await import('/src/state.js'); return S.fuori(id); }, g.calciatore);
  et(nessuno === null, 'un codice sbagliato non segna nessuno');
  await p.fill('#fu-codice', 'ab12'); await p.click('#fu [data-quante="1"]'); await w(900);
  const fatto = await p.evaluate(() => document.querySelector('main')?.innerText || '');
  const suo = await p.evaluate(async (id) => { const S = await import('/src/state.js'); return S.fuori(id); }, g.calciatore);
  et(/Fatto/.test(fatto) && suo?.tipo === 'inf', `col suo codice si segna infortunato (${JSON.stringify(suo)})`);

  // 3. «ci sono di nuovo»
  await p.click('#fu-ancora'); await w(500);
  const ricordato = await p.inputValue('#fu-codice');
  et(ricordato === 'AB12', `il codice resta per la volta dopo (${ricordato})`);
  await p.click('#fu [data-quante="0"]'); await w(900);
  const tornato = await p.evaluate(async (id) => { const S = await import('/src/state.js'); return S.fuori(id); }, g.calciatore);
  et(tornato === null, '«ci sono di nuovo» toglie la sua segnalazione');
  const resta = await p.evaluate(async (id) => { const S = await import('/src/state.js'); return !!S.fuori(id); }, g.rotto);
  et(resta, 'e non tocca quelle scritte dal Giudice');

  et(errori.length === 0, `nessun errore JS${errori.length ? ' — ' + errori[0] : ''}`);
  await b.close();
  for (const t of ok) console.log('  ok  ' + t);
  for (const t of ko) console.log('  KO  ' + t);
  console.log(ko.length ? `${ko.length} problemi` : 'nessun problema');
  process.exit(ko.length ? 1 : 0);
})();
