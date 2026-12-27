/**
 * Le schermate della pagina per sponsor e club (sponsor.html).
 *
 * App vera, lega e squadre di prova. Si vedono i PERSONAGGI dei giocatori che
 * hanno dato l'adesione (PERSONAGGI_ATTIVI, meno quelli in FUORI_LISTA); a
 * tutti gli altri si cambia il nome al volo con uno inventato. Gli stemmi
 * delle societa' diventano uno scudo neutro, gli sponsor sono finti.
 *
 *   BASE=http://app.local node -r ./prove/strumenti/servi-da-disco.cjs scripts/schermate-sponsor.cjs <cartella>
 *
 * Scrive PNG nella cartella, fuori dal repo. Prima di usarle si GUARDANO:
 * accanto a ogni immagine c'e' un .txt con i giocatori veri che si leggono.
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { datiFino } = require('../prove/strumenti/futsal-dati-fino.cjs');
const BASE = process.env.BASE || 'http://localhost:4173';
const FUORI = process.argv[2] || '/tmp/schermate-sponsor';
const src = (f) => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8');

// personaggi che qui non si mostrano: chi ha lasciato il campionato e chi non risulta fra le adesioni verificate dal modulo
const FUORI_LISTA = ['libertas_5', 'f90001', 'f1211', 'f88', 'f1208', 'f220', 'f146'];
const ATTIVI = [...src('config.js').match(/export const PERSONAGGI_ATTIVI = \{([\s\S]*?)\n\};/)[1].matchAll(/^\s+(\w+): '/gm)].map((m) => m[1]).filter((id) => !FUORI_LISTA.includes(id));
const SI = new Set(ATTIVI);

const COGNOMI = ('Altomare Bellavista Boscoverde Calafiore Campolungo Cavalcanti Chiaromonte Colombara Delmare Fontanabuona Fortebraccio Frassineto Gelsomini '
  + 'Giallorossi Guidobaldi Lambertini Lanternari Lungarno Malaspina Malvezzi Marescalchi Mezzanotte Montefeltri Nocentini Olivastri Pallavicini Passalacqua '
  + 'Pianigiani Pietralunga Quattrocchi Roccabianca Roncalli Saltamonti Sanguineti Scaramuzza Serradifalco Sottomonte Spadafora Tagliaferro Terranova Torrigiani '
  + 'Trombadori Ubaldini Valdinoci Vallelunga Ventimiglia Vistamare Zerbini').split(' ');
const NOMI = 'Aldo Bruno Carlo Dino Ettore Fausto Gino Ivo Lino Mauro Nino Otto Pino Renzo Sandro Tullio Ugo Vito'.split(' ');
const veri = new Set([...(src('listone-dati.js') + src('listone-extra.js') + src('futsal-dati.js')).matchAll(/"([^"]+)"/g)].map((m) => m[1].toLowerCase()));
const LIBERI = COGNOMI.filter((c) => !veri.has(c.toLowerCase()));
let conta = 0;
const finto = () => { const i = conta++; return [NOMI[(i * 5 + Math.floor(i / LIBERI.length)) % NOMI.length], LIBERI[i % LIBERI.length]]; };
const VERI_VISTI = {};
// Gli id del calcio sono posizioni (src/data.js): prima il listone, poi gli extra, contati per societa'.
const posto = {};
const listone = (t) => t.split('\n').map((riga) => {
  const m = riga.match(/^(\s*\[)"([a-z]+)","([^"]*)","([^"]*)"(.*)$/); if (!m) return riga;
  let campi; try { campi = JSON.parse(riga.trim().replace(/,\s*(\/\/.*)?$/, '')); } catch { campi = []; }
  const id = campi[6] ? '' : `${m[2]}_${posto[m[2]] = (posto[m[2]] || 0) + 1}`;
  if (SI.has(id)) { VERI_VISTI[id] = `${m[3]} ${m[4]}`; return riga; }
  const [n, c] = finto(); return `${m[1]}"${m[2]}","${n}","${c}"${m[5]}`;
}).join('\n');
const LISTONE = listone(src('listone-dati.js')); const EXTRA = listone(src('listone-extra.js'));
const ROSE = datiFino(src('futsal-dati.js'), 12).replace(/^export const PROVVISORI = .*$/m, 'export const PROVVISORI = {};')
  .replace(/^(\s*\["(f\d+)","[a-z]+",)"([^"]*)","([^"]*)"/gm, (tutto, a, id, n0, c0) => {
    if (SI.has(id)) { VERI_VISTI[id] = `${n0} ${c0}`; return tutto; }
    const [n, c] = finto(); return `${a}"${n}","${c}"`; });
const CONFIG = src('config.js').replace(new RegExp(`^\\s+(${FUORI_LISTA.join('|')}): '.*$`, 'gm'), '');

const SCUDO = '<svg xmlns="http://www.w3.org/2000/svg" width="124" height="136" viewBox="0 0 62 68"><path d="M4 4h54v36c0 14-13 21-27 25C17 61 4 54 4 40z" fill="#C9D0E0" stroke="#8D97AE" stroke-width="3"/></svg>';
const ANTON = fs.readFileSync(path.join(__dirname, '..', 'media/font/anton-400-latin.woff2')).toString('base64');
const stile = `<style>@font-face{font-family:A;src:url(data:font/woff2;base64,${ANTON})}text{font-family:A}</style>`;
const scritta = `<svg xmlns="http://www.w3.org/2000/svg" width="560" height="80" viewBox="0 0 560 80">${stile}<text x="280" y="64" text-anchor="middle" font-size="62" letter-spacing="3" fill="#0A0A0C">IL TUO MARCHIO</text></svg>`;
const tondo = (t, fondo, colore) => `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 100 100">${stile}<rect width="100" height="100" fill="${fondo}"/><text x="50" y="68" text-anchor="middle" font-size="46" fill="${colore}">${t}</text></svg>`;
const DEMO = { 'scritta.svg': scritta, 'logo.svg': tondo('TU', '#D9F51F', '#0A0A0C'), 'a.svg': tondo('A', '#4B06FC', '#FFFFFF'), 'b.svg': tondo('B', '#0A0A0C', '#D9F51F') };
const SPONSOR = [
  { id: 'aaaaaaaa-0000-4000-8000-000000000001', nome: 'Il tuo marchio', claim: 'La tua frase, qui', logo_url: '/demo-sponsor/logo.svg', livello: 'principale', cornice: true, colore: '#D9F51F', scritta_url: '/demo-sponsor/scritta.svg' },
  { id: 'aaaaaaaa-0000-4000-8000-000000000002', nome: 'Il tuo negozio', claim: 'Partner', logo_url: '/demo-sponsor/a.svg', livello: 'partner', cornice: false },
  { id: 'aaaaaaaa-0000-4000-8000-000000000003', nome: 'La tua azienda', claim: 'Partner', logo_url: '/demo-sponsor/b.svg', livello: 'partner', cornice: false },
].map((s) => ({ link: '/', dal: '2026-12-01', al: null, attivo: true, ...s }));

(async () => {
  fs.mkdirSync(FUORI, { recursive: true });
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }).catch(() => chromium.launch());
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, timezoneId: 'Europe/Rome', locale: 'it-IT', isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const dai = (tipo, body) => (r) => r.fulfill({ status: 200, contentType: tipo, body });
  const JS = 'text/javascript';
  await ctx.route('**/src/listone-dati.js', dai(JS, LISTONE));
  await ctx.route('**/src/listone-extra.js', dai(JS, EXTRA));
  await ctx.route('**/src/config.js', dai(JS, CONFIG));
  await ctx.route('**/src/futsal-dati.js', dai(JS, ROSE));
  await ctx.route('**/media/stemmi/**', dai('image/svg+xml', SCUDO));
  await ctx.route('**/demo-sponsor/*', (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: DEMO[r.request().url().split('/').pop()] || '' }));
  await ctx.clock.setFixedTime(new Date('2026-12-20T20:30:00+01:00'));
  await ctx.addInitScript(() => {
    window.__SUPABASE_JS__ = '/tests/mock-supabase.js'; window.__PROVA_FUTSAL__ = true;
    localStorage.setItem('fcs:auth', 'supabase'); localStorage.setItem('fcs:fs-benvenuto', '1'); localStorage.setItem('fcs:futsal', '1');
    if (!localStorage.getItem('fcs:prefs')) localStorage.setItem('fcs:prefs', JSON.stringify({ onboarded: true, guidaVista: true, theme: 'light' }));
    localStorage.setItem('fcs:supabase', JSON.stringify({ url: 'https://mock.supabase.co', key: 'mock-key-mock-key-mock' }));
  });
  const p = await ctx.newPage(); p.on('dialog', (d) => d.accept()); p.on('pageerror', (e) => console.log('errore', e.message));
  const w = (ms = 500) => p.waitForTimeout(ms);
  const vai = async (h, ms = 1800) => { await p.evaluate((x) => { location.hash = '#/' + x; }, h); await w(ms); await p.evaluate(() => document.fonts.ready); };
  const foto = async (nome) => {
    const f = path.join(FUORI, `${nome}.png`);
    await p.screenshot({ path: f });
    const testo = (await p.evaluate(() => document.body.innerText)).toLowerCase();
    const chi = Object.values(VERI_VISTI).filter((n) => testo.includes(n.split(' ').slice(1).join(' ').toLowerCase()));
    fs.writeFileSync(path.join(FUORI, `${nome}.txt`), chi.join('\n')); console.log(f, '|', chi.join(', '));
  };

  await p.goto(`${BASE}/#/`, { waitUntil: 'load' }); await w(1300);
  await p.click('[data-tab="up"]'); await w(250);
  await p.fill('#email', 'demo@fantatitano.site'); await p.fill('#name', 'Alessandro'); await p.fill('#password', 'password123');
  await p.click('#primary'); await w(1000);
  await p.click('[data-form="create"]'); await w(250);
  await p.fill('#lname', 'La lega del club'); await p.fill('#team', 'Hasta El Roxy'); await p.click('#go-create'); await w(1200);
  await p.evaluate((sponsor) => {
    const s = JSON.parse(localStorage.getItem('fcs:mock')); const lg = s.tables.leagues[0];
    lg.created_at = '2026-07-01T00:00:00.000Z';
    s.tables.league_members.forEach((m) => { m.created_at = lg.created_at; });
    [['Curva Nord', 'Marco', '#c0392b', 'CN'], ['Bar Sport FC', 'Luca', '#27ae60', 'BS'], ['Ultrà del Lunedì', 'Sara', '#8e44ad', 'UL'], ['Papà in Panchina', 'Giulia', '#e67e22', 'PP']]
      .forEach(([t, o, c, i], k) => s.tables.league_members.push({ id: 'fk' + k, league_id: lg.id, user_id: 'fu' + k, role: 'fantallenatore', team_name: t, owner_name: o, color: c, initials: i, credits: 500, created_at: lg.created_at }));
    s.tables.sponsor = sponsor; s.tables.sponsor_conteggi = [];
    localStorage.setItem('fcs:mock', JSON.stringify(s));
  }, SPONSOR);
  await p.reload({ waitUntil: 'load' }); await w(1600);
  await vai('lega', 700); await p.click('#draft').catch(() => {}); await w(2500);
  // la mia rosa: solo giocatori col personaggio, scambiandoli con chi li ha pescati
  const mia = await p.evaluate(async (si) => {
    const S = await import('/src/state.js'); const s = JSON.parse(localStorage.getItem('fcs:mock'));
    const io = s.tables.league_members.find((m) => m.user_id === s.userId).id;
    const ruolo = (id) => S.playersById.get(id)?.role; const quanti = {};
    const punti = (id) => S.playersById.get(id)?.quotation || 0;
    const righe = s.tables.rosters.filter((r) => !r.released_at);
    const scelti = {}; for (const r of 'PDCA') scelti[r] = si.filter((id) => ruolo(id) === r).sort((a, b) => punti(b) - punti(a));
    for (const r of righe.filter((x) => x.member_id === io)) {
      const k = ruolo(r.player_id); const id = scelti[k][quanti[k] = (quanti[k] ?? -1) + 1]; if (!id) continue;
      const altro = righe.find((x) => x.player_id === id); if (altro === r) continue;
      if (altro) altro.player_id = r.player_id; r.player_id = id;
    }
    localStorage.setItem('fcs:mock', JSON.stringify(s));
    return Object.fromEntries(Object.entries(scelti).map(([k, v]) => [k, v.length]));
  }, ATTIVI);
  console.log('personaggi per ruolo', mia);
  await p.reload({ waitUntil: 'load' }); await w(1600);
  await vai('impostazioni/avanzate', 700);
  await p.evaluate(() => document.querySelector('[data-act="seed"]').click()); await w(4000);
  const giocate = await p.evaluate(async (si) => {
    const S = await import('/src/state.js'); let fatte = 0;
    for (let n = S.primaGiornata(); n <= S.giornataAperta(); n++) {
      for (const m of S.base.managers) {
        const r = { P: [], D: [], C: [], A: [] };
        [...S.rosterIds(m.id)].sort((a, b) => si.includes(b) - si.includes(a)).forEach((id) => { const g = S.playersById.get(id); if (g) r[g.role].push(id); });
        const u = [...r.P.slice(0, 1), ...r.D.slice(0, 4), ...r.C.slice(0, 4), ...r.A.slice(0, 2)];
        try { S.saveLineup(n, m.id, { formation: '4-4-2', starters: u, bench: [...r.D.slice(4, 6), ...r.C.slice(4, 6), ...r.A.slice(2, 4)], captainId: u[10], viceCaptainId: u[9] }); } catch { /* chiusa */ }
      }
      if (n === S.giornataAperta()) break;
      try { await S.chiudiGiornata(n); fatte++; } catch { /* senza eventi */ }
    }
    return fatte;
  }, ATTIVI);
  console.log('giornate calcolate', giocate);
  await p.reload({ waitUntil: 'load' }); await w(2500);

  // in Home restano la testata, la fascia e la fila dei partner: gli altri riquadri (inviti, sfide) qui non servono
  await vai('');
  console.log(await p.evaluate(() => { const s = document.querySelector('.spon'); const via = []; let e = s.previousElementSibling;
    while (e && !e.querySelector('[data-open-drawer]') && e.getBoundingClientRect().height < 330) { const q = e.previousElementSibling; if (!e.matches('.a-seg, .fs-scelta')) { via.push(e.className); e.remove(); } e = q; } return via; }));
  await w(500); await foto('home');
  await vai('rosa/formazione', 3500);
  // il campo appena sotto le barre che restano ferme in alto
  const sotto = (sel) => p.evaluate((x) => { const e = document.querySelector(x); let q = e.parentElement;
    while (q && !(q.scrollHeight > q.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(q).overflowY))) q = q.parentElement;
    const dove = q || document.scrollingElement; dove.scrollTop += e.getBoundingClientRect().top - 156; }, sel);
  await p.setViewportSize({ width: 390, height: 884 }); // il campo intero con la sua cornice, senza tagliare le due fasce
  await sotto('.spon-cornice'); await w(900); await foto('formazione');
  await p.setViewportSize({ width: 390, height: 844 });
  await vai('classifica');
  // via il riquadro «Chi vince la lega · cosa si vince»: qui di premi non si parla
  await p.evaluate(() => { const e = [...document.querySelectorAll('.a-body *')].find((x) => /^Chi vince la lega$/.test(x.textContent.trim())); e?.closest('.a-card, a, button, details')?.remove(); });
  await w(300); await foto('classifica');

  await ctx.clock.setFixedTime(new Date('2026-12-01T09:00:00+01:00'));
  await vai('futsal', 1200);
  await p.fill('#fs-squadra', 'Hasta El Roxy'); await p.selectOption('#fs-cuore', { index: 1 }); await p.click('#fs-iscriviti'); await w(1200);
  await p.evaluate(async (si) => {
    const F = await import('/src/futsal-dati.js');
    const presenti = new Set(F.REFERTI.filter((r) => r.g === 11).flatMap((r) => r.distinte.flat()));
    const D = [], A = [], usati = {};
    for (const [id, club, , , ruolo] of [...F.GIOCATORI].sort((a, b) => presenti.has(b[0]) - presenti.has(a[0]))) {
      const r = /port/i.test(ruolo) ? 'P' : /difens|centrale|laterale|univers/i.test(ruolo) ? 'D' : 'A';
      if (r === 'P' || !si.includes(id) || usati[club]) continue;
      const l = r === 'D' ? D : A; if (l.length < 4) { l.push(id); usati[club] = 1; }
    }
    const f = { schema: '2-2', porta: 'faetano', D, A, titolari: [D[0], D[1], A[0], A[1]], sesto: D[2], capitano: A[0], vice: D[0] };
    const s = JSON.parse(localStorage.getItem('fcs:mock'));
    s.tables.futsal_formazioni = [9, 10, 11, 12].map((g) => ({ user_id: s.userId, giornata: g, formazione: f, consegnata_at: new Date().toISOString() }));
    s.tables.futsal_leghe = []; s.tables.futsal_membri = [];
    localStorage.setItem('fcs:mock', JSON.stringify(s));
    return [D.length, A.length];
  }, ATTIVI).then((x) => console.log('futsal', x));
  await p.reload({ waitUntil: 'load' }); await w(1500);
  await vai('futsal', 2500); await foto('futsal');
  await vai('futsal/squadra/11', 3500); await foto('futsal-squadra');
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
