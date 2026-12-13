/**
 * Arrivi dai siti amici (095, Alex 06/12): chi apre il gioco dal link di
 * Titan Pulse (?utm_source=titanpulse&utm_content=…) conta +1 anche senza
 * iscriversi, una volta per apertura; i parametri spariscono dall'indirizzo
 * (l'eventuale ?lega= resta); una fonte sconosciuta non conta. Il
 * proprietario vede i totali nella scheda Attività della console.
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:4173';
const USCITA = process.env.USCITA || '/tmp';
const ok = [], ko = []; const et = (c, t) => (c ? ok : ko).push(t);

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }).catch(() => chromium.launch());
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.addInitScript(() => {
    window.__SUPABASE_JS__ = '/tests/mock-supabase.js';
    localStorage.setItem('fcs:auth', 'supabase');
    if (!localStorage.getItem('fcs:prefs')) localStorage.setItem('fcs:prefs', JSON.stringify({ onboarded: true, guidaVista: true, theme: 'light' }));
    localStorage.setItem('fcs:supabase', JSON.stringify({ url: 'https://mock.supabase.co', key: 'mock-key-mock-key-mock' }));
  });
  const p = await ctx.newPage(); p.on('dialog', (d) => d.accept()); const errori = []; p.on('pageerror', (e) => errori.push(e.message));
  const att = (ms = 500) => p.waitForTimeout(ms);
  const arrivi = () => p.evaluate(() => (JSON.parse(localStorage.getItem('fcs:mock') || '{}').tables || {}).arrivi || []);
  const volte = async (pag) => (await arrivi()).filter((x) => x.pagina === pag).reduce((s, x) => s + x.volte, 0);

  // senza accesso, dalla home di Titan Pulse
  await p.goto(`${BASE}/?utm_source=titanpulse&utm_medium=referral&utm_campaign=box&utm_content=home#/`, { waitUntil: 'load' }); await att(1500);
  et(await volte('home') === 1, `un arrivo da «home» senza iscrizione (${JSON.stringify(await arrivi())})`);
  const url = await p.evaluate(() => location.href);
  et(!/utm_/.test(url) && url.includes('#/'), `l'indirizzo perde i parametri ma tiene la pagina (${url})`);
  // ricaricare la stessa scheda non riconta
  await p.goto(`${BASE}/?utm_source=titanpulse&utm_content=home#/`, { waitUntil: 'load' }); await att(1200);
  et(await volte('home') === 1, 'la stessa apertura non conta due volte');
  // un altro telefono (scheda nuova = sessione nuova) da un articolo, con un invito a una lega
  const p2 = await ctx.newPage();
  await p2.goto(`${BASE}/?lega=ABC123&utm_source=titanpulse&utm_content=articolo#/`, { waitUntil: 'load' }); await p2.waitForTimeout(1500);
  et(await volte('articolo') === 1, 'un arrivo da «articolo» da un\'altra scheda');
  const url2 = await p2.evaluate(() => location.search);
  et(url2 === '?lega=ABC123', `resta solo ?lega= (${url2})`);
  await p2.close();
  // fonte sconosciuta e pagina strana
  await p.evaluate(() => sessionStorage.clear());
  await p.goto(`${BASE}/?utm_source=altrosito&utm_content=home#/`, { waitUntil: 'load' }); await att(1200);
  et(!(await arrivi()).some((x) => x.fonte === 'altrosito'), 'una fonte sconosciuta non conta');
  await p.evaluate(() => sessionStorage.clear());
  await p.goto(`${BASE}/?utm_source=titanpulse&utm_content=${encodeURIComponent('<b>x</b>')}#/`, { waitUntil: 'load' }); await att(1200);
  et(await volte('altro') === 1, 'una pagina strana diventa «altro»');

  // il proprietario vede i totali
  await p.goto(`${BASE}/#/`, { waitUntil: 'load' }); await att(1200);
  await p.click('[data-tab="up"]'); await p.fill('#email', 'arr@e.it'); await p.fill('#name', 'Alex'); await p.fill('#password', 'password123'); await p.click('#primary'); await att(1000);
  await p.click('[data-form="create"]'); await p.fill('#lname', 'Lega Prova'); await p.fill('#team', 'Alex FC'); await p.click('#go-create'); await att(1500);
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('fcs:mock')); Object.assign(s.tables.profiles.find((x) => x.id === s.userId), { is_admin: true, is_owner: true }); localStorage.setItem('fcs:mock', JSON.stringify(s)); });
  await p.reload({ waitUntil: 'load' }); await att(1500);
  await p.evaluate(() => { location.hash = '#/admin/console'; }); await att(1200);
  await p.click('[data-atab="attivita"]');
  await p.waitForFunction(() => document.body.textContent.includes('Arrivi dai siti amici'), null, { timeout: 20000 }).catch(() => {});
  const testo = await p.evaluate(() => document.body.textContent);
  et(testo.includes('Arrivi dai siti amici') && testo.includes('Titan Pulse · home') && testo.includes('Titan Pulse · articolo'), 'la console mostra gli arrivi per pagina');
  const sez = await p.$('text=Arrivi dai siti amici');
  if (sez) { await sez.scrollIntoViewIfNeeded(); await p.screenshot({ path: `${USCITA}/arrivi-console.png` }); }
  et(!errori.length, `nessun errore (${errori.join(' | ')})`);

  await b.close();
  for (const t of ok) console.log('  ok ', t);
  for (const t of ko) console.log('  KO ', t);
  process.exit(ko.length ? 1 : 0);
})();
