// Sfida di Natale 3: la Coppia di Natale (#/natale/coppia, migrazione 104).
//
// Anna crea la coppia e prende il codice; Bruno, senza account, apre il link
// #/natale/coppia?c=CODICE: passa dall'iscrizione e torna sulla pagina, vede
// «Anna ti invita» ed entra. Ognuno scarta il suo pacco (3 dei 30 della
// migrazione) e ne tiene uno; il compagno vede la scelta dell'altro. Una
// coppia completa non si lascia. A coppie chiuse la classifica mostra anche le
// altre: a pari punti (la 14ª non ha referti) prima chi ha finito prima.
// La pagina di Natale del futsal mette la sfida 3 in cima e le sfide finite in
// fondo. Schermata a 375 di larghezza senza sbordare.
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:4173';
const OUT = process.env.USCITA || '/tmp';
const sql = fs.readFileSync(`${__dirname}/../supabase/migrations/104-natale-coppia.sql`, 'utf8');
const gruppo = sql.match(/select 3, 'A', unnest\(array\[([^\]]+)\]/)[1].match(/'([^']+)'/g).map((x) => x.slice(1, -1));
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }).catch(() => chromium.launch());
  const ko = [];
  const vero = (c, m) => { if (!c) ko.push(m); };
  const err = [];
  const telefono = async (mock, prefs) => {
    const ctx = await b.newContext({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    await ctx.addInitScript(({ mock, prefs }) => {
      window.__SUPABASE_JS__ = '/tests/mock-supabase.js';
      localStorage.setItem('fcs:auth', 'supabase');
      localStorage.setItem('fcs:supabase', JSON.stringify({ url: 'https://mock.supabase.co', key: 'mock-key-mock-key-mock' }));
      if (prefs && !localStorage.getItem('fcs:prefs')) localStorage.setItem('fcs:prefs', prefs);
      if (mock && !sessionStorage.getItem('seminato')) { localStorage.setItem('fcs:mock', mock); sessionStorage.setItem('seminato', '1'); }
      // la sfida è aperta: si mette il 16/12 alle 13
      const Vero = Date; const salto = Date.parse('2026-12-16T12:00:00Z') - Vero.now();
      Date = class extends Vero { constructor(...a) { super(...(a.length ? a : [Vero.now() + salto])); } static now() { return Vero.now() + salto; } };
    }, { mock, prefs });
    const p = await ctx.newPage(); p.on('dialog', (d) => d.accept());
    p.on('pageerror', (e) => err.push(e.message));
    return p;
  };
  const w = (p, ms = 500) => p.waitForTimeout(ms);
  const db = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('fcs:mock')).tables);
  const scrivi = (p, fn, arg) => p.evaluate(({ fn, arg }) => {
    const s = JSON.parse(localStorage.getItem('fcs:mock'));
    new Function('s', 'arg', fn)(s, arg);
    localStorage.setItem('fcs:mock', JSON.stringify(s));
  }, { fn, arg });
  const iscrivi = async (p, email, nome) => {
    await p.click('[data-tab="up"]'); await w(p, 250);
    await p.fill('#email', email); await p.fill('#name', nome); await p.fill('#password', 'password123'); await p.click('#primary'); await w(p, 1500);
  };
  const scarta = async (p, quale) => {
    await p.click('[data-apri]'); await w(p, 1300);
    const carte = await p.$$eval('[data-carta]', (x) => x.map((e) => e.dataset.carta));
    vero(carte.length === 3 && new Set(carte).size === 3 && carte.every((c) => gruppo.includes(c)), `pacco: carte ${carte}`);
    await p.click(`[data-carta="${carte[quale]}"]`); await w(p, 250);
    await p.click('[data-tieni]'); await w(p, 900);
    return carte[quale];
  };

  // 1. Anna si iscrive, apre la pagina e crea la coppia
  const anna = await telefono(null, JSON.stringify({ onboarded: true, guidaVista: true, theme: 'system' }));
  await anna.goto(`${BASE}/#/login`, { waitUntil: 'load' }); await w(anna, 1200);
  await iscrivi(anna, 'anna@e.it', 'Anna');
  vero(gruppo.length === 30, `nel gruppo della migrazione ${gruppo.length} giocatori invece di 30`);
  await scrivi(anna, `s.tables.natale_sfide = [{ sfida: 3, nome: 'Coppia di Natale', apre_at: '2026-12-15T00:00:00Z', chiude_at: '2026-12-19T13:50:00Z' }];
    s.tables.natale_gruppo = arg.map((c) => ({ sfida: 3, reparto: 'A', carta: c })); s.tables.natale_pacchi = []; s.tables.natale_coppie = [];`, gruppo);
  await anna.evaluate(() => { location.hash = '#/natale/coppia'; }); await anna.reload({ waitUntil: 'load' }); await w(anna, 1600);
  vero((await anna.evaluate(() => location.hash)) === '#/natale/coppia', `Anna senza lega finisce su ${await anna.evaluate(() => location.hash)}`);
  vero(!!(await anna.$('[data-crea]')), 'manca «Crea la coppia»');
  await anna.screenshot({ path: `${OUT}/coppia-vuota.png`, fullPage: true });
  await anna.click('[data-crea]'); await w(anna, 900);
  const codice = await anna.$eval('.nt-codice b', (x) => x.textContent.trim()).catch(() => '');
  vero(/^[A-Z0-9]{6}$/.test(codice), `codice della coppia: «${codice}»`);
  vero(!!(await anna.$('[data-invita]')) && !!(await anna.$('[data-lascia]')), 'da sola mancano «Invita un amico» e «Lascia la coppia»');
  await anna.screenshot({ path: `${OUT}/coppia-attesa.png`, fullPage: true });
  // «Invita un amico» condivide fantatitano.site/coppia?c=…&da=…: una pagina vera
  // (coppia.html) con l'anteprima della sfida, che le chat non leggono dopo il #
  await anna.evaluate(() => { navigator.share = (d) => { window.__condiviso = d; return Promise.resolve(); }; });
  await anna.click('[data-invita]'); await w(anna, 300);
  const condiviso = await anna.evaluate(() => window.__condiviso?.text || '');
  const linkCondiviso = (condiviso.match(/https?:\/\/\S+\/coppia\?\S+/) || [''])[0];
  const qInvito = new URL(linkCondiviso || 'http://x/').searchParams;
  vero(qInvito.get('c') === codice && /^[A-Za-z0-9_-]{6,64}$/.test(qInvito.get('da') || ''), `link condiviso: «${linkCondiviso || condiviso}»`);
  vero(!linkCondiviso.includes('#'), `il link condiviso ha ancora il #: ${linkCondiviso}`);
  const tenutaAnna = await scarta(anna, 1);

  // 2. Bruno apre il link senza account: iscrizione, poi torna alla coppia
  const bruno = await telefono(JSON.stringify({ ...JSON.parse(await anna.evaluate(() => localStorage.getItem('fcs:mock'))), userId: null }));
  const pagina = await bruno.request.get(`${BASE}/coppia.html`).then((r) => r.text());
  vero(pagina.includes('og:image" content="https://fantatitano.site/media/natale/coppia-anteprima.jpg'), 'coppia.html senza l\'immagine di anteprima');
  // il link vero (in locale /coppia.html: la riscrittura /coppia → /coppia.html e' di Vercel)
  await bruno.goto(`${BASE}/coppia.html?${qInvito.toString()}`, { waitUntil: 'load' }); await w(bruno, 1400);
  // chi apre per la prima volta vede la presentazione: conta che il codice sia tenuto da parte
  const tenuto = await bruno.evaluate(() => localStorage.getItem('fcs:coppia') || '');
  vero(tenuto.includes(codice), `dal link (${await bruno.evaluate(() => location.href)}) il codice non resta da parte: «${tenuto}»`);
  vero(!(await bruno.evaluate(() => location.pathname)).includes('coppia'), 'il link resta su coppia.html invece di entrare nell\'app');
  if (await bruno.$('[data-tab="up"]')) await iscrivi(bruno, 'bruno@e.it', 'Bruno');
  else { await bruno.evaluate(() => { location.hash = '#/login'; }); await w(bruno, 800); await iscrivi(bruno, 'bruno@e.it', 'Bruno'); }
  await w(bruno, 800);
  vero((await bruno.evaluate(() => location.hash)).startsWith('#/natale/coppia'), `dopo l'iscrizione Bruno è su ${await bruno.evaluate(() => location.hash)}`);
  const invito = await bruno.$eval('.nt-invito', (x) => x.textContent).catch(() => '');
  vero(/Anna/.test(invito), `manca «Anna ti invita»: «${invito}»`);
  await bruno.screenshot({ path: `${OUT}/coppia-invito.png`, fullPage: true });
  await bruno.click('[data-entra]'); await w(bruno, 1000);
  const due = await bruno.$eval('.nt-due', (x) => x.textContent).catch(() => '');
  vero(/Bruno/.test(due) && /Anna/.test(due), `coppia di Bruno: «${due}»`);
  const vede = await bruno.$eval('.nt-coppia.fatta', (x) => x.textContent).catch(() => '');
  const P = await bruno.evaluate(async (id) => (await import('/src/state.js')).base.players.find((x) => x.id === id)?.name, tenutaAnna);
  vero(vede.includes(P), `Bruno non vede la scelta di Anna (${P}): «${vede}»`);
  const lascia = await bruno.evaluate(async () => { const r = await import('/src/backend.js'); try { await r.nataleCoppiaLascia(3); return 'lasciata'; } catch (e) { return e.message; } });
  vero(/non si cambia/.test(lascia), `una coppia di due si lascia: ${lascia}`);
  const tenutaBruno = await scarta(bruno, 0);
  const coppia = ((await db(bruno)).natale_coppie || [])[0];
  vero(coppia && coppia.b && coppia.a !== coppia.b, `nel database: ${JSON.stringify(coppia)}`);
  await bruno.screenshot({ path: `${OUT}/coppia-fatta.png`, fullPage: true });
  const largo = await bruno.evaluate(() => document.documentElement.scrollWidth);
  vero(largo <= 375, `la pagina sborda: ${largo}px`);
  const troncati = await bruno.$$eval('.nt-carta b, .nt-sf-t b', (x) => x.filter((e) => e.scrollWidth > e.clientWidth + 1).length);
  vero(troncati === 0, `${troncati} nomi troncati`);

  const insieme = await bruno.$eval('.nt-insieme', (x) => x.textContent).catch(() => '');
  vero(/Ti ha invitato Anna/.test(insieme), `Bruno non vede chi l'ha invitato: «${insieme}»`);
  const scelte = await bruno.$$eval('.nt-scelte li', (x) => x.map((e) => e.textContent));
  vero(scelte.length === 2 && scelte.every((t) => !/deve ancora/.test(t)), `le due scelte nella coppia di Bruno: ${scelte}`);

  // 2b. Anna (stesso database) vede che ha invitato Bruno; da proprietaria lo
  // vede anche nel pannello admin, scheda Attività
  const comune = JSON.parse(await bruno.evaluate(() => localStorage.getItem('fcs:mock'))).tables;
  await anna.evaluate((t) => { const s = JSON.parse(localStorage.getItem('fcs:mock')); s.tables = t; Object.assign(t.profiles.find((x) => x.id === s.userId), { is_admin: true, is_owner: true });
    // Eva ha scartato il pacco da sola, senza coppia: nel pannello va col suo nome (105)
    const eva = { ...t, profiles: [...t.profiles, { id: 'eva', display_name: 'Eva' }], natale_pacchi: [...t.natale_pacchi, { user_id: 'eva', sfida: 3, reparto: 'A', carte: ['x1', 'x2', 'x3'], scelta: null, aperto_at: new Date().toISOString() }] };
    // Bruno non ha ancora scelto quando Anna apre la pagina: sceglie dopo, dal suo telefono
    eva.natale_pacchi = eva.natale_pacchi.map((x) => (x.user_id !== s.userId && x.sfida === 3 ? { ...x, scelta: null, scelto_at: null } : x));
    s.tables = eva; localStorage.setItem('fcs:mock', JSON.stringify(s)); }, comune);
  await anna.reload({ waitUntil: 'load' }); await w(anna, 1600);
  const diAnna = await anna.$eval('.nt-insieme', (x) => x.textContent).catch(() => '');
  vero(/Hai invitato Bruno/.test(diAnna), `Anna non vede che ha invitato Bruno: «${diAnna}»`);
  const primaScelta = await anna.$eval('.nt-scelte', (x) => x.textContent).catch(() => '');
  vero(/deve ancora/.test(primaScelta), `prima della scelta di Bruno: «${primaScelta}»`);
  // Bruno sceglie mentre la pagina di Anna resta aperta: senza ricaricare, entro 20 secondi la vede
  const diBruno = comune.natale_pacchi.find((x) => x.user_id === comune.natale_coppie[0].b && x.sfida === 3 && x.reparto === 'A');
  await anna.evaluate((b) => { Object.assign(globalThis.__MOCK_TABELLE__.natale_pacchi.find((x) => x.user_id === b.user_id && x.sfida === 3 && x.reparto === 'A'), { scelta: b.scelta, scelto_at: b.scelto_at }); }, diBruno);
  await anna.waitForFunction(() => !/deve ancora/.test(document.querySelector('.nt-scelte')?.textContent || ''), null, { timeout: 25000 }).catch(() => {});
  const dopo = await anna.$eval('.nt-scelte', (x) => x.textContent).catch(() => '');
  vero(!/deve ancora/.test(dopo), `Anna non vede la scelta di Bruno senza ricaricare: «${dopo}»`);
  await anna.evaluate(() => { location.hash = '#/admin/console'; }); await w(anna, 1500);
  await anna.click('[data-atab="attivita"]'); await w(anna, 1800);
  const adm = await anna.$eval('.adm-coppie', (x) => x.textContent).catch(() => '');
  vero(/Anna/.test(adm) && /Bruno/.test(adm) && /entrato/.test(adm) && !/non ha ancora scelto/.test(adm), `nel pannello admin la coppia Anna-Bruno: «${adm.replace(/\s+/g, ' ')}»`);
  const soli = await anna.$eval('.adm-soli', (x) => x.textContent).catch(() => '');
  vero(/Eva/.test(soli) && !/Anna|Bruno/.test(soli), `nel pannello admin i senza coppia: «${soli.replace(/\s+/g, ' ')}»`);
  await anna.$eval('.adm-coppie', (x) => x.scrollIntoView({ block: 'center' })).catch(() => {}); await anna.screenshot({ path: `${OUT}/coppia-admin.png` });

  // 2c. Carla il link non ce l'ha: scrive il codice di Dario a mano
  const conDario = { ...comune, profiles: [...comune.profiles, { id: 'dario', display_name: 'Dario' }], natale_coppie: [...comune.natale_coppie, { sfida: 3, codice: 'DARIO1', a: 'dario', b: null }] };
  const carla = await telefono(JSON.stringify({ tables: conDario, userId: null }), JSON.stringify({ onboarded: true, guidaVista: true, theme: 'system' }));
  await carla.goto(`${BASE}/#/login`, { waitUntil: 'load' }); await w(carla, 1200);
  await iscrivi(carla, 'carla@e.it', 'Carla');
  await carla.evaluate(() => { location.hash = '#/natale/coppia'; }); await w(carla, 1600);
  await carla.fill('#nt-cod', 'dario1'); await carla.click('[data-codice] button'); await w(carla, 1200);
  const diCarla = await carla.$eval('.nt-insieme', (x) => x.textContent).catch(() => '');
  vero(/Ti ha invitato Dario/.test(diCarla), `col codice scritto a mano Carla non entra: «${diCarla}»`);

  // 3. a sfida aperta la classifica degli altri non si vede
  const prima = await bruno.evaluate(async () => (await import('/src/backend.js')).nataleClassificaCoppie(3));
  vero(prima.length === 1 && prima[0].mio, `a sfida aperta la classifica mostra ${prima.length} coppie`);

  // 4. si chiude: entra un'altra coppia, Ezio + Fede, che ha finito prima
  await scrivi(bruno, `s.tables.natale_sfide[0].chiude_at = '2026-12-16T11:00:00Z';
    s.tables.profiles.push({ id: 'ezio', display_name: 'Ezio' }, { id: 'fede', display_name: 'Fede' });
    s.tables.natale_coppie.push({ sfida: 3, codice: 'EZFE01', a: 'ezio', b: 'fede' });
    s.tables.natale_pacchi.push({ user_id: 'ezio', sfida: 3, reparto: 'A', carte: [arg[0], 'x1', 'x2'], scelta: arg[0], scelto_at: '2026-12-15T10:00:00Z' },
      { user_id: 'fede', sfida: 3, reparto: 'A', carte: [arg[1], 'x1', 'x2'], scelta: arg[1], scelto_at: '2026-12-15T11:00:00Z' });`, [tenutaAnna, tenutaBruno]);
  await bruno.reload({ waitUntil: 'load' }); await w(bruno, 1600);
  const righe = await bruno.$$eval('.nt-riga', (x) => x.map((e) => e.textContent));
  vero(righe.length === 2, `classifica a coppie chiuse: ${righe.length} righe`);
  vero(/Ezio/.test(righe[0] || ''), `a pari punti prima chi ha finito prima: ${righe[0]}`);
  vero(!(await bruno.$('[data-crea], [data-entra], [data-lascia]')), 'a coppie chiuse restano i tasti della coppia');
  await bruno.screenshot({ path: `${OUT}/coppia-chiusa.png`, fullPage: true });

  // 5. la pagina di Natale del futsal (Anna, che la guida l'ha già vista):
  // la sfida 3 in cima, le finite in fondo
  await anna.evaluate(() => { location.hash = '#/futsal/natale'; }); await w(anna, 1600);
  const ordine = await anna.$$eval('main.natale > *', (x) => x.map((e) => e.getAttribute('href') || e.className || e.tagName));
  const iCoppia = ordine.indexOf('#/natale/coppia'); const iColpo = ordine.indexOf('#/natale/colpo');
  const iRegali = ordine.findIndex((c) => /nt-testa/.test(c));
  vero(iCoppia === 0, `la Coppia non è in cima: ${ordine.join(' | ')}`);
  vero(iColpo > iCoppia && iRegali > iColpo, `le sfide finite non sono in fondo: ${ordine.join(' | ')}`);
  await anna.screenshot({ path: `${OUT}/coppia-natale-futsal.png`, fullPage: true });

  vero(err.length === 0, `errori nella pagina: ${err.join(' | ')}`);
  await b.close();
  if (ko.length) { console.log('KO\n - ' + ko.join('\n - ')); process.exit(1); }
  console.log('OK coppia');
})();
