/**
 * Time Off (106, Alex 15/12): partner solo del futsal, con la cornice del
 * futsal a turno con il principale.
 *
 * Si guarda che:
 *   - nella Home del calcio Time Off non c'è (solo il Matterello nella fila);
 *   - nella Home del futsal c'è, a fianco del Matterello;
 *   - la cornice della formazione del calcio resta di Pepitos;
 *   - la cornice del futsal cambia a ogni apertura (Pepitos, Time Off, ...)
 *     e non cambia ridisegnando;
 *   - il contatore conta la cornice del futsal a Time Off, e non la fila
 *     del calcio.
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:4173';
const USCITA = process.env.USCITA || '/tmp';
const ok = [], ko = []; const et = (c, t) => (c ? ok : ko).push(t);
const giorno = (scarto) => { const d = new Date(); d.setDate(d.getDate() + scarto); return d.toISOString().slice(0, 10); };

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }).catch(() => chromium.launch());
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await ctx.addInitScript(() => {
    window.__SUPABASE_JS__ = '/tests/mock-supabase.js';
    localStorage.setItem('fcs:auth', 'supabase');
    localStorage.setItem('fcs:prefs', JSON.stringify({ onboarded: true, guidaVista: true, theme: 'dark' }));
    localStorage.setItem('fcs:supabase', JSON.stringify({ url: 'https://mock.supabase.co', key: 'mock-key-mock-key-mock' }));
  });
  await ctx.route(/pepitos\.example|matterello\.example|timeoff\.example/, (r) => r.abort());
  const p = await ctx.newPage(); p.on('dialog', (d) => d.accept());
  p.on('popup', (pg) => pg.close().catch(() => {}));
  const errori = []; p.on('pageerror', (e) => errori.push(e.message));
  const w = (ms = 450) => p.waitForTimeout(ms);
  await p.goto(`${BASE}/#/`, { waitUntil: 'load' }); await w(1300);
  await p.click('[data-tab="up"]'); await w(250);
  await p.fill('#email', 'a@e.it'); await p.fill('#name', 'Conti25'); await p.fill('#password', 'password123'); await p.click('#primary'); await w(1000);
  await p.click('[data-form="create"]'); await w(250);
  await p.fill('#lname', 'Torneo Titano'); await p.fill('#team', 'Hasta El Roxy'); await p.click('#go-create'); await w(1400);

  const PRINC = { id: 'aaaaaaaa-0000-4000-8000-000000000001', nome: 'Pepitos Eyewear', claim: 'Occhiali da sole e da vista', logo_url: '/media/sponsor/pepitos.png',
    link: 'https://pepitos.example/', dal: giorno(-9), al: null, attivo: true, livello: 'principale', cornice: true, colore: '#111111',
    scritta_url: '/media/sponsor/pepitos-scritta-bianca.png', simbolo_url: '/media/sponsor/pepitos-occhiali.png' };
  const MATT = { id: 'aaaaaaaa-0000-4000-8000-000000000002', nome: 'Il Matterello', claim: 'Piada e cibarie · Dogana', logo_url: '/media/sponsor/matterello-simbolo.png',
    link: 'https://matterello.example/', dal: giorno(-5), al: null, attivo: true, livello: 'partner', cornice: false };
  const TOFF = { id: 'aaaaaaaa-0000-4000-8000-000000000003', nome: 'Time Off', claim: 'Coffee bar & pub · Borgo Maggiore', logo_url: '/media/sponsor/timeoff.png',
    link: 'https://timeoff.example/', dal: giorno(0), al: null, attivo: true, livello: 'partner', cornice: true, colore: '#040519',
    scritta_url: '/media/sponsor/timeoff-scritta-bianca.png', simbolo_url: '/media/sponsor/timeoff-birra.png', simbolo_sx_url: '/media/sponsor/timeoff-burger.png', solo_futsal: true };
  await p.evaluate((righe) => {
    const s = JSON.parse(localStorage.getItem('fcs:mock'));
    s.tables.sponsor = righe; s.tables.sponsor_conteggi = [];
    localStorage.setItem('fcs:mock', JSON.stringify(s));
    localStorage.setItem('fcs:fs-benvenuto', '1');
  }, [TOFF, MATT, PRINC]);
  await p.reload({ waitUntil: 'load' }); await w(1600);
  await p.evaluate(() => { location.hash = '#/classifica'; }); await w(400);
  await p.evaluate(() => { location.hash = '#/'; }); await w(900);

  // HOME DEL CALCIO: solo il Matterello nella fila
  const fila = await p.evaluate(() => [...document.querySelectorAll('.prt-fila .prt-chip')].map((c) => c.innerText));
  et(fila.length === 1 && /Matterello/.test(fila[0]), `nella Home del calcio Time Off non c'è (${JSON.stringify(fila)})`);
  // FORMAZIONE DEL CALCIO: Pepitos
  await p.evaluate(() => { location.hash = '#/rosa/formazione'; }); await w(1400);
  const fc = await p.evaluate(() => document.querySelector('.spon-cornice')?.dataset.sponsor || '');
  et(fc === PRINC.id, 'la cornice della formazione del calcio resta di Pepitos');

  // IL FUTSAL: la fila con tutti e due, e la cornice a turno
  const corniceFutsal = async () => {
    await p.evaluate(() => { location.hash = '#/futsal'; }); await w(1600);
    for (let i = 0; i < 4 && !(await p.$('.prt-fila')); i++) { const salta = await p.$('text=/^\\s*salta\\s*$/i'); if (!salta) break; await salta.click(); await w(700); }
    const chip = await p.evaluate(() => [...document.querySelectorAll('.prt-fila .prt-chip')].map((c) => c.innerText).join(' | '));
    await p.evaluate(() => document.querySelector('.prt-fila')?.scrollIntoView({ block: 'center' })); await w(300);
    await p.screenshot({ path: `${USCITA}/sponsor-time-off-fila.png` }).catch(() => {});
    await p.evaluate(() => { location.hash = '#/futsal/squadra'; }); await w(1400);
    if (await p.$('#fs-iscriviti')) { await p.fill('#fs-squadra', 'MagicTrip'); await p.click('#fs-iscriviti'); await w(1400); }
    const uno = await p.evaluate(() => document.querySelector('.spon-cornice')?.dataset.sponsor || '');
    // ridisegnare non cambia la cornice
    await p.evaluate(() => { location.hash = '#/futsal'; }); await w(800);
    await p.evaluate(() => { location.hash = '#/futsal/squadra'; }); await w(1200);
    const due = await p.evaluate(() => document.querySelector('.spon-cornice')?.dataset.sponsor || '');
    return { chip, uno, due };
  };
  const a1 = await corniceFutsal();
  et(/Matterello/.test(a1.chip) && /Time Off/.test(a1.chip), `nella Home del futsal Time Off sta a fianco del Matterello (${a1.chip})`);
  et(a1.uno && a1.uno === a1.due, `la cornice non cambia mentre si gioca (${a1.uno} / ${a1.due})`);
  await p.screenshot({ path: `${USCITA}/sponsor-time-off-1.png` }).catch(() => {});
  await p.reload({ waitUntil: 'load' }); await w(1600);
  const a2 = await corniceFutsal();
  et(a2.uno && a2.uno !== a1.uno && [PRINC.id, TOFF.id].includes(a2.uno) && [PRINC.id, TOFF.id].includes(a1.uno),
    `riaprendo l'app la cornice del futsal passa all'altro (${a1.uno} → ${a2.uno})`);
  await p.screenshot({ path: `${USCITA}/sponsor-time-off-2.png` }).catch(() => {});
  const testo = await p.evaluate(() => document.querySelector('.spon-cornice')?.innerText || '');
  et(a2.uno !== TOFF.id || /Time Off/.test(testo), 'la cornice di Time Off ha il suo nome');

  // I CONTI
  const cc = await p.evaluate(() => (JSON.parse(localStorage.getItem('fcs:mock')).tables.sponsor_conteggi || []));
  const riga = (id, posto) => cc.find((r) => r.sponsor_id === id && (r.posto || 'home') === posto);
  et(riga(TOFF.id, 'futsal')?.viste >= 1, `la cornice del futsal si conta a Time Off (${JSON.stringify(riga(TOFF.id, 'futsal'))})`);
  et(riga(TOFF.id, 'fila_futsal')?.viste === 1, 'la fila del futsal si conta a Time Off');
  await p.evaluate(async (id) => { const B = await import('/src/backend.js'); await B.segnaSponsor(id, 'vista', 'fila'); }, TOFF.id); await w(300);
  const cc2 = await p.evaluate(() => (JSON.parse(localStorage.getItem('fcs:mock')).tables.sponsor_conteggi || []));
  et(!cc2.find((r) => r.sponsor_id === TOFF.id && r.posto === 'fila'), 'la fila del calcio non si conta a uno solo del futsal');

  et(errori.length === 0, `nessun errore JS${errori.length ? ' — ' + errori[0] : ''}`);
  await b.close();
  for (const t of ok) console.log('  ok  ' + t);
  for (const t of ko) console.log('  KO  ' + t);
  console.log(ko.length ? `${ko.length} problemi` : 'nessun problema');
  process.exit(ko.length ? 1 : 0);
})();
