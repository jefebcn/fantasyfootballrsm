/**
 * I personaggi dei calciatori (082), dall'app: la pagina #/personaggio, il
 * ritiro col codice, la figura col bordo lime, l'invito in Home, la console
 * (accordo scritto con prova, disegno, approvazione) e la casella del modulo
 * che si apre solo con l'interruttore.
 *
 * Il finto database fa in piccolo quello che nel vero fa la 082: qui si
 * guarda che l'app chieda le cose giuste e mostri solo quello che il
 * database dice. Le regole vere (consenso, sigilli, registro) le prova
 * supabase/prove/personaggi.sql.
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:4173';
const ok = [], ko = []; const et = (c, t) => (c ? ok : ko).push(t);
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }).catch(() => chromium.launch());
  const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await ctx.addInitScript(() => {
    window.__SUPABASE_JS__ = '/tests/mock-supabase.js';
    localStorage.setItem('fcs:auth', 'supabase');
    if (!localStorage.getItem('fcs:prefs')) localStorage.setItem('fcs:prefs', JSON.stringify({ onboarded: true, guidaVista: true, theme: 'system' }));
    localStorage.setItem('fcs:supabase', JSON.stringify({ url: 'https://mock.supabase.co', key: 'mock-key-mock-key-mock' }));
  });
  const p = await ctx.newPage(); p.on('dialog', (d) => d.accept());
  const errori = []; p.on('pageerror', (e) => errori.push(e.message));
  const w = (ms = 450) => p.waitForTimeout(ms);
  const testo = () => p.evaluate(() => document.querySelector('main')?.innerText || '');
  const db = (fn, arg) => p.evaluate(([f, a]) => {
    const s = JSON.parse(localStorage.getItem('fcs:mock') || '{"tables":{}}'); s.tables = s.tables || {};
    const r = new Function('s', 'a', f)(s, a); localStorage.setItem('fcs:mock', JSON.stringify(s)); return r;
  }, [fn, arg]);

  // --- LA PAGINA, senza account e senza richieste aperte
  await p.goto(`${BASE}/#/personaggio`, { waitUntil: 'load' });
  await p.waitForSelector('#pe-form', { timeout: 8000 }).catch(() => {});
  const t0 = await testo();
  et(/ti somiglia/.test(t0) && /tocco a sorpresa/.test(t0), 'la pagina spiega il personaggio e il tocco a sorpresa');
  et(/tutela te/.test(t0) && /tutela noi/.test(t0), 'e perché il consenso tutela tutti e due');
  et(/si aprono a breve/.test(t0) && !(await p.$('a.a-btn[href="#/giocatori"]')), 'casella chiusa: «a breve», nessun tasto per fare la richiesta');

  // Un calciatore col «Ci sto» verificato e il suo personaggio approvato.
  const [pid, pid2] = await p.evaluate(async () => {
    const S = await import('/src/state.js');
    const v = S.base.players.filter((x) => /^virtus_/.test(x.id) && !x.doppioneDi);
    return [v[0].id, v[1].id];
  });
  const FILE = `${pid}-0123456789abcdef`;
  await db(`s.tables.adesioni_giocatori = [
    { id: 1, nome: 'Mario Rossi', squadra: 'Virtus', scelta: 'aderisco', stato: 'verificato', maggiorenne: true, codice: 'FT-AB12', player_id: a[0], verificato_at: '2026-10-20T10:00:00Z', created_at: '2026-10-20T09:00:00Z', versione: 'v1 · 17/10/2026' },
    { id: 2, nome: 'Luca Bianchi', squadra: 'Virtus', scelta: 'aderisco', stato: 'verificato', maggiorenne: true, codice: 'FT-CD34', player_id: a[1], verificato_at: '2026-10-21T10:00:00Z', created_at: '2026-10-21T09:00:00Z', versione: 'v1 · 17/10/2026' }];
    s.tables.personaggi = [{ player_id: a[0], adesione_id: 1, file: a[2], stato: 'approvato', consenso: true, come: 'scritto', dal: '2026-12-01T10:00:00Z' }];`, [pid, pid2, FILE]);
  // la scheda dei giocatori e la Home vogliono l'account
  await p.evaluate(() => { location.hash = '#/'; }); await p.reload({ waitUntil: 'load' }); await w(1300);
  await p.click('[data-tab="up"]'); await w(250);
  await p.fill('#email', 'a@e.it'); await p.fill('#name', 'Conti25'); await p.fill('#password', 'password123'); await p.click('#primary'); await w(1000);
  await p.click('[data-form="create"]'); await w(250);
  await p.fill('#lname', 'Torneo Titano'); await p.fill('#team', 'Hasta El Roxy'); await p.click('#go-create'); await w(1400);

  // --- LA FIGURA: dal bucket, col bordo lime, sulla sua scheda
  await p.evaluate((id) => { location.hash = `#/giocatore/${id}`; }, pid); await w(1000);
  const img = await p.evaluate(() => { const i = document.querySelector('main img.av-pers'); return i && { src: i.getAttribute('src'), filtro: getComputedStyle(i).filter }; });
  et(img && img.src === `https://mock.supabase.co/storage/v1/object/public/personaggi/${FILE}-256.webp`, `la scheda mostra il suo personaggio dal bucket (${img?.src})`);
  et(img && /drop-shadow/.test(img.filtro), `col contorno che lo distingue (${img?.filtro})`);
  et(/Personaggio approvato dal calciatore/.test(await testo()), 'e il bollino del personaggio');
  await p.evaluate((id) => { location.hash = `#/giocatore/${id}`; }, pid2); await w(800);
  et(!(await p.$('main img.av-pers')) && /Il tuo personaggio/.test(await testo()), 'un altro calciatore resta con la caricatura, e ha il link discreto');

  // --- IL CODICE: chi ha dato il consenso può solo ritirarlo
  await p.evaluate(() => { location.hash = '#/personaggio'; }); await w(700);
  await p.fill('#pe-codice', 'ft-ab12'); await p.click('#pe-vai'); await w(700);
  const t1 = await testo();
  et(/Ciao Mario/.test(t1) && /consenso al tuo personaggio vale/.test(t1) && /accordo scritto/.test(t1), 'col codice: il consenso vale, con l\'accordo scritto');
  et(!!(await p.$('#pe-ritira')) && /puoi solo ritirarlo/.test(t1), 'e c\'è solo «Ritira il personaggio»');
  await p.click('#pe-ritira'); await w(900);
  et(/non hai un personaggio/.test(await testo()), 'dopo il ritiro la pagina dice che non ce l\'ha più');
  et(!(await p.evaluate(async (id) => (await import('/src/state.js')).haPersonaggio(id), pid)), 'e l\'app torna alla caricatura subito');
  await p.$eval('#pe-codice', (x) => { x.value = 'FT-ZZ99'; }); await p.click('#pe-vai'); await w(600);
  et(/non troviamo una richiesta verificata/.test(await testo()), 'un codice che non c\'è lo dice con calma');

  // --- LA HOME: l'invito, che si chiude e non torna
  await p.evaluate(() => { location.hash = '#/'; }); await w(1000);
  et(!!(await p.$('.invito-pers a[href="#/personaggio"]')), 'in Home c\'è l\'invito ai personaggi, con «Come funziona»');
  await p.click('[data-pers-chiudi]'); await w(300);
  await p.reload({ waitUntil: 'load' }); await w(1500);
  et(!(await p.$('.invito-pers')), 'chiuso con la ✕ non torna');

  // --- LA CONSOLE: accordo scritto, disegno, approvazione
  await db(`Object.assign(s.tables.profiles.find((x) => x.id === s.userId), { is_admin: true, is_owner: true });`);
  await p.evaluate(() => { location.hash = '#/admin/console'; });
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => /Personaggi dei calciatori/.test(document.body.innerText), null, { timeout: 8000 }).catch(() => {});
  et(/Casella nel modulo: chiusa/.test(await p.evaluate(() => document.body.innerText)), 'la console ha i personaggi, con la casella chiusa');
  await p.selectOption('[data-pers-nuovo="pid"]', '2');
  await p.selectOption('[data-pers-nuovo="come"]', 'instagram');
  await p.click('[data-pers-scritto]'); await w(300);
  et(/screenshot/i.test(await p.evaluate(() => document.getElementById('toast')?.textContent || '')), 'senza screenshot l\'accordo non si registra');
  await p.setInputFiles('[data-pers-nuovo="file"]', { name: 'accordo.png', mimeType: 'image/png', buffer: PNG }); await w(200);
  await p.click('[data-pers-scritto]'); await w(1200);
  const ci = await db('return (s.tables.consensi_immagine || [])[0];');
  et(ci && ci.player_id === pid2 && ci.come === 'instagram' && ci.adesione_id === 2 && ci.prova, `l'accordo è registrato con la sua prova (${JSON.stringify(ci && { p: ci.player_id === pid2, come: ci.come, prova: !!ci.prova })})`);
  await p.setInputFiles(`[data-pers-file="${pid2}"]`, { name: 'luca.png', mimeType: 'image/png', buffer: PNG }); await w(200);
  await p.click(`[data-pers-carica^="${pid2}|"]`); await w(1500);
  const st = await db('return { file: (s.tables._storage || []).map((x) => x.bucket + "/" + x.path + " " + x.tipo), pe: (s.tables.personaggi || []).find((x) => x.player_id === a) };', pid2);
  et(st.file.length === 2 && st.file.every((f) => new RegExp(`^personaggi/${pid2}-[0-9a-f]{16}-(256|512)\\.webp image/webp$`).test(f)), `il disegno va nel bucket in due misure webp, col nome nuovo (${st.file.join(', ')})`);
  et(st.pe && st.pe.stato === 'da_approvare', 'e aspetta l\'approvazione del calciatore');
  et(!(await p.evaluate(async (id) => (await import('/src/state.js')).haPersonaggio(id), pid2)), 'finché non lo approva non è nell\'app');
  await p.click(`[data-pers-ok="${pid2}|instagram"]`); await w(1200);
  et(await p.evaluate(async (id) => (await import('/src/state.js')).haPersonaggio(id), pid2), 'approvato, è nell\'app');

  // --- LA CASELLA: si apre con l'interruttore, e il modulo firma la v2
  await p.click('[data-pers-aperti="on"]'); await w(800);
  await p.evaluate(() => { localStorage.removeItem('ft.adesione'); location.hash = '#/giocatori'; }); await w(900);
  et(!(await p.$('#ad-pers-box:not([hidden])')), 'la casella del personaggio non c\'è prima del «Ci sto»');
  await p.fill('#ad-nome', 'Marco Verdi'); await p.selectOption('#ad-squadra', { label: 'Virtus' });
  await p.check('input[name="ad-scelta"][value="aderisco"]'); await p.check('input[name="ad-eta"][value="no"]');
  et(await p.$eval('#ad-pers-box', (x) => x.hidden), 'sotto i 18 anni la casella non c\'è');
  await p.check('input[name="ad-eta"][value="si"]');
  et(!(await p.$eval('#ad-pers-box', (x) => x.hidden)) && !(await p.$eval('#ad-pers', (x) => x.checked)), 'maggiorenne col «Ci sto»: la casella c\'è, non spuntata');
  await p.check('#ad-pers'); await p.check('#ad-io');
  et(await p.$eval('#ad-invia', (x) => x.disabled), 'spuntata senza le due foto «Invia» resta spento');
  await p.setInputFiles('#ad-f1', { name: 'f.png', mimeType: 'image/png', buffer: PNG });
  await p.setInputFiles('#ad-f2', { name: 't.png', mimeType: 'image/png', buffer: PNG });
  et(!(await p.$eval('#ad-invia', (x) => x.disabled)), 'con le due foto si accende');
  et(/v2 · 01\/12\/2026/.test(await testo()) && /tocco a sorpresa/.test(await p.$eval('.ades-testo', (x) => x.textContent)), 'il testo per intero è la v2');
  await p.click('#ad-invia'); await w(1800);
  const r = await db('return (s.tables.adesioni_giocatori || []).find((x) => x.nome === "Marco Verdi");');
  const foto = await db('return (s.tables._storage || []).filter((x) => x.bucket === "selfie").map((x) => x.path);');
  et(r && r.personaggio === true && /^v2/.test(r.versione || ''), `la richiesta ha la casella e firma la v2 (${r && r.versione})`);
  et(foto.length === 2 && foto.includes(`${r?.codice}/fronte.jpg`) && foto.includes(`${r?.codice}/tre-quarti.jpg`), `le due foto vanno nella cartella del codice (${foto.join(', ')})`);

  et(!errori.length, `nessun errore JS (${errori.join(' | ')})`);
  await b.close();
  console.log(ok.map((x) => `ok  ${x}`).join('\n'));
  if (ko.length) { console.log(ko.map((x) => `KO  ${x}`).join('\n')); process.exit(1); }
})();
