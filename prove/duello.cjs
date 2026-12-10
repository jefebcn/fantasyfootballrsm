/**
 * «Duello», il gioco del giorno (06/12): una partita intera dal telefono.
 *
 * Il 6 dicembre, a lega appena creata: in Home la tessera «Duello #1», la
 * spiegazione la prima volta, tre risposte giuste e una sbagliata, il
 * risultato da condividere senza nomi, la classifica del mese (tutti e
 * lega), la partita salvata sul server e ritrovata dopo aver svuotato il
 * telefono, la tessera in Home a partita finita.
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:4173';
const USCITA = process.env.USCITA || '/tmp';
const ok = [], ko = []; const et = (c, t) => (c ? ok : ko).push(t);

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }).catch(() => chromium.launch());
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await ctx.addInitScript(() => {
    window.__SUPABASE_JS__ = '/tests/mock-supabase.js';
    localStorage.setItem('fcs:auth', 'supabase');
    if (!localStorage.getItem('fcs:prefs')) localStorage.setItem('fcs:prefs', JSON.stringify({ onboarded: true, guidaVista: true, theme: 'dark' }));
    localStorage.setItem('fcs:supabase', JSON.stringify({ url: 'https://mock.supabase.co', key: 'mock-key-mock-key-mock' }));
    const V = Date; const sc = new V('2026-12-06T10:00:00Z').getTime() - V.now();
    class F extends V { constructor(...a) { if (!a.length) super(V.now() + sc); else super(...a); } static now() { return V.now() + sc; } }
    window.Date = F;
    window.__condiviso = null;
    Object.defineProperty(navigator, 'share', { value: async (d) => { window.__condiviso = d.text; }, configurable: true });
  });
  const p = await ctx.newPage(); p.on('dialog', (d) => d.accept());
  const errori = []; p.on('pageerror', (e) => errori.push(e.message));
  const w = (ms = 450) => p.waitForTimeout(ms);
  await p.goto(`${BASE}/#/`, { waitUntil: 'load' }); await w(1300);
  await p.click('[data-tab="up"]'); await w(250);
  await p.fill('#email', 'a@e.it'); await p.fill('#name', 'Alex'); await p.fill('#password', 'password123');
  await p.click('#primary'); await w(1000);
  await p.click('[data-form="create"]'); await w(250);
  await p.fill('#lname', 'Lega Titano'); await p.fill('#team', 'Real Titano'); await p.click('#go-create'); await w(1300);

  await p.evaluate(() => { location.hash = '#/'; }); await w(900);
  const tessera = p.locator('.du-home');
  et(await tessera.count() === 1, 'in Home c\'e\' la tessera del Duello');
  et(/Duello\s*#1/.test(await tessera.textContent()) && (await tessera.textContent()).includes('Gioca'), `il 6/12 e\' il #1 e invita a giocare: ${(await tessera.textContent()).replace(/\s+/g, ' ')}`);
  await tessera.scrollIntoViewIfNeeded(); await w(200);
  await p.screenshot({ path: `${USCITA}/duello-0-home.png` });
  await tessera.click(); await w(900);
  et((await p.textContent('#sheet')).includes('Come si gioca il Duello'), 'la prima volta si apre la spiegazione');
  await p.click('[data-chiudi]'); await w(400);
  et(await p.locator('.du-card[data-lato]:not([disabled])').count() === 2, 'due carte da toccare');
  et((await p.textContent('.du-val')).includes('?'), 'i numeri sono coperti');
  await p.screenshot({ path: `${USCITA}/duello-1-inizio.png` });

  // la soluzione la sa il motore: tre giuste, poi una sbagliata
  const soluzioni = await p.evaluate(async () => {
    const S = await import('/src/state.js'); const G = await import('/src/gioco.js'); const D = await import('/src/duello.js');
    const V = await import('/src/views/duello.js');
    void V; // i dati li prepara la vista: li rifacciamo uguali
    let giornata = S.currentMatchday(), fantapunti = new Map();
    for (let n = giornata; n >= 1 && !fantapunti.size; n--) { fantapunti = new Map([...S.ratingsOf(n)].filter(([, r]) => r && !r.live && !r.isSV).map(([id, r]) => [id, r.fantaVote])); giornata = n; }
    const giocatori = S.base.players.filter((x) => x.isActive && !x.doppioneDi);
    const dati = { giornata, fantapunti, stagione: S.statisticheStagione(), giocatori, quotazioni: new Map(giocatori.map((x) => [x.id, x.quotation])) };
    return D.duelliDel(G.oggi(S.now()), dati).slice(0, 4).map((d) => (d.va > d.vb ? 'a' : 'b'));
  });
  et(soluzioni.length === 4, `ci sono i duelli del giorno (${soluzioni.length})`);
  for (let i = 0; i < 3; i++) {
    await p.click(`.du-card[data-lato="${soluzioni[i]}"]`); await w(500);
    et(await p.locator('.du-card.ok').count() === 1 && await p.locator('[data-avanti]').count() === 1, `duello ${i + 1}: giusto, si va avanti`);
    if (i === 0) await p.screenshot({ path: `${USCITA}/duello-2-giusto.png` });
    await p.click('[data-avanti]'); await w(400);
  }
  await p.click(`.du-card[data-lato="${soluzioni[3] === 'a' ? 'b' : 'a'}"]`); await w(600);
  et(await p.locator('.du-card.ko').count() === 1 && await p.locator('.du-card.giusto').count() === 1, 'sbagliato: rossa la scelta, verde l\'altra');
  et((await p.textContent('.du-fine-n')).trim() === '3', `finita con 3 di fila (${(await p.textContent('.du-fine-n')).trim()})`);
  et((await p.textContent('.du-fine')).includes('È il tuo record!'), 'ed e\' il record');
  await p.screenshot({ path: `${USCITA}/duello-3-fine.png` });

  await p.click('#du-condividi'); await w(300);
  const testo = await p.evaluate(() => window.__condiviso);
  et(/^Duello #1 · 3 di fila/.test(testo || '') && (testo.match(/🟩/g) || []).length === 3 && testo.includes('🟥'), `condivisione: ${JSON.stringify(testo)}`);

  // classifica del mese: tutti e lega
  await w(500);
  const cl = (await p.locator('.du-cl').textContent()).replace(/\s+/g, ' ');
  et(/Classifica di dicembre/i.test(cl) && /Alex/.test(cl) && /\b3\b/.test(cl), `in classifica con 3: ${cl}`);
  await p.locator('.du-cl').scrollIntoViewIfNeeded(); await w(200);
  await p.screenshot({ path: `${USCITA}/duello-4-classifica.png` });
  await p.click('[data-cl="lega"]'); await w(700);
  et(/Alex/.test(await p.locator('.du-cl').textContent()), 'anche nella classifica della lega');

  // sul server: scelte e di fila; svuotato il telefono, la partita si ritrova
  const salvata = await p.evaluate(() => JSON.parse(localStorage.getItem('fcs:mock')).tables.duello_partite || []);
  et(salvata.length === 1 && salvata[0].fila === 3 && salvata[0].scelte.length === 4 && salvata[0].chiusa === true, `salvata sul server: ${JSON.stringify(salvata)}`);
  await p.evaluate(() => localStorage.removeItem('fcs:duello'));
  await p.reload({ waitUntil: 'load' }); await w(1200);
  await p.evaluate(() => { location.hash = '#/duello'; }); await w(1500);
  et(await p.locator('.du-fine').count() === 1, 'telefono svuotato: la partita di oggi torna finita dal server');

  await p.evaluate(() => { location.hash = '#/'; }); await w(900);
  et((await p.textContent('.du-home')).includes('3 di fila') && await p.locator('.du-home.fatto').count() === 1, 'in Home: 3 di fila, giocato');

  // in admin si conta (100): chi gioca, chi e' nuovo, di fila e record; niente piu' «Chi è?» e pronostici
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('fcs:mock')); s.tables.profiles.find((x) => x.id === s.userId).is_admin = true; localStorage.setItem('fcs:mock', JSON.stringify(s)); });
  await p.reload({ waitUntil: 'load' }); await w(1200);
  await p.evaluate(() => { location.hash = '#/admin/console'; }); await w(1800);
  const tab = (await p.locator('.adm-duello').innerText().catch(() => '')).replace(/\s+/g, ' ');
  et(/Giocano/i.test(tab) && /Max/i.test(tab) && /\b1 1 0 3,0 3\b/.test(tab), `in admin la tabella del Duello: ${tab.slice(0, 160)}`);
  const pannello = await p.textContent('body').catch(() => '');
  et(!/Chi è\?/.test(pannello) && !/Pronost/.test(pannello), 'in admin niente «Chi è?» né pronostici');
  await p.locator('.adm-duello').scrollIntoViewIfNeeded().catch(() => {}); await w(200);
  await p.screenshot({ path: `${USCITA}/duello-5-admin.png` });
  et(errori.length === 0, `nessun errore JS ${errori.join(' | ')}`);

  for (const t of ok) console.log('  ok ', t);
  for (const t of ko) console.log('  KO ', t);
  console.log(ko.length ? `${ko.length} problemi` : 'nessun problema');
  await b.close(); process.exit(ko.length ? 1 : 0);
})();
