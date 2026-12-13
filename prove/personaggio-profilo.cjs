/**
 * Il personaggio nel profilo (084, Alex 02/12).
 * - Mandato dal modulo SENZA accesso su questo telefono: appena entri,
 *   il profilo lo collega da solo e dice a che punto e'.
 * - Mandato altrove (il link nelle storie apre il browser di Instagram):
 *   nel profilo si scrive il codice e la richiesta diventa tua. Un codice
 *   che non esiste lo dice; quello di un altro account non si prende.
 * - «Annulla la richiesta» (era «Ritira»: Parisi e Grieco, 04/12, lo premevano per
 *   «ritirare» il personaggio e cancellavano la richiesta) chiede conferma, poi scrive la data: nel
 *   registro c'e' «ritirata» con l'account.
 * SHOT=cartella salva gli screenshot.
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:4173';
const SHOT = process.env.SHOT || '';
const ok = [], ko = []; const et = (c, t) => (c ? ok : ko).push(t);

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }).catch(() => chromium.launch());
  const nuovo = async () => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOT ? 2 : 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    await ctx.route(/storage\/v1\/object\/public\/personaggi\//, (r) => r.fulfill({ status: 404, body: '' }));
    await ctx.route(/ig\.me/, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<p>instagram</p>' }));
    await ctx.addInitScript(() => {
      window.__SUPABASE_JS__ = '/tests/mock-supabase.js';
      localStorage.setItem('fcs:auth', 'supabase');
      if (!localStorage.getItem('fcs:prefs')) localStorage.setItem('fcs:prefs', JSON.stringify({ onboarded: true, guidaVista: true, theme: 'dark' }));
      localStorage.setItem('fcs:supabase', JSON.stringify({ url: 'https://mock.supabase.co', key: 'mock-key-mock-key-mock' }));
    });
    const p = await ctx.newPage(); p.on('dialog', (d) => d.accept());
    const errori = []; p.on('pageerror', (e) => errori.push(e.message));
    return { ctx, p, errori, w: (ms = 700) => p.waitForTimeout(ms) };
  };
  const foto = async (p, nome) => { if (SHOT) await p.screenshot({ path: `${SHOT}/${nome}.png` }); };
  const entra = async (p, w, email) => {
    await p.goto(`${BASE}/#/`, { waitUntil: 'load' }); await w(1300);
    await p.click('[data-tab="up"]'); await p.fill('#email', email); await p.fill('#name', 'Mattia');
    await p.fill('#password', 'password123'); await p.click('#primary'); await w(1400);
  };
  const sotto = (p) => p.evaluate(() => document.querySelector('[data-act="personaggio"] .txt span')?.textContent || '');
  const righe = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('fcs:mock') || '{}').tables?.adesioni_giocatori || []);

  // --- 1. modulo senza accesso, poi l'app sullo stesso telefono
  {
    const { ctx, p, errori, w } = await nuovo();
    await p.goto(`${BASE}/#/personaggio`, { waitUntil: 'load' }); await w(1400);
    const codice = await p.evaluate(() => document.querySelector('#pg-codice')?.textContent.trim());
    // il nome si sceglie dalla rosa della squadra (dal 13/12, niente nomi scritti a mano)
    await p.selectOption('#pg-squadra', 'Domagnano'); await w(200);
    await p.selectOption('#pg-gioc', { index: 2 }); await p.fill('#pg-ig', 'mattia');
    await p.check('input[name="pg-eta"][value="si"]'); await p.check('#pg-si'); await p.check('#pg-io');
    const [pop] = await Promise.all([ctx.waitForEvent('page').catch(() => null), p.click('#pg-invia')]);
    if (pop) await pop.close();
    await w(1000);
    const fine = await p.evaluate(() => document.querySelector('main')?.innerText || '');
    et(/Il tuo personaggio/.test(fine) && /scrivi questo codice/.test(fine), 'dopo l\'invio senza accesso: dice che nel profilo si collega col codice');
    await foto(p, '1-modulo-inviato');
    et((await righe(p))[0]?.utente == null, 'senza accesso la richiesta non è di nessuno');

    await entra(p, w, 'mattia@e.it');
    await p.evaluate(() => { location.hash = '#/impostazioni'; }); await w(1600);
    const s1 = await sotto(p);
    et(/In attesa di verifica/.test(s1), `entrato sullo stesso telefono: collegata da sola (${s1})`);
    et(!!(await righe(p)).find((r) => r.codice === codice && r.utente), 'e nel database ora ha l\'account');
    await foto(p, '2-profilo');
    await p.click('[data-act="personaggio"]'); await w(600);
    const sh = await p.evaluate(() => document.getElementById('sheet')?.innerText || '');
    et(sh.includes(codice) && /Annulla la richiesta/i.test(sh), 'il foglio mostra la richiesta col codice e «Annulla la richiesta»');
    await foto(p, '3-foglio');
    await p.click('[data-pg="ritira"]'); await w(400);
    et(await p.evaluate(() => !!document.querySelector('[data-pg="ritira-si"]')), '«Annulla la richiesta» chiede conferma');
    await foto(p, '4-conferma');
    await p.click('[data-pg="tieni"]'); await w(300);
    et((await righe(p)).every((r) => !r.ritirato_at), '«No, la tengo» non annulla niente');
    et(!errori.length, `nessun errore (${errori.join(' | ')})`);
    await ctx.close();
  }

  // --- 2. mandato dal browser di Instagram: si collega col codice, poi si ritira
  {
    const { ctx, p, errori, w } = await nuovo();
    await entra(p, w, 'babboni@e.it');
    await p.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('fcs:mock'));
      const t = s.tables.adesioni_giocatori = s.tables.adesioni_giocatori || [];
      t.push({ id: 41, nome: 'Daniele Babboni', squadra: 'Domagnano', scelta: 'aderisco', nota: 'Personaggio · maglia 9', codice: 'FT-K7Q2', stato: 'verificato', player_id: 'domagnano_23', utente: null, created_at: new Date(Date.now() - 86400000).toISOString(), ritirato_at: null });
      t.push({ id: 42, nome: 'Altro', squadra: 'Virtus', scelta: 'aderisco', nota: 'Personaggio · maglia 4', codice: 'FT-ALTR', stato: 'attesa', utente: 'qualcun-altro', created_at: new Date().toISOString(), ritirato_at: null });
      localStorage.setItem('fcs:mock', JSON.stringify(s));
    });
    await p.reload({ waitUntil: 'load' }); await w(1400);
    await p.evaluate(() => { location.hash = '#/impostazioni'; }); await w(1600);
    et(/collega/.test(await sotto(p)), 'senza richieste: «Chiedilo, o collega la richiesta che hai già mandato»');
    await p.click('[data-act="personaggio"]'); await w(600);
    await foto(p, '5-foglio-vuoto');
    await p.fill('#pg-cod', 'ft-zzzz'); await p.click('[data-pg="collega"]'); await w(500);
    et(/Nessuna richiesta/.test(await p.evaluate(() => document.querySelector('.pf-pg-msg')?.textContent || '')), 'un codice che non esiste lo dice');
    await p.fill('#pg-cod', 'FT-ALTR'); await p.click('[data-pg="collega"]'); await w(500);
    et(/altro account/.test(await p.evaluate(() => document.querySelector('.pf-pg-msg')?.textContent || '')), 'quello di un altro account non si prende');
    await p.fill('#pg-cod', 'k7q2'); await p.click('[data-pg="collega"]'); await w(700);
    const sh = await p.evaluate(() => document.getElementById('sheet')?.innerText || '');
    et(/FT-K7Q2/.test(sh) && /Attivo/.test(sh) && /Guarda il tuo personaggio/i.test(sh), `col codice (anche senza FT-) la richiesta è sua, e dice che è attivo (${sh.split('\n').slice(0, 4).join(' / ')})`);
    await foto(p, '6-collegata');
    await p.click('[data-pg="ritira"]'); await w(300);
    await p.click('[data-pg="ritira-si"]'); await w(700);
    const r = (await righe(p)).find((x) => x.codice === 'FT-K7Q2');
    et(!!r?.ritirato_at, 'confermato: il ritiro ha la sua data');
    const reg = await p.evaluate(() => JSON.parse(localStorage.getItem('fcs:mock')).tables.consensi_registro || []);
    et(reg.some((x) => x.adesione_id === 41 && x.evento === 'ritirata'), 'e nel registro c\'è «ritirata»');
    et(/Richiesta annullata il/.test(await p.evaluate(() => document.getElementById('sheet')?.innerText || '')), 'il foglio dice «Richiesta annullata il …»');
    await foto(p, '7-ritirato');
    await p.click('#sheet-scrim').catch(() => {}); await w(400);
    et(/Richiesta annullata il/.test(await sotto(p)), 'e anche la riga del profilo');
    et(!errori.length, `nessun errore (${errori.join(' | ')})`);
    await ctx.close();
  }

  await b.close();
  ok.forEach((t) => console.log('  ok  ' + t));
  ko.forEach((t) => console.log('  KO  ' + t));
  process.exit(ko.length ? 1 : 0);
})();
