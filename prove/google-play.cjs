/**
 * L'APP ANDROID SU GOOGLE PLAY (Alex, 09/12).
 *
 * Android nel browser: in Home il banner «Scarica l'app» porta a Google Play
 * col referrer del sito, e la ✕ lo toglie; nella presentazione c'e' il tasto
 * di Google Play; link.html (il link in bio) porta a Play col referrer di
 * Instagram. Dentro l'app (TWA), su iPhone e sul computer niente Play.
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:4173';
const ok = [], ko = []; const et = (c, t) => (c ? ok : ko).push(t);
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const DESKTOP = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const PLAY = 'https://play.google.com/store/apps/details?id=app.fantatitano.site';

async function contesto(b, ua, { onboarded = true, twa = false, barra = false } = {}) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: ua !== DESKTOP, hasTouch: true, serviceWorkers: 'block', userAgent: ua });
  await ctx.addInitScript(([onb, dentro, conBarra]) => {
    window.__SUPABASE_JS__ = '/tests/mock-supabase.js';
    localStorage.setItem('fcs:auth', 'supabase');
    localStorage.setItem('fcs:prefs', JSON.stringify({ onboarded: onb, guidaVista: true, theme: 'light' }));
    localStorage.setItem('fcs:supabase', JSON.stringify({ url: 'https://mock.supabase.co', key: 'mock-key-mock-key-mock' }));
    if (dentro) sessionStorage.setItem('ft.twa', '1');
    // l'app vera si apre a tutto schermo (display-mode: standalone); con la
    // barra del browser (impronta di assetlinks che manca) resta «browser»
    if (dentro && !conBarra) {
      const mm = window.matchMedia.bind(window);
      window.matchMedia = (q) => (/display-mode:\s*standalone/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } : mm(q));
    }
  }, [onboarded, twa, barra]);
  return ctx;
}

async function home(b, ua, nome, opz) {
  const ctx = await contesto(b, ua, opz);
  const p = await ctx.newPage(); p.on('dialog', (d) => d.accept()); const errori = []; p.on('pageerror', (e) => errori.push(e.message));
  const w = (ms = 700) => p.waitForTimeout(ms);
  await p.goto(`${BASE}/#/`, { waitUntil: 'load' }); await w(1300);
  await p.click('[data-tab="up"]'); await p.fill('#email', `${nome}@e.it`); await p.fill('#name', 'Alex');
  await p.fill('#password', 'password123'); await p.click('#primary'); await w(1200);
  // con la barra l'avviso compare alla prima schermata dopo l'accesso: lo si legge e si chiude
  const foglioBarra = await p.evaluate(() => !!document.querySelector('#sheet.on .barra-android'));
  if (foglioBarra) { await p.click('#sheet.on [data-sheet-chiudi]'); await w(500); }
  await p.click('[data-form="create"]'); await p.fill('#lname', 'Torneo'); await p.fill('#team', 'Prova FC');
  await p.click('#go-create'); await w(1400);
  await p.evaluate(() => { location.hash = '#/'; }); await w(1500);
  const banner = await p.evaluate(() => {
    const a = document.querySelector('#install-slot .install a.ok');
    return { c: !!document.querySelector('#install-slot .install'), href: a?.href || null, testo: document.querySelector('#install-slot')?.innerText.replace(/\s+/g, ' ') || '', barraDopo: !!document.querySelector('#sheet.on .barra-android') };
  });
  let sparito = null;
  if (banner.href) { await p.click('#install-slot #inst-no'); await w(500); sparito = await p.evaluate(() => !document.querySelector('#install-slot .install')); }
  await ctx.close();
  return { ...banner, barra: foglioBarra || banner.barraDopo, ripetuto: banner.barraDopo, sparito, errori };
}

async function intro(b, ua) {
  const ctx = await contesto(b, ua, { onboarded: false });
  const p = await ctx.newPage(); const errori = []; p.on('pageerror', (e) => errori.push(e.message));
  await p.goto(`${BASE}/#/`, { waitUntil: 'load' }); await p.waitForTimeout(1500);
  const tasti = await p.$$eval('.intro-appstore', (as) => as.map((a) => a.href));
  await ctx.close();
  return { tasti, errori };
}

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }).catch(() => chromium.launch());

  const a = await home(b, ANDROID, 'android');
  et(a.c && a.href && a.href.startsWith(PLAY), `Android: in Home il banner porta a Google Play (${a.href})`);
  et(a.href && decodeURIComponent(a.href).includes('referrer=utm_source=sito&utm_medium=banner'), 'col referrer del sito (utm_source=sito, utm_medium=banner)');
  et(/Scarica l'app/.test(a.testo) && /Google Play/.test(a.testo), `il testo dice Google Play («${a.testo.slice(0, 80)}»)`);
  et(a.sparito === true, 'la ✕ lo toglie');
  et(!a.errori.length, `nessun errore (${a.errori.join(' | ')})`);

  const t = await home(b, ANDROID, 'twa', { twa: true });
  et(!t.href, 'dentro l\'app Android (TWA) niente banner di Play');
  et(!t.barra, 'app Android a tutto schermo: niente avviso della barra');
  const tb = await home(b, ANDROID, 'twabarra', { twa: true, barra: true });
  et(tb.barra, 'app Android aperta con la barra del browser: l\'avviso con i passi');
  et(!tb.ripetuto, 'chiuso una volta, oggi non torna');
  et(!tb.errori.length, `app con la barra: nessun errore (${tb.errori.join(' | ')})`);
  const d = await home(b, DESKTOP, 'desktop');
  et(!d.href, 'sul computer niente banner di Play');

  const ia = await intro(b, ANDROID);
  et(ia.tasti.length === 1 && ia.tasti[0].startsWith(PLAY), `Android: nella presentazione il tasto di Google Play (${ia.tasti.join(', ')})`);
  const ii = await intro(b, IPHONE);
  et(ii.tasti.length === 1 && /apps\.apple\.com/.test(ii.tasti[0]), `iPhone: resta solo il tasto dell'App Store (${ii.tasti.join(', ')})`);
  et(!ia.errori.length && !ii.errori.length, 'presentazione senza errori');

  const ctx = await b.newContext({ userAgent: ANDROID, isMobile: true });
  const p = await ctx.newPage(); await p.goto(`${BASE}/link.html`, { waitUntil: 'load' }); await p.waitForTimeout(800);
  const l = await p.evaluate(() => ({ href: document.getElementById('and').href, t: document.getElementById('and-t').textContent + ' ' + document.getElementById('and-s').textContent, ios: document.getElementById('ios').parentNode.hidden }));
  et(l.href.startsWith(PLAY) && decodeURIComponent(l.href).includes('utm_source=instagram'), `link.html su Android: Google Play col referrer di Instagram (${l.href})`);
  et(/Google Play/.test(l.t) && l.ios, `voce dell'app per Android, quella dell'iPhone nascosta («${l.t}»)`);
  await ctx.close();
  await b.close();

  for (const x of ok) console.log('  ok  ', x);
  for (const x of ko) console.log('  KO  ', x);
  console.log(`google-play: ${ok.length} ok, ${ko.length} KO`);
  process.exit(ko.length ? 1 : 0);
})();
