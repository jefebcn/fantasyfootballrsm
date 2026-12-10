/**
 * Gli sponsor partner (101, Alex 10/12): «Con il sostegno di».
 *
 * Perché esiste: fino al 10/12 l'app mostrava uno sponsor solo, il più
 * recente. Il secondo sponsor (Il Matterello) paga meno di Pepitos: con la
 * regola di prima, arrivando dopo, gli avrebbe preso la fascia grande e la
 * cornice. Qui si guarda che:
 *   - il principale tiene la fascia grande e la cornice anche se un partner
 *     è più recente;
 *   - i partner stanno nella fila piccola, in Home e nel futsal, marcata
 *     come sponsorizzata;
 *   - la fila si conta a parte ('fila', 'fila_futsal'), una vista al giorno;
 *   - il menu porta alla pagina «I nostri sponsor», con tutti, contata sul
 *     posto 'pagina';
 *   - senza partner la fila non c'è (nessuno spazio vuoto).
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:4173';
const USCITA = process.env.USCITA || '/tmp';
const ok = [], ko = []; const et = (c, t) => (c ? ok : ko).push(t);
const giorno = (scarto) => { const d = new Date(); d.setDate(d.getDate() + scarto); return d.toISOString().slice(0, 10); };

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }).catch(() => chromium.launch());
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await ctx.addInitScript(() => {
    window.__SUPABASE_JS__ = '/tests/mock-supabase.js';
    localStorage.setItem('fcs:auth', 'supabase');
    localStorage.setItem('fcs:prefs', JSON.stringify({ onboarded: true, guidaVista: true, theme: 'dark' }));
    localStorage.setItem('fcs:supabase', JSON.stringify({ url: 'https://mock.supabase.co', key: 'mock-key-mock-key-mock' }));
  });
  await ctx.route(/pepitos\.example|matterello\.example/, (r) => r.abort());
  const p = await ctx.newPage(); p.on('dialog', (d) => d.accept());
  p.on('popup', (pg) => pg.close().catch(() => {}));
  const errori = []; p.on('pageerror', (e) => errori.push(e.message));
  const w = (ms = 450) => p.waitForTimeout(ms);
  await p.goto(`${BASE}/#/`, { waitUntil: 'load' }); await w(1300);
  await p.click('[data-tab="up"]'); await w(250);
  await p.fill('#email', 'a@e.it'); await p.fill('#name', 'Conti25'); await p.fill('#password', 'password123'); await p.click('#primary'); await w(1000);
  await p.click('[data-form="create"]'); await w(250);
  await p.fill('#lname', 'Torneo Titano'); await p.fill('#team', 'Hasta El Roxy'); await p.click('#go-create'); await w(1400);

  // Senza partner: la fascia del principale, e nessuna fila che aspetta.
  const metti = (righe) => p.evaluate((righe) => {
    const s = JSON.parse(localStorage.getItem('fcs:mock'));
    s.tables.sponsor = righe; s.tables.sponsor_conteggi = [];
    localStorage.setItem('fcs:mock', JSON.stringify(s));
  }, righe);
  const PRINC = { id: 'aaaaaaaa-0000-4000-8000-000000000001', nome: 'Pepitos Eyewear', claim: 'Occhiali da sole e da vista', logo_url: '/media/sponsor/pepitos.png',
    link: 'https://pepitos.example/', dal: giorno(-9), al: null, attivo: true, livello: 'principale', cornice: true, colore: '#111111',
    scritta_url: '/media/sponsor/pepitos-scritta-bianca.png', simbolo_url: '/media/sponsor/pepitos-occhiali.png' };
  const PART = { id: 'aaaaaaaa-0000-4000-8000-000000000002', nome: 'Il Matterello', claim: 'Piada e cibarie · Dogana', logo_url: '/media/sponsor/matterello-simbolo.png',
    link: 'https://matterello.example/', dal: giorno(0), al: null, attivo: true, livello: 'partner', cornice: false };
  await metti([PRINC]);
  await p.reload({ waitUntil: 'load' }); await w(1600);
  await p.evaluate(() => { location.hash = '#/classifica'; }); await w(400);
  await p.evaluate(() => { location.hash = '#/'; }); await w(900);
  et(!!(await p.$('.spon')) && !(await p.$('.prt-fila')), 'senza partner c\'è la fascia del principale e nessuna fila');

  // Il partner arriva DOPO (dal = oggi): l'elenco è in ordine di data, ma la
  // fascia grande resta di chi la paga.
  await metti([PART, PRINC]);
  await p.reload({ waitUntil: 'load' }); await w(1600);
  await p.evaluate(() => { location.hash = '#/'; }); await w(900);
  const home = await p.evaluate(() => {
    const spon = document.querySelector('.spon'); const fila = document.querySelector('.prt-fila');
    const chip = fila?.querySelector('.prt-chip');
    return { spon: spon?.querySelector('.spon-txt b')?.innerText || '', fila: !!fila, testa: fila?.querySelector('.prt-testa')?.innerText || '',
      chip: chip?.innerText || '', rel: chip?.getAttribute('rel') || '', href: chip?.getAttribute('href') || '', tutti: fila?.querySelector('.prt-testa a')?.getAttribute('href') || '',
      dopoFascia: !!spon && spon.nextElementSibling === fila };
  });
  et(/Pepitos/.test(home.spon), `la fascia grande resta del principale ("${home.spon}")`);
  et(home.fila && /sostegno/i.test(home.testa), `il partner sta nella fila «Con il sostegno di» ("${home.testa.replace(/\n/g, ' ')}")`);
  et(/Matterello/.test(home.chip) && /sponsored/.test(home.rel) && home.href === 'https://matterello.example/', `con il suo nome e il collegamento sponsorizzato (${home.chip} rel="${home.rel}")`);
  et(home.dopoFascia, 'subito sotto la fascia del principale');
  et(home.tutti === '#/sponsor', 'e «tutti» porta alla pagina sponsor');
  await p.evaluate(() => document.querySelector('.prt-fila').scrollIntoView({ block: 'center' })); await w(300);
  await p.screenshot({ path: `${USCITA}/sponsor-partner-home.png` }).catch(() => {});

  // La cornice resta del principale.
  await p.evaluate(() => { location.hash = '#/rosa/formazione'; }); await w(1400);
  const cornice = await p.evaluate(() => document.querySelector('.spon-cornice')?.innerText || '');
  et(/Occhiali/.test(cornice) && !/Matterello/.test(cornice), 'la cornice della formazione resta del principale');

  // I CONTI. Una vista della fila per il partner, la Home per il principale;
  // si ridisegna tre volte e non si muove niente.
  await p.evaluate(() => { location.hash = '#/classifica'; }); await w(500);
  await p.evaluate(() => { location.hash = '#/'; }); await w(900);
  await p.reload({ waitUntil: 'load' }); await w(1600);
  const conti = () => p.evaluate(() => (JSON.parse(localStorage.getItem('fcs:mock')).tables.sponsor_conteggi || []));
  const riga = (cc, id, posto) => cc.find((r) => r.sponsor_id === id && (r.posto || 'home') === posto);
  let cc = await conti();
  et(riga(cc, PART.id, 'fila')?.viste === 1, `la fila conta una vista per il partner (${JSON.stringify(riga(cc, PART.id, 'fila'))})`);
  et(!riga(cc, PART.id, 'home'), 'e al partner non si conta la fascia grande');
  et(!riga(cc, PRINC.id, 'fila'), 'e al principale non si conta la fila');
  await p.click('.prt-chip'); await w(700);
  cc = await conti();
  et(riga(cc, PART.id, 'fila')?.tocchi === 1, 'il tocco sulla fila si conta');

  // Il contatore stesso non conta la fila a un principale, né la Home a un
  // partner: lo si chiama a mano, come potrebbe chiunque abbia la chiave.
  await p.evaluate(async ([a, b]) => { const B = await import('/src/backend.js'); await B.segnaSponsor(a, 'vista', 'fila'); await B.segnaSponsor(b, 'vista', 'home'); }, [PRINC.id, PART.id]); await w(300);
  cc = await conti();
  et(!riga(cc, PRINC.id, 'fila') && !riga(cc, PART.id, 'home'), 'il contatore non scambia i posti fra principale e partner');

  // IL MENU porta alla pagina, che li ha tutti.
  await p.evaluate(() => { location.hash = '#/'; }); await w(800);
  await p.click('[data-open-drawer]'); await w(500);
  const menu = await p.evaluate(() => document.querySelector('.a-drawer .d-spon')?.innerText.replace(/\n/g, ' ') || '');
  et(/Pepitos/.test(menu) && /Matterello/.test(menu), `in fondo al menu ci sono tutti ("${menu}")`);
  await p.evaluate(() => document.querySelector('.a-drawer .d-spon').scrollIntoView({ block: 'end' })); await w(300);
  await p.screenshot({ path: `${USCITA}/sponsor-partner-menu.png` }).catch(() => {});
  await p.click('.a-drawer .d-spon'); await w(1000);
  const pagina = await p.evaluate(() => ({ hash: location.hash, big: document.querySelector('.spg-big')?.innerText || '', img: document.querySelector('.spg-big img')?.getAttribute('src') || '',
    card: [...document.querySelectorAll('.spg-card:not(.vuoto)')].map((c) => c.innerText.replace(/\n/g, ' ')) }));
  et(pagina.hash === '#/sponsor', 'il menu apre la pagina sponsor');
  et(/Occhiali/.test(pagina.big) && /scritta/.test(pagina.img), `in alto il principale, con la sua scritta (${pagina.img})`);
  et(pagina.card.length === 1 && /Matterello/.test(pagina.card[0]) && /Dogana/.test(pagina.card[0]), `sotto i partner (${JSON.stringify(pagina.card)})`);
  await p.screenshot({ path: `${USCITA}/sponsor-partner-pagina.png` }).catch(() => {});
  cc = await conti();
  et(riga(cc, PRINC.id, 'pagina')?.viste === 1 && riga(cc, PART.id, 'pagina')?.viste === 1, 'la pagina conta una vista per ognuno');

  // IL FUTSAL: la stessa fila, contata a parte.
  await p.evaluate(() => { localStorage.setItem('fcs:fs-benvenuto', '1'); location.hash = '#/futsal'; }); await w(1600);
  for (let i = 0; i < 4 && !(await p.$('.prt-fila')); i++) { const salta = await p.$('text=/^\\s*salta\\s*$/i'); if (!salta) break; await salta.click(); await w(700); }
  const fs = await p.evaluate(() => ({ posto: document.querySelector('.prt-fila')?.dataset.posto || '', chip: document.querySelector('.prt-chip')?.innerText || '' }));
  et(fs.posto === 'fila_futsal' && /Matterello/.test(fs.chip), `nella Home del futsal c'è la fila (${JSON.stringify(fs)})`);
  cc = await conti();
  et(riga(cc, PART.id, 'fila_futsal')?.viste === 1, 'contata a parte dalla fila del calcio');

  // La console: il livello si sceglie, e il partner ha i suoi conti per posto.
  await p.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('fcs:mock'));
    Object.assign(s.tables.profiles.find((x) => x.id === s.userId), { is_admin: true, is_owner: true });
    localStorage.setItem('fcs:mock', JSON.stringify(s));
    location.hash = '#/admin/console';
  });
  await p.reload({ waitUntil: 'load' }); await w(2000);
  await p.evaluate(() => { const t = [...document.querySelectorAll('[data-atab]')].find((x) => x.dataset.atab === 'sponsor'); if (t) t.click(); }); await w(800);
  const cons = await p.evaluate(() => ({ select: !!document.querySelector('#sp-livello'), testo: document.querySelector('.adm-sp')?.innerText || '' }));
  et(cons.select, 'la console ha la scelta del livello');
  et(/partner: fila piccola/.test(cons.testo) && /Fila in Home: 1 vista · 1 tocco/.test(cons.testo) && /Fila nel futsal: 1 vista/.test(cons.testo),
    'e per il partner mostra la fila in Home e nel futsal');
  // Un partner nuovo dalla console: si salva come partner.
  await p.fill('#sp-nome', 'Bar Prova'); await p.selectOption('#sp-livello', 'partner'); await p.click('#sp-salva'); await w(1200);
  const salvato = await p.evaluate(() => JSON.parse(localStorage.getItem('fcs:mock')).tables.sponsor.find((x) => x.nome === 'Bar Prova'));
  et(salvato?.livello === 'partner', `salvato dalla console come partner (${salvato?.livello})`);

  et(errori.length === 0, `nessun errore JS${errori.length ? ' — ' + errori[0] : ''}`);
  await b.close();
  for (const t of ok) console.log('  ok  ' + t);
  for (const t of ko) console.log('  KO  ' + t);
  console.log(ko.length ? `${ko.length} problemi` : 'nessun problema');
  process.exit(ko.length ? 1 : 0);
})();
