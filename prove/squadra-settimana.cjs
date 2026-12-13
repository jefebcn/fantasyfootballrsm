/**
 * Squadra della settimana e MVP (Alex, 29/11).
 *
 * Con i referti caricati: la schermata ha 11 giocatori in 3-4-3 e il Titano
 * della giornata; c'e' un MVP per ogni partita finita con le presenze; nella
 * lista dei voti la targhetta MVP compare una volta per partita; in home la
 * scheda del Titano porta alla squadra; i personaggi degli MVP dell'ultima
 * giornata hanno la versione «incredibile» (.av-mvp) e quelli degli altri no.
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:4173';
const DIR = process.env.SHOTS || require('os').tmpdir();
const ok = [], ko = []; const et = (c, t) => (c ? ok : ko).push(t);

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }).catch(() => chromium.launch());
  const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await ctx.addInitScript(() => {
    window.__SUPABASE_JS__ = '/tests/mock-supabase.js';
    localStorage.setItem('fcs:auth', 'supabase');
    localStorage.setItem('fcs:prefs', JSON.stringify({ onboarded: true, guidaVista: true, theme: 'system' }));
    localStorage.setItem('fcs:supabase', JSON.stringify({ url: 'https://mock.supabase.co', key: 'mock-key-mock-key-mock' }));
  });
  const p = await ctx.newPage();
  p.on('dialog', (d) => d.accept());
  const errori = []; p.on('pageerror', (e) => errori.push(e.message));
  const w = (ms = 450) => p.waitForTimeout(ms);
  await p.goto(`${BASE}/#/`, { waitUntil: 'load' }); await w(1300);
  await p.click('[data-tab="up"]'); await w(250);
  await p.fill('#email', 'a@e.it'); await p.fill('#name', 'Conti25'); await p.fill('#password', 'password123'); await p.click('#primary'); await w(1000);
  await p.click('[data-form="create"]'); await w(250);
  await p.fill('#lname', 'Torneo Titano'); await p.fill('#team', 'Hasta El Roxy'); await p.click('#go-create'); await w(1400);

  const dati = await p.evaluate(async () => {
    const S = await import('/src/state.js');
    const n = S.currentMatchday();
    let k = n; while (k > 1 && !S.squadraSettimana(k)) k--;
    const sds = S.squadraSettimana(k);
    const finite = S.matchesOf(k).filter((m) => m.status === 'played' && S.appearancesOf(m.id).length).length;
    return { n, k, sds, finite, mvp: S.mvpPartite(k).size, attuali: [...S.mvpAttuali()] };
  });
  et(dati.sds, `c'e' una giornata con la squadra della settimana (${dati.k})`);
  if (!dati.sds) { console.log(`squadra settimana: ${ok.length} ok, ${ko.length} no\n${ko.join('\n')}`); await b.close(); process.exit(1); }
  const quanti = Object.values(dati.sds.ruoli).reduce((s, l) => s + l.length, 0);
  et(quanti === 11 || dati.sds.partite < dati.sds.gare, `11 giocatori nel 3-4-3 (${quanti})`);
  et(dati.mvp === dati.finite, `un MVP per partita finita (${dati.mvp} su ${dati.finite})`);

  await p.evaluate((k) => { location.hash = `#/settimana/${k}`; }, dati.k); await w(900);
  const vista = await p.evaluate(() => ({
    campo: document.querySelectorAll('.sds-campo .ps').length,
    titano: !!document.querySelector('.sds-titano b')?.textContent.trim(),
    righe: document.querySelectorAll('.sds-riga').length,
  }));
  et(vista.campo === quanti, `in campo ${vista.campo} giocatori`);
  et(vista.titano, 'il Titano della giornata ha il nome');
  et(vista.righe === dati.mvp, `la lista degli MVP ha ${vista.righe} righe`);
  await p.screenshot({ path: `${DIR}/sds-${dati.k}.png`, fullPage: true });

  await p.evaluate((k) => { location.hash = `#/voti/${k}`; }, dati.k); await w(900);
  const targhe = await p.evaluate(() => document.querySelectorAll('.vr .mvp-tag').length);
  et(targhe === dati.mvp, `targhette MVP nei voti: ${targhe}`);

  // i personaggi speciali: solo gli MVP dell'ultima giornata cominciata
  await p.evaluate((n) => { location.hash = `#/voti/${n}`; }, dati.n); await w(900);
  const speciali = await p.evaluate(() => document.querySelectorAll('.av-mvp').length);
  const sbagliati = await p.evaluate(async (attuali) => {
    const set = new Set(attuali); const av = await import('/src/avatar.js'); const S = await import('/src/state.js');
    return S.base.players.filter((x) => av.mvpOra(x.id) !== set.has(x.id)).length;
  }, dati.attuali);
  et(sbagliati === 0, `personaggio speciale solo agli MVP attuali (${dati.attuali.length}, sbagliati ${sbagliati})`);
  void speciali;

  if (dati.attuali.length) {
    await p.evaluate((id) => { location.hash = `#/giocatore/${id}`; }, dati.attuali[0]); await w(900);
    const scheda = await p.evaluate(() => ({ mvp: !!document.querySelector('.av-big .av-mvp'), conto: !!document.querySelector('.sds-stats') }));
    et(scheda.mvp, 'nella scheda il personaggio e\' quello da MVP');
    et(scheda.conto, 'nella scheda c\'e\' il conto degli MVP');
    await p.screenshot({ path: `${DIR}/sds-giocatore.png` });
  }

  await p.evaluate(() => { location.hash = '#/'; }); await w(1100);
  const home = await p.evaluate(() => document.querySelector('.sds-home')?.getAttribute('href') || '');
  et(!dati.attuali.length || home.startsWith('#/settimana/'), `in home la scheda del Titano (${home || 'assente'})`);
  et(!errori.length, `nessun errore in pagina${errori.length ? ': ' + errori.join(' | ') : ''}`);

  console.log(`squadra settimana: ${ok.length} ok, ${ko.length} no — screenshot in ${DIR}`);
  if (ko.length) console.log(ko.map((x) => '  NO ' + x).join('\n'));
  await b.close();
  process.exit(ko.length ? 1 : 0);
})();
