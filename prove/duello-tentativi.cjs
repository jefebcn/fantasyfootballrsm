/**
 * «Duello»: tre tentativi al giorno dal 7/12 (094, Alex 06/12), conta il migliore.
 *
 * Il 7 dicembre, a lega appena creata: nella spiegazione i tre tentativi;
 * primo tentativo 1 giusto e poi sbagliato, «Riprova», secondo con duelli
 * nuovi 2 giusti e poi sbagliato, terzo sbagliato subito e niente piu'
 * «Riprova». Il migliore (2) va in condivisione, in classifica e in Home;
 * sul server i tre tentativi, ritrovati dopo aver svuotato il telefono.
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
    const V = Date; const sc = new V('2026-12-07T10:00:00Z').getTime() - V.now();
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

  await p.evaluate(() => { location.hash = '#/duello'; }); await w(1300);
  et((await p.textContent('#sheet')).includes('Tre tentativi al giorno'), 'la spiegazione dice dei tre tentativi');
  await p.click('[data-chiudi]'); await w(400);

  // le soluzioni: i duelli che vede la schermata, tentativo per tentativo
  const sol = await p.evaluate(async () => {
    const S = await import('/src/state.js'); const G = await import('/src/gioco.js'); const D = await import('/src/duello.js'); const V = await import('/src/views/duello.js');
    const g = G.oggi(S.now());
    return [1, 2, 3].map((k) => V.duelliDiOggi(g, k).slice(0, 3).map((d) => ({ giusta: D.giusto(d, 'a') ? 'a' : 'b', chi: `${d.a}-${d.b}` })));
  });
  et(sol[0][0].chi !== sol[1][0].chi || sol[0][1].chi !== sol[1][1].chi, 'il secondo tentativo ha duelli diversi');
  const gioca = async (lista, giuste) => {
    for (let i = 0; i < giuste; i++) { await p.click(`.du-card[data-lato="${lista[i].giusta}"]`); await w(450); await p.click('[data-avanti]'); await w(350); }
    await p.click(`.du-card[data-lato="${lista[giuste].giusta === 'a' ? 'b' : 'a'}"]`); await w(600);
  };
  et((await p.textContent('.du-dom')).includes('tentativo 1 di 3'), 'si vede il tentativo 1 di 3');
  await gioca(sol[0], 1);
  et((await p.textContent('.du-fine-n')).trim() === '1', 'primo tentativo: 1 di fila');
  et(await p.locator('[data-riprova]').count() === 1 && (await p.textContent('[data-riprova]')).includes('tentativo 2 di 3'), 'c\'e\' «Riprova · tentativo 2 di 3»');
  await p.screenshot({ path: `${USCITA}/duello-t1-fine.png` });
  await p.click('[data-riprova]'); await w(600);
  et((await p.textContent('.du-dom')).includes('tentativo 2 di 3') && await p.locator('.du-card[data-lato]:not([disabled])').count() === 2, 'secondo tentativo: carte coperte');
  await gioca(sol[1], 2);
  et((await p.textContent('.du-fine')).includes('Conta il migliore di oggi: 2'), 'conta il migliore: 2');
  await p.click('[data-riprova]'); await w(600);
  await gioca(sol[2], 0);
  et(await p.locator('[data-riprova]').count() === 0 && (await p.textContent('.du-fine')).includes('Domani un duello nuovo'), 'dopo il terzo niente piu\' «Riprova»');
  await p.screenshot({ path: `${USCITA}/duello-t3-fine.png` });
  await p.click('#du-condividi'); await w(300);
  const testo = await p.evaluate(() => window.__condiviso);
  et(/^Duello #2 · 2 di fila/.test(testo || ''), `in condivisione il migliore: ${JSON.stringify(testo)}`);

  await w(500);
  const cl = (await p.locator('.du-cl').textContent()).replace(/\s+/g, ' ');
  et(/Alex/.test(cl) && /\b2\b/.test(cl) && !/\b3\b/.test(cl.replace(/record \d+/g, '')), `in classifica il migliore del giorno: ${cl}`);

  const righe = await p.evaluate(() => (JSON.parse(localStorage.getItem('fcs:mock')).tables.duello_partite || []).map((r) => `${r.tentativo}:${r.fila}:${r.chiusa}`).sort());
  et(righe.join(' ') === '1:1:true 2:2:true 3:0:true', `sul server i tre tentativi: ${righe.join(' ')}`);
  await p.evaluate(() => localStorage.removeItem('fcs:duello'));
  await p.reload({ waitUntil: 'load' }); await w(1200);
  await p.evaluate(() => { location.hash = '#/duello'; }); await w(1500);
  et(await p.locator('.du-fine').count() === 1 && await p.locator('[data-riprova]').count() === 0 && (await p.textContent('.du-fine')).includes('Conta il migliore di oggi: 2'), 'telefono svuotato: tornano tutti e tre i tentativi');

  await p.evaluate(() => { location.hash = '#/'; }); await w(900);
  et((await p.textContent('.du-home')).includes('2 di fila') && await p.locator('.du-home.fatto').count() === 1, 'in Home: 2 di fila, giocato');
  et(errori.length === 0, `nessun errore JS ${errori.join(' | ')}`);

  for (const t of ok) console.log('  ok ', t);
  for (const t of ko) console.log('  KO ', t);
  console.log(ko.length ? `${ko.length} problemi` : 'nessun problema');
  await b.close(); process.exit(ko.length ? 1 : 0);
})();
