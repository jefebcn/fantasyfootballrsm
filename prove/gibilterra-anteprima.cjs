/**
 * FANTATITANO GIBRALTAR, L'ANTEPRIMA (scripts/costruisci-gibilterra.mjs). Copia della prova di Malta.
 *
 * Costruisce il sito di Gibilterra in una cartella a parte e lo apre come lo apre
 * un visitatore di gibraltar.fantatitano.site: iscrizione, lega, asta, poi le
 * schermate principali. Guarda che sia in inglese, con le squadre di Gibilterra e
 * il backend finto (niente richieste al database vero), senza errori; poi la lega pubblica.
 * Non usa BASE: il sito lo serve da se'.
 *
 *   node prove/gibilterra-anteprima.cjs     (SCHERMATE=1 lascia gli screenshot in $USCITA)
 */
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'); const os = require('os'); const path = require('path');
const REPO = path.resolve(__dirname, '..');
const SITO = fs.mkdtempSync(path.join(os.tmpdir(), 'gibilterra-'));
const USCITA = process.env.USCITA || os.tmpdir();
const TIPI = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const ok = [], ko = []; const et = (c, t) => (c ? ok : ko).push(t);

(async () => {
  execFileSync(process.execPath, [path.join(REPO, 'scripts', 'costruisci-gibilterra.mjs'), SITO], { stdio: 'ignore' });
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }).catch(() => chromium.launch());
  const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', colorScheme: 'dark', locale: 'en-GB', timezoneId: 'Europe/Gibraltar' });
  const fuori = [];
  await ctx.route(/^https?:\/\//, async (r) => {
    const u = new URL(r.request().url());
    if (u.hostname.endsWith('.invalid')) return r.abort(); // il finto indirizzo del database: non esiste apposta
    if (u.hostname !== 'gibilterra.local') { fuori.push(u.hostname); return r.abort(); }
    let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(SITO, p);
    if (!f.startsWith(SITO) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    return r.fulfill({ status: 200, body: fs.readFileSync(f), contentType: TIPI[path.extname(f)] || 'application/octet-stream' });
  });
  const p = await ctx.newPage(); p.on('dialog', (d) => d.accept());
  const errori = []; p.on('pageerror', (e) => errori.push(e.message));
  const w = (ms = 700) => p.waitForTimeout(ms);
  const foto = async (n) => { if (process.env.SCHERMATE) await p.screenshot({ path: path.join(USCITA, `gibilterra-${n}.png`) }); };

  await p.goto('http://gibilterra.local/', { waitUntil: 'load' }); await w(1300);
  et(await p.evaluate(() => document.documentElement.lang) === 'en', 'la pagina e\' in inglese');
  et(await p.evaluate(() => document.documentElement.dataset.theme === 'light' && getComputedStyle(document.body).backgroundColor !== 'rgb(0, 0, 0)'), 'sempre chiaro, anche col telefono in modalita\' scura');
  et(await p.evaluate(() => !document.querySelector('.mt-avviso')), 'sul login niente avviso sopra i tasti');
  et(await p.evaluate(() => !!document.querySelector('.mt-marchio')), 'il marchio di Gibilterra (castello) al posto della corona');
  await foto('0-presentazione');
  const intro = await p.evaluate(() => ({ video: !!document.querySelector('#intro-video source[src="media/intro.mp4"]'), testo: document.querySelector('.intro')?.innerText || '' }));
  et(intro.video, 'la presentazione col video');
  et(!/futsal/i.test(intro.testo), 'nella presentazione niente futsal di San Marino');
  for (let i = 0; i < 6 && await p.$('.intro'); i++) { await p.click(i < 2 ? '[data-next]' : '[data-skip]').catch(() => {}); await w(700); }
  await foto('0-accesso');
  await p.click('[data-tab="up"]'); await w(250);
  await p.fill('#email', 'prova@e.gi'); await p.fill('#name', 'Prova'); await p.fill('#password', 'password123'); await p.click('#primary'); await w(1200);
  await p.getByText('Private', { exact: true }).first().click().catch(() => {}); await w(400); // con la lega pubblica si apre su «Public»
  await p.click('[data-form="create"]'); await w(250);
  et(!(await p.evaluate(() => localStorage.getItem('fcs:mock') || '')).includes('password123'), 'la password non resta in chiaro nel browser');
  await p.fill('#lname', 'Rock Friends'); await p.fill('#team', 'Rock United'); await p.click('#go-create'); await w(1400);
  et(await p.evaluate(() => !!document.querySelector('.mt-avviso')), 'dentro l\'app c\'e\' l\'avviso dell\'anteprima');
  await p.evaluate(() => { location.hash = '#/lega'; }); await w(700); await p.click('#draft').catch(() => {}); await w(2200);
  await p.evaluate(() => { location.hash = '#/'; }); await w(1200);
  await foto('1-home');
  await p.evaluate(() => { location.hash = '#/listone'; }); await w(1200);
  const listone = await p.evaluate(() => document.body.innerText);
  et(/Lincoln Red Imps|Mons Calpe|Glacis|Europa Point/.test(listone), 'il listone ha le squadre di Gibilterra');
  et(!/Tre Fiori|La Fiorita|Tre Penne|Virtus/.test(listone), 'nel listone niente squadre sammarinesi');
  await foto('2-listone');
  await p.evaluate(() => { location.hash = '#/calendario'; }); await w(1200);
  et(/Lincoln Red Imps|St Joseph|Magpies|Lynx/.test(await p.evaluate(() => document.body.innerText)), 'il calendario e\' quello di Gibilterra');
  await foto('3-calendario');
  await p.evaluate(() => { location.hash = '#/rosa'; }); await w(1200);
  await foto('4-rosa');
  // la lega pubblica che c'e' gia' per tutti (gibilterra/avvio.js): si entra senza codice e la rosa si fa dal negozio
  await p.evaluate(() => { location.hash = '#/leghe'; }); await w(1000);
  await p.getByText('Public', { exact: true }).first().click().catch(() => {}); await w(800);
  et(/FantaTitano\s+Gibraltar League/i.test(await p.evaluate(() => document.querySelector('[data-pubblica]')?.innerText || '')), 'c\'e\' la lega pubblica, da cui si entra senza codice');
  await p.click('[data-pubblica]').catch(() => {}); await w(500);
  await p.fill('#team', 'Rock United').catch(() => {}); await p.click('#go-entra').catch(() => {}); await w(1500);
  await p.evaluate(() => { location.hash = '#/negozio'; }); await w(1200);
  await p.click('[data-compra]:not([disabled])').catch(() => {}); await w(1200);
  et(/Bought for/.test(await p.evaluate(() => document.body.innerText)), 'nella lega pubblica il negozio vende (prezzi dal listone di Gibilterra)');
  await foto('5-negozio');
  await p.evaluate(() => { location.hash = '#/voti'; }); await w(1200);
  et(!/ratings not in yet/.test(await p.evaluate(() => document.body.innerText)), 'i voti dei referti ci sono anche per chi non e\' giudice');
  // tutto in inglese (Alex, 1/12): un giro sulle pagine, niente parole italiane a schermo
  const IT = /(^|[^a-zà-ù'-])(della|delle|degli|nella|sulla|dalla|giornata|giornate|squadra|squadre|giocatore|giocatori|crediti|formazione|formazioni|classifica|voti|tocca|scegli|nessun|nessuna|ancora|sono|più|già|anche|perché|quando|ogni|questa|questo|puoi|hai|serve|alla|alle|non|che|una|è|cosa|tutte|tutti|lega|leghe|partita|partite|impostazioni|indietro|salva|annulla|chiudi|esci|cancella)(?=$|[^a-zà-ù'-])/i;
  const italiano = new Map(); const malta = new Map();
  const raccogli = async (dove) => {
    const testi = await p.evaluate(() => {
      const out = []; const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
      while ((n = tw.nextNode())) { const s = n.nodeValue.trim(); if (s && !['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(n.parentElement?.tagName)) out.push(s); }
      document.querySelectorAll('[placeholder],[aria-label],[title]').forEach((e) => ['placeholder', 'aria-label', 'title'].forEach((a) => { const v = e.getAttribute(a); if (v) out.push(v); }));
      return out;
    });
    for (const s of testi) { if (IT.test(s) && !italiano.has(s)) italiano.set(s, dove); if (/Malt[ae]|\bMFA\b|Valletta/.test(s) && !malta.has(s)) malta.set(s, dove); }
  };
  const giocatore = await p.evaluate(() => (document.querySelector('[data-vendi]') || {}).dataset?.vendi || 'lincoln_1');
  for (const r of ['', 'rosa', 'rosa/formazione', 'calendario', 'classifica', 'voti', 'formazioni', 'listone', 'negozio', `giocatore/${giocatore}`, `confronto/${giocatore}`,
    'regolamento', 'regole', 'scheda', 'impostazioni', 'impostazioni/avanzate', 'scambi', 'privacy', 'termini', 'archiviazione', 'licenze', 'cancella-account',
    'mercato', 'leghe', 'lega', 'gestione', 'squadra', 'guida', 'pronostici']) {
    await p.evaluate((h) => { location.hash = '#/' + h; }, r); await w(900); await raccogli('#/' + r);
    for (const bt of (await p.$$('.seg button, .chips button')).slice(0, 5)) { await bt.click({ timeout: 1500 }).catch(() => {}); await w(250); await raccogli('#/' + r + ' (schede)'); }
  }
  for (const pag of ['privacy.html', 'termini.html', 'cancella-account.html', 'assistenza.html']) { await p.goto(`http://gibilterra.local/${pag}`); await w(300); await raccogli(pag); }
  et(italiano.size === 0, `niente italiano a schermo (${[...italiano].slice(0, 6).map(([s, d]) => `${d}: «${s.slice(0, 70)}»`).join(' | ')})`);
  et(malta.size === 0, `niente Malta a schermo (${[...malta].slice(0, 6).map(([s, d]) => `${d}: «${s.slice(0, 70)}»`).join(' | ')})`);
  if (process.env.ITALIANO) console.log(JSON.stringify([...italiano], null, 1));
  if (process.env.MANCANTI) console.log('frasi senza inglese:', JSON.stringify(await p.evaluate(() => window.__mancanti || []), null, 1));
  // spagnolo (Alex, 2/12): stessa app in src-es/, si sceglie in Impostazioni (qui direttamente nelle preferenze)
  await p.evaluate(() => { const pr = JSON.parse(localStorage.getItem('fcs:prefs') || '{}'); pr.lingua = 'es'; localStorage.setItem('fcs:prefs', JSON.stringify(pr)); });
  await p.goto('http://gibilterra.local/#/'); await p.reload(); await w(1500);
  et(await p.evaluate(() => document.documentElement.lang) === 'es', 'in spagnolo la pagina e\' in spagnolo');
  const IT_ES = new RegExp(IT.source.replace('|una|', '|'), 'i');
  const italianoEs = new Map(); const ingleseEs = new Map(); let spagnolo = 0;
  const EN = /(^|[^a-z'-])(the|your|round|squad|line-up|players?|league|credits|points|fixtures|settings|close|save|cancel)(?=$|[^a-z'-])/i;
  for (const r of ['', 'rosa', 'rosa/formazione', 'calendario', 'classifica', 'voti', 'formazioni', 'listone', 'negozio', 'impostazioni', 'leghe', 'lega', 'mercato', 'squadra', 'guida']) {
    await p.evaluate((h) => { location.hash = '#/' + h; }, r); await w(900);
    const testi = await p.evaluate(() => { const out = []; const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
      while ((n = tw.nextNode())) { const s = n.nodeValue.trim(); if (s && !['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(n.parentElement?.tagName)) out.push(s); } return out; });
    if (['', 'listone', 'calendario', 'impostazioni'].includes(r)) await foto(`6-es-${r || 'home'}`);
    spagnolo += testi.filter((s) => /\b(jornada|plantilla|alineación|clasificación|portero)\b/i.test(s)).length;
    for (const s of testi) { if (IT_ES.test(s) && !italianoEs.has(s)) italianoEs.set(s, r); if (EN.test(s) && !/FantaTitano|Gibraltar Football League|Rock United|Rock Friends/.test(s) && !ingleseEs.has(s)) ingleseEs.set(s, r); }
  }
  et(spagnolo > 5, `in spagnolo si vede lo spagnolo di Spagna (jornada, plantilla, portero: ${spagnolo} scritte)`);
  et(italianoEs.size === 0, `in spagnolo niente italiano (${[...italianoEs].slice(0, 6).map(([s, d]) => `#/${d}: «${s.slice(0, 60)}»`).join(' | ')})`);
  if (process.env.MANCANTI) console.log('in spagnolo, frasi passate a t() senza voce:', JSON.stringify(await p.evaluate(() => window.__mancanti || []), null, 1));
  // le frasi fisse tradotte nel codice arrivano a t() gia' in spagnolo: conta solo quelle rimaste in italiano
  const mancantiEs = (await p.evaluate(() => window.__mancanti || [])).filter((x) => IT_ES.test(x));
  et(mancantiEs.length === 0, `in spagnolo nessuna frase italiana senza traduzione (${mancantiEs.slice(0, 5).join(' | ')})`);
  if (process.env.INGLESE) console.log('inglese in spagnolo:', JSON.stringify([...ingleseEs], null, 1));
  await p.evaluate(() => { const pr = JSON.parse(localStorage.getItem('fcs:prefs') || '{}'); pr.lingua = 'en'; localStorage.setItem('fcs:prefs', JSON.stringify(pr)); });
  await p.reload(); await w(1000);
  // «Delete profile» funziona anche senza server: via il profilo e le sue squadre
  await p.goto('http://gibilterra.local/#/impostazioni'); await w(1200);
  await p.click('[data-act="elimina-profilo"]').catch(() => {}); await w(600);
  await p.click('[data-conferma="si"]').catch(() => {}); await w(1500);
  et(!(await p.evaluate(() => localStorage.getItem('fcs:mock') || '')).includes('prova@e.gi'), 'cancellare il profilo toglie account e squadre dal browser');
  et(errori.length === 0, `nessun errore nella pagina (${errori.slice(0, 2).join(' | ')})`);
  et(fuori.length === 0, `nessuna richiesta fuori dal sito (${[...new Set(fuori)].join(', ')})`);
  await b.close();
  fs.rmSync(SITO, { recursive: true, force: true });
  ok.forEach((t) => console.log('  ok', t)); ko.forEach((t) => console.log('  NO', t));
  process.exit(ko.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
