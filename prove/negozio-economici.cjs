/**
 * IL VICOLO CIECO DEL NEGOZIO (Alex, 25/12). L'elenco si fermava agli 80 piu'
 * cari per ruolo: con pochi crediti erano tutti spenti e i giocatori da 5
 * crediti non si vedevano. Qui si spende come fa chi comincia dai campioni,
 * poi si guarda che ci sia SEMPRE qualcuno da comprare, fino a 25.
 * In piu': in Home il tasto della rosa sta sopra il banner del personaggio, e
 * il testo dice quando si riapre il mercato.
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:4173';
const USCITA = process.env.USCITA || '/tmp';
const ok = [], ko = []; const et = (c, t) => (c ? ok : ko).push(t);

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }).catch(() => chromium.launch());
  const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', locale: 'it-IT', timezoneId: 'Europe/Rome' });
  await ctx.clock.setFixedTime(new Date('2026-12-26T12:00:00+01:00'));
  await ctx.addInitScript(() => {
    window.__SUPABASE_JS__ = '/tests/mock-supabase.js';
    localStorage.setItem('fcs:auth', 'supabase');
    localStorage.setItem('fcs:prefs', JSON.stringify({ onboarded: true, guidaVista: true, theme: 'system' }));
    localStorage.setItem('fcs:supabase', JSON.stringify({ url: 'https://mock.supabase.co', key: 'mock-key-mock-key-mock' }));
  });
  const p = await ctx.newPage(); p.on('dialog', (d) => d.accept());
  const errori = []; p.on('pageerror', (e) => errori.push(e.message));
  const w = (ms = 500) => p.waitForTimeout(ms);
  await p.goto(`${BASE}/#/`, { waitUntil: 'load' }); await w(1300);
  await p.click('[data-tab="up"]'); await w(250);
  await p.fill('#email', 'uno@e.it'); await p.fill('#name', 'Uno'); await p.fill('#password', 'password123');
  await p.click('#primary'); await w(1000);
  await p.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('fcs:mock'));
    s.tables.profiles.find((x) => x.id === s.userId).is_admin = true;
    localStorage.setItem('fcs:mock', JSON.stringify(s));
  });
  await p.reload({ waitUntil: 'load' }); await w(1600);
  await p.click('[data-form="pubblica"]'); await w(500);
  await p.fill('#pname', 'Titano Open'); await p.fill('#pbudget', '500'); await p.fill('#pmax', '50');
  await p.fill('#team', 'Squadra Uno'); await p.click('#go-pubblica'); await w(1500);
  await p.evaluate(async () => {
    const S = await import('/src/state.js');
    const s = JSON.parse(localStorage.getItem('fcs:mock'));
    s.tables.quotazioni = S.base.players.map((g) => ({ player_id: g.id, ruolo: g.role, quotazione: g.quotation, nome: g.name }));
    s.tables.matchday_locks = S.base.matchdays.map((md) => ({ matchday: md.number, lock_at: new Date(md.lockAt).toISOString() }));
    s.tables.finestre_mercato = [
      { id: 1, nome: 'Mercato di riparazione', inizio: '2027-01-04T08:00:00Z', fine: '2027-01-09T13:50:00Z' },
      { id: 2, nome: 'Mercato di riparazione', inizio: '2027-02-01T08:00:00Z', fine: '2027-02-06T13:50:00Z' }];
    localStorage.setItem('fcs:mock', JSON.stringify(s));
  });
  await p.evaluate(() => { location.hash = '#/'; }); await p.reload({ waitUntil: 'load' }); await w(1800);

  // --- in Home la rosa viene prima del personaggio, e si vede senza scorrere
  const home = await p.evaluate(() => {
    const y = (s) => document.querySelector(s)?.getBoundingClientRect();
    return { rosa: y('[data-negozio]'), pg: y('.invito-pg'), barra: y('.a-nav') || { top: innerHeight - 60 } };
  });
  et(home.rosa && home.pg && home.rosa.top < home.pg.top, `la rosa sta sopra il personaggio (${Math.round(home.rosa?.top)} contro ${Math.round(home.pg?.top)})`);
  et(home.rosa && home.rosa.bottom <= home.barra.top, `e il tasto si vede intero senza scorrere (finisce a ${Math.round(home.rosa?.bottom)})`);
  await p.screenshot({ path: `${USCITA}/economici-home.png` });

  await p.evaluate(() => { location.hash = '#/negozio'; }); await w(900);
  await p.screenshot({ path: `${USCITA}/economici-inizio.png` });
  await p.click('[data-come]'); await w(300);
  const quando = await p.evaluate(() => [...document.querySelectorAll('#sheet li')].pop()?.innerText.replace(/\n/g, ' ') || '');
  et(/riparazione, dal 1 febbraio al 6 febbraio/.test(quando), `dice quando si riapre il mercato, saltando la finestra che si sovrappone ("${quando}")`);
  await p.click('[data-sheet-chiudi]'); await w(300);

  // --- con tutti i crediti l'elenco si allunga
  await p.click('[data-ruolo="C"]'); await w(300);
  const prima = await p.evaluate(() => document.querySelectorAll('[data-compra]').length);
  await p.click('[data-ancora]'); await w(300);
  const piu = await p.evaluate(() => document.querySelectorAll('[data-compra]').length);
  et(prima === 30 && piu === 60, `«Mostra altri» ne aggiunge 30 (${prima} → ${piu})`);

  // --- si comincia dagli attaccanti, sempre i piu' cari che entrano; a ruolo
  // pieno la schermata passa da sola al prossimo: non ci si ferma mai
  await p.click('[data-ruolo="A"]'); await w(300);
  let fermo = null, foto = false;
  for (let i = 0; i < 25; i++) {
    const r = await p.evaluate(() => {
      const x = document.querySelector('[data-compra]:not([disabled])');
      if (x) x.click();
      return { ha: !!x, testa: document.querySelector('.nz-testa').innerText.replace(/\s+/g, ' ') };
    });
    if (!r.ha) { fermo = r.testa; break; }
    await w(90);
    if (i === 12 && !foto) {
      foto = true; await p.evaluate(() => { document.querySelector('.neg-liberi')?.scrollIntoView({ block: 'center' }); }); await w(200);
      await p.screenshot({ path: `${USCITA}/economici-meta.png` });
    }
  }
  const fine = await p.evaluate(async () => { const S = await import('/src/state.js'); const n = S.negozio(); return { mancanti: n.mancanti, crediti: n.crediti }; });
  et(!fermo && fine.mancanti === 0, `comprando dai più cari si arriva a 25 senza restare fermi (${fermo ? `fermo a: ${fermo}` : `restano ${fine.crediti} crediti`})`);

  // --- «Completa per me»: si vede la proposta, poi si compra tutta in un colpo
  await p.evaluate(async () => { const S = await import('/src/state.js'); for (const id of S.rosterIds(S.me().id).slice(0, 18)) await S.vendiGiocatore(id); }); await w(500);
  const crPrima = await p.evaluate(async () => { const S = await import('/src/state.js'); return S.negozio(); });
  et(crPrima.mancanti === 18, `tolti 18 giocatori tornano i crediti (${crPrima.crediti})`);
  await p.click('[data-auto]'); await w(500); await p.screenshot({ path: `${USCITA}/economici-proposta.png` });
  const prop = await p.evaluate(() => ({ n: document.querySelectorAll('.nz-proposta > div').length, rosa: document.querySelector('.nz-barra b').textContent, fig: [...document.querySelectorAll('.nz-proposta .av-fig')].every((x) => x.getBoundingClientRect().height > 20 && x.getBoundingClientRect().bottom <= x.parentElement.getBoundingClientRect().bottom + 1) }));
  et(prop.n === 18 && prop.rosa === '7' && prop.fig, `la proposta mostra i 18 che mancano e non compra ancora niente (${prop.rosa}/25)`);
  await p.click('[data-prendi]'); await p.waitForFunction(() => !document.querySelector('#sheet.on'), null, { timeout: 20000 }).catch(() => {}); await w(400);
  const auto = await p.evaluate(async () => { const S = await import('/src/state.js'); const n = S.negozio(); const db = JSON.parse(localStorage.getItem('fcs:mock')).tables.rosters.filter((r) => !r.released_at).length; return { m: n.mancanti, c: n.crediti, per: n.per, db }; });
  et(auto.m === 0 && auto.c >= 0 && auto.db === 25, `un tocco e la rosa e' completa, anche nel database (${auto.db}, restano ${auto.c} crediti)`);
  // --- un tocco su chi hai gia' lo toglie, senza domande se non e' in una formazione
  await p.evaluate(() => document.querySelector('.nz-carta.mia').click()); await w(600);
  et(await p.evaluate(async () => (await import('/src/state.js')).negozio().mancanti) === 1, 'un tocco sulla carta viola e il giocatore esce');
  await p.evaluate(() => document.querySelector('.neg-liberi [data-compra]').click()); await w(600);

  // --- a rosa completa la Home torna com'era: il personaggio sotto la copertina
  await p.evaluate(() => { location.hash = '#/'; }); await w(900);
  et(await p.evaluate(() => !!document.querySelector('.a-herowrap')?.nextElementSibling?.classList.contains('invito-pg')), 'a rosa completa il banner del personaggio sta subito sotto la copertina');

  et(!errori.length, `nessun errore in pagina ${errori.slice(0, 2).join(' · ')}`);
  await b.close();
  ok.forEach((x) => console.log('ok  ', x)); ko.forEach((x) => console.log('KO  ', x));
  console.log(`\n${ok.length} ok, ${ko.length} ko`); process.exit(ko.length ? 1 : 0);
})();
