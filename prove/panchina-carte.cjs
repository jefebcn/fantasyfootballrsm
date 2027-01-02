/**
 * LA PANCHINA A CARTE (Alex, 25/12): si cambia in due tocchi, o trascinando i
 * puntini. Qui il dito e' vero (eventi touch, non click): si trascina una
 * riserva su un'altra dello stesso ruolo, uno della tribuna in panchina, una
 * riserva sul campo che sta fuori dallo schermo. E si guarda che lo scorrere
 * sulla carta scorra la pagina, e che lasciare nel vuoto non cambi niente.
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:4173';
const USCITA = process.env.USCITA || '/tmp';
const ok = [], ko = []; const et = (c, t) => (c ? ok : ko).push(t);

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }).catch(() => chromium.launch());
  const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await ctx.addInitScript(() => {
    window.__SUPABASE_JS__ = '/tests/mock-supabase.js';
    localStorage.setItem('fcs:auth', 'supabase');
    localStorage.setItem('fcs:prefs', JSON.stringify({ onboarded: true, guidaVista: true, theme: 'light' }));
    localStorage.setItem('fcs:supabase', JSON.stringify({ url: 'https://mock.supabase.co', key: 'mock-key-mock-key-mock' }));
  });
  const p = await ctx.newPage(); p.on('dialog', (d) => d.accept()); const errori = []; p.on('pageerror', (e) => errori.push(e.message));
  const w = (ms = 400) => p.waitForTimeout(ms);
  const cdp = await ctx.newCDPSession(p);
  const dito = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const trascina = async (da, a, fermo = 0, scatto = '') => {
    await dito('touchStart', da.x, da.y);
    for (let i = 1; i <= 8; i++) { await dito('touchMove', da.x + (a.x - da.x) * i / 8, da.y + (a.y - da.y) * i / 8); await w(16); }
    if (fermo) await w(fermo);
    if (scatto) await p.screenshot({ path: `${USCITA}/${scatto}.png` });
    return async (x = a.x, y = a.y) => { await dito('touchMove', x, y); await w(30); await dito('touchEnd'); await w(500); };
  };
  await p.goto(`${BASE}/#/`, { waitUntil: 'load' }); await w(1300);
  await p.click('[data-tab="up"]'); await p.fill('#email', 'carte@e.it'); await p.fill('#name', 'Alex');
  await p.fill('#password', 'password123'); await p.click('#primary'); await w(1200);
  await p.click('[data-form="create"]'); await p.fill('#lname', 'Torneo'); await p.fill('#team', 'Prova FC');
  await p.click('#go-create'); await w(1400);
  await p.evaluate(() => { location.hash = '#/lega'; }); await w(700); await p.click('#draft'); await w(2000);
  await p.evaluate(() => { location.hash = '#/rosa/formazione'; }); await w(1200);

  const stato = () => p.evaluate(async () => {
    // il ruolo si legge dal bollino della carta: dal cognome no, la rosa e' estratta a caso e due
    // omonimi con ruoli diversi (Grandoni, Gori, Zavoli…) davano alla carta il ruolo dell'altro
    const carte = (s) => [...document.querySelectorAll(s)].map((x) => { const n = x.querySelector('b').textContent; return { n, r: x.querySelector('.rl')?.textContent.trim(), num: x.querySelector('.num')?.textContent || '', k: x.querySelector('[data-bench]')?.dataset.bench, id: x.querySelector('[data-trib]')?.dataset.trib }; });
    return { panca: carte('.panca .carta:not(.vuota)'), trib: carte('.tribuna .carta'), campo: [...document.querySelectorAll('[data-slot]')].map((x) => ({ s: x.dataset.slot, n: x.querySelector('b').textContent })) };
  });
  const centro = (sel, q = 0.5) => p.evaluate(([s, f]) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * f }; }, [sel, q]);
  const inVista = (sel) => p.evaluate((s) => { document.querySelector(s).scrollIntoView({ block: 'center' }); }, sel);

  await inVista('.panca'); await w(300);
  await p.screenshot({ path: `${USCITA}/carte-panchina.png` });
  let s = await stato();
  et(s.panca.length === 7 && s.panca.map((x) => 'PDCA'.indexOf(x.r)).every((v, i, a) => !i || v >= a[i - 1]), `sette carte in ordine di ruolo (${s.panca.map((x) => x.r).join('')})`);
  const due = s.panca.filter((x) => x.r === 'D');
  et(due.length < 2 || due.map((x) => x.num).join('') === '1º2º', `chi ha un compagno di ruolo dice chi entra prima (${s.panca.map((x) => `${x.r}${x.num}`).join(' ')})`);
  const misure = await p.evaluate(() => { const r = document.querySelector('.presa').getBoundingClientRect(); const c = [...document.querySelectorAll('.panca .carta')].map((x) => Math.round(x.getBoundingClientRect().height)); return { presa: Math.min(r.width, r.height), alte: Math.max(...c) - Math.min(...c) }; });
  et(misure.presa >= 44, `i puntini si prendono in ${misure.presa} punti`);
  et(misure.alte <= 1, 'le carte sono tutte alte uguali');

  // --- un tocco sulla carta, un tocco sul nome
  const cen = s.panca.find((x) => x.r === 'C');
  await p.tap(`[data-bench="${cen.k}"]`); await w(400);
  await p.screenshot({ path: `${USCITA}/carte-foglio.png` });
  const foglio = await p.evaluate(() => ({ gruppi: [...document.querySelectorAll('#sheet .pl-gruppo')].map((x) => x.textContent), basse: [...document.querySelectorAll('#sheet .plist.cambio > button')].filter((x) => x.offsetParent && x.getBoundingClientRect().height < 56).length }));
  et(/campo/i.test(foglio.gruppi[0]) && /panchina/i.test(foglio.gruppi[1]), `un tocco: prima chi gli lascia il campo, poi chi prende il suo posto (${foglio.gruppi.join(' / ')})`);
  et(!foglio.basse, 'e le righe sono alte almeno 56 punti');
  const entra = await p.evaluate(() => { const x = [...document.querySelectorAll('#sheet [data-m="panca"]')].find((y) => y.offsetParent); return x?.querySelector('b').textContent; });
  await p.evaluate(() => { [...document.querySelectorAll('#sheet [data-m="panca"]')].find((y) => y.offsetParent).click(); }); await w(500);
  const dopoTocco = await stato();
  et(dopoTocco.panca.some((x) => entra.startsWith(x.n)), `secondo tocco: ${entra} è in panchina`);

  // --- i puntini toccati senza muovere fanno come la carta
  await inVista('.panca'); await w(200);
  const pt = await centro('.panca .presa'); await dito('touchStart', pt.x, pt.y); await dito('touchEnd'); await w(400);
  et(await p.evaluate(() => document.getElementById('sheet').classList.contains('on')), 'un tocco sui puntini apre lo stesso foglio');
  await p.evaluate(() => document.querySelector('[data-sheet-chiudi]').click()); await w(300);

  // --- riserva su riserva dello stesso ruolo: cambia l'ordine
  s = await stato();
  const coppia = ['D', 'C', 'A'].map((r) => s.panca.filter((x) => x.r === r)).find((x) => x.length > 1);
  const presa = (k) => `[data-presa="panca:${k}"]`;
  let molla = await trascina(await centro(presa(coppia[0].k)), await centro(`[data-bench="${coppia[1].k}"]`), 0, 'carte-trascina'); await molla();
  let dopo = await stato();
  et(dopo.panca.find((x) => x.n === coppia[0].n)?.num === '2º' && dopo.panca.find((x) => x.n === coppia[1].n)?.num === '1º', `trascinata su ${coppia[1].n}, ${coppia[0].n} entra per seconda scelta`);

  // --- lasciata nel vuoto: non cambia niente
  molla = await trascina(await centro(presa(dopo.panca[0].k)), await centro('.sec-panca')); await molla();
  const uguale = await stato();
  et(JSON.stringify(uguale) === JSON.stringify(dopo), 'lasciata dove non si può, non cambia niente');
  et(await p.evaluate(() => !document.querySelector('.ombra-carta,.trascina,.qui,.sopra')), 'e non resta niente di acceso');

  // --- dalla tribuna alla panchina
  await inVista('.sec-panca'); await p.evaluate(() => { document.querySelector('main').scrollTop += 330; }); await w(300);
  const t0 = uguale.trib[0]; const verso = uguale.panca.at(-1);
  molla = await trascina(await centro(`[data-presa="trib:${t0.id}"]`), await centro(`[data-bench="${verso.k}"]`)); await molla();
  dopo = await stato();
  et(dopo.panca.some((x) => x.n === t0.n) && dopo.trib.some((x) => x.n === verso.n), `dalla tribuna: ${t0.n} in panchina, ${verso.n} in tribuna`);

  // --- dalla panchina al campo: vicino al bordo la pagina scorre da sola
  await inVista('.panca'); await w(300);
  const att = dopo.panca.find((x) => x.r === 'D'); const alto0 = await p.evaluate(() => document.querySelector('main').scrollTop);
  molla = await trascina(await centro(presa(att.k)), { x: 200, y: 110 }, 700);
  // si tiene il dito in alto finche' la difesa non e' entrata nello schermo
  await p.waitForFunction(() => (document.querySelector('.slot.qui .av')?.getBoundingClientRect().top || 0) > 190, null, { timeout: 4000 }).catch(() => {});
  const alto1 = await p.evaluate(() => document.querySelector('main').scrollTop);
  et(alto1 < alto0 - 60, `trascinando in alto la pagina scorre da sola (${Math.round(alto0)} → ${Math.round(alto1)})`);
  await dito('touchMove', 200, 400); await w(200); await p.screenshot({ path: `${USCITA}/carte-verso-campo.png` });
  const su = await p.evaluate(() => { const x = [...document.querySelectorAll('.slot.qui')].map((e) => ({ s: e.dataset.slot, r: e.querySelector('.av').getBoundingClientRect() })).find((y) => y.r.top > 160 && y.r.bottom < 680); return x && { s: x.s, x: x.r.left + x.r.width / 2, y: x.r.top + x.r.height / 2 }; });
  if (su) {
    const usciva = dopo.campo.find((x) => x.s === su.s).n; await molla(su.x, su.y);
    const fine = await stato();
    et(fine.campo.find((x) => x.s === su.s).n === att.n && fine.panca.some((x) => x.n === usciva), `lasciata sul campo: ${att.n} titolare, ${usciva} in panchina`);
  } else { await dito('touchEnd'); et(false, 'nessun posto acceso in campo dopo lo scorrimento'); }

  // --- scorrere col dito sulla carta scorre la pagina
  await inVista('.panca'); await w(300);
  const sc0 = await p.evaluate(() => document.querySelector('main').scrollTop); const c = await centro('.panca .carta', 0.7);
  await dito('touchStart', c.x, c.y); for (let i = 1; i <= 8; i++) { await dito('touchMove', c.x, c.y - i * 15); await w(16); } await dito('touchEnd'); await w(500);
  et(Math.abs(await p.evaluate(() => document.querySelector('main').scrollTop) - sc0) > 60 && !(await p.$('#sheet.on')), 'scorrere col dito su una carta scorre la pagina e non apre niente');

  await p.evaluate(() => document.querySelector('[data-come-panca]').click()); await w(300);
  et(await p.evaluate(() => document.querySelectorAll('#sheet .come-lista li').length === 4), '«Come funziona» apre le regole');
  et(errori.length === 0, `nessun errore JS${errori.length ? ` — ${errori[0]}` : ''}`);
  await b.close();
  for (const x of ok) console.log('  ok  ' + x);
  for (const x of ko) console.log('  KO  ' + x);
  console.log(ko.length ? `${ko.length} problemi` : 'nessun problema');
  process.exit(ko.length ? 1 : 0);
})();
