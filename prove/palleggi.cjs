// Palleggi con Tito, la 4ª sfida di Natale (#/futsal/natale/palleggi, migrazione 087).
//
// 1. Prima del 21/12 è una sorpresa: né la pagina né il calendario né il
//    riquadro dicono «Palleggi».
// 2. Dal 21/12: si gioca (un giocatore automatico tocca il pallone), la
//    partita la conta il «server» (il finto database rifà i tocchi col
//    motore), il record entra in classifica e si può rigiocare.
// 3. Tocchi inventati: la partita è scartata e il record non cambia.
// 4. Chi amministra rivede la partita record dai tocchi salvati.
// Schermate a 375 di larghezza, senza sbordare.
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:4173';
const OUT = process.env.USCITA || '/tmp';
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }).catch(() => chromium.launch());
  const ko = [];
  const vero = (c, m) => { if (!c) ko.push(m); };
  const ctx = await b.newContext({ viewport: { width: 375, height: 740 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await ctx.addInitScript(() => {
    window.__SUPABASE_JS__ = '/tests/mock-supabase.js';
    localStorage.setItem('fcs:auth', 'supabase');
    if (!localStorage.getItem('fcs:prefs')) localStorage.setItem('fcs:prefs', JSON.stringify({ onboarded: true, guidaVista: true, theme: 'system' }));
    localStorage.setItem('fcs:supabase', JSON.stringify({ url: 'https://mock.supabase.co', key: 'mock-key-mock-key-mock' }));
    // l'ora finta la sceglie la prova (prova:ora), di base il 3/12 alle 13
    const Vero = Date; const salto = Date.parse(localStorage.getItem('prova:ora') || '2026-12-03T12:00:00Z') - Vero.now();
    // eslint-disable-next-line no-global-assign
    Date = class extends Vero { constructor(...a) { super(...(a.length ? a : [Vero.now() + salto])); } static now() { return Vero.now() + salto; } };
  });
  const p = await ctx.newPage(); p.on('dialog', (d) => d.accept());
  const err = []; p.on('pageerror', (e) => err.push(e.message));
  const w = (ms = 500) => p.waitForTimeout(ms);
  const db = () => p.evaluate(() => JSON.parse(localStorage.getItem('fcs:mock')).tables);
  const scrivi = (fn, arg) => p.evaluate(({ fn, arg }) => {
    const s = JSON.parse(localStorage.getItem('fcs:mock'));
    new Function('s', 'arg', fn)(s, arg);
    localStorage.setItem('fcs:mock', JSON.stringify(s));
  }, { fn, arg });
  const testo = () => p.evaluate(() => document.body.innerText);

  await p.goto(`${BASE}/#/`, { waitUntil: 'load' }); await w(1200);
  await p.click('[data-tab="up"]'); await w(250);
  await p.fill('#email', 'palleggi@e.it'); await p.fill('#name', 'Alex'); await p.fill('#password', 'password123'); await p.click('#primary'); await w(1400);
  await scrivi(`s.tables.natale_sfide = [
    { sfida: 1, nome: 'Scarta i Regali', apre_at: '2026-12-03T11:00:00Z', chiude_at: '2026-12-07T19:05:00Z' },
    { sfida: 4, nome: 'Palleggi con Tito', apre_at: '2026-12-20T23:00:00Z', chiude_at: '2026-12-24T20:00:00Z' }];
    s.tables.natale_gruppo = []; s.tables.natale_pacchi = []; s.tables.natale_palleggi = [];`);
  await p.reload({ waitUntil: 'load' }); await w(1200);

  // 1. prima del 21/12: sorpresa
  for (const h of ['#/futsal/natale', '#/futsal/natale/palleggi', '#/futsal']) {
    await p.evaluate((x) => { location.hash = x; }, h); await w(1300);
    const t = await testo();
    vero(!/palleggi/i.test(t), `il 3/12 ${h} nomina i Palleggi`);
  }
  await p.evaluate(() => { location.hash = '#/futsal/natale/palleggi'; }); await w(800);
  vero(/Sfida a sorpresa/i.test(await testo()), 'il 3/12 la pagina della sfida 4 non dice «Sfida a sorpresa»');
  vero(!(await p.$('#pl-campo')), 'il 3/12 il campo da gioco si vede');
  const via = await p.evaluate(async () => { const r = await import('/src/backend.js'); try { await r.palleggiVia(); return 'partita'; } catch (e) { return e.message; } });
  vero(/non è ancora aperta/.test(via), `il 3/12 il via passa: ${via}`);

  // 1b. chi amministra l'app la prova prima (088): partite segnate «prova», che non contano
  await scrivi(`s.tables.profiles.find((x) => x.display_name === 'Alex').is_admin = true;`);
  await p.reload({ waitUntil: 'load' }); await w(1500);
  vero(/Apertura di prova/i.test(await testo()) && !!(await p.$('[data-via]')), 'il 3/12 chi amministra non vede il gioco di prova');
  const prova = await p.evaluate(async () => { const r = await import('/src/backend.js'); const v = await r.palleggiVia(); await new Promise((ok) => setTimeout(ok, 1300)); return r.palleggiFine(v.id, []); });
  vero(prova?.stato === 'valida', `partita di prova: ${JSON.stringify(prova)}`);
  vero((await db()).natale_palleggi.every((r) => r.prova), 'la partita di prova non è segnata «prova»');
  await scrivi(`s.tables.profiles.find((x) => x.display_name === 'Alex').is_admin = false; s.tables.natale_palleggi = [];`);
  await p.reload({ waitUntil: 'load' }); await w(800);

  // 2. il 22/12: si gioca
  await p.evaluate(() => { localStorage.setItem('prova:ora', '2026-12-22T17:00:00Z'); location.hash = '#/futsal'; });
  await p.reload({ waitUntil: 'load' }); await w(1600);
  vero(!!(await p.$('a.nt-banda[href="#/futsal/natale/palleggi"]')), 'il 22/12 il riquadro nella home del futsal non porta ai Palleggi');
  await p.evaluate(() => { location.hash = '#/futsal/natale'; }); await w(1300);
  vero(!!(await p.$('a.nt-sf[href="#/futsal/natale/palleggi"]')), 'il 22/12 il calendario non porta ai Palleggi');
  await p.evaluate(() => { location.hash = '#/futsal/natale/palleggi'; }); await w(1500);
  vero(!!(await p.$('#pl-campo')) && !!(await p.$('[data-via]')), 'il 22/12 manca il campo o il tasto Gioca');
  await p.screenshot({ path: `${OUT}/palleggi-pronto.png` });

  // un giocatore automatico: tocca il pallone quando scende sotto y=40, per `quanti` palleggi
  const gioca = (quanti) => p.evaluate(async (quanti) => {
    const V = await import('/src/views/palleggi.js'); const P = await import('/src/palleggi.js');
    return new Promise((ok) => {
      const passo = () => {
        const pt = V.statoPartita();
        if (pt.fase !== 'gioco' && pt.fase !== 'conto') return ok(pt.s ? pt.s.n : -1);
        if (pt.fase === 'gioco' && pt.s.n < quanti) {
          const t = performance.now() - pt.start; const v = pt.v || pt.s; const q = P.posizione(v, t);
          const scende = P.scende(v, t);
          if (scende && q.y < 40) {
            const cv = document.getElementById('pl-campo');   // il campo si ridisegna: va ripreso ogni volta
            const r = cv.getBoundingClientRect(); const k = r.width / P.L;
            cv.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: r.left + q.x * k, clientY: r.top + (P.A - q.y) * k }));
          }
        }
        requestAnimationFrame(passo);
      };
      requestAnimationFrame(passo);
    });
  }, quanti);
  await p.evaluate(() => { window.__vibra = []; navigator.vibrate = (q) => { window.__vibra.push(q); return true; }; });
  await p.click('[data-via]');
  await w(400);
  await p.screenshot({ path: `${OUT}/palleggi-conto.png` });
  // dal tasto Gioca il campo è a tutto schermo: niente testata né menu sopra, la pagina non scorre
  const pieno = await p.evaluate(() => {
    const r = document.getElementById('pl-gioco').getBoundingClientRect();
    const sotto = document.elementFromPoint(innerWidth / 2, innerHeight - 5);
    return { area: (r.width * r.height) / (innerWidth * innerHeight), top: r.top, blocca: document.documentElement.classList.contains('pl-pieno'), sotto: !!sotto?.closest('.pl-gioco, .pl-fondo') };
  });
  vero(pieno.area > 0.85 && pieno.top >= 0 && pieno.blocca && pieno.sotto, `a tutto schermo: ${JSON.stringify(pieno)}`);
  // una schermata a metà partita, mentre il giocatore automatico tocca
  let musicaInGioco = null;
  const [fatti] = await Promise.all([gioca(6), w(6500).then(async () => { await p.screenshot({ path: `${OUT}/palleggi-gioco.png` }); musicaInGioco = await p.evaluate(async () => (await import('/src/palleggi-grafica.js')).statoMusica()); })]);
  vero(musicaInGioco?.suona && musicaInGioco.t > 1, `durante la partita la musica non suona: ${JSON.stringify(musicaInGioco)}`);
  vero(fatti === 6, `il giocatore automatico ha fatto ${fatti} palleggi invece di 6`);
  await w(1500);
  let righe = (await db()).natale_palleggi;
  // nel database i punti: 6 palleggi più 5 per ogni regalo preso per caso
  const punti1 = righe[0]?.palleggi;
  vero(righe.length === 1 && righe[0].stato === 'valida' && punti1 >= 6 && (punti1 - 6) % 5 === 0, `nel database: ${JSON.stringify(righe.map((r) => [r.stato, r.palleggi, r.motivo]))}`);
  vero(/Nuovo record/i.test(await testo()), 'dopo la prima partita manca «Nuovo record»');
  await w(1000);
  const musicaDopo = await p.evaluate(async () => (await import('/src/palleggi-grafica.js')).statoMusica());
  vero(!musicaDopo.suona, 'a partita finita la musica suona ancora');
  vero(!!(await p.$('[data-condividi]')), 'manca «Condividi il record»');
  const vibrazioni = await p.evaluate(() => window.__vibra);
  // una leggera a ogni palleggio, una per regalo, e la caduta
  vero(vibrazioni.filter((q) => q === 12).length === 6 && JSON.stringify(vibrazioni.at(-1)) === '[40,50,40]', `vibrazioni: ${JSON.stringify(vibrazioni)}`);
  await p.screenshot({ path: `${OUT}/palleggi-fine.png` });
  // a partita finita resta a tutto schermo (si rigioca subito); «Torna alla classifica» lo rimette nella pagina
  vero(!!(await p.$('.palleggi.pieno')), 'a partita finita il tutto schermo si chiude da solo');
  await p.click('[data-esci]'); await w(300);
  vero(!(await p.$('.palleggi.pieno')) && !(await p.evaluate(() => document.documentElement.classList.contains('pl-pieno'))), '«Torna alla classifica» non chiude il tutto schermo');
  vero(/Nuovo record/i.test(await testo()), 'tornati nella pagina il risultato non si vede più');
  const cl = await p.$$eval('.nt-riga', (x) => x.map((e) => e.textContent.replace(/\s+/g, ' ')));
  vero(cl.length === 1 && /Alex/.test(cl[0]) && new RegExp(`${punti1}\\s*$`).test(cl[0]), `classifica dopo la prima partita: ${cl}`);

  // la card del record si disegna
  const card = await p.evaluate(async () => {
    const V = await import('/src/views/palleggi.js'); const blob = await V.cardRecord(6, 'Alex');
    if (!blob) return null;
    const b = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s);
  });
  vero(card && card.length > 20000, `card del record di ${card ? card.length : 0} caratteri`);
  if (card) require('fs').writeFileSync(`${OUT}/palleggi-card.png`, Buffer.from(card, 'base64'));

  // si rigioca: il record resta il migliore delle due
  await p.click('[data-via]');
  const ancora = await gioca(3);
  await w(1500);
  vero(ancora === 3, `seconda partita: ${ancora} palleggi`);
  const cl2 = await p.$$eval('.nt-riga', (x) => x.map((e) => e.textContent.replace(/\s+/g, ' ')));
  const punti2 = (await db()).natale_palleggi.filter((r) => r.stato === 'valida').at(-1)?.palleggi;
  const record = Math.max(punti1, punti2);
  vero(new RegExp(`${record}\\s*$`).test(cl2[0] || '') && /2 partite valide/.test(cl2[0] || ''), `dopo due partite (${punti1}, ${punti2}) la classifica dice: ${cl2}`);

  // 2b. i mondi: a 10 palleggi (prima del 21/12: 15) il gioco si ferma, escono 3 carte, se ne sceglie una e si va avanti
  await p.click('[data-via]');
  const al10 = await gioca(20);
  const scelta = await p.evaluate(async () => { const pt = (await import('/src/views/palleggi.js')).statoPartita(); return { fase: pt.fase, carte: pt.s.carte }; });
  vero(al10 === 10 && scelta.fase === 'scelta' && scelta.carte?.length === 3, `a 10 palleggi niente carte: ${al10} ${JSON.stringify(scelta)}`);
  vero((await p.$$('[data-carta]')).length === 3 && /Scegli un'abilità/i.test(await testo()), 'le 3 carte non si vedono');
  await w(1000);   // in pausa il pallone sta fermo
  vero((await p.evaluate(async () => (await import('/src/views/palleggi.js')).statoPartita().fase)) === 'scelta', 'la pausa non tiene');
  await p.screenshot({ path: `${OUT}/palleggi-carte.png` });
  const presa = scelta.carte[1];
  await p.click('[data-carta="1"]');
  await w(500);
  await p.screenshot({ path: `${OUT}/palleggi-mondo2.png` });
  const al18 = await gioca(18);   // a 20 escono di nuovo le carte
  await w(1500);
  vero(al18 === 18, `dopo la carta: ${al18} palleggi`);
  const terza = (await db()).natale_palleggi.filter((r) => r.stato === 'valida').at(-1);
  vero(terza?.palleggi >= 18 && terza.tocchi.some((k) => k.length === 1 && k[0] === 1), `la partita con la carta (${presa}) nel database: ${JSON.stringify([terza?.palleggi, terza?.motivo])}`);
  const record3 = Math.max(record, terza?.palleggi || 0);

  // 3. tocchi inventati: scartata
  const finta = await p.evaluate(async () => {
    const r = await import('/src/backend.js');
    const v = await r.palleggiVia();
    return r.palleggiFine(v.id, [[300, 500, 1150], [700, 500, 900], [1100, 500, 600]]);
  });
  vero(finta?.stato === 'scartata', `tocchi inventati: ${JSON.stringify(finta)}`);
  // e una partita lasciata a metà si chiude da sola alla successiva
  const doppia = await p.evaluate(async () => {
    const r = await import('/src/backend.js');
    const a = await r.palleggiVia(); await r.palleggiVia();
    try { await r.palleggiFine(a.id, []); return 'accettata'; } catch (e) { return e.message; }
  });
  vero(/già chiusa/.test(doppia), `due partite insieme: ${doppia}`);
  righe = (await db()).natale_palleggi;
  vero(righe.filter((r) => r.stato === 'valida').length === 3, `partite valide: ${righe.filter((r) => r.stato === 'valida').length}`);

  // 4. chi amministra rivede la partita record
  await scrivi(`const me = s.tables.profiles.find((x) => x.display_name === 'Alex'); me.is_admin = true;
    s.tables.profiles.push({ id: 'bea', display_name: 'Bea' });
    s.tables.natale_palleggi.push({ id: 99, user_id: 'bea', seme: 1, via_at: '2026-12-22T16:00:00Z', fine_at: '2026-12-22T16:01:00Z', stato: 'valida', palleggi: 4, tocchi: [], durata_ms: 1 });`);
  await p.reload({ waitUntil: 'load' }); await w(1600);
  const nomi = await p.$$eval('.nt-riga .nt-nome b', (x) => x.map((e) => e.textContent));
  vero(nomi.join() === 'Alex,Bea', `classifica con Bea: ${nomi}`);
  await p.click('[data-rivedi]'); await w(300);
  vero((await p.evaluate(async () => (await import('/src/views/palleggi.js')).statoPartita().fase)) === 'rivedi', 'Rivedi non parte');
  const fase = () => p.evaluate(async () => (await import('/src/views/palleggi.js')).statoPartita().fase);
  for (let i = 0; i < 150 && (await fase()) === 'rivedi'; i++) await w(500);   // la partita coi mondi dura di più
  const rivista = await testo();
  vero(new RegExp(`Alex: ${record3}`, 'i').test(rivista), `la partita rivista non fa ${record3}: ${rivista.slice(0, 300)}`);

  const largo = await p.evaluate(() => document.documentElement.scrollWidth);
  vero(largo <= 375, `la pagina sborda: ${largo}px`);
  await p.screenshot({ path: `${OUT}/palleggi-classifica.png`, fullPage: true });

  // 4b. nel riquadro di Natale della home la tua posizione (17/12)
  const riga = async () => { await p.evaluate(() => { location.hash = '#/futsal'; }); await p.reload({ waitUntil: 'load' }); for (let i = 0; i < 20 && !/Sei|Record da/.test(await p.$eval('a.nt-banda .nt-banda-riga', (x) => x.textContent).catch(() => '')); i++) await w(250); return p.$eval('a.nt-banda .nt-banda-riga', (x) => x.textContent).catch(() => ''); };
  let r1 = await riga();
  vero(new RegExp(`Sei 1º con ${record3} punti`).test(r1), `riquadro da primo: «${r1}»`);
  await scrivi(`s.tables.natale_palleggi.push({ id: 98, user_id: 'bea', seme: 1, via_at: '2026-12-22T16:10:00Z', fine_at: '2026-12-22T16:11:00Z', stato: 'valida', palleggi: ${record3 + 10}, tocchi: [], durata_ms: 1 });`);
  r1 = await riga();
  vero(new RegExp(`Sei 2º con ${record3} punti · il 1º ne ha ${record3 + 10}`).test(r1), `riquadro da secondo: «${r1}»`);
  await p.getByText('Salta', { exact: true }).click({ timeout: 1500 }).catch(() => {}); await w(400);   // la presentazione del futsal copre la home
  await p.$eval('a.nt-banda', (x) => x.scrollIntoView({ block: 'center' })).catch(() => {});
  await p.screenshot({ path: `${OUT}/palleggi-riquadro.png` });
  await p.evaluate(() => { location.hash = '#/futsal/natale/palleggi'; }); await w(800);

  // 5. dopo la chiusura niente tasto Gioca, e il via non passa
  await p.evaluate(() => { localStorage.setItem('prova:ora', '2026-12-24T20:30:00Z'); });
  await p.reload({ waitUntil: 'load' }); await w(1600);
  vero(!(await p.$("[data-via]")) && /chiusa/i.test(await testo()), 'a sfida chiusa si può ancora giocare');
  const tardi = await p.evaluate(async () => { const r = await import('/src/backend.js'); try { await r.palleggiVia(); return 'partita'; } catch (e) { return e.message; } });
  vero(/chiusa/.test(tardi), `a sfida chiusa il via passa: ${tardi}`);
  r1 = await riga();
  vero(/Sei arrivato 2º/.test(r1), `riquadro a sfida chiusa: «${r1}»`);

  vero(err.length === 0, `errori nella pagina: ${err.join(' | ')}`);
  await b.close();
  if (ko.length) { console.log('KO\n - ' + ko.join('\n - ')); process.exit(1); }
  console.log('OK palleggi');
})();
