/**
 * Tre Torri, il gioco di carte e strategia, sotto fantatitano.site/gioco.
 *
 * Il gioco ha un repository e un deploy suoi (jefebcn/fantatitano-gioco, Alex 17/11: «stesso
 * indirizzo ma repository e deploy a parte»). Qui c'e' solo il collegamento: Vercel serve
 * /gioco/... prendendolo da quel deploy, e il browser vede sempre fantatitano.site.
 * (Il minigioco #/gioco dell'app e' un'altra cosa: sta dopo il cancelletto, non si tocca.)
 *
 * LA BARRA IN FONDO. Il gioco chiede i suoi file con indirizzi relativi (data.js, img/...):
 * da /gioco il browser li cercherebbe nella radice del sito, da /gioco/ li trova al posto
 * giusto. Per questo /gioco rimanda a /gioco/. La regola vale solo per /gioco senza barra,
 * se no il rimando girerebbe in tondo.
 *
 * FUORI DALLA CACHE DELL'APP. Il service worker tiene in cache tutto quello che passa
 * dall'indirizzo del sito, versione per versione. Il gioco si aggiorna per conto suo:
 * se passasse da li', chi ha l'app installata giocherebbe alla versione vecchia
 * fino al prossimo aggiornamento dell'app.
 *
 * DENTRO L'APP PER IPHONE. Alex, 17/11: «dall'app non voglio che si apra in una nuova schermata,
 * deve rimanere tutto sull'applicazione». L'app per iPhone carica fantatitano.site: /gioco/ e' lo
 * stesso indirizzo, quindi ci si arriva restando dentro l'app. E un link a fantatitano.site/gioco
 * toccato fuori (Instagram, messaggi) deve aprire l'app, come ogni altro indirizzo del sito:
 * per questo /gioco NON va escluso dai link universali, al contrario di /link.
 *
 * UN SOLO PULSANTE, PER IL PROPRIETARIO. Alex, 13/12: nessun pulsante finché il gioco non è annunciato.
 * Alex, 16/12: per il suo profilo sì, «THE GAME» (dal 17/12 «TITAN DECK») in mezzo tra Calcio e Futsal (src/views/futsal.js, solo con
 * Stato.vedeTreTorri(): il proprietario o un tester della beta, da tretorri_ammesso() del database); dentro /gioco/
 * il gioco controlla da sé chi entra. L'ultima prova
 * qui sotto fallisce se un'altra pagina dell'app ci porta, o se il tasto perde il controllo del proprietario.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const conf = JSON.parse(readFileSync('vercel.json', 'utf8'));
const DEPLOY = 'https://fantatitano-gioco.vercel.app';

test('tre torri: /gioco rimanda a /gioco/, e solo quello', () => {
  const r = conf.redirects.find((x) => x.source === '/gioco');
  assert.ok(r, 'manca il rimando da /gioco a /gioco/');
  assert.equal(r.destination, '/gioco/');
  assert.equal(r.permanent, false);
  assert.ok(!conf.redirects.some((x) => x.source === '/gioco/' || x.source === '/gioco/:path*'), 'un rimando su /gioco/ girerebbe in tondo');
});

test('tre torri: /gioco/ e i suoi file vengono dal deploy del gioco', () => {
  const rw = (s) => conf.rewrites.find((x) => x.source === s)?.destination;
  assert.equal(rw('/gioco/'), `${DEPLOY}/`);
  assert.equal(rw('/gioco/:path*'), `${DEPLOY}/:path*`);
  // le cartelle del gioco (/gioco/nuova/, /gioco/tre-torri/) finiscono con la barra: «:path*» da solo non le prende
  // (16/12: /gioco/nuova/ dava la pagina non trovata dell'app), serve la regola con la barra, prima dell'altra
  assert.equal(rw('/gioco/:path*/'), `${DEPLOY}/:path*/`);
  const i = (s) => conf.rewrites.findIndex((x) => x.source === s);
  assert.ok(i('/gioco/:path*/') < i('/gioco/:path*'), 'la regola con la barra va prima');
});

test('tre torri: le regole di sicurezza dell\'app non bloccano il gioco', () => {
  // 16/12: la CSP dell'app (script solo dell'app) valeva anche sotto /gioco/ e bloccava gli script nelle pagine del
  // gioco e il WebAssembly dei modelli 3D. La regola generale non vale sotto /gioco/, che ne ha una sua con le
  // stesse protezioni tranne il limite sugli script.
  const tutte = conf.headers.find((h) => h.source === '/((?!gioco/).*)'), gioco = conf.headers.find((h) => h.source === '/gioco/(.*)');
  assert.ok(tutte && gioco, 'mancano le due regole');
  const re = new RegExp('^' + tutte.source + '$');
  assert.ok(!re.test('/gioco/nuova/') && !re.test('/gioco/tre-torri/app.js') && re.test('/') && re.test('/app.html') && re.test('/giocatore'), 'la regola generale prende il gioco o lascia fuori l\'app');
  const v = (k) => gioco.headers.find((x) => x.key === k)?.value || '';
  assert.ok(!/script-src/.test(v('Content-Security-Policy')) && /frame-ancestors 'none'/.test(v('Content-Security-Policy')) && /object-src 'none'/.test(v('Content-Security-Policy')), v('Content-Security-Policy'));
  assert.equal(v('X-Frame-Options'), 'DENY');
  assert.equal(v('X-Content-Type-Options'), 'nosniff');
});

test('tre torri: le cartelle nascoste del sito non coprono il gioco', () => {
  // i rimandi verso la home valgono per le cartelle di lavoro in radice, non per /gioco/data.js o /gioco/img
  for (const r of conf.redirects) {
    if (r.has || r.source === '/gioco') continue;
    const re = new RegExp('^' + r.source.replace(/:dir\(([^)]+)\)/, '($1)').replace(/:path\*/, '.*').replace(/:file\(([^)]+)\)/, '($1)') + '$');
    for (const u of ['/gioco/', '/gioco/data.js', '/gioco/img/pelle.webp', '/gioco/app.js']) assert.ok(!re.test(u), `${r.source} prende anche ${u}`);
  }
});

test('tre torri: il service worker la lascia passare senza cache', () => {
  const sw = readFileSync('sw.js', 'utf8');
  const salta = sw.indexOf("url.pathname.startsWith('/gioco/')"), guscio = sw.indexOf('e.respondWith(caches.open(VERSION).then');
  assert.ok(salta > 0, 'il service worker non salta /gioco/');
  assert.ok(salta < guscio, 'il salto va prima della cache del guscio');
});

test('tre torri: sull\'iPhone si apre dentro l\'app, non nel browser', () => {
  const aasa = JSON.parse(readFileSync('.well-known/apple-app-site-association', 'utf8'));
  const c = aasa.applinks.details[0].components;
  assert.ok(c.some((x) => x['/'] === '/*' && !x.exclude), 'i link universali devono coprire tutto il sito');
  for (const x of c.filter((y) => y.exclude)) assert.ok(!/^\/gioco/.test(x['/']), `${x['/']} manderebbe il gioco nel browser invece che nell'app`);
  // l'app carica il sito vero: il gioco sotto lo stesso indirizzo resta nella stessa finestra
  const cap = JSON.parse(readFileSync('capacitor.config.json', 'utf8'));
  assert.equal(new URL(cap.server.url).host, 'fantatitano.site');
});

test('tre torri: il tasto del gioco si chiama TITAN DECK (Alex, 17/12)', () => {
  assert.match(readFileSync(join('src', 'views', 'futsal.js'), 'utf8'), /class="sport-gioco" href="\/gioco\/nuova\/">TITAN DECK<\/a>/);
});

test('tre torri: solo il tasto TITAN DECK di chi lo può aprire porta al gioco', () => {
  // tutti i file dell'app che finiscono nel browser: la pagina e src/ (il minigioco #/gioco sta dopo il cancelletto)
  const file = ['index.html'];
  const giu = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) giu(p); else if (/\.(js|html)$/.test(f)) file.push(p); } };
  giu('src');
  const verso = /["'`(]\/gioco(\/|["'`?])|fantatitano\.site\/gioco|fantatitano-gioco\.vercel\.app/;
  const trovati = file.filter((f) => verso.test(readFileSync(f, 'utf8')));
  assert.deepEqual(trovati, [join('src', 'views', 'futsal.js')], `portano al gioco: ${trovati.join(', ')}`);
  const riga = readFileSync(join('src', 'views', 'futsal.js'), 'utf8').split('\n').find((r) => verso.test(r));
  assert.match(riga, /Stato\.vedeTreTorri\(\)\s*\?/, 'il tasto del gioco deve comparire solo a chi lo può aprire');
  // e chi lo può aprire lo dice solo il database: il proprietario, o un tester della beta (tretorri_ammesso)
  const stato = readFileSync('src/state.js', 'utf8'), backend = readFileSync('src/backend.js', 'utf8');
  assert.match(stato, /export const vedeTreTorri = \(\) => isOwner\(\) \|\| treTorri;/, 'vedeTreTorri deve guardare solo il proprietario e la risposta del database');
  assert.match(backend, /sb\.rpc\('tretorri_ammesso'\)/, 'la risposta sui tester deve venire da tretorri_ammesso()');
});
