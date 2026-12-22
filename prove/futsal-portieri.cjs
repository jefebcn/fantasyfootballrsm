/**
 * I portieri (Alex, 01/12/2026, dopo il messaggio di un portiere): la Porta
 * dice i nomi dei suoi portieri, e ogni portiere ha la sua pagina con
 * presenze in distinta, gol, cartellini e partite, che rimanda alla Porta.
 *
 *   BASE=http://app.local node -r ./prove/strumenti/servi-da-disco.cjs prove/futsal-portieri.cjs
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:4173';
const ok = [], ko = []; const et = (c, t) => (c ? ok : ko).push(t);

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }).catch(() => chromium.launch());
  const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, timezoneId: 'Europe/Rome', locale: 'it-IT', isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await ctx.clock.setFixedTime(new Date('2026-12-01T18:00:00+01:00'));
  await ctx.addInitScript(() => {
    window.__SUPABASE_JS__ = '/tests/mock-supabase.js';
    localStorage.setItem('fcs:auth', 'supabase');
    localStorage.setItem('fcs:fs-benvenuto', '1');
    localStorage.setItem('fcs:prefs', JSON.stringify({ onboarded: true, guidaVista: true, theme: 'light' }));
    localStorage.setItem('fcs:supabase', JSON.stringify({ url: 'https://mock.supabase.co', key: 'mock-key-mock-key-mock' }));
    localStorage.setItem('fcs:futsal', '1'); window.__PROVA_FUTSAL__ = true;
  });
  const p = await ctx.newPage();
  const errori = []; p.on('pageerror', (e) => errori.push(e.message));
  const w = (ms = 500) => p.waitForTimeout(ms);
  const vai = async (h, ms = 1200) => { await p.evaluate((x) => { location.hash = x; }, h); await w(ms); };
  const testo = () => p.evaluate(() => document.querySelector('main')?.innerText.replace(/\s+/g, ' ') || '');

  await p.goto(`${BASE}/#/`, { waitUntil: 'load' }); await w(1300);
  await p.click('[data-tab="up"]'); await w(250);
  await p.fill('#email', 'portieri@e.it'); await p.fill('#name', 'Prova'); await p.fill('#password', 'password123'); await p.click('#primary'); await w(1200);
  await vai('#/futsal');
  await p.fill('#fs-squadra', 'Guanti'); await p.selectOption('#fs-cuore', 'cailungo'); await p.click('#fs-iscriviti'); await w(1200);

  // la Porta del Cailungo: i nomi in testa e l'elenco dei portieri
  await vai('#/futsal/giocatore/P%3Acailungo', 1500);
  let t = await testo();
  et(/Zavoli, Di Gilio/.test(t), 'la Porta del Cailungo dice «Zavoli, Di Gilio» (in ordine di maglia)');
  et(/I portieri/i.test(t) && /presenz[ae] in distinta/.test(t), 'la Porta ha l\'elenco dei portieri con le presenze');
  if (process.env.FOTO) { await p.evaluate(() => document.querySelector('.fs-portiere')?.scrollIntoView({ block: 'center' })); await w(300); await p.screenshot({ path: `${process.env.FOTO}-porta.png` }); }

  et(!(await p.$('.fs-staff')), 'la Porta del Cailungo non ha staff col personaggio');

  // la Porta della La Fiorita, la pagina della squadra: c'e' l'allenatore col personaggio (Alex, 22/12)
  await vai('#/futsal/giocatore/P%3Alafiorita', 1500);
  t = await testo();
  et(!!(await p.$('.fs-staff img[src*="staff_futsal_lafiorita_pietrangeli"]')) && /Pietrangeli Allenatore/.test(t), 'la Porta della La Fiorita mostra l\'allenatore Pietrangeli');
  if (process.env.FOTO) { await p.evaluate(() => document.querySelector('.fs-staff')?.scrollIntoView({ block: 'center' })); await w(800); await p.screenshot({ path: `${process.env.FOTO}-staff.png` }); }
  await vai('#/futsal/giocatore/P%3Acailungo', 1500);

  // dalla Porta al portiere
  await p.click('a.fs-portiere[href*="f1240"]'); await w(1500);
  t = await testo();
  et(/Zavoli/.test(t) && /Portiere · Cailungo/.test(t), 'la pagina di Zavoli si apre dalla Porta');
  et(/Fa parte della Porta Cailungo/i.test(t), 'il portiere rimanda alla sua Porta');
  et(/presenze/i.test(t) && /\d+ª/.test(t), 'il portiere ha presenze e partite');
  et(!/crediti/i.test(t.split('Fa parte')[0]), 'il portiere non ha prezzo: non si compra da solo');
  if (process.env.FOTO) await p.screenshot({ path: `${process.env.FOTO}-portiere.png` });

  // una partita del portiere apre le distinte, e lui e' evidenziato
  // la prima partita in cui era in distinta (nella 12ª non c'era)
  const partita = await p.evaluateHandle(() => [...document.querySelectorAll('.fs-log button.vr[data-partita]')].find((x) => /✓/.test(x.innerText)));
  if (partita && await partita.evaluate((x) => !!x)) { await partita.click(); await w(800); }
  et(!!(await p.$('.fs-evid')), 'dalla partita del portiere si apre la distinta con lui evidenziato');

  // comprando una Porta, sotto il nome ci sono i portieri e la ricerca li trova
  await vai('#/futsal/squadra', 1500);
  await p.click('[data-slot="P:0"]'); await w(800);
  t = await p.evaluate(() => document.getElementById('sheet')?.innerText.replace(/\s+/g, ' ') || '');
  et(/Zavoli, Di Gilio/.test(t), 'nella lista delle Porte ci sono i nomi dei portieri');
  await p.fill('#fs-cerca', 'zavoli'); await w(300);
  const visibili = await p.$$eval('[data-compra]', (xs) => xs.filter((x) => !x.hidden).map((x) => x.dataset.compra));
  et(visibili.length === 1 && visibili[0] === 'P:cailungo', `cercando «zavoli» resta la Porta del Cailungo (${visibili.join(', ')})`);

  et(!errori.length, `nessun errore nella pagina${errori.length ? ': ' + errori.join(' | ') : ''}`);
  await b.close();
  for (const x of ok) console.log('ok  ', x);
  for (const x of ko) console.log('NO  ', x);
  console.log(`\n${ok.length} ok, ${ko.length} no`);
  process.exit(ko.length ? 1 : 0);
})();
