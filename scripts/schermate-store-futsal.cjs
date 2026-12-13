/**
 * Le immagini del futsal per le schede degli Store (Alex, 1/12: «tre del
 * calcio e tre del futsal»). Come scripts/schermate-store.cjs: finestra da
 * telefono, densita' x3, dati del finto Supabase. I giocatori sono quelli del
 * campionato futsal (src/futsal-dati.js), fermati prima della 12ª, con
 * l'orologio fermo: le immagini non cambiano a ogni import.
 *
 *   BASE=http://app.local LARGO=430 ALTO=932 FUORI=store/ios \
 *     node -r ./prove/strumenti/servi-da-disco.cjs scripts/schermate-store-futsal.cjs
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { datiFino } = require('../prove/strumenti/futsal-dati-fino.cjs');
const BASE = process.env.BASE || 'http://localhost:4173';
const FUORI = process.env.FUORI || 'store';
const LARGO = Number(process.env.LARGO) || 360, ALTO = Number(process.env.ALTO) || 640, DENSITA = 3;
const ORA = '2026-11-28T12:50:00+01:00';

(async () => {
  fs.mkdirSync(FUORI, { recursive: true });
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }).catch(() => chromium.launch());
  const ctx = await b.newContext({ viewport: { width: LARGO, height: ALTO }, deviceScaleFactor: DENSITA, timezoneId: 'Europe/Rome',
    locale: 'it-IT', isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  // Dati fermi prima della 12ª, senza i risultati provvisori: se no le partite
  // della 12ª escono «Finita, risultato in arrivo» con l'orologio al 28/11.
  const DATI = path.join(__dirname, '..', 'src', 'futsal-dati.js');
  await ctx.route('**/src/futsal-dati.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript',
    body: datiFino(fs.readFileSync(DATI, 'utf8'), 12).replace(/^export const PROVVISORI = .*$/m, 'export const PROVVISORI = {};') }));
  await ctx.clock.setFixedTime(new Date(ORA));
  await ctx.addInitScript(() => {
    window.__SUPABASE_JS__ = '/tests/mock-supabase.js';
    localStorage.setItem('fcs:auth', 'supabase');
    localStorage.setItem('fcs:fs-benvenuto', '1');
    if (!localStorage.getItem('fcs:prefs')) localStorage.setItem('fcs:prefs', JSON.stringify({ onboarded: true, guidaVista: true, theme: 'light' }));
    localStorage.setItem('fcs:supabase', JSON.stringify({ url: 'https://mock.supabase.co', key: 'mock-key-mock-key-mock' }));
    localStorage.setItem('fcs:futsal', '1'); window.__PROVA_FUTSAL__ = true;
  });
  const p = await ctx.newPage(); p.on('dialog', (d) => d.accept());
  const w = (ms = 500) => p.waitForTimeout(ms);
  await p.goto(`${BASE}/#/`, { waitUntil: 'load' }); await w(1300);
  await p.click('[data-tab="up"]'); await w(250);
  await p.fill('#email', 'demo@fantatitano.site'); await p.fill('#name', 'Alessandro'); await p.fill('#password', 'password123');
  await p.click('#primary'); await w(1200);
  await p.evaluate(() => { location.hash = '#/futsal'; }); await w(900);
  await p.fill('#fs-squadra', 'Hasta El Roxy'); await p.selectOption('#fs-cuore', 'pennarossa'); await p.click('#fs-iscriviti'); await w(1200);

  // Una rosa che ha giocato dalla 9ª all'11ª: porta del Cailungo e otto giocatori
  // scesi in campo nell'11ª, uno per squadra (come prove/futsal-home.cjs).
  await p.evaluate(async () => {
    const F = await import('/src/futsal-dati.js');
    const giocano = new Set(F.CALENDARIO.filter((c) => c[0] === 11 || c[0] === 12).flatMap((c) => [c[1], c[2]]));
    const presenti = new Set(F.REFERTI.filter((r) => r.g === 11).flatMap((r) => r.distinte.flat()));
    const usati = new Set(['cailungo']); const D = [], A = [];
    for (const [id, club, , , ruolo] of F.GIOCATORI) {
      const r = /port/i.test(ruolo) ? 'P' : /difens|centrale|laterale|univers/i.test(ruolo) ? 'D' : 'A';
      if (r === 'P' || !giocano.has(club) || usati.has(club) || !presenti.has(id)) continue;
      if (r === 'D' && D.length < 4) { D.push(id); usati.add(club); } else if (r === 'A' && A.length < 4) { A.push(id); usati.add(club); }
    }
    const f = { schema: '2-2', porta: 'cailungo', D, A, titolari: [D[0], D[1], A[0], A[1]], sesto: D[2], capitano: A[0], vice: D[0] };
    const s = JSON.parse(localStorage.getItem('fcs:mock'));
    s.tables.futsal_formazioni = [9, 10, 11, 12].map((g) => ({ user_id: s.userId, giornata: g, formazione: f, consegnata_at: new Date().toISOString() }));
    s.tables.futsal_leghe = []; s.tables.futsal_membri = [];
    localStorage.setItem('fcs:mock', JSON.stringify(s));
  });
  await p.reload({ waitUntil: 'load' }); await w(1500);

  const SCHERMATE = (process.env.ROTTE || 'futsal:futsal-home,futsal/squadra/11:futsal-squadra,futsal/statistiche:futsal-statistiche')
    .split(',').map((x) => x.split(':'));
  for (const [rotta, nome] of SCHERMATE) {
    await p.evaluate((h) => { location.hash = '#/' + h; }, rotta); await w(1500);
    await p.evaluate(() => document.fonts && document.fonts.ready); await w(400);
    const file = path.join(FUORI, `${nome}.jpg`);
    await p.screenshot({ path: file, type: 'jpeg', quality: 92 });
    console.log(`${file}  ${Math.round(fs.statSync(file).size / 1024)} kB`);
  }
  await b.close();
})();
