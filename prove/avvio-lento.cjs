/**
 * L'AVVIO LENTO NON DIVENTA «C'È NEBBIA».
 *
 * 26/12, prove su GitHub: dopo un ricaricamento l'app restava sulla pagina
 * senza rete. All'avvio aspettava, senza limite di tempo, l'elenco degli
 * accessi social (/auth/v1/settings), che serve solo alla schermata
 * d'ingresso; e cambiare pagina mentre aspettava mostrava «C'è nebbia» senza
 * nessun errore. Qui quella risposta non arriva mai e si guarda che:
 *   - chi non è entrato veda comunque la schermata d'accesso;
 *   - cambiando pagina durante l'attesa non compaia la nebbia;
 *   - chi è già entrato trovi subito l'app, senza aspettare.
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
    localStorage.setItem('fcs:prefs', JSON.stringify({ onboarded: true, guidaVista: true, theme: 'light' }));
    localStorage.setItem('fcs:supabase', JSON.stringify({ url: 'https://mock.supabase.co', key: 'mock-key-mock-key-mock' }));
  });
  await ctx.route('https://mock.supabase.co/auth/v1/settings', () => {});   // appesa per sempre
  const p = await ctx.newPage();
  const errori = []; p.on('pageerror', (e) => errori.push(e.message));
  const w = (ms) => p.waitForTimeout(ms);
  const nebbia = () => p.evaluate(() => /offline/.test(location.hash) || /nebbia/i.test(document.body.innerText));
  const compare = (sel, ms) => p.waitForSelector(sel, { timeout: ms }).then(() => true, () => false);

  await p.goto(`${BASE}/#/`, { waitUntil: 'load' }); await w(1500);
  await p.evaluate(() => { location.hash = '#/regole'; }); await w(500);
  et(!(await nebbia()), 'cambiare pagina durante l\'avvio non mostra «C\'è nebbia»');
  const entra = await compare('[data-tab="up"]', 15000);
  et(entra, 'senza l\'elenco degli accessi social la schermata d\'ingresso arriva lo stesso');
  if (entra) {
    await p.click('[data-tab="up"]'); await p.fill('#email', 'a@e.it'); await p.fill('#name', 'Anna');
    await p.fill('#password', 'password123'); await p.click('#primary');
    await p.waitForSelector('[data-form="create"]', { timeout: 10000 });
    await p.reload({ waitUntil: 'load' });
    et(await compare('[data-form="create"]', 6000), 'chi è già entrato non aspetta: l\'app si apre subito');
    et(!(await nebbia()), 'e senza nebbia');
  }
  et(!errori.length, `nessun errore in pagina ${errori.join(' | ')}`);
  await b.close();
  ok.forEach((t) => console.log('  ok ', t)); ko.forEach((t) => console.log('  NO ', t));
  console.log(`avvio lento: ${ok.length} ok, ${ko.length} no`);
  process.exit(ko.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
