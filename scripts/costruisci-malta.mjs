/**
 * FantaTitano Malta, anteprima (docs/malta/STATO.md): prepara il sito di
 * malta.fantatitano.site, un progetto Vercel a parte con radice malta/.
 *
 * Parte dal sito di San Marino costruito da costruisci.mjs e ci mette sopra
 * solo cio' che cambia: squadre, giocatori, calendario e referti maltesi
 * (data/malta/), la lingua inglese, i colori, il marchio, lo sfondo di La
 * Valletta, gli stemmi provvisori e un backend finto nel browser. San Marino
 * non cambia di un byte: questo script non scrive fuori dalla sua cartella.
 *
 * Quello che non si trova nei dati fa fermare il build, non lo si inventa:
 * un pezzo di src/ cambiato che non combacia piu' (data.js, lingua.js,
 * index.html) e' un errore, non un sito a meta'.
 *
 *   node scripts/costruisci-malta.mjs            -> malta/pubblico/
 *   node scripts/costruisci-malta.mjs <cartella> -> li' (lo usano le prove)
 */
import { transform } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RADICE = join(dirname(fileURLToPath(import.meta.url)), '..');
const USCITA = process.argv[2] ? resolve(process.argv[2]) : join(RADICE, 'malta', 'pubblico');
const MALTA = join(RADICE, 'malta');
const DATI = join(RADICE, 'data', 'malta');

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

const squadre = (await json(join(DATI, 'squadre.json'))).squadre;
const giocatori = (await json(join(DATI, 'giocatori.json'))).giocatori;
const partite = (await json(join(DATI, 'partite.json'))).partite;
const ruoli = existsSync(join(DATI, 'ruoli.json')) ? await json(join(DATI, 'ruoli.json')) : { giocatori: {}, nuovi: [], a_mano: {} };
const club = await json(join(MALTA, 'club.json'));
const idClub = Object.fromEntries(squadre.map((s) => {
  if (!club[s.nome]) throw new Error(`malta/club.json: manca ${s.nome}`);
  return [s.id, club[s.nome].id];
}));

// --- giocatori: ruolo e valore da Transfermarkt (scripts/malta-ruoli.py), minuti e gol dai referti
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
const lista = [];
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
const pid = new Map(); const perClub = {};
for (const p of lista) { perClub[p.club] = (perClub[p.club] || 0) + 1; p.id = `${p.club}_${perClub[p.club]}`; if (p.mfa) pid.set(p.mfa, p.id); }
await scrivi('src/listone-dati.js', `export const LISTONE = [\n${lista.map((p) => J([p.club, p.nome, p.cognome, p.ruolo, p.q, p.eta])).join(',\n')}\n];\n`);
await scrivi('src/listone-extra.js', 'export const LISTONE_EXTRA = [];\n');

// --- calendario: l'ora di Malta con il suo scarto (+01:00 d'inverno, +02:00 d'estate)
function oraMalta(iso) {
  const t = new Date(iso);
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Malta', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
    .formatToParts(t).map((x) => [x.type, x.value]));
  const scarto = (Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - t.getTime()) / 60000;
  const hh = String(Math.floor(Math.abs(scarto) / 60)).padStart(2, '0'), mm = String(Math.abs(scarto) % 60).padStart(2, '0');
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}${scarto < 0 ? '-' : '+'}${hh}:${mm}`;
}
const ordinate = [...partite].sort((a, b) => a.giornata - b.giornata || a.data.localeCompare(b.data));
const stadio = (s) => (s || '').split(',')[0].trim();
const calendario = ordinate.map((p) => [p.giornata, idClub[p.casa], idClub[p.ospite], oraMalta(p.data), stadio(p.stadio), ...(p.risultato || [null, null])]);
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
let app = await readFile(join(RADICE, 'src', 'app.js'), 'utf8');
app = cambia(app, 'const tema = S.store.get().theme;', "const tema = 'light';", 'src/app.js');
app = cambia(app, "'#0A3E60' : '#1B84C6'", "'#CF142B' : '#CF142B'", 'src/app.js');
await scrivi('src/app.js', await comprimi(app));

// --- inglese, sempre: il dizionario e' malta/en.json (chiavi = frasi italiane dell'app)
let lingua = await readFile(join(RADICE, 'src', 'lingua.js'), 'utf8');
lingua = cambia(lingua, "import { ES } from './lingue/es.js';", "import { EN } from './lingue/en.js';", 'src/lingua.js');
lingua = cambia(lingua, 'const DIZIONARI = { es: ES };', 'const DIZIONARI = { en: EN };', 'src/lingua.js');
lingua = cambia(lingua, 'function scelta() {', "function scelta() {\n  return 'en';", 'src/lingua.js');
lingua = cambia(lingua, "(attuale === 'es' ? 'es-ES' : 'it-IT')", "(attuale === 'en' ? 'en-GB' : 'it-IT')", 'src/lingua.js');
await scrivi('src/lingua.js', await comprimi(lingua));
await scrivi('src/lingue/en.js', await comprimi(`export const EN = ${await readFile(join(MALTA, 'en.json'), 'utf8')};`));

// --- niente futsal di San Marino (sezione, presentazione a due giochi, corona del lancio)
let lancio = await readFile(join(RADICE, 'src', 'lancio-futsal.js'), 'utf8');
lancio = cambia(lancio, /da: Date\.parse\('[^']+'\)/, 'da: Infinity', 'src/lancio-futsal.js');
lancio = cambia(lancio, /a: Date\.parse\('[^']+'\)/, 'a: Infinity', 'src/lancio-futsal.js');
await scrivi('src/lancio-futsal.js', await comprimi(lancio));

// --- avvio, backend finto, colori
// i prezzi del negozio della lega pubblica: il backend finto li legge dalla tabella quotazioni
const quotazioni = J(lista.map((p) => [p.id, p.ruolo, p.q]));
await scrivi('src/malta-avvio.js', await comprimi(cambia(await readFile(join(MALTA, 'avvio.js'), 'utf8'), 'const QUOTAZIONI = [];', () => `const QUOTAZIONI = ${quotazioni};`, 'malta/avvio.js')));
// I referti in lega: a San Marino li carica il Giudice Dati quando apre l'app; qui chi prova e'
// un giocatore normale (malta/avvio.js), quindi li scrive il backend finto quando parte, dagli
// stessi referti MFA del build (come caricaReferti in src/backend.js).
const REFERTI_IN_LEGA = `
import { buildSeason as __stagione } from './data.js';
if (!T('match_appearances').length && !T('match_events').length) {
  const s = __stagione();
  for (const a of s.appearances) T('match_appearances').push({ match_id: a.matchId, player_id: a.playerId, club_id: a.clubId, started: a.started, minutes_played: a.minutesPlayed, entered_at: a.enteredAt ?? 0 });
  for (const e of s.events) T('match_events').push({ id: uid(), match_id: e.matchId, player_id: e.playerId, club_id: e.clubId, minute: e.minute, type: e.type, created_by: 'mt-staff' });
  persisti();
}
`;
await scrivi('src/malta-mock.js', await comprimi(await readFile(join(RADICE, 'tests', 'mock-supabase.js'), 'utf8') + REFERTI_IN_LEGA));
await scrivi('styles/malta.css', await comprimi(await readFile(join(MALTA, 'tema.css'), 'utf8'), 'css'));

// --- immagini: La Valletta al posto del Titano, stemmi provvisori (malta/stemmi.py)
for (const f of ['sfondo-titano.jpg', 'sfondo-titano-notte.jpg']) await copyFile(join(MALTA, 'media', 'sfondo-valletta.jpg'), join(USCITA, 'media', f));
// login e video della presentazione maltesi (Alex, 1/12: «non identico a San Marino»)
for (const f of ['sfondo-accesso.jpg', 'intro.mp4']) await copyFile(join(MALTA, 'media', f), join(USCITA, 'media', f));
for (const c of Object.values(club)) for (const f of [`${c.id}.webp`, `${c.id}-mini.webp`]) await copyFile(join(MALTA, 'media', 'stemmi', f), join(USCITA, 'media', 'stemmi', f));

// --- la pagina
const DESC = 'FantaTitano Malta: free fantasy football on the Malta Premier League. Ratings come from the official match reports.';
let html = await readFile(join(USCITA, 'index.html'), 'utf8');
html = cambia(html, '<html lang="it">', '<html lang="en">', 'index.html');
html = cambia(html, '<title>Fantatitano</title>', '<title>FantaTitano Malta</title>', 'index.html');
html = cambia(html, /<meta name="description" content="[^"]*">/, `<meta name="description" content="${DESC}">`, 'index.html');
html = cambia(html, /<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${DESC}">`, 'index.html');
html = cambia(html, /<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="FantaTitano Malta — Fantasy Football of Malta League">', 'index.html');
html = cambia(html, /<meta property="og:image:alt" content="[^"]*">/, '<meta property="og:image:alt" content="FantaTitano Malta">', 'index.html');
html = cambia(html, '<meta property="og:locale" content="it_IT">', '<meta property="og:locale" content="en_GB">', 'index.html');
html = cambia(html, /https:\/\/fantatitano\.site\//g, 'https://malta.fantatitano.site/', 'index.html');
html = cambia(html, '<meta name="theme-color" content="#1B84C6">', '<meta name="theme-color" content="#CF142B">', 'index.html');
html = cambia(html, '<link rel="stylesheet" href="styles/futsal-tema.css">',
  '<link rel="stylesheet" href="styles/futsal-tema.css">\n  <link rel="stylesheet" href="styles/malta.css">\n  <meta name="robots" content="noindex">\n  <script src="src/malta-avvio.js"></script>', 'index.html');
await scrivi('index.html', html);

const manifest = await json(join(USCITA, 'manifest.webmanifest'));
Object.assign(manifest, { name: 'FantaTitano Malta', short_name: 'FantaTitano', description: DESC, lang: 'en', theme_color: '#CF142B', background_color: '#FFFFFF' });
await scrivi('manifest.webmanifest', JSON.stringify(manifest, null, 2));
await scrivi('robots.txt', 'User-agent: *\nDisallow: /\n');
for (const via of ['sitemap.xml', '.well-known']) await rm(join(USCITA, via), { recursive: true, force: true });

console.log(`malta: ${lista.length} giocatori (${['P', 'D', 'C', 'A'].map((r) => `${r} ${lista.filter((p) => p.ruolo === r).length}`).join(', ')}), ${calendario.length} partite, ${referti.length} referti, ${giornate} giornate -> ${USCITA}`);
