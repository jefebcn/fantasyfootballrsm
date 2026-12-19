/**
 * TITAN DECK NELL'ADMIN (Alex, 19/12): la linguetta c'è solo per il
 * proprietario; mostra giocatori, partite, squadre, gli acquisti con le prove
 * degli store a parte e gli incassi divisi: il 10% del prezzo pagato ai
 * giocatori e all'Associazione Sammarinese Calciatori, il resto ad Alex. I
 * numeri li fa il database (tretorri_admin, repository fantatitano-gioco,
 * 014): qui si guarda che l'app li mostri giusti. Telefono e computer.
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:4173';
const FOTO = process.env.FOTO || '';
const ok = [], ko = []; const et = (c, t) => (c ? ok : ko).push(t);

const TITAN = {
  giocatori: { beta: 12, progresso: 9, oggi: 3, sette: 7, trenta: 10 },
  partite: { server: { bot: { tutte: 40, sette: 12, oggi: 2 } }, finite: { bot: 40, amico: 6, diretta: 3 }, sfide: 6 },
  squadre: { squadre: 2, membri: 8 },
  totali: [{ valuta: 'EUR', acquisti: 3, incassato: 1637, giocatori: 164, alex: 1473, senza_prezzo: 0 }],
  prove: 1,
  acquisti: [
    { quando: '2026-12-19T15:00:00Z', piattaforma: 'apple', cassa: 'piccola', prova: false, stato: 'consegnato', prezzo: 239, valuta: 'EUR', paese: 'ITA', quota: 10, squadra: 'Falchi' },
    { quando: '2026-12-19T14:00:00Z', piattaforma: 'google', cassa: 'grande', prova: false, stato: 'consegnato', prezzo: 1199, valuta: 'EUR', paese: 'IT', quota: 10, squadra: 'Aquile' },
    { quando: '2026-12-19T13:00:00Z', piattaforma: 'google', cassa: 'piccola', prova: false, stato: 'consegnato', prezzo: 199, valuta: 'EUR', paese: 'SM', quota: 10, squadra: 'Lupi' },
    { quando: '2026-12-18T22:00:00Z', piattaforma: 'google', cassa: 'media', prova: true, stato: 'consegnato', prezzo: 599, valuta: 'EUR', paese: 'IT', quota: null, squadra: 'Falchi' },
  ],
  per_giocatore: [{ player_id: 'f1007', nome: 'Mario Rossi', casse: 2, copie: 5 }],
};

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }).catch(() => chromium.launch());
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
    await ctx.addInitScript((t) => {
      window.__SUPABASE_JS__ = '/tests/mock-supabase.js';
      window.__TITAN__ = t;
      localStorage.setItem('fcs:auth', 'supabase');
      localStorage.setItem('fcs:prefs', JSON.stringify({ onboarded: true, guidaVista: true, theme: 'light' }));
      localStorage.setItem('fcs:supabase', JSON.stringify({ url: 'https://mock.supabase.co', key: 'mock-key-mock-key-mock' }));
    }, TITAN);
    const p = await ctx.newPage(); p.on('dialog', (d) => d.accept()); const errori = []; p.on('pageerror', (e) => errori.push(e.message));
    const att = (ms = 500) => p.waitForTimeout(ms);
    await p.goto(`${BASE}/#/`, { waitUntil: 'load' }); await att(1200);
    await p.click('[data-tab="up"]'); await p.fill('#email', `titan${w}@e.it`); await p.fill('#name', 'Alex'); await p.fill('#password', 'password123'); await p.click('#primary'); await att(1000);
    await p.click('[data-form="create"]'); await p.fill('#lname', 'Lega Prova'); await p.fill('#team', 'Alex FC'); await p.click('#go-create'); await att(1500);

    // admin ma non proprietario: niente Titan Deck
    await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('fcs:mock')); Object.assign(s.tables.profiles.find((x) => x.id === s.userId), { is_admin: true }); localStorage.setItem('fcs:mock', JSON.stringify(s)); });
    await p.reload({ waitUntil: 'load' }); await att(1500);
    await p.evaluate(() => { location.hash = '#/admin/console'; }); await att(1500);
    et(await p.$('.adm-tabs [data-atab="numeri"]') && !(await p.$('[data-atab="titan"]')), `${w}: un admin qualsiasi non vede «Titan Deck»`);

    // il proprietario la vede, coi numeri del database
    await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('fcs:mock')); Object.assign(s.tables.profiles.find((x) => x.id === s.userId), { is_admin: true, is_owner: true }); localStorage.setItem('fcs:mock', JSON.stringify(s)); });
    await p.reload({ waitUntil: 'load' }); await att(1500);
    await p.evaluate(() => { location.hash = '#/admin/console'; }); await att(1200);
    await p.click('[data-atab="titan"]');
    await p.waitForSelector('.adm-titan .adm-acquisti', { timeout: 20000 }).catch(() => {});
    await att(400);
    const d = await p.evaluate(() => {
      const kpi = Object.fromEntries([...document.querySelectorAll('.adm-titan .adm-n')].map((x) => [x.querySelector('.et').textContent.trim(), x.querySelector('b').textContent.trim()]));
      const sez = (re) => [...document.querySelectorAll('.adm-titan .a-sec')].find((x) => re.test(x.textContent))?.nextElementSibling?.textContent || '';
      return {
        kpi, incassi: sez(/Incassi divisi/), usciti: sez(/Giocatori usciti/), partite: sez(/^Partite/),
        righe: document.querySelectorAll('.adm-acquisti tbody tr').length,
        prove: document.querySelectorAll('.adm-acquisti tbody tr.adm-prova').length,
        primaRiga: document.querySelector('.adm-acquisti tbody tr')?.textContent || '',
        rigaProva: document.querySelector('.adm-acquisti tbody tr.adm-prova')?.textContent || '',
        largo: document.documentElement.scrollWidth <= innerWidth + 1,
      };
    });
    et(d.kpi.Giocatori === '12' && d.kpi.Partite === '49' && d.kpi.Squadre === '2', `${w}: giocatori, partite e squadre (${JSON.stringify(d.kpi)})`);
    et(d.kpi.Incassato === '16,37 €' && d.kpi['Ai giocatori'] === '1,64 €' && d.kpi['A te'] === '14,73 €', `${w}: incassato diviso 10% e resto (${JSON.stringify(d.kpi)})`);
    et(/16,37 €/.test(d.incassi) && /1,64 €/.test(d.incassi) && /14,73 €/.test(d.incassi), `${w}: la tabella degli incassi divisi`);
    et(d.righe === 4 && d.prove === 1, `${w}: quattro acquisti, uno di prova (${d.righe}, ${d.prove})`);
    et(/Cassa piccola/.test(d.primaRiga) && /App Store/.test(d.primaRiga) && /2,39 €/.test(d.primaRiga) && /0,24 €/.test(d.primaRiga) && /Falchi/.test(d.primaRiga), `${w}: la riga di un acquisto (${d.primaRiga.replace(/\s+/g, ' ')})`);
    et(/prova/.test(d.rigaProva) && !/0,60 €/.test(d.rigaProva), `${w}: la prova senza parte per i giocatori (${d.rigaProva.replace(/\s+/g, ' ')})`);
    et(/Mario Rossi/.test(d.usciti) && /5/.test(d.usciti), `${w}: i giocatori usciti nelle casse`);
    et(/Contro il bot/.test(d.partite) && /Con gli amici/.test(d.partite) && /In diretta/.test(d.partite), `${w}: le partite per tipo`);
    et(d.largo, `${w}: niente scorrimento di lato della pagina`);
    if (FOTO) await p.screenshot({ path: `${FOTO}/titan-deck-${w}.png`, fullPage: true });
    et(!errori.length, `${w}: nessun errore (${errori.join(' | ')})`);
    await ctx.close();
  }
  await b.close();
  for (const t of ok) console.log(`  ok  ${t}`);
  for (const t of ko) console.log(`  NO  ${t}`);
  process.exit(ko.length ? 1 : 0);
})();
