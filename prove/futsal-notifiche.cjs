/**
 * FANTAFUTSAL: SALVATA LA SQUADRA SI CHIEDONO LE NOTIFICHE (Alex, 01/12).
 *
 * Come nel calcio (avvisi-dopo-formazione.cjs), con le parole del futsal e
 * diverse a seconda di dove si gioca:
 *  1. browser Android: «Vuoi attivare le notifiche push?», notifiche del
 *     browser e il consiglio di mettere l'app sulla schermata Home finché non
 *     c'è sul Play Store; «Sì» apre la finestra del telefono una volta;
 *  2. iPhone nel browser: prima la schermata Home (i passi), come nel calcio;
 *  3. app dello Store: solo «Attiva le tue notifiche per non perderti gli
 *     aggiornamenti sulla tua squadra».
 * «Non ora» vale anche per il calcio: una richiesta sola per telefono.
 *
 *   node prove/futsal-notifiche.cjs [cartella-screenshot]
 * Senza BASE serve le pagine dal disco (page.route): non serve avviare un server.
 */
const { chromium } = require('playwright');
const { fermaDatiFutsal } = require('./strumenti/futsal-dati-fino.cjs');
const fs = require('fs');
const path = require('path');
const REPO = path.resolve(__dirname, '..');
// localhost e non app.local: le notifiche (serviceWorker) esistono solo in un contesto sicuro
const BASE = process.env.BASE || 'http://localhost:4173';
const USCITA = process.argv[2] || process.env.USCITA || '/tmp';
const ORA = '2026-11-21T11:00:00+01:00';
const ok = [], ko = []; const et = (c, t) => (c ? ok : ko).push(t);
const TIPI = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Mobile Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';

async function giro(b, { nome, ua, nativa = false }) {
  const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, timezoneId: 'Europe/Rome', locale: 'it-IT', isMobile: true, hasTouch: true, serviceWorkers: 'block', userAgent: ua });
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
  await ctx.addInitScript(({ nativa: nat, ios }) => {
    window.__SUPABASE_JS__ = '/tests/mock-supabase.js';
    localStorage.setItem('fcs:auth', 'supabase');
    localStorage.setItem('fcs:fs-benvenuto', '1');
    localStorage.setItem('fcs:prefs', JSON.stringify({ onboarded: true, guidaVista: true, theme: 'light' }));
    localStorage.setItem('fcs:supabase', JSON.stringify({ url: 'https://mock.supabase.co', key: 'mock-key-mock-key-mock' }));
    localStorage.setItem('fcs:futsal', '1'); window.__PROVA_FUTSAL__ = true;
    window.__chiesto = 0;
    if (nat) {
      // il ponte finto dell'app iPhone, come in app-iphone.cjs
      const m = (...nomi) => nomi.map((name) => ({ name, rtype: name === 'addListener' ? 'callback' : 'promise' }));
      window.webkit = { messageHandlers: { bridge: { postMessage() {} } } };
      window.Capacitor = {
        isNativePlatform: () => true, getPlatform: () => 'ios',
        PluginHeaders: [{ name: 'PushNotifications', methods: m('checkPermissions', 'requestPermissions', 'register', 'unregister', 'addListener', 'removeListener') },
          { name: 'App', methods: m('getLaunchUrl', 'addListener', 'removeListener') }],
        nativePromise(plugin, metodo) {
          if (metodo === 'checkPermissions') return Promise.resolve({ receive: 'prompt' });
          if (metodo === 'requestPermissions') { window.__chiesto++; return Promise.resolve({ receive: 'granted' }); }
          return Promise.resolve({});
        },
        nativeCallback() { return Promise.resolve(String(Math.random())); },
      };
    } else if (!ios) {
      // il permesso lo decide la prova (Chromium locale e quello di GitHub partono diversi)
      const stato = { p: 'default' };
      Object.defineProperty(Notification, 'permission', { get: () => stato.p, configurable: true });
      Notification.requestPermission = async () => { window.__chiesto++; stato.p = 'granted'; return 'granted'; };
    } else {
      // Safari su iPhone fuori dalla schermata Home: le notifiche non esistono
      delete window.Notification; delete window.PushManager;
    }
  }, { nativa, ios: ua === IPHONE });
  const p = await ctx.newPage();
  const errori = []; p.on('pageerror', (e) => errori.push(e.message));
  p.on('dialog', (d) => d.accept());
  const w = (ms = 500) => p.waitForTimeout(ms);
  const vai = async (h, ms = 900) => { await p.evaluate((x) => { location.hash = x; }, h); await w(ms); };
  const compra = async (slot, pos, cerca = '') => {
    await p.click(`[data-slot="${slot}"]`); await w(400);
    if (cerca) { await p.fill('#fs-cerca', cerca); await w(200); }
    const bt = await p.$$('#sheet [data-compra]:not([disabled]):not([hidden])');
    if (!bt.length) return false;
    await bt[Math.min(pos, bt.length - 1)].click(); await w(450); return true;
  };
  const scheda = () => p.evaluate(() => document.querySelector('#sheet .dopo-salvataggio')?.innerText || '');

  await p.goto(`${BASE}/#/`, { waitUntil: 'load' }); await w(1300);
  await p.click('[data-tab="up"]'); await w(250); await p.fill('#email', `${nome}@e.it`); await p.fill('#name', 'Alex'); await p.fill('#password', 'password123'); await p.click('#primary'); await w(1300);
  await vai('#/futsal', 1200);
  await p.fill('#fs-squadra', 'Titani Futsal'); await p.selectOption('#fs-cuore', 'murata');
  await p.click('#fs-iscriviti'); await w(1300);
  await compra('P:0', 0, 'tre fiori');
  await compra('D:0', 0, 'fiorita'); await compra('D:1', 0, 'fiorita');
  await p.click('[data-slot="A:0"]'); await w(400); await p.click('#sheet [data-ord="cr"]'); await w(300);
  const bt = await p.$$('#sheet [data-compra]:not([disabled]):not([hidden])'); await bt[0].click(); await w(450);
  await compra('D:2', 0); await compra('D:3', 99); await compra('A:1', 0); await compra('A:2', 99); await compra('A:3', 6);
  await p.click('.fs-campo [data-slot="A:0"]'); await w(400); await p.click('#sheet [data-az="capitano"]'); await w(350);
  await p.click('.fs-campo [data-slot="D:0"]'); await w(400); await p.click('#sheet [data-az="vice"]'); await w(350);
  et(!(await scheda()), `${nome}: prima di salvare non si chiede niente`);
  await p.click('#fs-salva'); await w(2600);
  const testo = await scheda();
  await p.screenshot({ path: path.join(USCITA, `futsal-notifiche-${nome}.png`) });
  return { p, w, testo, scheda, errori, chiudi: () => ctx.close() };
}

(async () => {
  fs.mkdirSync(USCITA, { recursive: true });
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }).catch(() => chromium.launch());

  // 1. browser Android: notifiche del browser + consiglio della schermata Home; «Sì» chiede una volta
  {
    const g = await giro(b, { nome: 'android', ua: ANDROID });
    et(/Vuoi attivare le notifiche push\?/.test(g.testo) && /FantaFutsal/.test(g.testo) && /mercato/.test(g.testo) && /formazione/.test(g.testo), `android: salvata la squadra sale la richiesta del futsal (${g.testo.slice(0, 80)})`);
    et(/notifiche del browser/.test(g.testo) && /Play Store/.test(g.testo) && /schermata Home/.test(g.testo), 'android: notifiche del browser e la schermata Home finché non c\'è sul Play Store');
    et(await g.p.evaluate(() => window.__chiesto === 0), 'android: la finestra del telefono non si apre da sola');
    await g.p.click('#sheet [data-push="si"]'); await g.w(1200);
    et(await g.p.evaluate(() => window.__chiesto === 1), 'android: «Sì» apre la finestra del telefono, una volta');
    et(!(await g.scheda()), 'android: e la scheda si chiude');
    et(g.errori.length === 0, `android: nessun errore JS${g.errori.length ? ' — ' + g.errori[0] : ''}`);
    await g.chiudi();
  }
  // 2. iPhone nel browser: prima la schermata Home, niente Play Store
  {
    const g = await giro(b, { nome: 'iphone-browser', ua: IPHONE });
    et(/Vuoi attivare le notifiche push\?/.test(g.testo) && /Aggiungi alla schermata Home/.test(g.testo) && !/Play Store/.test(g.testo), `iphone nel browser: i passi per la schermata Home (${g.testo.slice(0, 80)})`);
    await g.p.click('#sheet [data-push="no"]'); await g.w(700);
    et(!(await g.scheda()), 'iphone nel browser: «Non ora» la chiude');
    et(g.errori.length === 0, `iphone nel browser: nessun errore JS${g.errori.length ? ' — ' + g.errori[0] : ''}`);
    await g.chiudi();
  }
  // 3. app dello Store: solo la frase delle notifiche
  {
    const g = await giro(b, { nome: 'app', ua: IPHONE, nativa: true });
    et(/Attiva le notifiche/.test(g.testo) && /non perderti gli aggiornamenti sulla tua squadra/.test(g.testo) && !/browser/.test(g.testo) && !/Play Store/.test(g.testo) && !/schermata Home/.test(g.testo), `app: solo «attiva le notifiche» (${g.testo.slice(0, 80)})`);
    await g.p.click('#sheet [data-push="si"]'); await g.w(1200);
    et(await g.p.evaluate(() => window.__chiesto === 1), 'app: «Sì» chiede il permesso a iOS');
    et(g.errori.length === 0, `app: nessun errore JS${g.errori.length ? ' — ' + g.errori[0] : ''}`);
    await g.chiudi();
  }
  await b.close();
  for (const x of ok) console.log('  ok ', x);
  for (const x of ko) console.log('  NO ', x);
  console.log(`\nnotifiche futsal: ${ok.length} ok, ${ko.length} no — screenshot in ${USCITA}`);
  process.exit(ko.length ? 1 : 0);
})();
