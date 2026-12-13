/**
 * NELLE LEGHE PRIVATE LA ELIMINA ANCHE UN ADMIN (Alex, 03/12: «nelle leghe
 * private devi poter dare la possibilita di chiudere e quindi eliminare la tua
 * lega se sei admin di essa»).
 *
 *  1. Alex crea la lega privata, Bea e Cip entrano col codice, Alex fa admin Bea.
 *  2. Cip (fantallenatore): nell'elenco ha solo «Esci», nella gestione niente
 *     «Elimina la lega».
 *  3. Bea (admin, non l'ha creata): vede «Elimina la lega» nella gestione e il
 *     cestino nell'elenco, e dal cestino la elimina davvero (scrivendo il nome).
 * La regola vera sta nel database (090); il finto database la imita.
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
  const p = await ctx.newPage();
  let risposta = null; // cosa scrivere nella richiesta del nome
  p.on('dialog', (d) => (risposta !== null && d.type() === 'prompt' ? d.accept(risposta) : d.accept()));
  const errori = []; p.on('pageerror', (e) => errori.push(e.message));
  const w = (ms = 500) => p.waitForTimeout(ms);
  const vai = async (h, ms = 900) => { await p.evaluate((x) => { location.hash = x; }, h); await w(ms); };
  const esci = async () => { await vai('#/impostazioni', 600); await p.click('[data-act="logout"]'); await w(900); await p.waitForSelector('#password'); };
  const entra = async (email) => { await p.fill('#email', email); await p.fill('#password', 'password123'); await p.click('#primary'); await w(1400); };
  const iscrivi = async (email, nome) => {
    await p.click('[data-tab="up"]'); await w(250);
    await p.fill('#email', email); await p.fill('#name', nome); await p.fill('#password', 'password123');
    await p.click('#primary'); await w(1100);
  };
  const statoLega = () => p.evaluate(async () => {
    const S = await import('/src/state.js');
    return { leghe: S.myLeagues().map((l) => l.name), posso: S.soPossoEliminareLega?.() };
  });
  const tastoElenco = async (nome) => {
    await vai('#/leghe', 1000);
    await p.evaluate(() => document.querySelector('[data-vista="private"]')?.click()); await w(500);
    return p.evaluate((n) => [...document.querySelectorAll('.lgvia')].find((x) => (x.getAttribute('aria-label') || '').includes(n))?.dataset.via.split(':')[0] || null, nome);
  };

  // ---- 1. la lega, Bea e Cip dentro, Bea admin
  await p.goto(`${BASE}/#/`, { waitUntil: 'load' }); await w(1300);
  await iscrivi('alex@e.it', 'Alex');
  await p.click('[data-form="create"]'); await w(250);
  await p.fill('#lname', 'Lega del Bar'); await p.fill('#team', 'Alex FC'); await p.click('#go-create'); await w(1500);
  const codice = await p.evaluate(() => document.body.innerText.match(/[Cc]odice(?: invito)?\s*([A-Z0-9]{6})/)?.[1]);
  et(!!codice, `lega creata, codice ${codice}`);
  for (const [email, nome, squadra] of [['bea@e.it', 'Bea', 'Bea United'], ['cip@e.it', 'Cip', 'Cip Rovers']]) {
    await esci(); await iscrivi(email, nome);
    await p.click('[data-form="join"]'); await w(250);
    await p.fill('#code', codice); await p.fill('#team', squadra); await p.click('#go-join'); await w(1300);
  }
  await esci(); await entra('alex@e.it');
  await p.evaluate(async () => {
    const S = await import('/src/state.js');
    const bea = S.base.managers.find((m) => m.teamName === 'Bea United');
    await S.setMemberRole(bea.id, 'admin');
  });
  et((await tastoElenco('Lega del Bar')) === 'elimina', 'chi l\'ha creata ha il cestino nell\'elenco');

  // ---- 2. Cip, fantallenatore
  await esci(); await entra('cip@e.it');
  et((await statoLega()).posso === false, 'Cip (fantallenatore) non può eliminarla');
  await vai('#/lega', 1000);
  et(!(await p.$('#elimina')), 'nella gestione Cip non trova «Elimina la lega»');
  et((await tastoElenco('Lega del Bar')) === 'esci', 'nell\'elenco Cip ha solo «Esci»');

  // ---- 3. Bea, admin che non l'ha creata
  await esci(); await entra('bea@e.it');
  et((await statoLega()).posso === true, 'Bea (admin) può eliminarla');
  await vai('#/lega', 1000);
  et(!!(await p.$('#elimina')), 'nella gestione Bea trova «Elimina la lega»');
  et(/solo gli admin/.test(await p.evaluate(() => document.body.innerText)), 'e la sezione dice «solo gli admin»');
  et((await tastoElenco('Lega del Bar')) === 'elimina', 'nell\'elenco Bea ha il cestino');
  risposta = 'nome sbagliato';
  await p.click('.lgvia[data-via^="elimina"]'); await w(900);
  et((await statoLega()).leghe.includes('Lega del Bar'), 'col nome sbagliato non elimina niente');
  risposta = 'Lega del Bar';
  await p.click('.lgvia[data-via^="elimina"]'); await w(1200);
  et(!(await statoLega()).leghe.includes('Lega del Bar'), 'col nome giusto la lega sparisce');
  await esci(); await entra('alex@e.it');
  et(!(await statoLega()).leghe.includes('Lega del Bar'), 'e sparisce anche per Alex che l\'aveva creata');

  et(errori.length === 0, `nessun errore JS${errori.length ? ' — ' + errori[0] : ''}`);
  await b.close();
  for (const x of ok) console.log('  ok  ' + x);
  for (const x of ko) console.log('  KO  ' + x);
  console.log(ko.length ? `${ko.length} problemi` : 'nessun problema');
  process.exit(ko.length ? 1 : 0);
})();
