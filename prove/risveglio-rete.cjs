/**
 * IL TELEFONO CHE SI RISVEGLIA NON DÀ «ERRORE SERVER».
 *
 * Alex, 29/11: «quando si clicca sulla notifica push, apre l'app ma dà
 * sempre errore server». La notifica riporta su l'app dopo ore e la
 * ricarica parte nell'istante in cui iOS ridà la rete: la prima richiesta
 * muore («Load failed») e compariva «Nessuna connessione al server».
 * Qui la prima lettura del profilo dopo l'avvio muore per strada e si
 * guarda che:
 *   - con UNA richiesta persa, la ricarica riprova da sola e non dice niente;
 *   - con la rete giù davvero (due di fila), l'avviso arriva come prima.
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:4173';
const ok = [], ko = []; const et = (c, t) => (c ? ok : ko).push(t);

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }).catch(() => chromium.launch());
  const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await ctx.addInitScript(() => {
    window.__SUPABASE_JS__ = '/tests/mock-supabase.js';
    localStorage.setItem('fcs:auth', 'supabase');
    localStorage.setItem('fcs:prefs', JSON.stringify({ onboarded: true, guidaVista: true, theme: 'light' }));
    localStorage.setItem('fcs:supabase', JSON.stringify({ url: 'https://mock.supabase.co', key: 'mock-key-mock-key-mock' }));
  });
  const p = await ctx.newPage(); p.on('dialog', (d) => d.accept());
  const errori = []; p.on('pageerror', (e) => errori.push(e.message));
  const w = (ms = 700) => p.waitForTimeout(ms);
  await p.goto(`${BASE}/#/`, { waitUntil: 'load' }); await w(1300);
  await p.click('[data-tab="up"]'); await p.fill('#email', 'r@e.it'); await p.fill('#name', 'Risveglio');
  await p.fill('#password', 'password123'); await p.click('#primary'); await w(1200);
  await p.click('[data-form="create"]'); await p.fill('#lname', 'Torneo'); await p.fill('#team', 'Prova FC');
  await p.click('#go-create'); await w(1500);

  // I toast si leggono quando compaiono: durano poco e si sovrascrivono.
  await p.evaluate(() => {
    window.__toast = [];
    const el = document.getElementById('toast');
    new MutationObserver(() => { if (el.textContent) window.__toast.push(el.textContent); }).observe(el, { childList: true, characterData: true, subtree: true });
  });
  const ricarica = async (perse) => {
    await p.evaluate((n) => { window.__toast = []; globalThis.__MOCK_RETE_GIU__ = n; }, perse);
    await p.evaluate(() => import('/src/state.js').then((S) => S.refresh()));
    await w(400);
    return p.evaluate(() => ({ toast: window.__toast.join(' | '), testo: document.body.innerText, resto: globalThis.__MOCK_RETE_GIU__ }));
  };

  const uno = await ricarica(1);
  et(!/connessione|server/i.test(uno.toast), `una richiesta persa al risveglio: nessun avviso («${uno.toast}»)`);
  et(uno.resto === 0, 'la richiesta persa è stata davvero quella del profilo');
  et(/Prova FC|Torneo/i.test(uno.testo), 'e la squadra resta a schermo');

  const due = await ricarica(2);
  et(/connessione/i.test(due.toast), `rete giù davvero: l'avviso arriva («${due.toast}»)`);

  et(errori.length === 0, `nessun errore JS${errori.length ? ' — ' + errori[0] : ''}`);
  await b.close();
  for (const t of ok) console.log('  ok  ' + t);
  for (const t of ko) console.log('  KO  ' + t);
  console.log(ko.length ? `${ko.length} problemi` : 'nessun problema');
  process.exit(ko.length ? 1 : 0);
})();
