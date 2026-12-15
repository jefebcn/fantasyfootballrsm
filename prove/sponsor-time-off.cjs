/**
 * Time Off e il ciclo della cornice (106, Alex 15/12).
 *
 * Si guarda che:
 *   - nella Home del calcio Time Off non c'è (solo il Matterello nella fila);
 *   - nella Home del futsal c'è, a fianco del Matterello;
 *   - la cornice di TUTTE le formazioni (calcio e futsal) è quella del giorno
 *     nel ciclo 4 Time Off · 4 Pepitos · 2 Matterello, la stessa nei due giochi;
 *   - riaprendo l'app lo stesso giorno non cambia;
 *   - chi esce dal ciclo lascia il posto al prossimo;
 *   - lo sponsor comprato per la lega batte il ciclo, nel calcio;
 *   - il contatore conta la cornice anche ai partner, e non la fila del
 *     calcio a uno solo del futsal.
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:4173';
const USCITA = process.env.USCITA || '/tmp';
const ok = [], ko = []; const et = (c, t) => (c ? ok : ko).push(t);
const giorno = (scarto) => { const d = new Date(); d.setDate(d.getDate() + scarto); return d.toISOString().slice(0, 10); };

(async () => {
  const { turnoCornice, giornoSanMarino } = await import('../src/ciclo-cornice.js');
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }).catch(() => chromium.launch());
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', deviceScaleFactor: Number(process.env.DSF) || 1 });
  await ctx.addInitScript(() => {
    window.__SUPABASE_JS__ = '/tests/mock-supabase.js';
    localStorage.setItem('fcs:auth', 'supabase');
    localStorage.setItem('fcs:prefs', JSON.stringify({ onboarded: true, guidaVista: true, theme: 'dark' }));
    localStorage.setItem('fcs:supabase', JSON.stringify({ url: 'https://mock.supabase.co', key: 'mock-key-mock-key-mock' }));
  });
  await ctx.route(/pepitos\.example|matterello\.example|timeoff\.example/, (r) => r.abort());
  const p = await ctx.newPage(); p.on('dialog', (d) => d.accept());
  p.on('popup', (pg) => pg.close().catch(() => {}));
  const errori = []; p.on('pageerror', (e) => errori.push(e.message));
  const w = (ms = 450) => p.waitForTimeout(ms);
  await p.goto(`${BASE}/#/`, { waitUntil: 'load' }); await w(1300);
  await p.click('[data-tab="up"]'); await w(250);
  await p.fill('#email', 'a@e.it'); await p.fill('#name', 'Conti25'); await p.fill('#password', 'password123'); await p.click('#primary'); await w(1000);
  await p.click('[data-form="create"]'); await w(250);
  await p.fill('#lname', 'Torneo Titano'); await p.fill('#team', 'Hasta El Roxy'); await p.click('#go-create'); await w(1400);

  const PRINC = { id: 'aaaaaaaa-0000-4000-8000-000000000001', nome: 'Pepitos Eyewear', claim: 'Occhiali da sole e da vista', logo_url: '/media/sponsor/pepitos.png',
    link: 'https://pepitos.example/', dal: giorno(-9), al: null, attivo: true, livello: 'principale', cornice: true, colore: '#111111',
    scritta_url: '/media/sponsor/pepitos-scritta-bianca.png', simbolo_url: '/media/sponsor/pepitos-occhiali.png', cornice_giorni: 4, cornice_ordine: 2 };
  const MATT = { id: 'aaaaaaaa-0000-4000-8000-000000000002', nome: 'Il Matterello', claim: 'Piada e cibarie · Dogana', logo_url: '/media/sponsor/matterello-simbolo.png',
    link: 'https://matterello.example/', dal: giorno(-5), al: null, attivo: true, livello: 'partner', cornice: true, colore: '#e5af01', cornice_giorni: 2, cornice_ordine: 3,
    scritta_url: '/media/sponsor/matterello-scritta.png', simbolo_sx_url: '/media/sponsor/matterello-piada.png', simbolo_url: '/media/sponsor/matterello-rotolo.png' };
  const TOFF = { id: 'aaaaaaaa-0000-4000-8000-000000000003', nome: 'Time Off', claim: 'Coffee bar & pub · Borgo Maggiore', logo_url: '/media/sponsor/timeoff.png',
    link: 'https://timeoff.example/', dal: giorno(0), al: null, attivo: true, livello: 'partner', cornice: true, colore: '#040519',
    scritta_url: '/media/sponsor/timeoff-scritta-bianca.png', simbolo_url: '/media/sponsor/timeoff-birra.png', simbolo_sx_url: '/media/sponsor/timeoff-burger.png',
    solo_futsal: true, cornice_giorni: 4, cornice_ordine: 1 };
  const atteso = (righe) => turnoCornice(righe.map((r) => ({ id: r.id, dal: r.dal, corniceGiorni: r.cornice_giorni || 0, corniceOrdine: r.cornice_ordine || 99 })), giornoSanMarino(new Date()))?.id;
  const metti = (righe) => p.evaluate((righe) => {
    const s = JSON.parse(localStorage.getItem('fcs:mock'));
    s.tables.sponsor = righe; s.tables.sponsor_conteggi = [];
    localStorage.setItem('fcs:mock', JSON.stringify(s));
    localStorage.setItem('fcs:fs-benvenuto', '1');
    localStorage.removeItem('fcs:sponsor-visto');   // la vista del giorno si ricomincia a contare
  }, righe);
  const tutti = [TOFF, MATT, PRINC];
  await metti(tutti);
  await p.reload({ waitUntil: 'load' }); await w(1600);
  await p.evaluate(() => { location.hash = '#/classifica'; }); await w(400);
  await p.evaluate(() => { location.hash = '#/'; }); await w(900);

  // HOME DEL CALCIO: solo il Matterello nella fila
  const fila = await p.evaluate(() => [...document.querySelectorAll('.prt-fila .prt-chip')].map((c) => c.innerText));
  et(fila.length === 1 && /Matterello/.test(fila[0]), `nella Home del calcio Time Off non c'è (${JSON.stringify(fila)})`);

  const corniceCalcio = async () => {
    await p.evaluate(() => { location.hash = '#/rosa/formazione'; }); await w(1400);
    return p.evaluate(() => document.querySelector('.spon-cornice')?.dataset.sponsor || '');
  };
  const corniceFutsal = async (foto) => {
    await p.evaluate(() => { location.hash = '#/futsal'; }); await w(1600);
    for (let i = 0; i < 4 && !(await p.$('.prt-fila')); i++) { const salta = await p.$('text=/^\\s*salta\\s*$/i'); if (!salta) break; await salta.click(); await w(700); }
    const chip = await p.evaluate(() => [...document.querySelectorAll('.prt-fila .prt-chip')].map((c) => c.innerText).join(' | '));
    if (foto) { await p.evaluate(() => document.querySelector('.prt-fila')?.scrollIntoView({ block: 'center' })); await w(300); await p.screenshot({ path: `${USCITA}/sponsor-time-off-fila.png` }).catch(() => {}); }
    await p.evaluate(() => { location.hash = '#/futsal/squadra'; }); await w(1400);
    if (await p.$('#fs-iscriviti')) { await p.fill('#fs-squadra', 'MagicTrip'); await p.click('#fs-iscriviti'); await w(1400); }
    if (foto) await p.screenshot({ path: `${USCITA}/${foto}.png` }).catch(() => {});
    return { chip, sp: await p.evaluate(() => document.querySelector('.spon-cornice')?.dataset.sponsor || '') };
  };

  // OGGI: la stessa cornice, quella del ciclo, nel calcio e nel futsal
  const oggi = atteso(tutti);
  const c1 = await corniceCalcio();
  const f1 = await corniceFutsal('sponsor-time-off-1');
  et(/Matterello/.test(f1.chip) && /Time Off/.test(f1.chip), `nella Home del futsal Time Off sta a fianco del Matterello (${f1.chip})`);
  et(c1 === oggi && f1.sp === oggi, `oggi la cornice è quella del ciclo, nel calcio e nel futsal (atteso ${oggi}: ${c1} / ${f1.sp})`);
  await p.reload({ waitUntil: 'load' }); await w(1600);
  et((await corniceCalcio()) === oggi, 'riaprendo l\'app lo stesso giorno non cambia');

  // CHI ESCE DAL CICLO lascia il posto: si toglie, uno alla volta, chi ha la
  // cornice oggi, e si guarda che arrivi il prossimo previsto (cosi' si vedono
  // tutti e tre, qualunque sia il giorno della prova)
  let giro = tutti.slice(); const visti = new Set([oggi]);
  for (let i = 0; i < 2; i++) {
    giro = giro.map((r) => (r.id === atteso(giro) ? { ...r, cornice_giorni: 0 } : r));
    await metti(giro); await p.reload({ waitUntil: 'load' }); await w(1600);
    const dopo = atteso(giro); visti.add(dopo);
    const c = await corniceCalcio(); const f = await corniceFutsal(`sponsor-ciclo-${i + 2}`);
    et(c === dopo && f.sp === dopo, `fuori uno dal ciclo, arriva il prossimo (${dopo}: ${c} / ${f.sp})`);
  }
  et(visti.size === 3, 'si sono visti tutti e tre');
  const testo = await p.evaluate(() => document.querySelector('.spon-cornice')?.innerText || '');
  et(testo.length > 0, 'la cornice ha il suo nome');

  // LO SPONSOR DELLA LEGA batte il ciclo, nel calcio
  const lega = await p.evaluate(() => JSON.parse(localStorage.getItem('fcs:mock')).tables.leagues?.[0]?.id || '');
  const DILEGA = { id: 'aaaaaaaa-0000-4000-8000-000000000009', nome: 'Bar della Lega', dal: giorno(-1), al: null, attivo: true, livello: 'principale', cornice: true, colore: '#333333', lega_id: lega };
  await metti([...tutti, DILEGA]); await p.reload({ waitUntil: 'load' }); await w(1600);
  et(lega && (await corniceCalcio()) === DILEGA.id, 'lo sponsor comprato per la lega tiene la sua cornice');

  // I CONTI
  await metti(tutti); await p.reload({ waitUntil: 'load' }); await w(1600);
  await corniceCalcio(); await corniceFutsal();
  const cc = await p.evaluate(() => (JSON.parse(localStorage.getItem('fcs:mock')).tables.sponsor_conteggi || []));
  const riga = (id, posto) => cc.find((r) => r.sponsor_id === id && (r.posto || 'home') === posto);
  et(riga(oggi, 'formazione')?.viste >= 1 && riga(oggi, 'futsal')?.viste >= 1, `la cornice si conta a chi l'ha oggi, anche partner (${JSON.stringify([riga(oggi, 'formazione'), riga(oggi, 'futsal')])})`);
  et(riga(TOFF.id, 'fila_futsal')?.viste === 1, 'la fila del futsal si conta a Time Off');
  await p.evaluate(async (id) => { const B = await import('/src/backend.js'); await B.segnaSponsor(id, 'vista', 'fila'); await B.segnaSponsor(id, 'vista', 'home'); }, TOFF.id); await w(300);
  const cc2 = await p.evaluate(() => (JSON.parse(localStorage.getItem('fcs:mock')).tables.sponsor_conteggi || []));
  et(!cc2.find((r) => r.sponsor_id === TOFF.id && (r.posto === 'fila' || r.posto === 'home')), 'né la fila del calcio né la fascia in Home a un partner solo del futsal');

  et(errori.length === 0, `nessun errore JS${errori.length ? ' — ' + errori[0] : ''}`);
  await b.close();
  for (const t of ok) console.log('  ok  ' + t);
  for (const t of ko) console.log('  KO  ' + t);
  console.log(ko.length ? `${ko.length} problemi` : 'nessun problema');
  process.exit(ko.length ? 1 : 0);
})();
