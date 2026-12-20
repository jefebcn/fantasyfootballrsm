/**
 * Le storie dei gol di una giornata, fotografate in JPG 1080x1920.
 *
 *   node scripts/storie-gol.mjs --giornata 6 --dati db.json --uscita /tmp/storie
 *   node scripts/storie-gol.mjs --referto partita.json --solo id --n 3 --dati db.json
 *
 * --dati: JSON con { aderenti: [...], possesso: {id: n}, squadre: n } letti
 *   dal database (giocatori_aderenti() e le rose). Senza, nessun nome: ogni
 *   storia e' della squadra.
 * --solo id1,id2: solo quei gol (l'id e' giornata-casa-ospite-minuto-giocatore).
 *
 * Per ora fa le anteprime; la pubblicazione su Instagram arriva dopo la
 * prova di venerdi' (social/gol/storia-gol.mjs spiega i dati).
 */
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { storieDellaGiornata, golDelReferto, fattiDelGol, htmlStoria, htmlFoto, htmlPoster, modelloPer } from '../social/gol/storia-gol.mjs';

const RADICE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d = null) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };

// --referto: una partita in corso, letta adesso dalla FSGC (scripts/gol-in-diretta.py);
// --n: quante storie la giornata ha gia' avuto, perche' lo sfondo non si ripeta.
const referto = arg('referto') ? JSON.parse(readFileSync(arg('referto'), 'utf8')) : null;
const g = referto ? referto.g : Number(arg('giornata'));
if (!g) { console.error('serve --giornata N oppure --referto file.json'); process.exit(1); }
const uscita = resolve(arg('uscita', join(RADICE, 'social', 'gol', 'anteprime')));
const d = arg('dati') ? JSON.parse(readFileSync(arg('dati'), 'utf8')) : {};
const dati = { aderenti: new Set(d.aderenti || []), possesso: d.possesso || {}, squadre: d.squadre || 0 };
const solo = arg('solo')?.split(',');
const modello = arg('modello');

// --foto-map: { idStoria: { file, credito, centro } } da scripts/foto_gol.py.
// Le storie con la foto hanno il marcatore per tutti (Alex, 7/11).
const fotoMap = arg('foto-map') ? JSON.parse(readFileSync(arg('foto-map'), 'utf8')) : {};
let storie = referto ? golDelReferto(referto).map((_, k) => {
  const s = fattiDelGol(referto, k, dati);
  return fotoMap[s.id] ? fattiDelGol(referto, k, { ...dati, tutti: true }) : s;
}) : storieDellaGiornata(g, dati);
if (solo) storie = storie.filter((s) => solo.includes(s.id));
if (referto) storie = storie.map((s, i) => ({ ...s, n: Number(arg('n', 0)) + i }));
mkdirSync(uscita, { recursive: true });

// Come le prove: il Chromium della macchina se c'e', se no quello di Playwright.
// La pagina ridipinge le maglie leggendo i pixel di un file locale: senza
// questo permesso Chromium lo considererebbe un'altra origine e lo negherebbe.
const ARGS = ['--allow-file-access-from-files'];
const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ARGS }).catch(() => chromium.launch({ args: ARGS }));
const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
for (const s of storie) {
  // la foto con percorso assoluto, anche se arriva relativo (20/11: sfondo nero)
  const foto = fotoMap[s.id] && { ...fotoMap[s.id], file: /^https?:/.test(fotoMap[s.id].file) ? fotoMap[s.id].file : resolve(fotoMap[s.id].file) };
  const poster = foto?.tipo === 'poster';
  const m = poster ? 'poster' : foto ? 'foto' : modello || modelloPer(s);
  // L'HTML sta accanto al JPG e prende font e sfondo dal progetto con un
  // indirizzo file:// assoluto: cosi' si apre anche a mano per ritoccarlo.
  const html = join(uscita, `${s.id}.html`);
  writeFileSync(html, poster ? htmlPoster(s, { ...foto, file: pathToFileURL(foto.file).href }, pathToFileURL(RADICE).href) : foto ? htmlFoto(s, foto, pathToFileURL(RADICE).href) : htmlStoria(s, m, pathToFileURL(RADICE).href));
  await p.goto(pathToFileURL(html).href, { waitUntil: 'load' });
  await p.waitForSelector('body[data-pronto]', { timeout: 30000 });
  // Prima di fotografarla: ogni immagine (foto, stemmi, logo) deve essersi
  // caricata davvero (Alex, 20/11: «controlla che pubblichi sempre con foto»).
  // Se ne manca una la storia non esce: niente riga STORIA, codice d'uscita 1,
  // e gol-in-diretta.py non segna il gol come visto, quindi ci riprova al giro dopo.
  const rotte = await p.evaluate(() => [...document.images]
    .filter((i) => !i.complete || !i.naturalWidth).map((i) => i.getAttribute('src')));
  if (rotte.length) {
    console.error(`ERRORE ${s.id}: immagini non caricate ${rotte.join(' ')}`);
    process.exitCode = 1;
    continue;
  }
  // 13/12 (Hassler): la storia e' uscita col font di riserva, perche' la foto
  // e' stata fatta prima che Anton e Lato arrivassero. Senza i font non esce:
  // come per le immagini, si riprova al giro dopo.
  const senzaFont = await p.evaluate(() => ['400 100px Anton', '700 40px Lato', '900 40px Lato']
    .filter((f) => ![...document.fonts].some((x) => x.status === 'loaded' && f.includes(x.family.replace(/"/g, ''))
      && f.startsWith(String(x.weight === 'normal' ? 400 : x.weight)))));
  if (senzaFont.length) {
    console.error(`ERRORE ${s.id}: font non caricati ${senzaFont.join(', ')}`);
    process.exitCode = 1;
    continue;
  }
  await p.screenshot({ path: join(uscita, `${s.id}.jpg`), type: 'jpeg', quality: 90 });
  console.log(`STORIA ${join(uscita, `${s.id}.jpg`)}  [${m}]  ${foto ? `${s.sigla} · foto ${foto.tipo || ''} ${foto.credito}` : s.nominabile ? s.marcatore : '(squadra)'}`);
}
await b.close();
