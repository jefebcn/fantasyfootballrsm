/**
 * FANTAFUTSAL: IL TRAGUARDO INVITI (futsal-15, Alex 01/12).
 *
 *  1. Alex iscritto: nella home «Porta 3 amici al FantaFutsal», 0 su 3, il
 *     premio, il tasto WhatsApp col suo link personale (?futsal-da=<id>).
 *  2. Marco apre quel link, si crea l'account, si iscrive al futsal: la sua
 *     iscrizione ricorda che l'ha invitato Alex.
 *  3. Altri due amici, di cui uno con la squadra in campo in una giornata
 *     chiusa: Alex vede 1 su 3, 3 arrivati, e chi non ha ancora la squadra.
 *  4. Console › Numeri: «Traguardo inviti futsal» con Alex, amici e attivi.
 *
 *   node prove/futsal-inviti.cjs [cartella-screenshot]
 * Senza BASE serve le pagine dal disco (page.route): non serve avviare un server.
 */
const { chromium } = require('playwright');
const { fermaDatiFutsal } = require('./strumenti/futsal-dati-fino.cjs');
const fs = require('fs');
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const BASE = process.env.BASE || 'http://app.local';
const USCITA = process.argv[2] || process.env.USCITA || '/tmp';
const ORA = '2026-11-21T11:00:00+01:00';
const ok = [], ko = []; const et = (c, t) => (c ? ok : ko).push(t);
const TIPI = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };

(async () => {
  fs.mkdirSync(USCITA, { recursive: true });
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }).catch(() => chromium.launch());
  const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, timezoneId: 'Europe/Rome', locale: 'it-IT', isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  if (!process.env.BASE) {
    await ctx.route(`${BASE}/**`, async (r) => {
      let p = decodeURIComponent(new URL(r.request().url()).pathname); if (p.endsWith('/')) p += 'index.html';
      const f = path.join(REPO, p);
      if (!f.startsWith(REPO) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
      return r.fulfill({ status: 200, body: fs.readFileSync(f), contentType: TIPI[path.extname(f)] || 'application/octet-stream' });
    });
  }
  await fermaDatiFutsal(ctx, 11);
  await ctx.clock.setFixedTime(new Date(ORA));
  await ctx.addInitScript(() => {
    window.__SUPABASE_JS__ = '/tests/mock-supabase.js';
    localStorage.setItem('fcs:auth', 'supabase');
    localStorage.setItem('fcs:fs-benvenuto', '1');
    // la richiesta delle notifiche ha la sua prova (futsal-notifiche.cjs)
    localStorage.setItem('fcs:prefs', JSON.stringify({ onboarded: true, guidaVista: true, theme: 'light', pushChiesto: { volte: 2, ultima: 0 } }));
    localStorage.setItem('fcs:supabase', JSON.stringify({ url: 'https://mock.supabase.co', key: 'mock-key-mock-key-mock' }));
    localStorage.setItem('fcs:futsal', '1'); window.__PROVA_FUTSAL__ = true;
    window.__copiato = [];
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.__copiato.push(t); } }, configurable: true });
  });
  const p = await ctx.newPage();
  const errori = []; p.on('pageerror', (e) => errori.push(e.message));
  p.on('dialog', (d) => d.accept());
  const w = (ms = 500) => p.waitForTimeout(ms);
  const vai = async (h, ms = 900) => { await p.evaluate((x) => { location.hash = x; }, h); await w(ms); };
  const mock = () => p.evaluate(() => JSON.parse(localStorage.getItem('fcs:mock')));
  const scriviMock = (fn, arg) => p.evaluate(([f, a]) => { const s = JSON.parse(localStorage.getItem('fcs:mock')); new Function('s', 'a', f)(s, a); localStorage.setItem('fcs:mock', JSON.stringify(s)); }, [fn, arg]);
  const iscriviAccount = async (email, nome) => { await p.click('[data-tab="up"]'); await w(250); await p.fill('#email', email); await p.fill('#name', nome); await p.fill('#password', 'password123'); await p.click('#primary'); await w(1300); };
  const esci = async () => { await vai('#/impostazioni', 700); await p.click('[data-act="logout"]'); await w(900); await p.waitForSelector('#password'); };
  const entra = async (email) => { await p.fill('#email', email); await p.fill('#password', 'password123'); await p.click('#primary'); await w(1400); };
  const iscriviFutsal = async (nome) => { await vai('#/futsal', 1200); await p.fill('#fs-squadra', nome); await p.selectOption('#fs-cuore', 'murata'); await p.click('#fs-iscriviti'); await w(1300); };
  const carta = () => p.evaluate(() => { const c = document.querySelector('.fs-inviti'); return c ? { testo: c.innerText.replace(/\s+/g, ' '), wa: c.querySelector('.fs-wa')?.href || '' } : null; });
  const allaCarta = async () => { await p.evaluate(() => document.querySelector('.fs-inviti')?.scrollIntoView({ block: 'center' })); await w(300); };

  await p.goto(`${BASE}/#/`, { waitUntil: 'load' }); await w(1300);
  await iscriviAccount('alex@e.it', 'Alex');
  await iscriviFutsal('Titani Futsal');
  const alex = (await mock()).userId;

  // 1. il riquadro con il contatore, il premio e WhatsApp
  await vai('#/futsal', 1200);
  let c = await carta();
  et(c && /Porta i tuoi amici al FantaFutsal/i.test(c.testo) && /0 su 3/.test(c.testo), `1 nella home «Porta i tuoi amici», 0 su 3 (${c?.testo.slice(0, 60)})`);
  et(c && /3 amici · Aura del Titano/i.test(c.testo) && /10 amici · Maglietta/i.test(c.testo) && /SanderBV/.test(c.testo), '1 dice i due premi: 3 amici l\'aura, 10 la maglietta');
  et(!!(await p.$('.fs-inviti .fs-aura.spenta')) && !(await p.$('.fs-banda .fs-aura')), '1 l\'aura è spenta nell\'anteprima e non c\'è sullo stemma');
  const wa = decodeURIComponent(c?.wa || '');
  et(/^https:\/\/wa\.me\/\?text=/.test(c?.wa || '') && wa.includes(`futsal-da=${alex}`) && wa.includes('#/futsal') && /FantaFutsal/.test(wa), `1 «Invita su WhatsApp» manda il link personale (${wa.slice(-70)})`);
  await p.click('#fs-inv-condividi'); await w(300);
  const copiato = await p.evaluate(() => window.__copiato[0] || '');
  et(copiato.includes(`futsal-da=${alex}`), '1 «Altro» copia lo stesso link dove non c\'è la condivisione');
  await allaCarta(); await p.screenshot({ path: path.join(USCITA, 'futsal-inviti-0.png') });
  const link = wa.slice(wa.indexOf('http', 10));

  // 2. Marco arriva dal link, si crea l'account e si iscrive: l'invito resta segnato
  await esci();
  await p.goto(link.replace(/^https?:\/\/[^/]+/, BASE), { waitUntil: 'load' }); await w(1300);
  // sul runner lento la pagina puo' non essere ancora disegnata: si aspetta l'accesso o il modulo, non un tempo fisso
  await p.waitForSelector('[data-tab="up"], #fs-squadra');
  if (await p.$('[data-tab="up"]')) await iscriviAccount('marco@e.it', 'Marco');
  await iscriviFutsal('Marco FC');
  let s = await mock();
  const marco = s.tables.futsal_iscritti.find((x) => x.squadra === 'Marco FC');
  et(marco && marco.invitato_da === alex, `2 Marco iscritto dal link: invitato da Alex (${marco?.invitato_da})`);
  et(!(await p.evaluate(() => localStorage.getItem('fcs:futsal-da'))), '2 dopo l\'iscrizione il link non resta in memoria');

  // 3. altri due amici; uno solo (Luca) ha la squadra in campo in una giornata chiusa (la 10ª)
  await scriviMock(`
    s.tables.profiles.push({ id: 'u-luca', display_name: 'Luca' }, { id: 'u-gigi', display_name: 'Gigi' });
    s.tables.futsal_iscritti.push({ user_id: 'u-luca', squadra: 'Luca Team', invitato_da: a }, { user_id: 'u-gigi', squadra: 'Gigi 5', invitato_da: a });
    (s.tables.futsal_formazioni ||= []).push({ user_id: 'u-luca', giornata: 10, formazione: {}, consegnata_at: '2026-11-15T10:00:00Z' });
    s.tables.futsal_lock = [{ giornata: 10, lock_at: '2026-11-16T19:05:00Z' }, { giornata: 11, lock_at: '2026-11-23T19:05:00Z' }];
  `, alex);
  await p.reload({ waitUntil: 'load' }); await w(1300);
  await esci(); await entra('alex@e.it');
  await vai('#/futsal', 1400);
  c = await carta();
  et(c && /1 su 3/.test(c.testo) && /Arrivati dal tuo link: 3/.test(c.testo) && /2 non hanno ancora la squadra in campo/.test(c.testo), `3 Alex: 1 su 3, 3 arrivati, 2 senza squadra in campo (${c?.testo.slice(0, 160)})`);
  await allaCarta(); await p.screenshot({ path: path.join(USCITA, 'futsal-inviti-1.png') });

  // 3b. altri due amici con la squadra in campo: 3 attivi, l'Aura del Titano si accende
  await scriviMock(`
    const m = s.tables.futsal_iscritti.find((x) => x.squadra === 'Marco FC');
    s.tables.futsal_formazioni.push({ user_id: 'u-gigi', giornata: 9, formazione: {}, consegnata_at: '2026-11-08T10:00:00Z' }, { user_id: m.user_id, giornata: 10, formazione: {}, consegnata_at: '2026-11-15T10:00:00Z' });
  `);
  await p.reload({ waitUntil: 'load' }); await w(1500);
  await vai('#/futsal', 1400);
  c = await carta();
  et(c && /3 su 10/.test(c.testo) && /Ce l'hai/.test(c.testo), `3b a 3 amici attivi: «Ce l'hai», ora 3 su 10 per la maglietta (${c?.testo.slice(0, 120)})`);
  et(!!(await p.$('.fs-banda .fs-aura')) && !(await p.$('.fs-inviti .fs-aura.spenta')), '3b lo stemma nella home splende');
  await allaCarta(); await p.screenshot({ path: path.join(USCITA, 'futsal-inviti-aura.png') });
  await vai('#/futsal/classifica/generale', 1400);
  const inClassifica = await p.evaluate(() => [...document.querySelectorAll('.fs-classifica .vr')].filter((r) => r.querySelector('.fs-aura')).map((r) => r.querySelector('.nm b')?.textContent));
  et(inClassifica.length === 1 && inClassifica[0] === 'Titani Futsal', `3b in classifica generale splende solo Titani Futsal (${inClassifica})`);
  await p.screenshot({ path: path.join(USCITA, 'futsal-inviti-classifica.png') });

  // 4. la console: chi ha portato amici al futsal
  await scriviMock("s.tables.profiles.find((x) => x.id === s.userId).is_admin = true;");
  await p.reload({ waitUntil: 'load' }); await w(1400);
  await vai('#/admin/console', 1200);
  await p.waitForSelector('.adm-inv-fs', { timeout: 10000 }).catch(() => {});
  const adm = await p.evaluate(() => document.querySelector('.adm-inv-fs')?.innerText.replace(/\s+/g, ' ') || '');
  et(/Alex/.test(adm) && /«Titani Futsal»/.test(adm) && /aura/.test(adm) && /\b3\b/.test(adm), `4 console: Alex con 3 amici attivi e l'aura (${adm})`);
  await p.evaluate(() => document.querySelector('.adm-inv-fs')?.scrollIntoView({ block: 'center' })); await w(300);
  await p.screenshot({ path: path.join(USCITA, 'futsal-inviti-console.png') });

  et(errori.length === 0, `nessun errore in pagina${errori.length ? ' — ' + errori[0] : ''}`);
  await b.close();
  for (const x of ok) console.log('  ok ', x);
  for (const x of ko) console.log('  NO ', x);
  console.log(`\ninviti futsal: ${ok.length} ok, ${ko.length} no — screenshot in ${USCITA}`);
  process.exit(ko.length ? 1 : 0);
})();
