/**
 * Chi ha cambiato squadra dentro il campionato (src/trasferiti.js): scheda con la
 * squadra nuova, resta in rosa e in vendita, e le giornate di prima hanno la
 * squadra di allora. SCHERMATE=<cartella> salva le foto.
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
    const rosa = [...di('P', 3), ...di('D', 8), ...di('C', 8), ...di('A', 5), g.find((x) => x.id === 'folgore_24')];
    s.tables.rosters = rosa.map((x, i) => ({ id: `r${i}`, league_id: lega, member_id: io, player_id: x.id, price_paid: x.quotation, acquired_at: new Date().toISOString(), released_at: null }));
    const tra = (gg) => new Date(Date.now() + gg * 864e5).toISOString();
    s.tables.finestre_mercato = [{ id: 1, nome: 'Mercato di riparazione', inizio: tra(10), fine: tra(15) }];
    localStorage.setItem('fcs:mock', JSON.stringify(s));
  });
  await p.reload({ waitUntil: 'load' }); await w(1800);

  const SCHEDE = [['folgore_24', 'Domagnano'], ['juvenes_11', 'Domagnano'], ['virtus_24', 'San Marino Academy|Academy'], ['trefiori_10', 'San Marino Academy|Academy']];
  for (const [id, club] of SCHEDE) {
    const x = await p.evaluate(async (i) => { const S = await import('/src/state.js'); const r = S.rendimento(i, 14); const g = S.playersById.get(i); return { club: S.clubsById.get(g.clubId).name, attivo: g.isActive, presenze: r.presenze }; }, id);
    const t = await vai(`#/giocatore/${id}`);
    et(new RegExp(club).test(x.club) && t.includes(x.club) && x.attivo, `${id}: nella scheda c'e' ${x.club} (${x.presenze} presenze), si compra ancora`);
    et(!/PARTITO/.test(t), `${id}: non ha il bollino PARTITO`);
    await foto(`scheda-${id}`);
  }
  let t = await vai('#/rosa'); et(/Ura/.test(t), 'chi lo aveva in rosa lo tiene'); await foto('rosa');
  const lato = await p.evaluate(async () => { const V = await import('/src/views/live.js'); return ['13', '14', '15'].map((n) => V.contro('virtus_24', +n).replace(/<[^>]+>/g, '')); });
  et(/^VIR/.test(lato[0]) && !/VIR/.test(lato[1].split(/vs|@/)[0]), `l'avversario dipende dalla giornata: ${lato.join(' · ')}`);
  for (const h of ['#/voti/14', '#/settimana/10', '#/listone', '#/rosa/formazione', '#/calendario/15']) { t = await vai(h); et(t.length > 200, `${h} si apre`); }
  et(!errori.length, `nessun errore in pagina ${errori.join(' | ')}`);
  console.log(ok.map((x) => `  ok  ${x}`).join('\n')); if (ko.length) console.log(ko.map((x) => `  KO  ${x}`).join('\n'));
  console.log(`${ok.length} ok, ${ko.length} ko`);
  await b.close(); process.exit(ko.length ? 1 : 0);
})();
