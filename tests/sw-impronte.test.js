// Una versione nuova riscarica solo i file del guscio che sono cambiati (sw.js,
// IMPRONTE; Alex, 03/12: «l'app lagga»). Qui il service worker gira davvero,
// in una sandbox con una cache e una rete finte: si controlla che copi dalla
// versione vecchia i file con la stessa impronta, scarichi gli altri, e non
// metta l'etichetta a un file scaricato che non corrisponde alla sua impronta.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash, webcrypto } from 'node:crypto';
import vm from 'node:vm';

const sorgente = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const imp = (testo) => createHash('sha256').update(testo).digest('hex').slice(0, 16);

function avvia(impronte, rete, vecchie) {
  const cache = new Map(Object.entries(vecchie).map(([k, file]) => [k, new Map(Object.entries(file))]));
  const scaricati = [];
  const caches = {
    keys: async () => [...cache.keys()],
    open: async (k) => {
      if (!cache.has(k)) cache.set(k, new Map());
      const c = cache.get(k);
      return { match: async (u) => c.get(u)?.clone() || null, put: async (u, r) => { c.set(u, r); } };
    },
  };
  const ascolta = {};
  const self = { addEventListener: (t, f) => { ascolta[t] = f; }, skipWaiting: async () => {}, clients: { claim: async () => {} }, registration: {} };
  const ctx = vm.createContext({
    self, caches, crypto: webcrypto, Headers, Response, Request: class { constructor(u) { this.url = u; } },
    fetch: async (req) => { const u = req.url ?? req; scaricati.push(u); return new Response(rete[u], { status: 200, headers: { 'content-type': 'text/javascript', 'content-encoding': 'br' } }); },
    location: { origin: 'https://x' }, URL, console,
  });
  const codice = sorgente
    .replace(/const SHELL = \[[\s\S]*?\n\];/, `const SHELL = ${JSON.stringify(Object.keys(rete))};`)
    .replace('const IMPRONTE = {};', `const IMPRONTE = ${JSON.stringify(impronte)};`);
  vm.runInContext(codice, ctx);
  const versione = vm.runInContext('VERSION', ctx);
  return { cache, scaricati, versione, installa: () => new Promise((ok, ko) => ascolta.install({ waitUntil: (p) => p.then(ok, ko) })) };
}

test('copia i file uguali, scarica solo quelli cambiati', async () => {
  const A = 'export const a = 1;', B = 'export const b = 2;', Bvecchio = 'export const b = 1;';
  const etichettata = (t) => new Response(t, { headers: { 'x-fcs-impronta': imp(t) } });
  const sw = avvia({ './a.js': imp(A), './b.js': imp(B) }, { './a.js': A, './b.js': B },
    { 'fcs-v0.0.1': { './a.js': etichettata(A), './b.js': etichettata(Bvecchio) }, 'fcs-v0.0.1-ext': {} });
  await sw.installa();
  assert.deepEqual(sw.scaricati, ['./b.js']);
  const nuova = sw.cache.get(sw.versione);
  assert.equal(await nuova.get('./a.js').clone().text(), A);
  assert.equal(await nuova.get('./b.js').clone().text(), B);
  assert.equal(nuova.get('./b.js').headers.get('x-fcs-impronta'), imp(B));
  assert.equal(nuova.get('./b.js').headers.get('content-encoding'), null);
});

test('un file scaricato che non torna con la sua impronta entra senza etichetta', async () => {
  const atteso = 'export const c = 2;', arrivato = 'export const c = 1;';
  const sw = avvia({ './c.js': imp(atteso) }, { './c.js': arrivato }, {});
  await sw.installa();
  const r = sw.cache.get(sw.versione).get('./c.js');
  assert.equal(await r.clone().text(), arrivato);
  assert.equal(r.headers.get('x-fcs-impronta'), null);   // la volta dopo si riscarica
});

test('senza impronte (il repository, le prove) si scarica tutto come prima', async () => {
  const sw = avvia({}, { './a.js': 'a', './b.js': 'b' }, { 'fcs-v0.0.1': { './a.js': new Response('a') } });
  await sw.installa();
  assert.deepEqual(sw.scaricati.sort(), ['./a.js', './b.js']);
});
