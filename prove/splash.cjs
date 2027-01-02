/**
 * La prima schermata: la corona che si riempie (Alex, 28/12).
 *
 * Prima la disegnava app.js: finche' i moduli non erano arrivati restava lo
 * schermo vuoto, con poca rete per quasi sei secondi. Adesso sta dentro
 * index.html, prima dei fogli di stile. Qui si guarda che:
 *   - si veda anche se stili e moduli non arrivano ancora;
 *   - corona e scritta siano dentro la pagina (niente richieste a parte),
 *     centrate e non deformate;
 *   - la corona avanzi e non torni mai indietro, e copra l'app finche' non e'
 *     disegnata; poi sparisca del tutto e si possa toccare;
 *   - chi apre il futsal trovi il pallone, e solo se il futsal l'ha gia' visto;
 *   - se l'app non parte, la corona si tolga e lasci il tasto «Ripara l'app»;
 *   - con un app.js vecchio rimasto in memoria non resti bloccata.
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:4173';
const ok = [], ko = []; const et = (c, t) => (c ? ok : ko).push(t);

const prepara = (ctx, futsal) => ctx.addInitScript((fs) => {
  window.__SUPABASE_JS__ = '/tests/mock-supabase.js';
  localStorage.setItem('fcs:auth', 'supabase');
  localStorage.setItem('fcs:prefs', JSON.stringify({ onboarded: true, guidaVista: true, theme: 'dark' }));
  localStorage.setItem('fcs:supabase', JSON.stringify({ url: 'https://mock.supabase.co', key: 'mock-key-mock-key-mock' }));
  if (fs) { localStorage.setItem('fcs:futsal', '1'); localStorage.setItem('fcs:futsal:visto', '1'); }
}, futsal);
const misura = (p) => p.evaluate(() => {
  const v = document.getElementById('velo-avvio'); if (!v) return null;
  const r = (e) => { const b = e.getBoundingClientRect(); return { w: b.width, h: b.height, x: b.left + b.width / 2, l: b.left, r: b.right, t: b.top, b: b.bottom }; };
  const pieno = v.querySelectorAll('i')[1], cs = getComputedStyle(pieno), sv = [...v.querySelectorAll('svg')].filter((s) => getComputedStyle(s).display !== 'none');
  return { velo: r(v), corona: r(pieno), scritte: sv.map(r), vb: sv[0]?.viewBox.baseVal.width / sv[0]?.viewBox.baseVal.height, colore: cs.backgroundColor,
    data: /url\("data:/.test(cs.maskImage + cs.webkitMaskImage), manca: Number((pieno.style.clipPath.match(/inset\(([\d.]+)%/) || [])[1] ?? 94), larga: innerWidth, alta: innerHeight };
});

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }).catch(() => chromium.launch());
  const nuovo = (vp, extra = {}) => b.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block', ...extra });

  // 1) senza stili e senza moduli la corona c'e' gia'
  {
    const ctx = await nuovo({ width: 390, height: 844 }); await prepara(ctx);
    const fermi = []; await ctx.route(/\/(styles|src|design)\//, (r) => { fermi.push(r); });
    const p = await ctx.newPage(); await p.goto(`${BASE}/`, { waitUntil: 'commit' });
    const dipinta = await p.waitForFunction(() => performance.getEntriesByName('first-contentful-paint').length > 0 && document.getElementById('velo-avvio'), null, { timeout: 4000 }).then(() => true, () => false);
    const m = await misura(p);
    et(dipinta && m && m.corona.w > 150, `si dipinge prima di stili e moduli (${fermi.length} file ancora fermi)`);
    await ctx.close();
  }

  // 2) avanza, copre, sparisce
  for (const [nome, vp, extra] of [['telefono', { width: 390, height: 844 }, {}], ['stretto', { width: 320, height: 568 }, {}], ['meno movimento', { width: 390, height: 844 }, { reducedMotion: 'reduce' }]]) {
    const ctx = await nuovo(vp, extra); await prepara(ctx);
    await ctx.route('**/tests/mock-supabase.js', async (r) => { await new Promise((k) => setTimeout(k, 1800)); await r.continue(); });
    const p = await ctx.newPage(); const errori = []; p.on('pageerror', (e) => errori.push(e.message));
    await p.goto(`${BASE}/#/`, { waitUntil: 'commit' }); await p.waitForSelector('#velo-avvio');
    const giri = []; let m = null;
    for (let i = 0; i < 60; i++) { const x = await misura(p).catch(() => null); if (!x) break; m = m || x; giri.push(100 - x.manca); if (i === 12) m = x; await p.waitForTimeout(100); }
    et(m.velo.w >= m.larga && m.velo.h >= m.alta, `${nome}: copre tutto lo schermo`);
    et(m.data, `${nome}: la corona e' dentro la pagina, non una richiesta`);
    et(Math.abs(m.corona.x - m.larga / 2) < 1 && m.scritte.length === 1 && Math.abs(m.scritte[0].x - m.larga / 2) < 1, `${nome}: corona e scritta centrate, una scritta sola`);
    et(m.scritte[0].t > m.corona.b && m.scritte[0].l >= 0 && m.scritte[0].r <= m.larga, `${nome}: la scritta sta sotto e dentro lo schermo`);
    et(Math.abs(m.corona.w / m.corona.h - 400 / 346) < 0.02 && Math.abs(m.scritte[0].w / m.scritte[0].h - m.vb) < 0.05, `${nome}: niente e' schiacciato`);
    et(giri.every((v, i) => !i || v >= giri[i - 1]) && giri[giri.length - 1] > giri[0] && giri.some((v) => v >= 60 && v < 100), `${nome}: avanza e non torna indietro (${[...new Set(giri.map(Math.round))].join(' ')})`);
    et(await p.waitForSelector('#velo-avvio', { state: 'detached', timeout: 5000 }).then(() => true, () => false), `${nome}: ad app pronta sparisce`);
    const tocca = await p.evaluate(() => { const e = document.querySelector('[data-tab="up"]'); if (!e) return false; const r = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); });
    et(tocca, `${nome}: e sotto c'e' l'accesso, che si tocca`);
    et(!errori.length, `${nome}: nessun errore JS ${errori[0] || ''}`);
    await ctx.close();
  }

  // 3) il futsal
  for (const [visto, atteso] of [[true, 'rgb(255, 75, 43)'], [false, 'rgb(217, 245, 31)']]) {
    const ctx = await nuovo({ width: 390, height: 844 }); await prepara(ctx, visto);
    await ctx.route('**/tests/mock-supabase.js', async (r) => { await new Promise((k) => setTimeout(k, 1500)); await r.continue(); });
    const p = await ctx.newPage(); await p.goto(`${BASE}/#/futsal`, { waitUntil: 'commit' }); await p.waitForSelector('#velo-avvio'); await p.waitForTimeout(300);
    const m = await misura(p); et(m?.colore === atteso && m.scritte.length === 1, `futsal ${visto ? 'gia\' visto: il pallone rosso' : 'mai visto: la corona'} (${m?.colore})`);
    await ctx.close();
  }

  // 4) l'app non parte: il tasto per ripararla si vede e si tocca
  {
    const ctx = await nuovo({ width: 390, height: 844 }); await prepara(ctx); await ctx.addInitScript(() => localStorage.setItem('fcs:riparata', String(Date.now())));
    await ctx.route('**/src/app.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: 'throw new Error("rotta")' }));
    const p = await ctx.newPage(); await p.goto(`${BASE}/`, { waitUntil: 'commit' });
    await p.waitForSelector('#ripara-app', { timeout: 6000 }).catch(() => {});
    const via = await p.waitForSelector('#velo-avvio', { state: 'detached', timeout: 3000 }).then(() => true, () => false);
    et(via && await p.isVisible('#ripara-app'), 'se l\'app non parte la corona lascia il posto a «Ripara l\'app»');
    await ctx.close();
  }
  // 5) pagina nuova e app.js vecchio in memoria: la corona si toglie lo stesso
  {
    const ctx = await nuovo({ width: 390, height: 844 }); await prepara(ctx); await ctx.addInitScript(() => Object.defineProperty(window, '__avvio', { get: () => undefined, set: () => {} }));
    const p = await ctx.newPage(); await p.goto(`${BASE}/`, { waitUntil: 'commit' }); await p.waitForSelector('#velo-avvio');
    et(await p.waitForSelector('#velo-avvio', { state: 'detached', timeout: 8000 }).then(() => true, () => false), 'con un app.js vecchio la corona non resta bloccata');
    await ctx.close();
  }
  await b.close();
  for (const t of ok) console.log('  ok  ' + t);
  for (const t of ko) console.log('  KO  ' + t);
  console.log(ko.length ? `${ko.length} problemi` : 'nessun problema');
  process.exit(ko.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
