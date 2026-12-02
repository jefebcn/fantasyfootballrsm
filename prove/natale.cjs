// Le 4 sfide di Natale: Scarta i Regali (#/futsal/natale, migrazione 085).
//
// Chi si iscrive e non ha una lega vede il riquadro di Natale nelle leghe; lo
// vede anche nella home del futsal. Nella pagina scarta i 3 pacchi, tiene una
// carta per pacco, ricaricando le carte restano le stesse e la scelta non si
// cambia. A pacchi chiusi la classifica mostra anche gli altri. Schermata a
// 375 di larghezza senza sbordare.
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:4173';
const OUT = process.env.USCITA || '/tmp';
const sql = fs.readFileSync(`${__dirname}/../supabase/migrations/085-natale.sql`, 'utf8');
const gruppo = (r) => sql.match(new RegExp(`select 1, '${r}', unnest\\(array\\[([^\\]]+)\\]`))[1].match(/'([^']+)'/g).map((x) => x.slice(1, -1));
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }).catch(() => chromium.launch());
  const ko = [];
  const vero = (c, m) => { if (!c) ko.push(m); };
  const ctx = await b.newContext({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await ctx.addInitScript(() => {
    window.__SUPABASE_JS__ = '/tests/mock-supabase.js';
    localStorage.setItem('fcs:auth', 'supabase');
    if (!localStorage.getItem('fcs:prefs')) localStorage.setItem('fcs:prefs', JSON.stringify({ onboarded: true, guidaVista: true, theme: 'system' }));
    localStorage.setItem('fcs:supabase', JSON.stringify({ url: 'https://mock.supabase.co', key: 'mock-key-mock-key-mock' }));
    // il riquadro si vede dal 3/12 alle 12 al 24 dicembre: la prova si mette al 3/12 alle 13
    const Vero = Date; const salto = Date.parse('2026-12-03T12:00:00Z') - Vero.now();
    // eslint-disable-next-line no-global-assign
    Date = class extends Vero { constructor(...a) { super(...(a.length ? a : [Vero.now() + salto])); } static now() { return Vero.now() + salto; } };
  });
  const p = await ctx.newPage(); p.on('dialog', (d) => d.accept());
  const err = []; p.on('pageerror', (e) => err.push(e.message));
  const w = (ms = 500) => p.waitForTimeout(ms);
  const db = () => p.evaluate(() => JSON.parse(localStorage.getItem('fcs:mock')).tables);
  // il finto database vive in localStorage: si scrive e si ricarica
  const scrivi = (fn, arg) => p.evaluate(({ fn, arg }) => {
    const s = JSON.parse(localStorage.getItem('fcs:mock'));
    new Function('s', 'arg', fn)(s, arg);
    localStorage.setItem('fcs:mock', JSON.stringify(s));
  }, { fn, arg });

  await p.goto(`${BASE}/#/`, { waitUntil: 'load' }); await w(1200);
  await p.click('[data-tab="up"]'); await w(250);
  await p.fill('#email', 'natale@e.it'); await p.fill('#name', 'Alex'); await p.fill('#password', 'password123'); await p.click('#primary'); await w(1400);
  vero(gruppo('P').length === 14 && gruppo('D').length === 18 && gruppo('A').length === 18, 'il gruppo della migrazione: 14 porte, 18 difensori, 18 attaccanti');
  await scrivi(`s.tables.natale_sfide = [{ sfida: 1, nome: 'Scarta i Regali', apre_at: '2026-12-03T11:00:00Z', chiude_at: '2026-12-07T19:05:00Z' }];
    s.tables.natale_gruppo = []; s.tables.natale_pacchi = [];
    for (const [r, l] of Object.entries(arg)) for (const c of l) s.tables.natale_gruppo.push({ sfida: 1, reparto: r, carta: c });`, { P: gruppo('P'), D: gruppo('D'), A: gruppo('A') });
  await p.evaluate(() => { location.hash = '#/leghe'; }); await p.reload({ waitUntil: 'load' }); await w(1500);

  // 1. senza lega il riquadro c'è, e porta alla pagina col tema del futsal
  vero(!!(await p.$('a.nt-banda[href="#/futsal/natale"]')), `nelle leghe (senza lega) manca il riquadro di Natale (${await p.evaluate(() => location.hash)})`);
  await p.$eval('a.nt-banda', (x) => x.scrollIntoView({ block: 'center' })).catch(() => {}); await p.screenshot({ path: `${OUT}/natale-riquadro-calcio.png` });
  await p.evaluate(() => { location.hash = '#/futsal/natale'; }); await w(1600);
  vero((await p.evaluate(() => location.hash)) === '#/futsal/natale', `la pagina porta a ${await p.evaluate(() => location.hash)}`);
  vero((await p.evaluate(() => document.documentElement.dataset.sport)) === 'futsal', 'la pagina di Natale ha il tema del futsal');
  const daAprire = (await p.$$('.nt-apri:not([disabled])')).length;
  vero(daAprire === 3, `${daAprire} pacchi da scartare invece di 3`);

  // 2. scarta i tre pacchi e tieni una carta per pacco
  const tenute = {};
  for (const r of ['P', 'D', 'A']) {
    await p.click(`[data-apri="${r}"]`); await w(1300);
    if (r === 'P') { await p.$eval('.nt-blocco.aperto', (x) => x.scrollIntoView({ block: 'center' })); await p.click('[data-carta] >> nth=0'); await w(200); await p.screenshot({ path: `${OUT}/natale-aperto.png` }); await p.click('[data-carta] >> nth=0'); await w(200); }
    const carte = await p.$$eval(`[data-carta][data-reparto="${r}"]`, (x) => x.map((e) => e.dataset.carta));
    vero(carte.length === 3 && new Set(carte).size === 3 && carte.every((c) => gruppo(r).includes(c)), `pacco ${r}: carte ${carte}`);
    vero(await p.$eval(`[data-tieni="${r}"]`, (x) => x.disabled).catch(() => false), `pacco ${r}: «Tengo» attivo prima di scegliere`);
    await p.click(`[data-carta="${carte[1]}"][data-reparto="${r}"]`); await w(250);
    await p.click(`[data-tieni="${r}"]`); await w(700);
    tenute[r] = carte[1];
    const riga = ((await db()).natale_pacchi || []).find((x) => x.reparto === r);
    vero(riga && riga.scelta === carte[1], `pacco ${r}: nel database ${JSON.stringify(riga)}`);
  }
  vero(!!(await p.$('.nt-pronta')), 'dopo 3 scelte manca «La tua squadra di Natale»');
  await p.screenshot({ path: `${OUT}/natale-pacchi.png`, fullPage: true });

  // 3. ricaricando restano le stesse carte; la scelta non si cambia
  const prima = JSON.stringify((await db()).natale_pacchi.map((x) => x.carte.join()));
  await p.reload({ waitUntil: 'load' }); await w(1600);
  const fatti = (await p.$$('.nt-blocco.fatto')).length;
  vero(fatti === 3, `ricaricando ${fatti} pacchi tenuti invece di 3`);
  const ancora = await p.evaluate(async () => { const r = await import('/src/backend.js'); try { await r.nataleApri(1, 'P'); await r.nataleScegli(1, 'P', 'xx'); return 'cambiata'; } catch (e) { return e.message; } });
  vero(/già fatta|non valida/.test(ancora), `una seconda scelta passa: ${ancora}`);
  vero(JSON.stringify((await db()).natale_pacchi.map((x) => x.carte.join())) === prima, 'riaprire un pacco cambia le carte');
  const largo = await p.evaluate(() => document.documentElement.scrollWidth);
  vero(largo <= 375, `la pagina sborda: ${largo}px`);
  const troncati = await p.$$eval('.nt-carta b, .nt-sf-t b', (x) => x.filter((e) => e.scrollWidth > e.clientWidth + 1).length);
  vero(troncati === 0, `${troncati} nomi troncati`);

  // 4. il riquadro anche nella home del futsal
  await p.evaluate(() => { location.hash = '#/futsal'; }); await w(1500);
  vero(!!(await p.$('a.nt-banda')), 'nella home del futsal manca il riquadro di Natale');
  await p.screenshot({ path: `${OUT}/natale-home-futsal.png` });

  // 5. i pacchi si chiudono: in classifica anche gli altri; a pari punti
  // (la 13ª non ha ancora referti) viene prima chi ha finito prima, Bea
  await scrivi(`s.tables.natale_sfide[0].chiude_at = '2026-12-03T09:30:00Z';
    s.tables.profiles.push({ id: 'bea', display_name: 'Bea' });
    for (const [r, c] of Object.entries(arg)) s.tables.natale_pacchi.push({ user_id: 'bea', sfida: 1, reparto: r, carte: [c, 'x1', 'x2'], scelta: c, scelto_at: '2026-12-02T13:00:00Z' });`, tenute);
  await p.evaluate(() => { location.hash = '#/futsal/natale'; }); await p.reload({ waitUntil: 'load' }); await w(1600);
  const righe = await p.$$eval('.nt-riga', (x) => x.map((e) => e.textContent));
  vero(righe.length === 2, `classifica a pacchi chiusi: ${righe.length} righe`);
  vero(righe[0]?.includes('Bea'), `a pari punti prima chi ha finito prima: ${righe[0]}`);
  await p.screenshot({ path: `${OUT}/natale-chiusa.png`, fullPage: true });

  vero(err.length === 0, `errori nella pagina: ${err.join(' | ')}`);
  await b.close();
  if (ko.length) { console.log('KO\n - ' + ko.join('\n - ')); process.exit(1); }
  console.log('OK natale');
})();
