/**
 * «Intendevi …@gmail.com?» all'iscrizione (Alex, 02/12): fra gli account
 * confermati a mano c'erano gmail.con, gnail.com, icloud.it, a cui la mail di
 * conferma non arriva mai.
 * - gmail.con: compare la proposta e l'account NON nasce ancora;
 * - «Sì, correggi»: l'account nasce con gmail.com, la password resta quella scritta;
 * - «No, è giusta»: l'account nasce con l'indirizzo come l'ha scritto;
 * - un indirizzo giusto non chiede niente.
 * SHOT=cartella salva gli screenshot.
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:4173';
const SHOT = process.env.SHOT || '';
const ok = [], ko = []; const et = (c, t) => (c ? ok : ko).push(t);

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }).catch(() => chromium.launch());
  const prova = async (email, passi) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOT ? 2 : 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    await ctx.addInitScript(() => {
      window.__SUPABASE_JS__ = '/tests/mock-supabase.js';
      localStorage.setItem('fcs:auth', 'supabase');
      localStorage.setItem('fcs:prefs', JSON.stringify({ onboarded: true, guidaVista: true, theme: 'dark' }));
      localStorage.setItem('fcs:supabase', JSON.stringify({ url: 'https://mock.supabase.co', key: 'mock-key-mock-key-mock' }));
    });
    const p = await ctx.newPage();
    const errori = []; p.on('pageerror', (e) => errori.push(e.message));
    const w = (ms = 700) => p.waitForTimeout(ms);
    await p.goto(`${BASE}/#/`, { waitUntil: 'load' }); await w(1300);
    await p.click('[data-tab="up"]'); await p.fill('#email', email); await p.fill('#name', 'Mario');
    await p.fill('#password', 'Password123!'); await p.click('#primary'); await w(700);
    const profili = () => p.evaluate(() => (JSON.parse(localStorage.getItem('fcs:mock') || '{}').tables?.profiles || []).map((x) => x.email));
    await passi({ p, w, profili });
    et(!errori.length, `${email}: nessun errore (${errori.join(' | ')})`);
    await ctx.close();
  };

  await prova('mario@gmail.con', async ({ p, w, profili }) => {
    const testo = await p.evaluate(() => document.querySelector('.refuso')?.innerText || '');
    et(/mario@gmail\.com/.test(testo), `gmail.con: propone gmail.com (${testo.split('\n')[0]})`);
    et(!(await profili()).length, 'e l\'account non nasce ancora');
    if (SHOT) await p.screenshot({ path: `${SHOT}/refuso.png` });
    await p.click('[data-refuso="si"]'); await w(1200);
    et((await profili()).includes('mario@gmail.com'), '«Sì, correggi»: l\'account nasce con gmail.com, senza riscrivere la password');
  });

  await prova('mario@gnail.com', async ({ p, w, profili }) => {
    et(await p.evaluate(() => !!document.querySelector('.refuso')), 'gnail.com: propone la correzione');
    await p.click('[data-refuso="no"]'); await w(1200);
    et((await profili()).includes('mario@gnail.com'), '«No, è giusta»: l\'account nasce come l\'ha scritto');
  });

  await prova('mario@libero.it', async ({ p, profili }) => {
    et(!(await p.evaluate(() => !!document.querySelector('.refuso'))), 'libero.it: nessuna domanda');
    et((await profili()).includes('mario@libero.it'), 'e l\'account nasce subito');
  });

  await b.close();
  ok.forEach((t) => console.log('  ok  ' + t));
  ko.forEach((t) => console.log('  KO  ' + t));
  process.exit(ko.length ? 1 : 0);
})();
