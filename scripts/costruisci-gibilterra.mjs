/**
 * FantaTitano Gibraltar, anteprima (docs/gibilterra/STATO.md): prepara il sito di
 * gibraltar.fantatitano.site, un progetto Vercel a parte con radice gibilterra/.
 * E' la copia di scripts/costruisci-malta.mjs con i dati e il vestito di Gibilterra
 * (Malta non si tocca: regola di Alex).
 *
 * Parte dal sito di San Marino costruito da costruisci.mjs e ci mette sopra
 * solo cio' che cambia: squadre, giocatori, calendario e referti di Gibilterra
 * (data/gibilterra/), la lingua inglese, i colori, il marchio, lo sfondo della
 * Rocca, gli stemmi provvisori e un backend finto nel browser. San Marino
 * non cambia di un byte: questo script non scrive fuori dalla sua cartella.
 *
 * Quello che non si trova nei dati fa fermare il build, non lo si inventa:
 * un pezzo di src/ cambiato che non combacia piu' (data.js, lingua.js,
 * index.html) e' un errore, non un sito a meta'.
 *
 *   node scripts/costruisci-gibilterra.mjs            -> gibilterra/pubblico/
 *   node scripts/costruisci-gibilterra.mjs <cartella> -> li' (lo usano le prove)
 */
import { transform } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { copyFile, cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tabelle, traduci } from './gibilterra-testi.mjs';
import { rifaiImpronte } from './impronte-sw.mjs';
import { ordinaConIdFissi } from './id-fissi.mjs';

const RADICE = join(dirname(fileURLToPath(import.meta.url)), '..');
const USCITA = process.argv[2] ? resolve(process.argv[2]) : join(RADICE, 'gibilterra', 'pubblico');
const SITO = join(RADICE, 'gibilterra');
const DATI = join(RADICE, 'data', 'gibilterra');

execFileSync(process.execPath, [join(RADICE, 'scripts', 'costruisci.mjs'), USCITA], { stdio: 'inherit' });

const json = async (p) => JSON.parse(await readFile(p, 'utf8'));
const scrivi = async (rel, testo) => { await mkdir(dirname(join(USCITA, rel)), { recursive: true }); await writeFile(join(USCITA, rel), testo); };
const comprimi = async (codice, loader = 'js') => (await transform(codice, { loader, minify: true, legalComments: 'none', charset: 'utf8' })).code;
/** Sostituisce e controlla: se il pezzo non c'e' piu', il build si ferma. */
function cambia(testo, da, a, dove) {
  if (!(da instanceof RegExp ? da.test(testo) : testo.includes(da))) throw new Error(`${dove}: non trovo ${da}`);
  return testo.replace(da, a);
}
const J = (x) => JSON.stringify(x);
const TESTI = await tabelle(); // scritte fisse di San Marino tradotte (gibilterra/testi/, scripts/gibilterra-testi.mjs)
const TESTI_ES = await tabelle('testi-es'); // le stesse in spagnolo (gibilterra/testi-es/)
const GIA_SCRITTI = new Set(['src/app.js']);
for (const f of ['src/data.js', 'src/lingua.js', 'src/lancio-futsal.js', 'src/config.js']) if (TESTI[f]) throw new Error(`gibilterra/testi: ${f} lo riscrive gia' il build, traduci li'`);

const squadre = (await json(join(DATI, 'squadre.json'))).squadre;
const giocatori = (await json(join(DATI, 'giocatori.json'))).giocatori;
const partite = (await json(join(DATI, 'partite.json'))).partite;
const ruoli = existsSync(join(DATI, 'ruoli.json')) ? await json(join(DATI, 'ruoli.json')) : { giocatori: {}, nuovi: [], a_mano: {} };
const club = await json(join(SITO, 'club.json'));
const idClub = Object.fromEntries(squadre.map((s) => {
  if (!club[s.nome]) throw new Error(`gibilterra/club.json: manca ${s.nome}`);
  return [s.id, club[s.nome].id];
}));

// --- giocatori: ruolo e valore da Transfermarkt (scripts/gibilterra-ruoli.py), minuti e gol dai referti
const OGGI = new Date();
const eta = (nascita) => {
  if (!nascita) return null;
  const n = new Date(nascita); let a = OGGI.getFullYear() - n.getFullYear();
  if (OGGI < new Date(OGGI.getFullYear(), n.getMonth(), n.getDate())) a--;
  return a;
};
// Quotazione sulla scala di San Marino (5-40, mediana 16): valore di mercato
// (logaritmico), minuti giocati e gol di questa stagione.
const quota = (r, v, minuti, gol) => Math.max(5, Math.min(40, Math.round(
  4 + 6 * Math.log10(Math.max(v || 0, 10000) / 10000) + minuti / 150 + gol * 1.6 + (r === 'A' ? 1 : 0))));
let lista = [];
for (const g of giocatori) {
  const tm = ruoli.giocatori[String(g.id)];
  const ruolo = ruoli.a_mano?.[String(g.id)] || tm?.ruolo || (g.portiere ? 'P' : null);
  if (!ruolo) continue; // nei referti ma non nelle rose: senza ruolo vero non entra (ruoli.json, senza_ruolo)
  lista.push({ mfa: g.id, club: idClub[g.squadra], nome: g.nome, cognome: g.cognome, ruolo, q: quota(ruolo, tm?.valore, g.minuti, g.gol), eta: eta(tm?.nascita), minuti: g.minuti });
}
for (const n of ruoli.nuovi || []) {
  lista.push({ mfa: null, club: idClub[n.squadra], nome: n.nome, cognome: n.cognome, ruolo: n.ruolo, q: quota(n.ruolo, n.valore, 0, 0), eta: eta(n.nascita), minuti: 0 });
}
lista.sort((a, b) => a.club.localeCompare(b.club) || 'PDCA'.indexOf(a.ruolo) - 'PDCA'.indexOf(b.ruolo) || b.minuti - a.minuti || a.cognome.localeCompare(b.cognome));
// gli id restano quelli gia' dati (data/.../id-giocatori.json): l'ordine qui sopra vale solo per i nuovi
lista = await ordinaConIdFissi(lista, join(DATI, 'id-giocatori.json'));
const pid = new Map(lista.filter((p) => p.mfa).map((p) => [p.mfa, p.id]));
await scrivi('src/listone-dati.js', `export const LISTONE = [\n${lista.map((p) => J([p.club, p.nome, p.cognome, p.ruolo, p.q, p.eta])).join(',\n')}\n];\n`);
await scrivi('src/listone-extra.js', 'export const LISTONE_EXTRA = [];\n');

// --- calendario: l'ora di Gibilterra con il suo scarto (+01:00 d'inverno, +02:00 d'estate)
function oraLocale(iso) {
  const t = new Date(iso);
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Gibraltar', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
    .formatToParts(t).map((x) => [x.type, x.value]));
  const scarto = (Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - t.getTime()) / 60000;
  const hh = String(Math.floor(Math.abs(scarto) / 60)).padStart(2, '0'), mm = String(Math.abs(scarto) % 60).padStart(2, '0');
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}${scarto < 0 ? '-' : '+'}${hh}:${mm}`;
}
const ordinate = [...partite].sort((a, b) => a.giornata - b.giornata || a.data.localeCompare(b.data));
const stadio = (s) => (s || '').split(',')[0].trim();
const calendario = ordinate.map((p) => [p.giornata, idClub[p.casa], idClub[p.ospite], oraLocale(p.data), stadio(p.stadio), ...(p.risultato || [null, null])]);
const giornate = Math.max(...ordinate.map((p) => p.giornata));
await scrivi('src/calendario-dati.js', `export const GIORNATE = ${giornate};\nexport const CALENDARIO = [\n${calendario.map(J).join(',\n')}\n];\n`);

const referti = ordinate.filter((p) => p.risultato).map((p) => ({
  g: p.giornata, casa: idClub[p.casa], ospite: idClub[p.ospite], arbitro: p.arbitro || '',
  titolari: ['casa', 'ospite'].map((l) => p.distinte[l].filter((x) => x.titolare && pid.has(x.id)).map((x) => pid.get(x.id))),
  eventi: p.eventi.filter((e) => pid.has(e[0])).map((e) => [pid.get(e[0]), e[1] || 45, e[2]]),
  cambi: p.cambi.filter((c) => pid.has(c[0]) && pid.has(c[1])).map((c) => [pid.get(c[0]), pid.get(c[1]), c[2] || 60]),
}));
await scrivi('src/eventi-dati.js', `export const REFERTI = [\n${referti.map(J).join(',\n')}\n];\n`);

// --- squadre, stadi e primo giorno di gioco dentro data.js di San Marino
let data = await readFile(join(RADICE, 'src', 'data.js'), 'utf8');
const righe = squadre.map((s) => { const c = club[s.nome]; return `  { id: ${J(c.id)}, name: ${J(s.nome)}, shortName: ${J(c.sigla)}, color: ${J(c.colore)}, strength: 3 }`; });
data = cambia(data, /export const CLUBS = \[[\s\S]*?\n\];/, `export const CLUBS = [\n${righe.join(',\n')}\n];`, 'src/data.js');
data = cambia(data, /export const VENUES = \[.*?\];/, `export const VENUES = ${J([...new Set(calendario.map((c) => c[4]))])};`, 'src/data.js');
data = cambia(data, /export const SEASON_START = new Date\('[^']+'\)/, `export const SEASON_START = new Date('${calendario[0][3]}')`, 'src/data.js');
await scrivi('src/data.js', await comprimi(data));

// --- sempre chiaro (Alex, 1/12): bianco anche col telefono in modalita' scura, barra di stato rossa
let app = traduci('src/app.js', await readFile(join(RADICE, 'src', 'app.js'), 'utf8'), TESTI);
app = cambia(app, 'const tema = S.store.get().theme;', "const tema = 'light';", 'src/app.js');
app = cambia(app, "'#0A3E60' : '#1B84C6'", "'#DA000C' : '#DA000C'", 'src/app.js');
await scrivi('src/app.js', await comprimi(app));

// --- inglese, sempre: il dizionario e' gibilterra/en.json (chiavi = frasi italiane dell'app)
let lingua = await readFile(join(RADICE, 'src', 'lingua.js'), 'utf8');
lingua = cambia(lingua, "import { ES } from './lingue/es.js';", "import { EN } from './lingue/en.js';", 'src/lingua.js');
lingua = cambia(lingua, 'const DIZIONARI = { es: ES };', 'const DIZIONARI = { en: EN };', 'src/lingua.js');
lingua = cambia(lingua, 'function scelta() {', "function scelta() {\n  return 'en';", 'src/lingua.js');
lingua = cambia(lingua, "(attuale === 'es' ? 'es-ES' : 'it-IT')", "(attuale === 'en' ? 'en-GB' : 'it-IT')", 'src/lingua.js');
await scrivi('src/lingua.js', await comprimi(lingua));
await scrivi('src/lingue/en.js', await comprimi(`export const EN = ${await readFile(join(SITO, 'en.json'), 'utf8')};`));

// --- niente futsal di San Marino (sezione, presentazione a due giochi, corona del lancio)
let lancio = await readFile(join(RADICE, 'src', 'lancio-futsal.js'), 'utf8');
lancio = cambia(lancio, /da: Date\.parse\('[^']+'\)/, 'da: Infinity', 'src/lancio-futsal.js');
lancio = cambia(lancio, /a: Date\.parse\('[^']+'\)/, 'a: Infinity', 'src/lancio-futsal.js');
await scrivi('src/lancio-futsal.js', await comprimi(lancio));

// --- niente personaggi di San Marino: ne' il banner «Vuoi il tuo personaggio?» ne' i disegni
// dei giocatori che hanno detto si' (stanno su Supabase, e l'anteprima non esce dal sito)
let config = await readFile(join(RADICE, 'src', 'config.js'), 'utf8');
config = cambia(config, 'export const INVITO_PERSONAGGIO = true;', 'export const INVITO_PERSONAGGIO = false;', 'src/config.js');
config = cambia(config, /export const PERSONAGGI_ATTIVI = \{[\s\S]*?\n\};/, 'export const PERSONAGGI_ATTIVI = {};', 'src/config.js');
// due lingue (Alex, 2/12: «aggiungi anche la lingua spagnola»): inglese e spagnolo
config = cambia(config, /export const LINGUE = \[.*?\];/, "export const LINGUE = [['en', 'English'], ['es', 'Español']];", 'src/config.js');
await scrivi('src/config.js', await comprimi(config));

// --- avvio, backend finto, colori
// i prezzi del negozio della lega pubblica: il backend finto li legge dalla tabella quotazioni
const quotazioni = J(lista.map((p) => [p.id, p.ruolo, p.q]));
await scrivi('src/gibilterra-avvio.js', await comprimi(cambia(await readFile(join(SITO, 'avvio.js'), 'utf8'), 'const QUOTAZIONI = [];', () => `const QUOTAZIONI = ${quotazioni};`, 'gibilterra/avvio.js')));
// I referti in lega: a San Marino li carica il Giudice Dati quando apre l'app; qui chi prova e'
// un giocatore normale (gibilterra/avvio.js), quindi li scrive il backend finto quando parte, dagli
// stessi referti GFA del build (come caricaReferti in src/backend.js).
const REFERTI_IN_LEGA = `
import { buildSeason as __stagione } from './data.js';
if (!T('match_appearances').length && !T('match_events').length) {
  const s = __stagione();
  for (const a of s.appearances) T('match_appearances').push({ match_id: a.matchId, player_id: a.playerId, club_id: a.clubId, started: a.started, minutes_played: a.minutesPlayed, entered_at: a.enteredAt ?? 0 });
  for (const e of s.events) T('match_events').push({ id: uid(), match_id: e.matchId, player_id: e.playerId, club_id: e.clubId, minute: e.minute, type: e.type, created_by: 'mt-staff' });
  persisti();
}
`;
// Password mai in chiaro nel browser (impronta SHA-256), e «Cancella il profilo» che funziona
// anche senza server: via il profilo, le sue righe in ogni tabella e le leghe che ha creato.
let mock = await readFile(join(RADICE, 'tests', 'mock-supabase.js'), 'utf8');
const M = 'tests/mock-supabase.js';
mock = cambia(mock, 'const p = { id: uid(), email, password, display_name', 'const p = { id: uid(), email, password: await __impronta(password), display_name', M);
mock = cambia(mock, "async signInWithPassword({ email, password }) {\n        const p = T('profiles').find((x) => x.email === email && x.password === password);",
  "async signInWithPassword({ email, password }) {\n        const h = await __impronta(password); const p = T('profiles').find((x) => x.email === email && x.password === h);", M);
mock = cambia(mock, 'if (p) p.password = password; persisti();', 'if (p) p.password = await __impronta(password); persisti();', M);
mock = cambia(mock, "        throw new Error('rpc sconosciuta ' + name);", `        if (name === 'elimina_profilo') {
          if (!userId || userId === 'mt-staff') throw new Error('No profile');
          const io = userId; const leghe = T('leagues').filter((l) => l.created_by === io).map((l) => l.id);
          for (const k of Object.keys(tables)) {
            tables[k] = tables[k].filter((r) => !(r && (r.user_id === io || r.created_by === io || (k === 'profiles' && r.id === io) || (k === 'leagues' && leghe.includes(r.id)) || leghe.includes(r.league_id))));
          }
          persisti();
          return { data: null, error: null };
        }
        throw new Error('rpc sconosciuta ' + name);`, M);
const IMPRONTA = `
// SHA-256 in JS: crypto.subtle c'e' solo su https, e la prova gira in http
async function __impronta(s) {
  const K = []; const H = []; let n = 2;
  const fr = (x) => ((x - Math.floor(x)) * 4294967296) | 0;
  while (K.length < 64) { let primo = true; for (let d = 2; d * d <= n; d++) if (n % d === 0) { primo = false; break; } if (primo) { if (H.length < 8) H.push(fr(n ** (1 / 2))); K.push(fr(n ** (1 / 3))); } n++; }
  const by = [...new TextEncoder().encode('fantatitano-gibraltar:' + s)]; const bits = by.length * 8;
  by.push(0x80); while (by.length % 64 !== 56) by.push(0);
  for (let i = 7; i >= 0; i--) by.push(i > 3 ? 0 : (bits >>> (i * 8)) & 255);
  const r = (x, k) => (x >>> k) | (x << (32 - k));
  for (let o = 0; o < by.length; o += 64) {
    const W = [];
    for (let i = 0; i < 64; i++) {
      W[i] = i < 16 ? (by[o + 4 * i] << 24) | (by[o + 4 * i + 1] << 16) | (by[o + 4 * i + 2] << 8) | by[o + 4 * i + 3]
        : (W[i - 16] + (r(W[i - 15], 7) ^ r(W[i - 15], 18) ^ (W[i - 15] >>> 3)) + W[i - 7] + (r(W[i - 2], 17) ^ r(W[i - 2], 19) ^ (W[i - 2] >>> 10))) | 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0;
      const t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    [a, b, c, d, e, f, g, h].forEach((v, i) => { H[i] = (H[i] + v) | 0; });
  }
  return H.map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
}
// chi ha provato prima di questa versione: la password salvata in chiaro diventa un'impronta
Promise.all(T('profiles').filter((p) => p.password && !/^[0-9a-f]{64}$/.test(p.password)).map(async (p) => { p.password = await __impronta(p.password); })).then(persisti);
`;
await scrivi('src/gibilterra-mock.js', await comprimi(mock + REFERTI_IN_LEGA + IMPRONTA));
// --- viste in inglese al posto di quelle di San Marino (stessi export): regolamento, pagine legali...
for (const f of (await readdir(join(SITO, 'viste'))).filter((x) => x.endsWith('.js'))) {
  if (!existsSync(join(RADICE, 'src', 'views', f))) throw new Error(`gibilterra/viste/${f}: in src/views non c'e'`);
  await scrivi(`src/views/${f}`, await comprimi(await readFile(join(SITO, 'viste', f), 'utf8')));
}
for (const rel of Object.keys(TESTI)) {
  if (GIA_SCRITTI.has(rel)) continue;
  if (rel.startsWith('src/views/') && existsSync(join(SITO, 'viste', rel.slice(10)))) throw new Error(`${rel}: c'e' gia' la vista inglese in gibilterra/viste`);
  await scrivi(rel, await comprimi(traduci(rel, await readFile(join(RADICE, rel), 'utf8'), TESTI)));
}
// pagine statiche in inglese (privacy, termini, cancellazione: scripts/genera-legali-gibilterra.cjs; assistenza a mano)
for (const f of (await readdir(join(SITO, 'pagine'))).filter((x) => x.endsWith('.html'))) await copyFile(join(SITO, 'pagine', f), join(USCITA, f));
await rm(join(USCITA, 'link.html'), { force: true }); // link per Instagram di San Marino
await rm(join(USCITA, 'coppia.html'), { force: true }); // Coppia di Natale: solo San Marino
await scrivi('styles/gibilterra.css', await comprimi(await readFile(join(SITO, 'tema.css'), 'utf8'), 'css'));

// --- spagnolo (Alex, 2/12): una seconda copia del codice in src-es/, con le frasi fisse e il
// dizionario in spagnolo. src/gibilterra-carica.js carica l'una o l'altra secondo la lingua scelta
// (fcs:prefs.lingua); cambiare lingua in Impostazioni ricarica l'app, come a San Marino. Regolamento
// e pagine legali restano in inglese (lo dice la nota in Impostazioni).
await rm(join(USCITA, 'src-es'), { recursive: true, force: true });
await cp(join(USCITA, 'src'), join(USCITA, 'src-es'), { recursive: true });
const scriviEs = async (rel, testo) => scrivi(rel.replace(/^src\//, 'src-es/'), testo);
let appEs = traduci('src/app.js', await readFile(join(RADICE, 'src', 'app.js'), 'utf8'), TESTI_ES);
appEs = cambia(appEs, 'const tema = S.store.get().theme;', "const tema = 'light';", 'src/app.js (es)');
appEs = cambia(appEs, "'#0A3E60' : '#1B84C6'", "'#DA000C' : '#DA000C'", 'src/app.js (es)');
await scriviEs('src/app.js', await comprimi(appEs));
for (const rel of Object.keys(TESTI_ES)) {
  if (rel === 'src/app.js') continue;
  if (!TESTI[rel]) throw new Error(`gibilterra/testi-es: ${rel} non ha la versione inglese in gibilterra/testi`);
  await scriviEs(rel, await comprimi(traduci(rel, await readFile(join(RADICE, rel), 'utf8'), TESTI_ES)));
}
let linguaEs = await readFile(join(RADICE, 'src', 'lingua.js'), 'utf8');
linguaEs = cambia(linguaEs, 'function scelta() {', "function scelta() {\n  return 'es';", 'src/lingua.js (es)');
await scriviEs('src/lingua.js', await comprimi(linguaEs));
await scriviEs('src/lingue/es.js', await comprimi(`export const ES = ${await readFile(join(SITO, 'es.json'), 'utf8')};`));
await scrivi('src/gibilterra-carica.js', await comprimi(`// FantaTitano Gibraltar: inglese (src/) o spagnolo (src-es/), secondo la lingua scelta
let l = 'en';
try { l = JSON.parse(localStorage.getItem('fcs:prefs') || '{}').lingua || 'en'; } catch { /* senza memoria: inglese */ }
// il backend finto importa data.js (e quindi lingua.js): anche lui dalla copia della lingua giusta
if (l === 'es') window.__SUPABASE_JS__ = '/src-es/gibilterra-mock.js';
import(l === 'es' ? '../src-es/app.js' : './app.js');
`));

// --- immagini: la Rocca al posto del Titano, stemmi provvisori (gibilterra/stemmi.py)
for (const f of ['sfondo-titano.jpg', 'sfondo-titano-notte.jpg']) await copyFile(join(SITO, 'media', 'sfondo-rocca.jpg'), join(USCITA, 'media', f));
// login e video della presentazione di Gibilterra (come Malta: «non identico a San Marino»)
for (const f of ['sfondo-accesso.jpg', 'intro.mp4']) await copyFile(join(SITO, 'media', f), join(USCITA, 'media', f));
for (const c of Object.values(club)) for (const f of [`${c.id}.webp`, `${c.id}-mini.webp`]) await copyFile(join(SITO, 'media', 'stemmi', f), join(USCITA, 'media', 'stemmi', f));

// --- la pagina
const DESC = 'FantaTitano Gibraltar: free fantasy football on the Gibraltar Football League. Ratings come from the official match reports.';
let html = await readFile(join(USCITA, 'index.html'), 'utf8');
html = cambia(html, '<html lang="it">', '<html lang="en">', 'index.html');
html = cambia(html, '<script type="module" src="src/app.js"></script>', '<script type="module" src="src/gibilterra-carica.js"></script>', 'index.html');
html = cambia(html, /<title>[^<]*<\/title>/, '<title>FantaTitano Gibraltar</title>', 'index.html');
// il blocco per i motori di ricerca e' di San Marino: indirizzo, nome e testo in italiano
// (i commenti dell'HTML qui sono gia' tolti: si cerca il contenuto)
html = cambia(html, /\s*<link rel="canonical"[^>]*>\s*<script type="application\/ld\+json">[^<]*<\/script>/, '', 'index.html');
html = cambia(html, /(<div id="app" aria-live="polite">)[\s\S]*?<\/div>\s*<\/div>/, '$1</div>', 'index.html');
html = cambia(html, "L'app ha bisogno di JavaScript.", 'The app needs JavaScript.', 'index.html');
html = cambia(html, /<meta name="description" content="[^"]*">/, `<meta name="description" content="${DESC}">`, 'index.html');
html = cambia(html, /<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${DESC}">`, 'index.html');
html = cambia(html, /<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="FantaTitano Gibraltar — Fantasy Football of Gibraltar League">', 'index.html');
html = cambia(html, /<meta property="og:image:alt" content="[^"]*">/, '<meta property="og:image:alt" content="FantaTitano Gibraltar">', 'index.html');
html = cambia(html, '<meta property="og:locale" content="it_IT">', '<meta property="og:locale" content="en_GB">', 'index.html');
html = cambia(html, /https:\/\/fantatitano\.site\//g, 'https://gibraltar.fantatitano.site/', 'index.html');
html = cambia(html, '<meta name="theme-color" content="#1B84C6">', '<meta name="theme-color" content="#DA000C">', 'index.html');
html = cambia(html, '<link rel="stylesheet" href="styles/futsal-tema.css">',
  '<link rel="stylesheet" href="styles/futsal-tema.css">\n  <link rel="stylesheet" href="styles/gibilterra.css">\n  <meta name="robots" content="noindex">\n  <script src="src/gibilterra-avvio.js"></script>', 'index.html');
await scrivi('index.html', html);

const manifest = await json(join(USCITA, 'manifest.webmanifest'));
Object.assign(manifest, { name: 'FantaTitano Gibraltar', short_name: 'FantaTitano', description: DESC, lang: 'en', theme_color: '#DA000C', background_color: '#FFFFFF' });
await scrivi('manifest.webmanifest', JSON.stringify(manifest, null, 2));
await scrivi('robots.txt', 'User-agent: *\nDisallow: /\n');
for (const via of ['sitemap.xml', '.well-known']) await rm(join(USCITA, via), { recursive: true, force: true });

// per ultimo: le impronte del service worker sui file di qui, non su quelli di San Marino (scripts/impronte-sw.mjs)
rifaiImpronte(USCITA);
console.log(`gibilterra: ${lista.length} giocatori (${['P', 'D', 'C', 'A'].map((r) => `${r} ${lista.filter((p) => p.ruolo === r).length}`).join(', ')}), ${calendario.length} partite, ${referti.length} referti, ${giornate} giornate -> ${USCITA}`);
