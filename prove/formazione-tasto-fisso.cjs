/**
 * «CONFERMA FORMAZIONE» SEMPRE IN VISTA (Alex, 25/12).
 *
 * Il tasto stava due schermate sotto il campo: chi vedeva gli undici gia'
 * schierati pensava di aver finito. Qui si guarda che resti in fondo allo
 * schermo finche' c'e' da consegnare, che si possa toccare senza scorrere,
 * che non copra l'ultima riga, e che a formazione confermata torni al suo
 * posto. In piu': in lega pubblica niente «0-3 a tavolino», e le scritte del
 * campo e della panchina si leggono per intero.
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:4173';
const USCITA = process.env.USCITA || '/tmp';
const ok = [], ko = []; const et = (c, t) => (c ? ok : ko).push(t);

async function giro(b, { nome, vista, tema, punti }) {
  const ctx = await b.newContext({ viewport: vista, isMobile: true, hasTouch: true, serviceWorkers: 'block', colorScheme: 'light' });
  await ctx.addInitScript((t) => {
    window.__SUPABASE_JS__ = '/tests/mock-supabase.js';
    localStorage.setItem('fcs:auth', 'supabase');
    localStorage.setItem('fcs:prefs', JSON.stringify({ onboarded: true, guidaVista: true, theme: t }));
    localStorage.setItem('fcs:supabase', JSON.stringify({ url: 'https://mock.supabase.co', key: 'mock-key-mock-key-mock' }));
  }, tema);
  const p = await ctx.newPage(); p.on('dialog', (d) => d.accept()); const errori = []; p.on('pageerror', (e) => errori.push(e.message));
  const w = (ms = 700) => p.waitForTimeout(ms);
  await p.goto(`${BASE}/#/`, { waitUntil: 'load' }); await w(1300);
  await p.click('[data-tab="up"]'); await p.fill('#email', 'fisso@e.it'); await p.fill('#name', 'Alex');
  await p.fill('#password', 'password123'); await p.click('#primary'); await w(1200);
  await p.click('[data-form="create"]'); await p.fill('#lname', 'Torneo'); await p.fill('#team', 'Prova FC');
  await p.click('#go-create'); await w(1400);
  await p.evaluate(() => { location.hash = '#/lega'; }); await w(700); await p.click('#draft'); await w(2000);
  if (punti) {
    // la stessa rosa in una lega pubblica «a punti», senza scontri diretti
    await p.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('fcs:mock'));
      for (const l of s.tables.leagues) { l.classifica = 'punti'; l.pubblica = true; }
      localStorage.setItem('fcs:mock', JSON.stringify(s));
    });
    await p.reload({ waitUntil: 'load' }); await w(1500);
  }
  await p.evaluate(() => { location.hash = '#/rosa/formazione'; }); await w(1100);
  await p.evaluate(() => document.fonts.ready);

  const dove = () => p.evaluate(() => {
    const c = document.querySelector('#confirm'); const r = c.getBoundingClientRect(); const nav = document.querySelector('.a-nav').getBoundingClientRect();
    const sotto = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { alto: Math.round(r.top), basso: Math.round(r.bottom), nav: Math.round(nav.top), tocca: !!sotto?.closest('#confirm'), fissa: !!c.closest('.conferma.fissa') };
  });
  const apre = await dove();
  et(apre.fissa && apre.tocca && apre.basso <= apre.nav, `${nome}: appena si apre il tasto si vede e si tocca (finisce a ${apre.basso}, la barra comincia a ${apre.nav})`);
  await p.screenshot({ path: `${USCITA}/tasto-${nome}-alto.png` });
  const testo = await p.evaluate(() => document.querySelector('.a-fase').innerText);
  if (punti) et(/la giornata vale zero/.test(testo) && !/tavolino/.test(testo), `${nome}: in lega pubblica dice che la giornata vale zero`);
  else et(/0-3 a tavolino/.test(testo), `${nome}: fra amici resta «0-3 a tavolino»`);

  const leggibile = await p.evaluate(() => {
    const px = (s) => Math.min(...[...document.querySelectorAll(s)].map((x) => parseFloat(getComputedStyle(x).fontSize)));
    const tagliati = [...document.querySelectorAll('.carta:not(.vuota)')].filter((x) => {
      const f = x.querySelector('.fm'); if (!f) return false;
      return f.getBoundingClientRect().bottom > x.getBoundingClientRect().bottom + 1 || f.getBoundingClientRect().right > x.getBoundingClientRect().right + 1;
    }).length;
    const righe = [...document.querySelectorAll('.pitch .line')];
    const fuori = righe.filter((l) => [...l.querySelectorAll('.slot')].some((s, i, a) => i && s.getBoundingClientRect().left < a[i - 1].getBoundingClientRect().right - 1)).length;
    return { min: Math.min(px('.slot b'), px('.slot .fm'), px('.slot .avv'), px('.carta b'), px('.carta .fm'), px('.carta .avv')), tagliati, fuori, c: getComputedStyle(document.querySelector('.slot .rl-c')).color };
  });
  et(leggibile.min >= 11, `${nome}: campo e carte: niente sotto gli 11 punti (${leggibile.min})`);
  et(leggibile.tagliati === 0, `${nome}: in panchina la fantamedia si legge per intero`);
  et(leggibile.fuori === 0, `${nome}: i giocatori in fila non si sovrappongono`);
  if (tema !== 'dark') et(leggibile.c === 'rgb(255, 255, 255)', `${nome}: nel tema chiaro la C dei centrocampisti e' bianca sul blu (${leggibile.c})`);

  await p.evaluate(() => { const m = document.querySelector('.a-body'); m.scrollTop = 700; }); await w(300);
  await p.screenshot({ path: `${USCITA}/tasto-${nome}-panchina.png` });
  await p.evaluate(() => { const m = document.querySelector('.a-body'); m.scrollTop = m.scrollHeight; }); await w(300);
  const fondo = await p.evaluate(() => {
    const t = [...document.querySelectorAll('.tribuna .carta')].pop()?.getBoundingClientRect(); const c = document.querySelector('.conferma').getBoundingClientRect();
    return { trib: Math.round(t?.bottom || 0), tasto: Math.round(c.top) };
  });
  et(fondo.trib <= fondo.tasto + 14, `${nome}: in fondo il tasto non copre la tribuna (${fondo.trib} contro ${fondo.tasto})`);

  await p.evaluate(() => { document.querySelector('.a-body').scrollTop = 0; }); await w(200);
  await p.click('#confirm'); await w(300);
  const avviso = await p.evaluate(() => { const t = document.querySelector('.toast.on')?.getBoundingClientRect(); const c = document.querySelector('.conferma.fissa')?.getBoundingClientRect(); return !t || !c || t.bottom <= c.top + 14; });
  et(avviso, `${nome}: l'avviso non finisce sopra il tasto`);
  await w(1100);
  et(await p.evaluate(() => !document.querySelector('.conferma.fissa') && !!document.querySelector('.gia-confermata')), `${nome}: consegnata, il tasto torna al suo posto`);
  await p.evaluate(() => document.querySelector('.a-sheet .x, [data-close]')?.click());
  await p.evaluate(() => { document.querySelector('[data-bench="0"]').click(); document.querySelector('#sheet [data-m="panca"]').click(); }); await w(700);
  const cambiata = await dove();
  et(cambiata.fissa && cambiata.basso <= cambiata.nav, `${nome}: cambiando la panchina torna in vista per confermare`);
  et(!errori.length, `${nome}: nessun errore JS${errori.length ? ` — ${errori[0]}` : ''}`);
  await ctx.close();
}

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }).catch(() => chromium.launch());
  await Promise.all([
    giro(b, { nome: 'pubblica', vista: { width: 393, height: 852 }, tema: 'system', punti: true }),
    giro(b, { nome: 'piccolo', vista: { width: 360, height: 640 }, tema: 'dark', punti: false }),
  ]);
  await b.close();
  for (const t of ok) console.log('  ok ', t);
  for (const t of ko) console.log('  KO ', t);
  console.log(ko.length ? `${ko.length} problemi` : 'nessun problema');
  process.exit(ko.length ? 1 : 0);
})();
