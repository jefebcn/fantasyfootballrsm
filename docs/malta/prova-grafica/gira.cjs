// Prova grafica FantaTitano Malta: l'app vera con dati, colori, logo e lingua maltesi serviti al volo.
// Prima: python3 docs/malta/prova-grafica/genera.py . /tmp/malta-prova  (vedi genera.py)
const fs = require('fs'); const path = require('path');
const { chromium } = require(require.resolve('playwright', { paths: [path.resolve(__dirname, '../../..')] }));
const QUI = __dirname; const REPO = path.resolve(QUI, '../../..'); const SERVE = process.env.MALTA_PROVA || '/tmp/malta-prova'; const OUT = path.join(SERVE, 'shot'); fs.mkdirSync(OUT, { recursive: true });
const SOST = { '/src/data.js': 'data.js', '/src/listone-dati.js': 'listone-dati.js', '/src/listone-extra.js': 'listone-extra.js',
  '/src/calendario-dati.js': 'calendario-dati.js', '/src/eventi-dati.js': 'eventi-dati.js', '/src/lingua.js': 'lingua.js', '/mt/en.js': 'en.js', '/media/sfondo-titano.jpg': '../media/malta/sfondo-valletta.jpg', '/media/sfondo-titano-notte.jpg': '../media/malta/sfondo-valletta.jpg' };
const SCHERMATE = (process.env.SCHERMATE || 'home:#/,rosa:#/rosa,formazione:#/rosa/formazione,classifica:#/classifica,calendario:#/calendario,voti:#/voti,listone:#/listone').split(',').map((s) => s.split(/:(.*)/s));
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: Number(process.env.DSF || 1), isMobile: true, hasTouch: true, serviceWorkers: 'block', locale: 'en-GB', timezoneId: 'Europe/Malta' });
  await ctx.route(/^https?:\/\/app\.local\/(src\/(data|listone-dati|listone-extra|calendario-dati|eventi-dati|lingua)\.js|mt\/en\.js|media\/sfondo-titano(-notte)?\.jpg)(\?.*)?$/, (r) => {
    const p = new URL(r.request().url()).pathname;
    r.fulfill({ status: 200, contentType: SOST[p].endsWith('.jpg') ? 'image/jpeg' : 'text/javascript', body: fs.readFileSync(SOST[p].startsWith('../') ? path.join(REPO, SOST[p].slice(3)) : path.join(SERVE, SOST[p])) });
  });
  await ctx.route(/^https?:\/\/app\.local\/media\/stemmi\/([a-z]+)(-mini)?\.webp/, (r) => { const id = /stemmi\/([a-z]+)/.exec(r.request().url())[1]; const f = path.join(SERVE, 'stemmi', id + '.png'); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, contentType: 'image/png', body: fs.readFileSync(f) }); });
  await ctx.clock.setFixedTime(new Date('2026-12-01T12:00:00+01:00'));
  const skin = fs.readFileSync(path.join(QUI, 'tema.css'), 'utf8');
  await ctx.addInitScript((skin) => {
    window.__SUPABASE_JS__ = '/tests/mock-supabase.js';
    localStorage.setItem('fcs:auth', 'supabase');
    if (!localStorage.getItem('fcs:prefs')) localStorage.setItem('fcs:prefs', JSON.stringify({ onboarded: true, guidaVista: true, theme: 'light', lingua: 'en' }));
    localStorage.setItem('fcs:supabase', JSON.stringify({ url: 'https://mock.supabase.co', key: 'mock-key-mock-key-mock' }));
    const metti = () => {
      const s = document.createElement('style'); s.textContent = skin; document.head.appendChild(s);
      const cambia = () => document.querySelectorAll('i.marchio:not([data-mt])').forEach((i) => {
        i.dataset.mt = 1; i.style.cssText = 'background:none;-webkit-mask:none;mask:none;width:auto;height:auto;font-style:normal';
        i.innerHTML = '<span class="mt-marchio"><span class="mt-riga"><span class="mt-croce"></span><span class="mt-nome">FANTA<b>TITANO</b></span></span><span class="mt-motto">Fantasy Football of Malta League</span></span>';
      });
      const GG = { lun: 'Mon', mar: 'Tue', mer: 'Wed', gio: 'Thu', ven: 'Fri', sab: 'Sat', dom: 'Sun' };
      const testi = () => { const tw = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT); let n; while ((n = tw.nextNode())) { const v = n.nodeValue; let x = v.replace(/\b(lun|mar|mer|gio|ven|sab|dom) (\d)/g, (m, g, d) => `${GG[g]} ${d}`).replace('Voto Titano', 'Malta Rating').replace(/^Calcio$/, 'Football'); if (x !== v) n.nodeValue = x; } };
      new MutationObserver(() => { cambia(); testi(); }).observe(document.documentElement, { childList: true, subtree: true }); cambia();
    };
    if (document.head) metti(); else document.addEventListener('DOMContentLoaded', metti);
  }, skin);
  const p = await ctx.newPage(); p.on('dialog', (d) => d.accept());
  const errori = []; p.on('pageerror', (e) => errori.push(e.message));
  const w = (ms = 700) => p.waitForTimeout(ms);
  const mancanti = new Set(); const raccogli = async () => (await p.evaluate(() => { const m = window.__mancanti || []; window.__mancanti = []; return m; })).forEach((x) => mancanti.add(x));
  await p.goto('http://app.local/#/', { waitUntil: 'load' }); await w(1300);
  if (process.env.SPLASH) await p.screenshot({ path: path.join(OUT, '0-accesso.png') });
  await raccogli();
  await p.click('[data-tab="up"]'); await w(250);
  await p.fill('#email', 'alex@e.it'); await p.fill('#name', 'Alex'); await p.fill('#password', 'password123'); await p.click('#primary'); await w(1200);
  await raccogli();
  await p.click('[data-form="create"]'); await w(250);
  await p.fill('#lname', 'Valletta Friends'); await p.fill('#team', 'Il-Kavallieri'); await p.click('#go-create'); await w(1400);
  await p.evaluate(() => { location.hash = '#/lega'; }); await w(700); await p.click('#draft').catch(() => {}); await w(2200);
  await raccogli();
  let i = 1;
  for (const [nome, hash] of SCHERMATE) {
    await p.evaluate((h) => { location.hash = h; }, hash); await w(1200);
    if (process.env.ISPEZIONA) console.log(nome, await p.evaluate((ys) => ys.map((y) => { const e = document.elementFromPoint(200, y); const st = e && getComputedStyle(e); return `${y}: ${e?.tagName}.${[...(e?.classList || [])].join('.')} bg=${st?.backgroundImage} ${st?.backgroundColor}`; }), process.env.ISPEZIONA.split(',').map(Number)));
    await p.screenshot({ path: path.join(OUT, `${i++}-${nome}.png`) });
    await raccogli();
    if (nome === 'classifica') { const t = await p.$('text=League'); if (t) { await t.click(); await w(1000); await p.screenshot({ path: path.join(OUT, `${i++}-campionato.png`) }); await raccogli(); } }
  }
  if (process.env.MENU) { await p.evaluate(() => { location.hash = '#/'; }); await w(800); await p.click('[data-open-drawer]').catch(() => {}); await w(600); await p.screenshot({ path: path.join(OUT, `${i++}-menu.png`) }); await raccogli(); }
  fs.writeFileSync(path.join(SERVE, 'mancanti.json'), JSON.stringify([...mancanti], null, 1));
  console.log('mancanti', mancanti.size, 'errori', errori.length, errori.slice(0, 3));
  await b.close();
})();
