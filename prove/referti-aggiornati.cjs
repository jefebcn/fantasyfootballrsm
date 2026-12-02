/**
 * Un referto gia' in lega e poi completato dalla FSGC si puo' aggiornare.
 *
 * Il 13/10 la Folgore della 5ª aveva dieci titolari nei voti: il referto era
 * entrato in lega prima che due giocatori fossero nel listone, e una partita
 * che in lega ha gia' qualcosa non si ricaricava mai piu'. L'import l'aveva
 * corretta, la lega no.
 *
 * Qui: si toglie a due partite della 4ª un titolare e un evento (la versione
 * a meta'), una delle due segnata come corretta a mano; a una terza si
 * aggiunge un gol che il referto non ha; lo stesso su una della 2ª congelata,
 * e si riapre. Dal 29/11 quella mai toccata si aggiorna da sola; le altre due
 * il Giudice deve sentirsele dire, la congelata non deve comparire, e il tasto
 * in Impostazioni deve riportarle com'e' nel referto, senza doppioni.
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:4173';
const ok = [], ko = []; const et = (c, t) => (c ? ok : ko).push(t);

const conta = (p, gara) => p.evaluate((gara) => {
  const s = JSON.parse(localStorage.getItem('fcs:mock'));
  return { eventi: s.tables.match_events.filter((r) => r.match_id === gara).length,
    presenze: s.tables.match_appearances.filter((r) => r.match_id === gara).length,
    totale: s.tables.match_events.length + s.tables.match_appearances.length };
}, gara);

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
  const domande = []; p.on('dialog', (d) => { domande.push(d.message()); d.accept(); });
  const errori = []; p.on('pageerror', (e) => errori.push(e.message));
  const w = (ms = 450) => p.waitForTimeout(ms);
  await p.goto(`${BASE}/#/`, { waitUntil: 'load' }); await w(1300);
  await p.click('[data-tab="up"]'); await w(250);
  await p.fill('#email', 'a@e.it'); await p.fill('#name', 'Conti25'); await p.fill('#password', 'password123'); await p.click('#primary'); await w(1000);
  await p.click('[data-form="create"]'); await w(250);
  await p.fill('#lname', 'Torneo Titano'); await p.fill('#team', 'Hasta El Roxy'); await p.click('#go-create'); await w(1400);

  // gara: a meta' e mai toccata (si aggiorna da sola) · aMano: a meta' ma
  // corretta dal Giudice (resta col tasto) · inPiu: in lega c'e' un gol che il
  // referto non ha (il referto nuovo ne ha meno: non si fida, resta col tasto)
  // · congelata: chiusa, non si tocca mai.
  const gara = 'md4_m1', aMano = 'md4_m2', inPiu = 'md4_m3', congelata = 'md2_m1';
  const intera = await conta(p, gara);
  const interaMano = await conta(p, aMano);
  et(intera.eventi > 0 && intera.presenze >= 22, `la partita della 4ª entra intera (${intera.presenze} presenze, ${intera.eventi} eventi)`);
  const pulite = await p.evaluate(async () => (await import('/src/state.js')).refertiDaAggiornare().length);
  et(pulite === 0, `appena caricati, nessun referto da aggiornare (${pulite})`);

  // la versione a meta': un titolare e un evento in meno
  await p.evaluate(({ gara, aMano, inPiu, congelata }) => {
    const s = JSON.parse(localStorage.getItem('fcs:mock'));
    for (const id of [gara, aMano, congelata]) {
      const t = s.tables.match_appearances.findIndex((r) => r.match_id === id && r.started);
      s.tables.match_appearances.splice(t, 1);
      const e = s.tables.match_events.findIndex((r) => r.match_id === id);
      s.tables.match_events.splice(e, 1);
    }
    const uno = s.tables.match_appearances.find((r) => r.match_id === inPiu);
    s.tables.match_events.push({ id: 'in-piu', match_id: inPiu, player_id: uno.player_id, club_id: uno.club_id, minute: 50, type: 'goal' });
    s.tables.referti_a_mano = [{ match_id: aMano, at: new Date().toISOString() }];
    s.tables.matchday_status = [...(s.tables.matchday_status || []), { matchday: 2, status: 'frozen' }];
    localStorage.setItem('fcs:mock', JSON.stringify(s));
  }, { gara, aMano, inPiu, congelata });
  const freddaPrima = await conta(p, congelata);
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => /Referti ufficiali/.test(document.getElementById('toast')?.textContent || ''), null, { timeout: 8000 }).catch(() => {});
  const avviso = await p.evaluate(() => document.getElementById('toast')?.textContent || '');
  et(/Referti ufficiali: una partita in lega \(giornata 4\)/.test(avviso), `quella mai toccata si aggiorna da sola e lo dice («${avviso}»)`);
  et(/2 partite da aggiornare/.test(avviso), `le altre due il Giudice se le sente dire («${avviso}»)`);
  const sola = await conta(p, gara);
  et(sola.presenze === intera.presenze && sola.eventi === intera.eventi, `la partita torna com'e' nel referto, senza doppioni (${sola.presenze} presenze, ${sola.eventi} eventi)`);
  const elenco = await p.evaluate(async () => (await import('/src/state.js')).refertiDaAggiornare());
  et(elenco.length === 2 && elenco.includes(aMano) && elenco.includes(inPiu), `da aggiornare col tasto solo quella a mano e quella col gol in piu' (${elenco.join(', ')})`);
  const manoDopo = await conta(p, aMano);
  et(manoDopo.presenze === interaMano.presenze - 1, `quella corretta a mano non la tocca da solo (${manoDopo.presenze} presenze)`);

  await p.evaluate(() => { location.hash = '#/impostazioni/avanzate'; });
  await p.waitForSelector('[data-act="riallinea"]');
  const sotto = await p.$eval('[data-act="riallinea"]', (x) => x.innerText);
  et(/2 partite diverse dal referto ufficiale/i.test(sotto), `in Impostazioni avanzate c'e' la riga col conto («${sotto.replace(/\s+/g, ' ')}»)`);
  await p.click('[data-act="riallinea"]');
  await p.waitForFunction(() => /Aggiornate/.test(document.getElementById('toast')?.textContent || ''), null, { timeout: 8000 }).catch(() => {});
  et(domande.some((d) => /modifiche fatte a mano/.test(d) && /4ª/.test(d)), 'prima di riscrivere chiede, e dice quale partita e cosa si perde');
  const rifatta = await conta(p, aMano);
  et(rifatta.presenze === interaMano.presenze && rifatta.eventi === interaMano.eventi,
    `col tasto torna com'e' nel referto (${rifatta.presenze} presenze, ${rifatta.eventi} eventi)`);
  const segni = await p.evaluate(() => (JSON.parse(localStorage.getItem('fcs:mock')).tables.referti_a_mano || []).length);
  et(segni === 0, `riscritta col referto non e' piu' «a mano» (${segni})`);
  const fredda = await conta(p, congelata);
  const resto = await p.evaluate(async () => (await import('/src/state.js')).refertiDaAggiornare().length);
  et(resto === 0, `dopo, niente piu' da aggiornare (${resto})`);
  et(fredda.presenze === freddaPrima.presenze && fredda.eventi === freddaPrima.eventi, `la congelata resta com'era (${fredda.presenze} presenze, ${fredda.eventi} eventi)`);
  const ora = await p.$eval('[data-act="riallinea"]', (x) => x.innerText).catch(() => '');
  et(/In lega come nei referti ufficiali/.test(ora), `e la riga lo dice («${ora.replace(/\s+/g, ' ')}»)`);

  // una correzione a mano dalla schermata del Giudice segna la partita
  await p.evaluate(async (gara) => {
    const S = await import('/src/state.js');
    const e = S.eventsOf(gara)[0];
    await S.removeEvent(gara, e.id);
  }, gara);
  await p.waitForTimeout(500);
  const segnata = await p.evaluate((gara) => (JSON.parse(localStorage.getItem('fcs:mock')).tables.referti_a_mano || []).some((r) => r.match_id === gara), gara);
  et(segnata, 'togliere un evento a mano segna la partita come «a mano»');

  et(errori.length === 0, `nessun errore JS${errori.length ? ' — ' + errori[0] : ''}`);
  await b.close();
  for (const t of ok) console.log('  ok  ' + t);
  for (const t of ko) console.log('  KO  ' + t);
  console.log(ko.length ? `${ko.length} problemi` : 'nessun problema');
  process.exit(ko.length ? 1 : 0);
})();
