/* Service worker — shell in cache, aggiornamento in background. */
const VERSION = 'fcs-v4.2.773';
const SHELL = [
  './', './index.html', './manifest.webmanifest', './styles/app.css', './styles/futsal-tema.css', './styles/logo.css', './styles/font.css', './design/tokens/tokens.css',
  // I caratteri stanno in casa: nella cache ci vanno, se no senza rete si vede
  // il ripiego di sistema. Solo le varianti latin, le altre entrano al bisogno.
  './media/font/lato-400-latin.woff2', './media/font/lato-700-latin.woff2',
  './media/font/lato-900-latin.woff2', './media/font/lato-900i-latin.woff2', './media/font/ibm-plex-mono-500-latin.woff2', './media/font/anton-400-latin.woff2',
  './src/app.js', './src/state.js', './src/sponsor-cornice.js', './src/ciclo-cornice.js', './src/sponsor-partner.js', './src/data.js', './src/engine.js', './src/chiusura.js', './src/card-giornata.js', './src/formazione-mosse.js', './src/ui.js', './src/ui-esc.js', './src/avatar.js', './src/maglia.js', './src/personaggio.js', './src/reclutatori.js', './src/premi.js', './src/sprite.js', './src/sole.js', './src/apple.js', './src/nativo.js', './src/shop.js', './src/views/shop.js', './src/views/sponsor.js', './src/lingue/es-shop.js', './src/config.js', './src/versione.js', './src/backend.js', './src/auth-clerk.js',
  './src/views/index.js', './src/views/dashboard.js', './src/views/rosa.js', './src/views/formazione.js', './src/views/chiedi-avvisi.js', './src/lingua.js', './src/lingue/es.js', './src/lingue/es-base.js', './src/lingue/es-accesso.js', './src/lingue/es-home.js', './src/lingue/es-squadra.js', './src/lingue/es-voti.js', './src/lingue/es-campionato.js', './src/views/calendario.js',
  './src/views/classifica.js', './src/views/voti.js', './src/views/live.js', './src/views/formazione-di.js', './src/views/listone.js', './src/views/giocatore.js',
  './src/views/regolamento.js', './src/views/scheda.js', './src/views/impostazioni.js', './src/views/formazioni.js', './src/views/nuova-password.js', './src/password.js', './src/email-refusi.js', './src/views/mercato.js', './src/views/admin.js', './src/views/auth.js', './src/views/leghe.js', './src/views/lega.js', './src/views/setup.js', './src/views/onboarding.js', './src/views/guida.js', './src/views/gestione.js', './src/views/squadra.js', './src/views/vice.js', './src/views/legali.js', './src/views/adesione.js', './src/views/personaggio.js', './src/views/fuori.js', './src/views/attestato.js', './src/views/gioco.js', './src/gioco.js', './src/views/duello.js', './src/duello.js', './src/notifiche.js', './src/play.js', './src/origine.js', './src/collegamento.js', './src/coppia-link.js', './src/secondhalf-link.js', './src/scarica-app.js', './src/barra-android.js', './src/schermo.js', './vendor/supabase-js.js', './src/views/asta.js', './src/views/video.js', './src/video.js', './src/video-dati.js', './src/views/regole.js', './src/views/scambi.js', './src/views/confronto.js',
  // Tutti i moduli, nessuno escluso: un file preso dalla rete accanto agli altri
  // presi dalla cache puo' essere di un'altra versione (tests/sw-guscio.test.js).
  './src/colore.js', './src/lancio-futsal.js', './icons/lancio-futsal/icon-192.png', './icons/lancio-futsal/apple-touch-icon.png', './src/diagnostica.js', './src/live.js', './src/miei-dati.js', './src/notizie.js', './src/views/negozio.js', './src/views/sospeso.js',
  './src/calendario-dati.js', './src/eventi-dati.js', './src/listone-dati.js', './src/listone-extra.js', './src/partiti.js', './src/trasferiti.js', './src/rosa-auto.js',
  './src/views/futsal.js', './src/views/futsal-benvenuto.js', './src/futsal.js', './src/futsal-engine.js', './src/futsal-dati.js', './src/futsal-server.js', './src/futsal-gare.js', './src/futsal-valori.js', './src/futsal-grafica.js', './src/coppa-dati.js', './src/coppa-fanta.js', './src/coppa-server.js', './src/views/coppa.js', './src/views/pronostici.js', './src/views/natale.js', './src/views/colpo.js', './src/views/coppia.js', './src/natale.js', './src/views/palleggi.js', './src/palleggi.js', './src/palleggi-grafica.js', './src/palleggi-scena.js', './src/views/settimana.js', './src/views/giocatori-giornata.js', './src/giocatori-giornata.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-touch-icon.png',
  // icone evento: compaiono su Voti, Live e Giudice Dati, quindi valgono il precache.
  // Le altre (menu, eventi di secondo livello) entrano in cache al primo uso.
  './media/icone/eventi/gol.png', './media/icone/eventi/assist.png', './media/icone/eventi/autogol.png',
  './media/icone/eventi/ammonizione.png', './media/icone/eventi/espulsione.png', './media/icone/eventi/espulsione-x2.png',
  './media/icone/eventi/rigore-sbagliato.png', './media/icone/eventi/rigore-parato.png',
  // Le sagome della barra in basso stanno su ogni schermata: vanno precaricate.
  './media/icone/nav/campo.png', './media/icone/nav/maglia-10.png', './media/icone/nav/calendario.png',
  './media/icone/nav/coppa.png', './media/icone/nav/grafico.png',
  // ...e quelle in alto: pallone (aggiorna) e fischietto (regolamento).
  './media/icone/nav/pallone-scambio.png', './media/icone/nav/fischietto.png',
  // Sfondo della schermata d'accesso: è la prima cosa che si vede.
  './media/sfondo-accesso.jpg', './media/tito/braccia.webp',
  // La maglia sta in copertina: e' la prima immagine della dashboard.
  './media/maglia-base.webp', './media/sfondo-home.jpg', './media/tito/duello-tessera.webp', './media/tito/coppa-tessera.webp', './media/sfondo-titano.jpg',
  './media/sfondo-titano-notte.jpg',
  // Gli stemmi delle squadre: compaiono in home (prossime partite) e in classifica.
  './media/stemmi/trefiori-mini.webp', './media/stemmi/lafiorita-mini.webp', './media/stemmi/virtus-mini.webp', './media/stemmi/trepenne-mini.webp', './media/stemmi/folgore-mini.webp', './media/stemmi/cosmos-mini.webp', './media/stemmi/murata-mini.webp', './media/stemmi/libertas-mini.webp', './media/stemmi/juvenes-mini.webp', './media/stemmi/fiorentino-mini.webp', './media/stemmi/faetano-mini.webp', './media/stemmi/domagnano-mini.webp', './media/stemmi/pennarossa-mini.webp', './media/stemmi/cailungo-mini.webp', './media/stemmi/sangiovanni-mini.webp', './media/stemmi/academy-mini.webp',
];
/**
 * Il guscio si riscarica dalla RETE, non dalla cache del browser.
 * Con un semplice addAll() le richieste passano dalla cache HTTP, e la nuova
 * versione del service worker finiva per riempirsi dei file VECCHI: il numero
 * di versione cambiava ma l'app restava quella di prima.
 */
/**
 * SOLO I FILE CAMBIATI (Alex, 03/12: «l'app lagga, la home non carica bene»).
 * La versione cambia anche piu' volte al giorno (un import, una correzione), e
 * a ogni versione il telefono riscaricava tutti i 3 MB del guscio proprio
 * mentre la home chiedeva i dati. Adesso ogni file ha un'impronta del suo
 * contenuto, scritta qui sotto da scripts/costruisci.mjs al momento della
 * pubblicazione (nel repository l'elenco e' vuoto, e senza impronte si
 * riscarica tutto come prima). Se la versione vecchia ha lo stesso file con la
 * stessa impronta lo si copia da li'; si scarica solo quello che e' cambiato.
 * L'impronta si ricalcola sul file scaricato: se non torna (una copia vecchia
 * per strada) il file entra lo stesso ma senza etichetta, e la volta dopo si
 * riscarica. Cosi' la regola di prima resta vera: il guscio di una versione e'
 * tutto di quella versione.
 */
const IMPRONTE = {};
const ETICHETTA = 'x-fcs-impronta';
async function impronta(buf) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', buf));
  return Array.from(h.slice(0, 8), (b) => b.toString(16).padStart(2, '0')).join('');
}
async function daVersioniVecchie(u, imp) {
  for (const k of await caches.keys()) {
    if (k === VERSION || !/^fcs-v[\d.]+$/.test(k)) continue;
    const r = await (await caches.open(k)).match(u);
    if (r && r.headers.get(ETICHETTA) === imp) return r;
  }
  return null;
}
async function prendi(c, u) {
  const imp = IMPRONTE[u];
  if (imp) {
    const vecchio = await daVersioniVecchie(u, imp);
    if (vecchio) return c.put(u, vecchio);
  }
  const r = await fetch(new Request(u, { cache: 'reload' }));
  if (!r.ok) return null;
  if (!imp) return c.put(u, r);
  const buf = await r.arrayBuffer();
  const h = new Headers(r.headers);
  h.delete('content-encoding'); h.delete('content-length');   // il corpo qui e' gia' decompresso
  if ((await impronta(buf)) === imp) h.set(ETICHETTA, imp);
  return c.put(u, new Response(buf, { status: r.status, statusText: r.statusText, headers: h }));
}
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION)
    .then((c) => Promise.all(SHELL.map((u) => prendi(c, u).catch(() => null))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== VERSION + '-ext' && k !== VERSION + '-api').map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
/* Notifiche push: il service worker e' l'unico che le puo' mostrare, ed e'
   l'unica parte che gira a telefono chiuso. Chi le spedisce sta in
   supabase/functions/promemoria. */
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data && e.data.text() }; }
  const titolo = d.titolo || 'Fantatitano';
  e.waitUntil(self.registration.showNotification(titolo, {
    body: d.corpo || '',
    tag: d.tag || 'fcs',
    icon: './icons/icon-192.png',
    badge: './icons/icon-192.png',
    data: { url: d.url || './#/rosa/formazione' },
  }));
});

/* Toccare la notifica porta dove serve, e riusa la finestra se c'e' gia'
   aperta invece di aprirne un'altra. */
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const dove = (e.notification.data && e.notification.data.url) || './#/rosa/formazione';
  e.waitUntil((async () => {
    const aperte = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of aperte) {
      if (c.url.includes(self.registration.scope)) { await c.focus(); return c.navigate(dove).catch(() => null); }
    }
    return self.clients.openWindow(dove);
  })());
});

self.addEventListener('fetch', (e) => {
  // Le estensioni del browser passano di qui con schemi tipo chrome-extension://
  // che la Cache API rifiuta: senza questa riga ogni loro richiesta finiva in
  // "Failed to execute 'put' on 'Cache'", quindici volte di fila nella console,
  // e il rumore copriva gli errori veri. Non sono roba nostra: si lasciano
  // passare senza toccarle.
  if (!e.request.url.startsWith('http')) return;

  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // Media (anche la musica dei Palleggi): Safari li chiede a pezzi (Range) e la Cache API rifiuta le risposte 206.
  // Passano direttamente alla rete, senza cache.
  if (e.request.headers.has('range') || /\.(mp4|webm|mov|m4v|mp3|m4a|wav)$/i.test(url.pathname)) return;
  // Le notizie sono dati freschi, non guscio: prima la rete, e se manca si usa
  // l'ultima copia. Senza questo, stale-while-revalidate servirebbe notizie vecchie.
  if (url.origin === location.origin && url.pathname.startsWith('/api/')) {
    e.respondWith(caches.open(VERSION + '-api').then(async (c) => {
      try { const r = await fetch(e.request); if (r.status === 200) e.waitUntil(c.put(e.request, r.clone()).catch(() => null)); return r; }
      catch { return (await c.match(e.request)) || new Response('{"notizie":[]}', { headers: { 'content-type': 'application/json' } }); }
    }));
    return;
  }
  // font e risorse esterne: rete, con fallback cache.
  // La copia in cache si scrive DOPO aver dato la risposta alla pagina
  // (e.waitUntil): prima ogni richiesta, anche quelle a Supabase, aspettava la
  // scrittura in cache prima di arrivare all'app (Alex, 03/12: «l'app lagga»).
  if (url.origin !== location.origin) {
    e.respondWith(caches.open(VERSION + '-ext').then(async (c) => { try { const r = await fetch(e.request); if (r.status === 200) e.waitUntil(c.put(e.request, r.clone()).catch(() => null)); return r; } catch { return (await c.match(e.request)) || Response.error(); } }));
    return;
  }
  // Tre Torri (/gioco/) e' un altro sito servito sotto lo stesso indirizzo, con i suoi aggiornamenti:
  // se passasse da qui finirebbe nella cache di questa versione e chi ha l'app installata
  // continuerebbe a giocare alla versione vecchia fino al prossimo aggiornamento dell'app.
  if (url.pathname === '/gioco' || url.pathname.startsWith('/gioco/')) return;
  // Le pagine pubbliche (scripts/pagine-pubbliche.mjs) non sono dell'app: sempre dalla rete, cosi' una correzione si vede subito.
  if (/^\/((sponsor|san-marino|partner|campionati|club)(\.html)?$|media\/pagina-sponsor\/)/.test(url.pathname)) return;
  // Guscio: dalla cache di QUESTA versione, e basta.
  //
  // Prima era stale-while-revalidate: si serviva la copia in cache e intanto si
  // riscaricava il file dalla rete, rimettendolo nella stessa cache. Quando
  // usciva una versione nuova la cache si riempiva un file alla volta, e
  // all'apertura dopo l'app partiva con dashboard.js nuovo e ui.js vecchio:
  // "does not provide an export named", schermo bianco, e l'unico rimedio era
  // disinstallarla (ottobre). La versione nuova entra tutta insieme col
  // service worker nuovo, che si riscarica il guscio intero all'installazione:
  // ogni file cambiato cambia anche VERSION (scripts/bump-sw.py).
  e.respondWith(caches.open(VERSION).then(async (c) => {
    const cached = await c.match(e.request, { ignoreSearch: true });
    if (cached) return cached;
    try {
      const r = await fetch(e.request);
      if (r.status === 200) e.waitUntil(c.put(e.request, r.clone()).catch(() => null));
      return r;
    } catch {
      return (e.request.mode === 'navigate' && (await c.match('./index.html'))) || Response.error();
    }
  }));
});
