/**
 * COSA FANNO LE PERSONE (076, Alex 30/11: «quello mio dove ho accesso solo
 * io»). La scheda Attività della console c'è solo per il proprietario; le
 * sezioni aperte arrivano al server a gruppi, una volta al giorno ciascuna;
 * le schermate dell'admin non contano. Telefono e computer.
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:4173';
const FOTO = process.env.FOTO || '';
const ok = [], ko = []; const et = (c, t) => (c ? ok : ko).push(t);

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }).catch(() => chromium.launch());
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
    await ctx.addInitScript(() => {
      window.__SUPABASE_JS__ = '/tests/mock-supabase.js';
      localStorage.setItem('fcs:auth', 'supabase');
      localStorage.setItem('fcs:prefs', JSON.stringify({ onboarded: true, guidaVista: true, theme: 'light' }));
      localStorage.setItem('fcs:supabase', JSON.stringify({ url: 'https://mock.supabase.co', key: 'mock-key-mock-key-mock' }));
    });
    const p = await ctx.newPage(); p.on('dialog', (d) => d.accept()); const errori = []; p.on('pageerror', (e) => errori.push(e.message));
    const att = (ms = 500) => p.waitForTimeout(ms);
    const mock = () => p.evaluate(() => JSON.parse(localStorage.getItem('fcs:mock')));
    await p.goto(`${BASE}/#/`, { waitUntil: 'load' }); await att(1200);
    await p.click('[data-tab="up"]'); await p.fill('#email', `att${w}@e.it`); await p.fill('#name', 'Alex'); await p.fill('#password', 'password123'); await p.click('#primary'); await att(1000);
    await p.click('[data-form="create"]'); await p.fill('#lname', 'Lega Prova'); await p.fill('#team', 'Alex FC'); await p.click('#go-create'); await att(1500);
    // le sezioni: home, classifica, listone, poi di nuovo classifica (lo stesso giorno non riconta)
    for (const h of ['#/', '#/classifica', '#/listone', '#/classifica', '#/giocatore/x']) { await p.evaluate((x) => { location.hash = x; }, h); await att(300); }
    await att(4800);
    const sez = (await mock()).tables.uso_sezioni || [];
    const volte = (n) => sez.find((x) => x.sezione === n)?.volte || 0;
    et(volte('home') === 1 && volte('classifica') === 1 && volte('listone') === 1, `${w}: home, classifica, listone una volta ciascuna (${JSON.stringify(sez)})`);
    et(volte('giocatore') === 1 && !sez.some((x) => /x$/.test(x.sezione)), `${w}: la scheda giocatore senza id`);

    // admin ma non proprietario: niente scheda Attività
    await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('fcs:mock')); Object.assign(s.tables.profiles.find((x) => x.id === s.userId), { is_admin: true }); localStorage.setItem('fcs:mock', JSON.stringify(s)); });
    await p.reload({ waitUntil: 'load' }); await att(1500);
    await p.evaluate(() => { location.hash = '#/admin/console'; }); await att(1500);
    et(await p.$('.adm-tabs [data-atab="numeri"]') && !(await p.$('[data-atab="attivita"]')), `${w}: un admin qualsiasi non vede «Attività»`);

    // il proprietario la vede
    await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('fcs:mock')); Object.assign(s.tables.profiles.find((x) => x.id === s.userId), { is_admin: true, is_owner: true }); localStorage.setItem('fcs:mock', JSON.stringify(s)); });
    await p.reload({ waitUntil: 'load' }); await att(1500);
    await p.evaluate(() => { location.hash = '#/admin/console'; }); await att(1200);
    await p.click('[data-atab="attivita"]');
    await p.waitForSelector('.adm-att .adm-giorni', { timeout: 20000 }).catch(() => {});
    await att(400);
    const d = await p.evaluate(() => ({
      righe: document.querySelectorAll('.adm-giorni tbody tr').length,
      sezioni: [...document.querySelectorAll('.adm-att .a-sec')].find((x) => /Sezioni più aperte/.test(x.textContent))?.nextElementSibling?.textContent || '',
      ore: document.querySelectorAll('.adm-graf.ore .col').length,
      prov: [...document.querySelectorAll('.adm-att .a-sec')].find((x) => /Da dove arrivano/.test(x.textContent))?.nextElementSibling?.textContent || '',
      natale: [...document.querySelectorAll('.adm-att .a-sec')].find((x) => /Giochi di Natale/.test(x.textContent))?.parentElement?.textContent || '',
      largo: document.documentElement.scrollWidth <= innerWidth + 1,
    }));
    et(d.righe === 14, `${w}: 14 giorni nella tabella (${d.righe})`);
    et(/Classifica/.test(d.sezioni) && /Listone/.test(d.sezioni) && /Home/.test(d.sezioni), `${w}: le sezioni coi nomi dell'app`);
    et(d.ore === 24, `${w}: 24 ore nel grafico`);
    // 077: chi apre dal browser risulta «sito»; nel pannello i quattro posti
    const prov = (await mock()).tables.provenienza || [];
    et(prov.length === 1 && prov[0].sito_at && !prov[0].app_ios_at, `${w}: dal browser si segna «sito» (${JSON.stringify(prov)})`);
    et(/App Store/.test(d.prov) && /Sito nel browser/.test(d.prov), `${w}: «Da dove arrivano» con App Store e sito`);
    et(/Hanno giocato/.test(d.natale) && /Scarta i Regali/.test(d.natale) && /11 pacchi aperti/.test(d.natale) && /Palleggi con Tito/.test(d.natale) && /apre il/.test(d.natale),
      `${w}: «Giochi di Natale» con le sfide, i pacchi e chi apre più avanti (089)`);
    et(d.largo, `${w}: niente scorrimento di lato della pagina`);
    const adminContato = ((await mock()).tables.uso_sezioni || []).some((x) => x.sezione.startsWith('admin'));
    et(!adminContato, `${w}: le schermate dell'admin non si contano`);
    if (FOTO) await p.screenshot({ path: `${FOTO}/attivita-${w}.png`, fullPage: true });
    et(!errori.length, `${w}: nessun errore (${errori.join(' | ')})`);
    await ctx.close();
  }
  await b.close();
  for (const t of ok) console.log(`  ok  ${t}`);
  for (const t of ko) console.log(`  NO  ${t}`);
  process.exit(ko.length ? 1 : 0);
})();
