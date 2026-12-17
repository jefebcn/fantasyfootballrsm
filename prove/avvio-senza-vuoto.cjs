/**
 * L'apertura dell'app non mostra mai «Non fai parte di questa lega» a chi
 * nella lega c'e' (Alex, 17/12, video da iPhone: dopo lo splash 2-3 secondi
 * di lega vuota, poi la squadra).
 *
 * La causa: lo stato si segna «pronto» prima che la lega arrivi, e una
 * risposta piu' veloce (il tasto THE GAME per chi lo vede) ridisegnava la
 * home a meta' caricamento, senza la squadra. Qui la rete e' lenta
 * (__RITARDO_QUERY__) e il tasto risponde subito: dall'apertura alla home
 * piena non deve comparire la lega vuota, nemmeno per un istante.
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:4173';
const ok = [], ko = []; const et = (c, t) => (c ? ok : ko).push(t);

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }).catch(() => chromium.launch());
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await ctx.addInitScript(() => {
    window.__SUPABASE_JS__ = '/tests/mock-supabase.js';
    localStorage.setItem('fcs:auth', 'supabase');
    if (!localStorage.getItem('fcs:prefs')) localStorage.setItem('fcs:prefs', JSON.stringify({ onboarded: true, guidaVista: true, theme: 'dark' }));
    localStorage.setItem('fcs:supabase', JSON.stringify({ url: 'https://mock.supabase.co', key: 'mock-key-mock-key-mock' }));
    // dalla seconda apertura: rete lenta, tasto THE GAME acceso, e si annota
    // ogni volta che nella pagina compare la lega vuota
    if (sessionStorage.getItem('prova:lenta') === '1') {
      window.__RITARDO_QUERY__ = 120;
      window.__TRETORRI_AMMESSO__ = true;
      window.__vuota = 0;
      new MutationObserver(() => {
        if (document.body && document.body.textContent.includes('Non fai parte di questa lega')) window.__vuota++;
      }).observe(document, { childList: true, subtree: true, characterData: true });
    }
  });
  const p = await ctx.newPage(); p.on('dialog', (d) => d.accept());
  const errori = []; p.on('pageerror', (e) => errori.push(e.message));
  const w = (ms = 450) => p.waitForTimeout(ms);
  await p.goto(`${BASE}/#/`, { waitUntil: 'load' }); await w(1300);
  await p.click('[data-tab="up"]'); await w(250);
  await p.fill('#email', 'a@e.it'); await p.fill('#name', 'Alex'); await p.fill('#password', 'password123');
  await p.click('#primary'); await w(1000);
  await p.click('[data-form="create"]'); await w(250);
  await p.fill('#lname', 'Lega Titano'); await p.fill('#team', 'Real Titano'); await p.click('#go-create'); await w(1300);

  // riapertura dell'app, come dal telefono, con la rete lenta
  await p.evaluate(() => { sessionStorage.setItem('prova:lenta', '1'); location.hash = '#/'; });
  await p.reload({ waitUntil: 'load' });
  await p.waitForSelector('.a-hero', { timeout: 30000 }).catch(() => {});
  await w(600);
  const vuota = await p.evaluate(() => window.__vuota);
  et(await p.locator('.a-hero').count() === 1, 'dopo la riapertura la home ha la copertina della squadra');
  et(vuota === 0, `durante l'apertura «Non fai parte di questa lega» non compare mai (${vuota} volte)`);
  et(errori.length === 0, `nessun errore nella pagina (${errori.join(' | ')})`);

  ok.forEach((t) => console.log('  ok  ', t)); ko.forEach((t) => console.log('  KO  ', t));
  console.log(`avvio senza vuoto: ${ok.length} ok, ${ko.length} KO`);
  await b.close(); process.exit(ko.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
