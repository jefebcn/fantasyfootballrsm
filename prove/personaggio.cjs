/**
 * «Vuoi il tuo personaggio?» (082, Alex 01/12).
 *
 * In Home il banner sta subito sotto la copertina; «Non gioco» lo toglie per
 * sempre da quel telefono, e cosi' una richiesta partita. La pagina si apre
 * anche senza account, mostra il codice PRIMA dell'invio, e «Invia e apri
 * Instagram» scrive la richiesta con quel codice, la nota del personaggio e
 * il testo p2. Gli esempi stanno su Supabase: qui non si caricano, e la
 * pagina non deve restare con riquadri rotti.
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:4173';
const ok = [], ko = []; const et = (c, t) => (c ? ok : ko).push(t);

(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }).catch(() => chromium.launch());
  const nuovo = async () => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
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

  // --- la Home, con una lega
  {
    const { ctx, p, errori, w } = await nuovo();
    await p.goto(`${BASE}/#/`, { waitUntil: 'load' }); await w(1300);
    await p.click('[data-tab="up"]'); await p.fill('#email', 'pg@e.it'); await p.fill('#name', 'Alex');
    await p.fill('#password', 'password123'); await p.click('#primary'); await w(1200);
    await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('fcs:mock')); s.tables.profiles.find((x) => x.id === s.userId).is_admin = true; localStorage.setItem('fcs:mock', JSON.stringify(s)); });
    await p.reload({ waitUntil: 'load' }); await w(1600);
    await p.click('[data-form="pubblica"]'); await w(500);
    await p.fill('#pname', 'Titano Open'); await p.fill('#pbudget', '300'); await p.fill('#pmax', '50');
    await p.fill('#team', 'Pg FC'); await p.click('#go-pubblica'); await w(1600);
    await p.evaluate(() => { location.hash = '#/'; }); await w(1500);

    // Qui la rosa e' vuota: prima c'e' «Costruisci la tua rosa» (Alex, 25/12).
    // A rosa completa il banner torna subito sotto la copertina: lo guarda
    // prove/negozio-economici.cjs, che la rosa la completa davvero.
    const dopo = await p.evaluate(() => {
      const primo = document.querySelector('.a-herowrap')?.nextElementSibling;
      return !!primo?.matches('[data-negozio]') && !!primo.nextElementSibling?.classList.contains('invito-pg');
    });
    et(dopo, 'il banner del personaggio sta sotto la copertina, dopo il tasto della rosa finche\' e\' vuota');
    const testo = await p.evaluate(() => document.querySelector('.invito-pg')?.textContent || '');
    et(/Vuoi il tuo personaggio\?/.test(testo) && !/statistiche/i.test(testo), 'il banner parla del personaggio, non di nome e statistiche');
    et(await p.evaluate(() => !!document.querySelector('.invito-pg .cp-logo .logo')), 'esempio non caricato: al suo posto la corona');
    et(await p.evaluate(() => document.querySelector('.invito-pg a[data-pg="si"]')?.getAttribute('href') === '#/personaggio'), '«Lo voglio» apre #/personaggio');

    await p.click('.invito-pg [data-pg="no"]'); await w(800);
    et(!(await p.$('.invito-pg')), '«Non gioco» toglie il banner');
    await p.reload({ waitUntil: 'load' }); await w(1600);
    et(!(await p.$('.invito-pg')), 'e non torna riaprendo l\'app');

    // il modulo dei calciatori: i riquadri non sono piu' attaccati
    await p.evaluate(() => { location.hash = '#/giocatori'; }); await w(1200);
    et(await p.evaluate(() => getComputedStyle(document.querySelector('#ades')).rowGap === '12px'), 'modulo #/giocatori: spazio tra i riquadri');

    // chi ha detto si' (Babboni): il suo personaggio al posto dell'avatar;
    // qui il file non c'e' (404), quindi deve tornare la caricatura di sempre
    await p.evaluate(() => { location.hash = '#/giocatore/domagnano_23'; }); await w(1500);
    const src = await p.evaluate(() => document.querySelector('.av-big img.av-pg')?.getAttribute('src') || '');
    et(/^media\/avatar\/\d+\.webp$/.test(src), `personaggio non caricato: torna la caricatura (${src})`);
    // e chi non ha detto si' resta com'era
    await p.evaluate(() => { location.hash = '#/giocatore/domagnano_2'; }); await w(1200);
    et(await p.evaluate(() => !document.querySelector('.av-pg') && !!document.querySelector('.av-big .av-cal')), 'gli altri giocatori tengono la caricatura');
    et(!errori.length, `nessun errore in Home (${errori.join(' | ')})`);
    await ctx.close();
  }

  // --- la pagina, senza account
  {
    const { ctx, p, errori, w } = await nuovo();
    await p.goto(`${BASE}/#/personaggio`, { waitUntil: 'load' }); await w(1600);
    et(await p.evaluate(() => location.hash === '#/personaggio' && !!document.querySelector('#pg')), 'la pagina si apre anche senza account');
    et(await p.evaluate(() => !document.querySelector('.pg-es')), 'esempi non caricati: nessun riquadro rotto');
    const codice = await p.evaluate(() => document.querySelector('#pg-codice')?.textContent.trim());
    et(/^FT-[A-Z0-9]{4}$/.test(codice || ''), `il codice si vede prima di inviare (${codice})`);
    et(await p.evaluate(() => getComputedStyle(document.querySelector('#pg')).rowGap === '12px'), 'spazio tra i riquadri del modulo');
    et(await p.evaluate(() => !/foto da caricare|Come ti vedi/i.test(document.body.innerText) && !document.querySelector('input[type=file]')), 'niente foto da caricare e niente «Come ti vedi?»');

    // incompleto: il tasto non parte
    await p.click('#pg-invia', { force: true }); await w(400);
    et(await p.evaluate(() => location.hash === '#/personaggio') && ctx.pages().length === 1, 'modulo incompleto: Instagram non si apre');

    // le squadre del futsal hanno «Futsal» nel nome e l'avviso «la prossima settimana»
    et(await p.evaluate(() => document.querySelectorAll('#pg-squadra optgroup[label="Futsal"] option').length === 15), 'le 15 squadre del futsal nel modulo');
    await p.selectOption('#pg-squadra', 'Fiorentino Futsal'); await w(200);
    et(await p.evaluate(() => !document.querySelector('#pg-futsal').hidden), 'squadra di futsal: si vede l\'avviso');
    // il nome non si scrive: si sceglie dalla rosa (13/12, niente «RONALDO IL FENOMENO»)
    et(await p.evaluate(() => !document.querySelector('#pg-b-gioc input')), 'giocatore: nessun nome da scrivere');
    et(await p.evaluate(() => document.querySelectorAll('#pg-gioc option').length > 5 && [...document.querySelectorAll('#pg-gioc option')].some((o) => / · \d+$/.test(o.textContent))), 'futsal: la rosa col numero di maglia');
    await p.selectOption('#pg-squadra', 'Domagnano'); await w(200);
    et(await p.evaluate(() => document.querySelector('#pg-futsal').hidden), 'squadra di calcio: niente avviso del futsal');
    await p.selectOption('#pg-gioc', '__manca'); await w(200);
    et(await p.evaluate(() => !document.querySelector('#pg-manca').hidden), '«Non trovo il mio nome»: si dice di scriverci su Instagram');
    await p.selectOption('#pg-gioc', 'domagnano_23'); await p.fill('#pg-ig', 'danieleb');
    await p.check('input[name="pg-eta"][value="no"]'); await p.check('#pg-si'); await p.check('#pg-io'); await w(200);
    et(await p.evaluate(() => document.querySelector('#pg-invia').getAttribute('aria-disabled') === 'true'), 'sotto i 18 anni non si invia');
    await p.check('input[name="pg-eta"][value="si"]'); await w(200);
    et(await p.evaluate(() => document.querySelector('#pg-invia').getAttribute('aria-disabled') === 'false'), 'completo: il tasto e\' attivo');

    const [ig] = await Promise.all([ctx.waitForEvent('page', { timeout: 5000 }).catch(() => null), p.click('#pg-invia')]);
    await w(1500);
    et(!!ig && /ig\.me\/m\/fantatitano/.test(ig.url()), `«Invia» apre Instagram (${ig?.url() || 'niente'})`);
    const riga = await p.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('fcs:mock') || '{}');
      return (s.tables?.adesioni_giocatori || []).slice(-1)[0] || null;
    });
    et(riga && riga.codice === codice, `la richiesta ha il codice mostrato (${riga?.codice})`);
    et(riga && riga.nota === 'Personaggio · giocatore domagnano_23' && riga.scelta === 'aderisco' && riga.maggiorenne === true, `nota e scelta giuste (${riga?.nota})`);
    et(riga && riga.nome === 'Daniele Babboni', `il nome e' quello del listone (${riga?.nome})`);
    et(riga && /^p4 /.test(riga.versione || ''), `testo del consenso p4 (${riga?.versione})`);
    et(riga && riga.sponsor === false, `senza la casella dei contenuti a pagamento: sponsor falso (${riga?.sponsor})`);
    et(await p.evaluate((c) => document.querySelector('#pg-codice')?.textContent.trim() === c && /Ultimo passo/i.test(document.body.innerText) && /Daniele, manda/.test(document.body.innerText), codice), 'dopo l\'invio «Ultimo passo» col codice, per chi torna senza averlo mandato');
    et(await p.evaluate((c) => document.querySelector('#pg-apri')?.getAttribute('href') === `https://ig.me/m/fantatitano?ref=${c}`, codice), 'il tasto riapre la chat col codice nel link');
    et(!errori.length, `nessun errore nella pagina (${errori.join(' | ')})`);
    await ctx.close();
  }

  // --- ex giocatori (Alex, 19/12: Liverani): nome scritto,
  // squadra facoltativa, stessa p4; in console la chiave leggenda_<cognome>
  {
    const { ctx, p, w } = await nuovo();
    await p.goto(`${BASE}/#/`, { waitUntil: 'load' }); await w(1300);
    await p.click('[data-tab="up"]'); await p.fill('#email', 'ex@e.it'); await p.fill('#name', 'Alex');
    await p.fill('#password', 'password123'); await p.click('#primary'); await w(1200);
    await p.evaluate(() => { location.hash = '#/personaggio'; }); await w(900);
    await p.check('input[name="pg-chi"][value="ex"]'); await w(200);
    et(await p.evaluate(() => document.querySelector('#pg-b-gioc').hidden && document.querySelector('#pg-b-ruolo').hidden && !document.querySelector('#pg-b-ex').hidden), '«Ex giocatore»: solo nome e cognome, niente rosa né ruolo');
    await p.check('input[name="pg-eta"][value="si"]'); await p.check('#pg-si'); await p.check('#pg-io'); await w(200);
    et(await p.evaluate(() => document.querySelector('#pg-invia').getAttribute('aria-disabled') === 'true'), 'ex senza nome: non si invia');
    await p.fill('#pg-nome-ex', 'alessandro liverani'); await w(200);
    et(await p.evaluate(() => document.querySelector('#pg-invia').getAttribute('aria-disabled') === 'false'), 'ex col nome e senza squadra: si invia');
    await p.check('#pg-paga'); await w(200);
    await Promise.all([ctx.waitForEvent('page', { timeout: 5000 }).catch(() => null), p.click('#pg-invia')]); await w(1500);
    const riga = await p.evaluate(() => (JSON.parse(localStorage.getItem('fcs:mock') || '{}').tables?.adesioni_giocatori || []).slice(-1)[0] || null);
    et(riga && riga.nota === 'Personaggio · ex giocatore' && riga.nome === 'Alessandro Liverani' && !riga.squadra && /^p4 /.test(riga.versione || '') && riga.sponsor === true,
      `ex: nota sua, nome sistemato, niente squadra, p4 e sponsor (${riga?.nota} · ${riga?.nome} · ${riga?.squadra} · ${riga?.versione} · ${riga?.sponsor})`);
    await p.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('fcs:mock'));
      Object.assign(s.tables.profiles.find((x) => x.id === s.userId), { is_admin: true, is_owner: true });
      localStorage.setItem('fcs:mock', JSON.stringify(s)); location.hash = '#/admin/console';
    });
    await p.reload({ waitUntil: 'load' });
    await p.waitForSelector('[data-atab="consensi"]', { timeout: 8000 }).catch(() => {}); await p.click('[data-atab="consensi"]').catch(() => {}); await w(700);
    await p.waitForFunction(() => /Alessandro Liverani/.test(document.body.innerText), null, { timeout: 8000 }).catch(() => {});
    const k = await p.evaluate(() => document.querySelector('[data-ades-gioc][data-staff]')?.value);
    et(k === 'leggenda_liverani', `in console la chiave dell'ex giocatore (${k})`);
    const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
    await p.setInputFiles('[data-ades-file]', { name: 'dm.png', mimeType: 'image/png', buffer: PNG });
    await p.click('[data-ades-ver$="|instagram"]');
    await p.waitForFunction(() => /Verificato/.test(document.getElementById('toast')?.textContent || ''), null, { timeout: 8000 }).catch(() => {});
    const v = await p.evaluate(() => (JSON.parse(localStorage.getItem('fcs:mock')).tables.adesioni_giocatori || []).slice(-1)[0]);
    et(v?.stato === 'verificato' && v.player_id === 'leggenda_liverani', `ex verificato con la sua chiave (${v?.stato} · ${v?.player_id})`);
    await ctx.close();
  }

  // --- allenatori e staff (p2, Alex 11/12): ruolo invece del numero, la
  // console propone la chiave staff_<club>_<cognome>, e con la riga in
  // STAFF_ATTIVI il personaggio sta nella scheda della squadra
  {
    const { ctx, p, errori, w } = await nuovo();
    await p.goto(`${BASE}/#/`, { waitUntil: 'load' }); await w(1300);
    await p.click('[data-tab="up"]'); await p.fill('#email', 'st@e.it'); await p.fill('#name', 'Alex');
    await p.fill('#password', 'password123'); await p.click('#primary'); await w(1200);
    await p.evaluate(() => { location.hash = '#/personaggio'; }); await w(900);
    et(await p.evaluate(() => !document.querySelector('#pg-b-gioc').hidden && document.querySelector('#pg-b-ruolo').hidden), 'di partenza «Giocatore»: la rosa sì, nome e ruolo no');
    await p.check('input[name="pg-chi"][value="staff"]'); await w(200);
    et(await p.evaluate(() => document.querySelector('#pg-b-gioc').hidden && !document.querySelector('#pg-b-ruolo').hidden), '«Allenatore o staff»: nome e ruolo al posto della rosa');
    await p.fill('#pg-nome', 'RONALDO'); await p.selectOption('#pg-squadra', 'Domagnano'); await p.selectOption('#pg-ruolo', 'Allenatore');
    await p.check('input[name="pg-eta"][value="si"]'); await p.check('#pg-si'); await p.check('#pg-io'); await w(200);
    et(await p.evaluate(() => document.querySelector('#pg-invia').getAttribute('aria-disabled') === 'true'), 'staff con una parola sola: non si invia');
    await p.selectOption('#pg-ruolo', ''); await p.fill('#pg-nome', 'Manuel Amàti');
    await p.check('input[name="pg-eta"][value="si"]'); await p.check('#pg-si'); await p.check('#pg-io'); await w(200);
    et(await p.evaluate(() => document.querySelector('#pg-invia').getAttribute('aria-disabled') === 'true'), 'staff senza ruolo: non si invia');
    await p.selectOption('#pg-ruolo', 'Allenatore'); await w(200);
    et(await p.evaluate(() => document.querySelector('#pg-invia').getAttribute('aria-disabled') === 'false'), 'staff col ruolo e senza numero: si invia');
    et(await p.evaluate(() => !document.querySelector('#pg-paga').checked), 'la casella dei contenuti a pagamento parte vuota');
    await p.check('#pg-paga'); await w(200);
    await Promise.all([ctx.waitForEvent('page', { timeout: 5000 }).catch(() => null), p.click('#pg-invia')]); await w(1500);
    const riga = await p.evaluate(() => (JSON.parse(localStorage.getItem('fcs:mock') || '{}').tables?.adesioni_giocatori || []).slice(-1)[0] || null);
    et(riga && riga.nota === 'Personaggio · staff · Allenatore' && /^p4 /.test(riga.versione || ''), `staff: nota col ruolo e testo p4 (${riga?.nota} · ${riga?.versione})`);
    et(riga && riga.sponsor === true, `con la casella spuntata: sponsor vero, lo legge il gioco (${riga?.sponsor})`);

    await p.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('fcs:mock'));
      Object.assign(s.tables.profiles.find((x) => x.id === s.userId), { is_admin: true, is_owner: true });
      localStorage.setItem('fcs:mock', JSON.stringify(s)); location.hash = '#/admin/console';
    });
    await p.reload({ waitUntil: 'load' });
    await p.waitForSelector('[data-atab="consensi"]', { timeout: 8000 }).catch(() => {}); await p.click('[data-atab="consensi"]').catch(() => {}); await w(700);
    await p.waitForFunction(() => /Manuel Amàti/.test(document.body.innerText), null, { timeout: 8000 }).catch(() => {});
    const k = await p.evaluate(() => document.querySelector('[data-ades-gioc][data-staff]')?.value);
    et(k === 'staff_domagnano_amati', `in console la chiave dello staff, senza accenti (${k})`);
    const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
    await p.setInputFiles('[data-ades-file]', { name: 'dm.png', mimeType: 'image/png', buffer: PNG });
    await p.click('[data-ades-ver$="|instagram"]');
    await p.waitForFunction(() => /Verificato/.test(document.getElementById('toast')?.textContent || ''), null, { timeout: 8000 }).catch(() => {});
    const v = await p.evaluate(() => (JSON.parse(localStorage.getItem('fcs:mock')).tables.adesioni_giocatori || []).slice(-1)[0]);
    et(v?.stato === 'verificato' && v.player_id === 'staff_domagnano_amati', `verificato con la chiave dello staff (${v?.stato} · ${v?.player_id})`);

    // chi è dello staff ma ha usato il modulo da giocatore (Amati, 11/12): in console
    // «Non è nel listone: allenatore o staff» porta alla chiave, e si verifica lo stesso.
    // Dal 13/12 il modulo non lo permette piu' (il giocatore si sceglie dalla rosa):
    // la richiesta vecchia, col numero di maglia, si mette a mano nel finto database
    await p.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('fcs:mock'));
      const t = s.tables.adesioni_giocatori; const id = Math.max(0, ...t.map((r) => +r.id || 0)) + 1;
      t.push({ id, nome: 'Luigi Bianchi', squadra: 'Virtus', scelta: 'aderisco', nota: 'Personaggio · maglia 99', maggiorenne: true,
        codice: 'FT-LB99', versione: 'p2 · 11/12/2026', stato: 'attesa', letta: false, created_at: new Date().toISOString() });
      // e uno scherzo di dieci giorni fa, mai confermato: scende in «Mai confermate» (13/12)
      t.push({ id: id + 1, nome: 'RONALDO IL FENOMENO', squadra: 'Fiorentino', scelta: 'aderisco', nota: 'Personaggio · maglia 18', maggiorenne: true,
        codice: 'FT-RO18', versione: 'p2 · 11/12/2026', stato: 'attesa', letta: false, created_at: new Date(Date.now() - 10 * 864e5).toISOString() });
      localStorage.setItem('fcs:mock', JSON.stringify(s));
    });
    await p.evaluate(() => { location.hash = '#/admin/console'; }); await p.reload({ waitUntil: 'load' });
    await p.waitForSelector('[data-atab="consensi"]', { timeout: 8000 }).catch(() => {}); await p.click('[data-atab="consensi"]').catch(() => {}); await w(700);
    await p.waitForFunction(() => /Luigi Bianchi/.test(document.body.innerText), null, { timeout: 8000 }).catch(() => {});
    const sel = await p.evaluate(() => { const r = [...document.querySelectorAll('.adm-ades')].find((x) => /Luigi Bianchi/.test(x.innerText)); return r?.querySelector('select[data-ades-gioc]')?.dataset.adesGioc; });
    et(!!sel && await p.evaluate((id) => !!document.querySelector(`select[data-ades-gioc="${id}"] option[value="__staff"]`), sel), 'richiesta da giocatore: nel menu c\'è «allenatore o staff»');
    et(await p.evaluate(() => { const d = document.querySelector('details.ades-mai'); return !!d && !d.open && /RONALDO IL FENOMENO/.test(d.textContent)
      && ![...document.querySelectorAll('.adm-ades')].some((x) => !x.closest('details') && /RONALDO/.test(x.textContent)); }), 'la richiesta mai confermata da 10 giorni sta chiusa in «Mai confermate»');
    await p.selectOption(`select[data-ades-gioc="${sel}"]`, '__staff'); await w(500);
    const k2 = await p.evaluate((id) => document.querySelector(`input[data-ades-gioc="${id}"][data-staff]`)?.value, sel);
    et(k2 === 'staff_virtus_bianchi', `scelto lo staff, compare la chiave (${k2})`);
    await p.setInputFiles(`[data-ades-file="${sel}"]`, { name: 'dm.png', mimeType: 'image/png', buffer: PNG });
    await p.click(`[data-ades-ver="${sel}|instagram"]`);
    await p.waitForFunction(() => /Verificato/.test(document.getElementById('toast')?.textContent || ''), null, { timeout: 8000 }).catch(() => {});
    const v2 = await p.evaluate((id) => (JSON.parse(localStorage.getItem('fcs:mock')).tables.adesioni_giocatori || []).find((r) => String(r.id) === id), sel);
    et(v2?.stato === 'verificato' && v2.player_id === 'staff_virtus_bianchi', `verificato come staff anche dal modulo da giocatore (${v2?.stato} · ${v2?.player_id})`);

    // la scheda della squadra: chi non ha una riga in STAFF_ATTIVI non mostra niente;
    // il Domagnano ha la riga vera di Manuel Amati (11/12)
    await p.evaluate(() => { location.hash = '#/'; }); await w(1200);
    await p.click('[data-form="create"]'); await w(250);
    await p.fill('#lname', 'Torneo Staff'); await p.fill('#team', 'Staff FC'); await p.click('#go-create'); await w(1400);
    await p.evaluate(() => { location.hash = '#/listone'; }); await w(900);
    await p.selectOption('#club', 'virtus'); await w(500);
    et(!(await p.$('.li-staff')), 'senza riga in STAFF_ATTIVI la scheda della squadra non mostra lo staff');
    await p.selectOption('#club', 'domagnano'); await w(500);
    const sc = await p.evaluate(() => document.querySelector('.li-staff')?.innerText || '');
    et(/Manuel Amati/.test(sc) && /Allenatore/.test(sc), `con la riga, l'allenatore nella scheda della squadra (${sc.replace(/\s+/g, ' ')})`);
    et(!errori.length, `staff: nessun errore nella pagina (${errori.join(' | ')})`);
    await ctx.close();
  }

  await b.close();
  ok.forEach((x) => console.log('  ok  ', x)); ko.forEach((x) => console.log('  KO  ', x));
  console.log(`personaggio: ${ok.length} ok, ${ko.length} KO`);
  process.exit(ko.length ? 1 : 0);
})();
