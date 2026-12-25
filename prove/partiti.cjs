/**
 * Chi ha lasciato il campionato (Alex, 25/12): in home l'avviso a chi l'ha in
 * rosa con le date del mercato di riparazione, il bollino PARTITO in rosa e
 * formazione, e nel negozio non si compra piu'. SCHERMATE=<cartella> salva le foto.
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:4173';
const ok = [], ko = []; const et = (c, t) => (c ? ok : ko).push(t);

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }).catch(() => chromium.launch());
  const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await ctx.addInitScript(() => {
    window.__SUPABASE_JS__ = '/tests/mock-supabase.js';
    localStorage.setItem('fcs:auth', 'supabase');
    localStorage.setItem('fcs:prefs', JSON.stringify({ onboarded: true, guidaVista: true, theme: 'light' }));
    localStorage.setItem('fcs:supabase', JSON.stringify({ url: 'https://mock.supabase.co', key: 'mock-key-mock-key-mock' }));
  });
  const p = await ctx.newPage(); p.on('dialog', (d) => d.accept());
  const errori = []; p.on('pageerror', (e) => errori.push(e.message));
  const w = (ms = 500) => p.waitForTimeout(ms);
  const foto = (n) => (process.env.SCHERMATE ? p.screenshot({ path: `${process.env.SCHERMATE}/${n}.png` }) : null);
  const vai = async (h) => { await p.evaluate((x) => { location.hash = x; }, h); await w(1200); return p.evaluate(() => document.body.innerText); };

  await p.goto(`${BASE}/#/`, { waitUntil: 'load' }); await w(1300);
  await p.click('[data-tab="up"]'); await w(250);
  await p.fill('#email', 'uno@e.it'); await p.fill('#name', 'Uno'); await p.fill('#password', 'password123');
  await p.click('#primary'); await w(1000);
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('fcs:mock')); s.tables.profiles.find((x) => x.id === s.userId).is_admin = true; localStorage.setItem('fcs:mock', JSON.stringify(s)); });
  await p.reload({ waitUntil: 'load' }); await w(1600);
  await p.click('[data-form="pubblica"]'); await w(500);
  await p.fill('#pname', 'Titano Open'); await p.fill('#pbudget', '500'); await p.fill('#pmax', '50');
  await p.fill('#team', 'Squadra Uno'); await p.click('#go-pubblica'); await w(1600);
  // rosa piena con Osayande dentro, mercato chiuso, riparazione fra dieci giorni
  await p.evaluate(async () => {
    const S = await import('/src/state.js'); const s = JSON.parse(localStorage.getItem('fcs:mock'));
    const io = S.me().id; const lega = S.base.league.id; const g = S.base.players;
    s.tables.quotazioni = g.map((x) => ({ player_id: x.id, ruolo: x.role, quotazione: x.quotation, nome: x.name }));
    const di = (r, n) => g.filter((x) => x.role === r && x.isActive && !x.doppioneDi).slice(0, n);
    const rosa = [...di('P', 3), ...di('D', 8), ...di('C', 8), ...di('A', 5), g.find((x) => x.id === 'libertas_21')];
    s.tables.rosters = rosa.map((x, i) => ({ id: `r${i}`, league_id: lega, member_id: io, player_id: x.id, price_paid: x.quotation, acquired_at: new Date().toISOString(), released_at: null }));
    const tra = (gg) => new Date(Date.now() + gg * 864e5).toISOString();
    s.tables.finestre_mercato = [{ id: 1, nome: 'Mercato di riparazione', inizio: tra(10), fine: tra(15) }];
    localStorage.setItem('fcs:mock', JSON.stringify(s));
  });
  await p.reload({ waitUntil: 'load' }); await w(1800);

  let t = await vai('#/');
  et(/Osayande ha lasciato il campionato/i.test(t), 'in home l\'avviso col nome');
  et(/Mercato di riparazione dal .+ al .+: si cambia e tornano i crediti pagati/.test(t), 'con le date e i crediti');
  await p.evaluate(() => [...document.querySelectorAll('a')].find((a) => /Osayande/i.test(a.innerText))?.scrollIntoView({ block: 'center' })); await w(300); await foto('home');
  t = await vai('#/rosa');
  et(/PARTITO/.test(t) && !/rimborso 50%/.test(t), 'in rosa il bollino PARTITO, senza «rimborso 50%» (lega pubblica)');
  await p.evaluate(() => [...document.querySelectorAll('.vr')].find((a) => /Osayande/i.test(a.innerText))?.scrollIntoView({ block: 'center' })); await w(300); await foto('rosa');
  t = await vai('#/giocatore/libertas_21');
  et(/ora è al Santarcangelo/.test(t), 'nella sua scheda c\'è dove è andato'); await foto('scheda');
  t = await vai('#/listone');
  const cerca = async (q) => { await p.fill('#q', q); await w(400); return p.evaluate(() => document.querySelector('.vlist').innerText); };
  et(/fuori campionato/.test(await cerca('Osayande')), 'nel listone è segnato fuori campionato');
  et(/Libertas/.test(await cerca('Gheller')), 'Gheller è nel listone'); await foto('listone');
  // finestra aperta: i nuovi si comprano, chi e' partito no
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('fcs:mock')); const o = Date.now(); s.tables.finestre_mercato = [{ id: 1, nome: 'Mercato di riparazione', inizio: new Date(o - 36e5).toISOString(), fine: new Date(o + 864e5).toISOString() }]; localStorage.setItem('fcs:mock', JSON.stringify(s)); });
  await p.reload({ waitUntil: 'load' }); await w(1800);
  t = await vai('#/negozio');
  const vende = await p.evaluate(async () => { const S = await import('/src/state.js'); const n = S.negozio(); return { ap: n.aperto, me: S.me().id }; });
  et(vende.ap, 'nella finestra il negozio è aperto'); await foto('negozio');
  const r = await p.evaluate(async () => {
    const S = await import('/src/state.js'); const c0 = S.negozio().crediti; const pagato = 12;
    await S.vendiGiocatore('libertas_21'); const c1 = S.negozio().crediti;
    let no = ''; try { await S.compraGiocatore('libertas_21'); } catch (e) { no = e.message; }
    let si = 'ok'; try { await S.compraGiocatore('libertas_26'); } catch (e) { si = e.message; }
    return { tornati: c1 - c0, pagato, no, si, ha: S.rosterIds(S.me().id).filter((x) => /^libertas_2/.test(x)) };
  });
  et(r.tornati === r.pagato, `togliendolo tornano i crediti pagati (${r.tornati})`);
  et(r.si === 'ok' && r.ha.includes('libertas_26'), `al suo posto si compra Ugolini (${r.si})`);
  et(!r.ha.includes('libertas_21'), `chi è partito non si ricompra (${r.no || 'comprato!'})`);
  et(!errori.length, `nessun errore (${errori.join(' | ')})`);
  console.log(`${ok.length} ok, ${ko.length} ko`); ko.forEach((x) => console.log('KO', x));
  await b.close(); process.exit(ko.length ? 1 : 0);
})();
