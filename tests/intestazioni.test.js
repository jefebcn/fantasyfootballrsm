/**
 * Le intestazioni di sicurezza che Vercel manda con ogni pagina.
 *
 * Stanno in vercel.json, che e' JSON e non ha commenti: il perche' sta qui.
 *
 * NIENTE CORNICI. Senza X-Frame-Options / frame-ancestors, una pagina
 * qualsiasi puo' caricare fantatitano.site dentro un riquadro invisibile e
 * mettere sopra un bottone finto: chi crede di premere quello preme la
 * console da amministratore sotto. L'app non si incornicia da nessuna parte
 * — la versione del Play Store e' un TWA, non un iframe — quindi il divieto
 * non toglie niente a nessuno. I due nomi dicono la stessa cosa: il primo
 * per i browser vecchi, il secondo e' quello di oggi.
 *
 * IL REFERRER NON SI SPEGNE DEL TUTTO. Il lettore di YouTube incorporato
 * vuole sapere da che sito viene chiamato, e senza risponde con un errore
 * di configurazione al posto del video: gli highlights sparirebbero senza
 * che niente dica perche'. strict-origin-when-cross-origin manda solo
 * l'origine (fantatitano.site, non la pagina), che e' quanto serve e niente
 * di piu'.
 *
 * NIENTE CSP COMPLETA, PER ORA. Una Content-Security-Policy vera va scritta
 * insieme a tutte le cose che l'app carica da fuori (Supabase, YouTube,
 * i font) e provata col browser: scritta a mano e mandata senza prova,
 * rompe qualcosa in silenzio il giorno che la si pubblica.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const conf = JSON.parse(readFileSync('vercel.json', 'utf8'));
// la regola per tutte le pagine dell'app: tutte tranne /gioco/, il gioco Tre Torri, che ha la sua (tests/tre-torri.test.js)
const perTutte = conf.headers.find((h) => h.source === '/((?!gioco/).*)');
const valore = (nome) => perTutte?.headers.find((h) => h.key.toLowerCase() === nome.toLowerCase())?.value;

test('ogni pagina ha le sue intestazioni di sicurezza', () => {
  assert.ok(perTutte, 'manca la regola "/((?!gioco/).*)" in vercel.json');
});

test('nessuno puo\' incorniciare l\'app', () => {
  assert.equal(valore('X-Frame-Options'), 'DENY');
  assert.match(valore('Content-Security-Policy') || '', /frame-ancestors 'none'/);
});

test('i file si leggono per quello che dicono di essere', () => {
  assert.equal(valore('X-Content-Type-Options'), 'nosniff');
});

test('il referrer resta acceso quanto basta a YouTube', () => {
  const r = valore('Referrer-Policy');
  assert.ok(r, 'manca Referrer-Policy');
  assert.ok(!/^(no-referrer|same-origin)$/.test(r),
    `"${r}" toglie l'origine alle richieste verso YouTube: il lettore incorporato risponde con un errore al posto del video`);
});

test('il service worker continua a non restare in cache', () => {
  const sw = conf.headers.find((h) => h.source === '/sw.js');
  assert.equal(sw?.headers.find((h) => h.key === 'Cache-Control')?.value, 'no-cache');
});

/*
 * NIENTE ANTEPRIME DEI RAMI DI LAVORO. Vercel faceva un'anteprima a ogni
 * push sui rami claude/..., scaricando ogni volta il repository da GitHub.
 * Il 12/10 GitHub ha risposto due volte «secondary rate limit» e ad Alex e'
 * arrivata la mail «preview deployment failed», che sembra un guasto del
 * sito e non lo e': la produzione (main) era online e a posto. Le anteprime
 * non le guarda nessuno — prima di pubblicare girano le prove qui e in CI —
 * quindi su quei rami Vercel non parte proprio. main resta com'e'.
 */
test('i rami di lavoro non fanno anteprime su Vercel, main si pubblica', () => {
  const abilitati = conf.git?.deploymentEnabled || {};
  assert.equal(abilitati['claude/**'], false);
  assert.notEqual(abilitati.main, false);
});

// IL SITO SERVE L'APP, NON IL REPOSITORY. Alex, 13/10: «non mi piace far
// sapere che server usiamo e altri dati privati miei». Vercel pubblicava
// tutto il repository: schema del database, SQL, script d'import, prove, la
// bozza del montepremi in legale/ con nome e sede, i .md di lavoro. Le
// cartelle che all'app non servono rimandano alla home. (Il repository su
// GitHub e' un'altra cosa: quello lo rende privato Alex dalle impostazioni.)
test('le cartelle di lavoro non si scaricano dal sito', () => {
  const regole = (conf.redirects || []).map((r) => r.source);
  for (const dir of ['supabase', 'scripts', 'tests', 'prove', 'data', 'legale']) {
    assert.ok(regole.some((s) => s.includes(`${dir}|`) || s.includes(`|${dir}`)), `${dir}/ resta scaricabile dal sito`);
  }
  assert.ok(regole.includes('/(.*)\\.md'), 'i file .md restano scaricabili dal sito');
  // e quello che serve all'app non ci finisce dentro
  for (const serve of ['src', 'styles', 'media', 'icons', 'vendor', 'design', 'api']) {
    assert.ok(!regole.some((s) => new RegExp(`[(|]${serve}[|)]`).test(s)), `${serve}/ serve all'app e non va bloccato`);
  }
});
