/**
 * Spedisce il promemoria della formazione a chi non l'ha consegnata.
 *
 * Gira fuori dall'app, quindi e' l'unica parte che funziona a telefono chiuso.
 * La chiama un'azione pianificata (.github/workflows/promemoria.yml) ogni ora:
 * decide lei se e' il momento, guardando quanto manca al lock.
 *
 * La chiave VAPID PRIVATA arriva dai secret, non dal codice. La pubblica sta
 * anche in src/config.js, ed e' giusto: e' pubblica per costruzione.
 */
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2.58.0';
import { inFinestra, raggruppa, testoRosa } from './rosa.js';
import { testoCorrezione, testoVotiFutsal } from './voti-futsal.js';
import { avvisoPalleggi, testoPalleggi } from './natale.js';

/**
 * Da quante ore prima del lock si avvisa.
 *
 * Era una finestra di 1,2 ore attorno alle 24, perche' l'azione pianificata
 * doveva passare ogni ora. Non passa ogni ora: misurato sulle corse vere,
 * 3,2 - 6,3 - 5,8 ore. Con quel passo la finestra stretta si mancava tre volte
 * su quattro. Ora la finestra e' tutto il giorno prima e a non ripetersi ci
 * pensa il database, che segna chi e' gia' stato avvisato (migrazione 009).
 */
const ORE_PRIMA = 24;

/**
 * APP IPHONE. I telefoni dell'app App Store non hanno un'iscrizione web: hanno
 * un codice dispositivo di Apple, salvato in push_subscriptions come
 * "apns:<codice>" (src/notifiche.js). A loro si spedisce passando da Apple
 * (APNs) con una chiave .p8 creata sul sito Apple Developer — vedi IOS.md.
 *
 * Secret, tutti in Edge Functions -> Secrets:
 *   APNS_KEY      il contenuto del file .p8, righe BEGIN/END comprese
 *   APNS_KEY_ID   i 10 caratteri della chiave
 *   APNS_TEAM_ID  i 10 caratteri del Team ID dell'account sviluppatore
 *   APNS_TOPIC    il bundle id dell'app (se manca: site.fantatitano.app)
 *   APNS_SANDBOX  "1" solo per provare con l'app lanciata da Xcode; TestFlight
 *                 e App Store usano il server normale, quindi di solito non c'e'
 * Senza i primi tre i telefoni iPhone si saltano e basta: le notifiche web
 * partono lo stesso.
 */
type Apns = { chiave: string; keyId: string; teamId: string; topic: string; host: string };
let jwtApns: { token: string; creato: number } | null = null;

const b64u = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** Il gettone firmato che Apple vuole a ogni invio. Vale un'ora: lo si rifa' ogni 50 minuti. */
async function gettoneApns(a: Apns): Promise<string> {
  const ora = Math.floor(Date.now() / 1000);
  if (jwtApns && ora - jwtApns.creato < 3000) return jwtApns.token;
  const testa = b64u(new TextEncoder().encode(JSON.stringify({ alg: 'ES256', kid: a.keyId })));
  const corpo = b64u(new TextEncoder().encode(JSON.stringify({ iss: a.teamId, iat: ora })));
  const der = Uint8Array.from(atob(a.chiave.replace(/-----[A-Z ]+-----/g, '').replace(/\s+/g, '')), (c) => c.charCodeAt(0));
  const k = await crypto.subtle.importKey('pkcs8', der, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const firma = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, new TextEncoder().encode(`${testa}.${corpo}`)));
  jwtApns = { token: `${testa}.${corpo}.${b64u(firma)}`, creato: ora };
  return jwtApns.token;
}

/** Spedisce a un iPhone. 'ok', 'morto' (dispositivo sparito: non riprovare) o 'riprova'. */
async function spedisciApns(a: Apns, dispositivo: string, n: { titolo: string; corpo: string; tag: string; url: string }) {
  const r = await fetch(`https://${a.host}/3/device/${dispositivo}`, {
    method: 'POST',
    headers: {
      authorization: `bearer ${await gettoneApns(a)}`,
      'apns-topic': a.topic, 'apns-push-type': 'alert', 'apns-priority': '10', 'apns-collapse-id': n.tag,
    },
    body: JSON.stringify({ aps: { alert: { title: n.titolo, body: n.corpo }, sound: 'default' }, url: n.url }),
  });
  if (r.ok) return 'ok';
  const motivo = await r.json().then((j) => j.reason).catch(() => '');
  return r.status === 410 || motivo === 'BadDeviceToken' || motivo === 'Unregistered' ? 'morto' : 'riprova';
}

/** La prova parte dall'app (fantatitano.site): il browser chiede prima il permesso. */
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-prova',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const gestisci = async (req: Request): Promise<Response> => {
  // Due guasti diversi, e per mesi rispondevano la stessa identica cosa.
  // Il 17 settembre l'azione pianificata ha preso 401 e dal registro non si
  // capiva se il token fosse sbagliato o se su Supabase non ci fosse proprio:
  // "non autorizzato" copriva tutti e due i casi. Adesso il secret mancante
  // e' un guasto di configurazione (500) e lo dice; 401 vuol dire una cosa
  // sola, cioe' che i due valori non coincidono. Non si rivela niente: il
  // token non compare, e chi passa di qui gia' sa di aver preso un rifiuto.
  const atteso = Deno.env.get('PROMEMORIA_TOKEN')?.trim();
  if (!atteso) {
    return new Response(
      'PROMEMORIA_TOKEN non e\' fra i secret di questa funzione: ' +
      'Project Settings -> Edge Functions -> Secrets, poi ridistribuisci.',
      { status: 500 },
    );
  }
  // LA PROVA (Alex, 15/11): «Mandami una notifica di prova» dalle
  // impostazioni dell'app. Niente token: serve il gettone di chi ha fatto
  // l'accesso, e la notifica va SOLO ai suoi dispositivi. Prova il giro vero
  // (server -> Apple o il browser -> telefono), non un avviso locale.
  const prova = req.method === 'POST' && req.headers.get('x-prova') === '1';
  if (!prova && req.headers.get('x-promemoria-token')?.trim() !== atteso) {
    return new Response('token non valido', { status: 401 });
  }

  // Anche qui, come per il token: prima diceva "chiavi VAPID non configurate"
  // e basta. Due secret, un messaggio solo, e chi legge non sa se ne manca una
  // o tutte e due — ed e' la differenza fra "ho sbagliato a scrivere un nome"
  // e "non li ho mai messi". Il nome del secret non e' un segreto: il segreto
  // e' il valore, che non compare.
  //
  // .trim() su tutti e tre, e non e' pignoleria: un valore incollato nel
  // pannello si porta dietro un ritorno a capo che non si vede da nessuna
  // parte, e web-push su una chiave con un \n in coda non dice "c'e' uno
  // spazio", dice 'must be a URL safe Base 64' — cioe' manda a cercare la
  // chiave sbagliata. E' lo stesso guaio che ha avuto SUPABASE_FUNCTIONS_URL
  // su GitHub.
  const pubblica = Deno.env.get('VAPID_PUBLIC_KEY')?.trim();
  const privata = Deno.env.get('VAPID_PRIVATE_KEY')?.trim();

  // Il soggetto VAPID deve essere un URL: un indirizzo e-mail nudo fa
  // scoppiare setVapidDetails con "Vapid subject is not a valid URL". Chi
  // incolla un'e-mail nel pannello ha ragione lui, non la libreria: il
  // mailto: glielo mettiamo davanti invece di far fallire tutti i promemoria
  // per due punti e sei lettere.
  const soggetto = Deno.env.get('VAPID_SUBJECT')?.trim();
  const contatto = !soggetto
    ? 'mailto:nessuno@example.invalid'
    : /^(mailto:|https?:\/\/)/.test(soggetto) ? soggetto : `mailto:${soggetto}`;

  // La lista si costruisce DENTRO il controllo, non fuori: una condizione
  // scritta cosi' restringe il tipo, e sotto pubblica e privata sono stringhe
  // sicure. Riempire un array di nomi mancanti e poi guardarne la lunghezza
  // sembra piu' ordinato, ma per il compilatore le due variabili resterebbero
  // "forse assenti" e il deploy non passerebbe il controllo dei tipi.
  if (!pubblica || !privata) {
    const mancanti = [
      !pubblica ? 'VAPID_PUBLIC_KEY' : null,
      !privata ? 'VAPID_PRIVATE_KEY' : null,
    ].filter((n): n is string => n !== null);
    return Response.json({
      errore: `manca fra i secret di questa funzione: ${mancanti.join(', ')}`,
      dove: 'Supabase -> Project Settings -> Edge Functions -> Secrets',
      attenzione: 'i nomi sono esatti, maiuscole e underscore compresi',
    }, { status: 500 });
  }

  // Le chiavi ci sono ma possono essere quelle sbagliate, e i modi di
  // sbagliarle sono cinque — provati contro web-push 3.6.7, non immaginati:
  // scambiate fra loro, con uno spazio intorno, di lunghezza sbagliata.
  // Tutti finivano in un'eccezione non catturata, cioe' in "Internal Server
  // Error" nudo: la ragione la sapeva solo il registro di Supabase, e nel
  // registro dell'azione pianificata non arrivava niente.
  //
  // La lunghezza in caratteri la diciamo: non e' il segreto (il segreto e' il
  // valore) ed e' quasi sempre la cosa che fa capire lo scambio al primo
  // colpo — 87 e' la pubblica, 43 la privata.
  try {
    webpush.setVapidDetails(contatto, pubblica, privata);
  } catch (err) {
    return Response.json({
      errore: 'le chiavi VAPID ci sono ma web-push le rifiuta',
      dettaglio: (err as Error).message,
      caratteri: { VAPID_PUBLIC_KEY: pubblica.length, VAPID_PRIVATE_KEY: privata.length },
      atteso: { VAPID_PUBLIC_KEY: '87 caratteri, comincia per B', VAPID_PRIVATE_KEY: '43 caratteri' },
      VAPID_SUBJECT: contatto,
    }, { status: 500 });
  }

  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  const apnsChiave = Deno.env.get('APNS_KEY')?.trim();
  const apnsKeyId = Deno.env.get('APNS_KEY_ID')?.trim();
  const apnsTeam = Deno.env.get('APNS_TEAM_ID')?.trim();
  const apns: Apns | null = apnsChiave && apnsKeyId && apnsTeam ? {
    chiave: apnsChiave, keyId: apnsKeyId, teamId: apnsTeam,
    topic: Deno.env.get('APNS_TOPIC')?.trim() || 'site.fantatitano.app',
    host: Deno.env.get('APNS_SANDBOX')?.trim() === '1' ? 'api.sandbox.push.apple.com' : 'api.push.apple.com',
  } : null;
  let iphoneSaltati = 0;

  if (prova) {
    const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: u, error: eu } = await sb.auth.getUser(jwt);
    if (eu || !u?.user) return Response.json({ errore: 'Serve aver fatto l\'accesso.' }, { status: 401, headers: CORS });
    const { data: miei, error: em } = await sb.from('push_subscriptions')
      .select('endpoint, p256dh, auth').eq('user_id', u.user.id).is('failed_at', null);
    if (em) return Response.json({ errore: em.message }, { status: 500, headers: CORS });
    const avviso = {
      titolo: 'Notifiche attive ✓',
      corpo: 'È una prova: quando manca la formazione o segna un tuo titolare, ti avviso così.',
      tag: 'prova', url: './#/',
    };
    let spedite = 0; const morti: string[] = []; const esiti: string[] = [];
    for (const s of miei ?? []) {
      if (s.endpoint.startsWith('apns:')) {
        if (!apns) { iphoneSaltati++; esiti.push('iphone: chiave APNs mancante'); continue; }
        const esito = await spedisciApns(apns, s.endpoint.slice(5), avviso).catch(() => 'riprova');
        esiti.push(`iphone: ${esito}`);
        if (esito === 'ok') spedite++; else if (esito === 'morto') morti.push(s.endpoint);
        continue;
      }
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(avviso));
        spedite++; esiti.push('web: ok');
      } catch (err) {
        const code = (err as { statusCode?: number }).statusCode;
        esiti.push(`web: ${code || 'errore'}`);
        if (code === 404 || code === 410) morti.push(s.endpoint);
      }
    }
    if (morti.length) await sb.from('push_subscriptions').update({ failed_at: new Date().toISOString() }).in('endpoint', morti);
    return Response.json({ dispositivi: (miei ?? []).length, spedite, esiti }, { headers: CORS });
  }

  // GLI ALTRI AVVISI (052, Alex 04/11: far tornare la gente). Con un corpo
  // JSON la funzione non fa il promemoria ma uno di questi:
  //   { tipo: 'gol', tag, giocatore, giornata, minuto }   da scripts/gol-in-diretta.py
  //   { tipo: 'fine-giornata', giornata }                 da scripts/avvisi.mjs
  // Le liste le fa il database, che segna l'avviso mentre lo restituisce:
  // chiamare due volte non spedisce due volte.
  const richiesta = req.method === 'POST'
    ? await req.json().catch(() => null) as Record<string, unknown> | null
    : null;
  if (richiesta && (richiesta.tipo === 'gol' || richiesta.tipo === 'fine-giornata')) {
    const giornata = Number(richiesta.giornata);
    if (!Number.isInteger(giornata) || giornata < 1) return Response.json({ errore: 'giornata mancante' }, { status: 400 });
    type Riga = { endpoint: string; p256dh: string; auth: string; team_name: string; league_name: string;
      capitano?: boolean; nome?: string; club?: string | null; leghe?: number };
    let righe: Riga[] = []; let tag = '';
    if (richiesta.tipo === 'gol') {
      tag = `gol-${String(richiesta.tag || '')}`;
      const giocatore = String(richiesta.giocatore || '');
      if (tag === 'gol-' || !giocatore) return Response.json({ errore: 'tag o giocatore mancanti' }, { status: 400 });
      const { data, error } = await sb.rpc('avvisi_gol', { p_tag: tag, p_giocatore: giocatore, p_giornata: giornata });
      if (error) return Response.json({ errore: error.message }, { status: 500 });
      righe = data ?? [];
    } else {
      tag = `giornata-${giornata}`;
      const { data, error } = await sb.rpc('avvisi_fine_giornata', { p_giornata: giornata });
      if (error) return Response.json({ errore: error.message }, { status: 500 });
      righe = data ?? [];
    }
    const minuto = Number(richiesta.minuto);
    const tipo = richiesta.tipo;
    const testo = (r: Riga) => {
      if (tipo === 'gol') {
        // «Cremonini L.» -> «Cremonini»: l'iniziale in coda in una notifica e' rumore
        const nome = String(r.nome || '').replace(/\s+[A-ZÀ-Ý]\.$/u, '') || 'un tuo giocatore';
        const quando = Number.isFinite(minuto) && minuto > 0 ? `al ${minuto}'` : 'adesso';
        return {
          titolo: `⚽ Gol di ${nome}!`,
          corpo: r.capitano
            ? `Ha segnato ${quando}${r.club ? ` per il ${r.club}` : ''}. È il capitano di ${r.team_name}.`
            : `Ha segnato ${quando}${r.club ? ` per il ${r.club}` : ''}. Ce l'hai in formazione con ${r.team_name}.`,
          tag, url: './#/',
        };
      }
      return {
        titolo: `Giornata ${giornata} finita`,
        corpo: (r.leghe ?? 1) > 1
          ? `Sono pronti i punti di ${r.team_name} e delle tue altre squadre. Guarda dove sei in classifica.`
          : `Sono pronti i punti di ${r.team_name} in ${r.league_name}. Guarda dove sei in classifica.`,
        tag, url: './#/',
      };
    };
    let spedite = 0; const morti: string[] = []; const daRimettere: string[] = [];
    for (const r of righe) {
      const avviso = testo(r);
      if (r.endpoint.startsWith('apns:')) {
        if (!apns) { iphoneSaltati++; daRimettere.push(r.endpoint); continue; }
        const esito = await spedisciApns(apns, r.endpoint.slice(5), avviso).catch(() => 'riprova');
        if (esito === 'ok') spedite++; else if (esito === 'morto') morti.push(r.endpoint); else daRimettere.push(r.endpoint);
        continue;
      }
      try {
        await webpush.sendNotification({ endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } }, JSON.stringify(avviso));
        spedite++;
      } catch (err) {
        const code = (err as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) morti.push(r.endpoint); else daRimettere.push(r.endpoint);
      }
    }
    let rimessi = 0;
    if (daRimettere.length) {
      const { data: n } = await sb.rpc('avvisi_da_rifare', { p_tag: tag, p_endpoints: daRimettere });
      rimessi = Number(n ?? 0);
    }
    if (morti.length) await sb.from('push_subscriptions').update({ failed_at: new Date().toISOString() }).in('endpoint', morti);
    return Response.json({ tipo, tag, spedite, scaduti: morti.length, da_rifare: rimessi,
      ...(iphoneSaltati ? { iphone_senza_chiave_apns: iphoneSaltati } : {}) });
  }

  // REFERTO CORRETTO (futsal-20, Alex 15/12): solo a chi aveva in campo o come
  // sesto uno dei giocatori toccati dalla correzione. La chiama
  // scripts/avvisi-futsal.mjs quando il sito ha il referto corretto:
  //   { tipo: 'futsal-correzione', giornata, giocatori: [id], tag: 'futsal-correzione-…', titolo, corpo }
  if (richiesta && richiesta.tipo === 'futsal-correzione') {
    const giornata = Number(richiesta.giornata);
    const giocatori = Array.isArray(richiesta.giocatori) ? richiesta.giocatori.filter((x: unknown) => typeof x === 'string' && /^f\d+$/.test(x)) : [];
    const tag = String(richiesta.tag || '');
    if (!Number.isInteger(giornata) || giornata < 1 || giornata > 40 || !giocatori.length || !/^futsal-correzione-[a-z0-9-]{1,60}$/.test(tag)) {
      return Response.json({ errore: 'giornata, giocatori o tag mancanti' }, { status: 400 });
    }
    const { data: righe, error } = await sb.rpc('futsal_correzione_da_avvisare', { p_giornata: giornata, p_giocatori: giocatori, p_tag: tag });
    if (error) return Response.json({ errore: error.message }, { status: 500 });
    let spedite = 0; const morti: string[] = []; const daRimettere: string[] = [];
    for (const r of righe ?? []) {
      const avviso = testoCorrezione(r, { ...richiesta, giornata, tag });
      if (r.endpoint.startsWith('apns:')) {
        if (!apns) { iphoneSaltati++; daRimettere.push(r.endpoint); continue; }
        const esito = await spedisciApns(apns, r.endpoint.slice(5), avviso).catch(() => 'riprova');
        if (esito === 'ok') spedite++; else if (esito === 'morto') morti.push(r.endpoint); else daRimettere.push(r.endpoint);
        continue;
      }
      try {
        await webpush.sendNotification({ endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } }, JSON.stringify(avviso));
        spedite++;
      } catch (err) {
        const code = (err as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) morti.push(r.endpoint); else daRimettere.push(r.endpoint);
      }
    }
    let rimessi = 0;
    if (daRimettere.length) {
      const { data: n } = await sb.rpc('avvisi_da_rifare', { p_tag: tag, p_endpoints: daRimettere });
      rimessi = Number(n ?? 0);
    }
    if (morti.length) await sb.from('push_subscriptions').update({ failed_at: new Date().toISOString() }).in('endpoint', morti);
    return Response.json({ tipo: 'futsal-correzione', tag, spedite, scaduti: morti.length, da_rifare: rimessi,
      ...(iphoneSaltati ? { iphone_senza_chiave_apns: iphoneSaltati } : {}) });
  }

  // VOTI DEL FUTSAL ARRIVATI (futsal-18, Alex 15/12). La chiama ogni ora
  // scripts/avvisi-futsal.mjs quando tutti i referti ufficiali della giornata
  // sono online, con i voti calcolati dal motore dell'app:
  //   { tipo: 'futsal-voti', giornata, voti: { giocatori: {id: [voto, nome, gol]}, porta: {club: [voto, nome]} } }
  // Il chi e il «una volta sola» li fa il database, il testo voti-futsal.js.
  // Con parziale: true (futsal-19) sono i primi voti, prima dell'ultimo
  // referto: altro tag nel database, cosi' l'avviso completo parte lo stesso.
  if (richiesta && richiesta.tipo === 'futsal-voti') {
    const giornata = Number(richiesta.giornata);
    if (!Number.isInteger(giornata) || giornata < 1 || giornata > 40) return Response.json({ errore: 'giornata mancante' }, { status: 400 });
    const voti = (richiesta.voti && typeof richiesta.voti === 'object' ? richiesta.voti : {}) as Record<string, unknown>;
    const parziale = richiesta.parziale === true;
    const tag = parziale ? `futsal-voti-${giornata}-parziale` : `futsal-voti-${giornata}`;
    const { data: righe, error } = await sb.rpc(parziale ? 'futsal_voti_parziali_da_avvisare' : 'futsal_voti_da_avvisare', { p_giornata: giornata });
    if (error) return Response.json({ errore: error.message }, { status: 500 });
    let spedite = 0; const morti: string[] = []; const daRimettere: string[] = [];
    for (const r of righe ?? []) {
      const avviso = testoVotiFutsal(r, giornata, voti, parziale);
      if (r.endpoint.startsWith('apns:')) {
        if (!apns) { iphoneSaltati++; daRimettere.push(r.endpoint); continue; }
        const esito = await spedisciApns(apns, r.endpoint.slice(5), avviso).catch(() => 'riprova');
        if (esito === 'ok') spedite++; else if (esito === 'morto') morti.push(r.endpoint); else daRimettere.push(r.endpoint);
        continue;
      }
      try {
        await webpush.sendNotification({ endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } }, JSON.stringify(avviso));
        spedite++;
      } catch (err) {
        const code = (err as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) morti.push(r.endpoint); else daRimettere.push(r.endpoint);
      }
    }
    let rimessi = 0;
    if (daRimettere.length) {
      const { data: n } = await sb.rpc('avvisi_da_rifare', { p_tag: tag, p_endpoints: daRimettere });
      rimessi = Number(n ?? 0);
    }
    if (morti.length) await sb.from('push_subscriptions').update({ failed_at: new Date().toISOString() }).in('endpoint', morti);
    return Response.json({ tipo: 'futsal-voti', tag, spedite, scaduti: morti.length, da_rifare: rimessi,
      ...(iphoneSaltati ? { iphone_senza_chiave_apns: iphoneSaltati } : {}) });
  }

  // LA FORMAZIONE CONSEGNATA (103, Alex 11/12): titolari squalificati,
  // infortunati o indisponibili, e capitano non scelto. La chiama ogni ora
  // scripts/avvisi-rosa.mjs con gli espulsi presi dai referti ufficiali:
  //   { tipo: 'rosa', espulsi: { "13": ["folgore_9", ...] } }
  // Il quando lo decide rosa.js (48-2 ore prima della chiusura, di giorno), il
  // chi e il «una volta sola» il database.
  if (richiesta && richiesta.tipo === 'rosa') {
    const espulsi = (richiesta.espulsi && typeof richiesta.espulsi === 'object' ? richiesta.espulsi : {}) as Record<string, unknown>;
    const { data: locks, error: el } = await sb.from('matchday_locks').select('matchday, lock_at');
    if (el) return Response.json({ errore: el.message }, { status: 500 });
    const adesso = Date.now();
    const giornate = (locks ?? []).map((l) => ({ g: Number(l.matchday), ore: (new Date(l.lock_at).getTime() - adesso) / 3600000 }))
      .filter((l) => inFinestra(l.ore, adesso));
    let spedite = 0; let rimessi = 0; const morti: string[] = [];
    for (const l of giornate) {
      const lista = Array.isArray(espulsi[String(l.g)]) ? (espulsi[String(l.g)] as unknown[]).map(String).filter((x) => /^[a-z0-9_]{1,40}$/.test(x)) : [];
      const { data: righe, error } = await sb.rpc('avvisi_rosa', { p_giornata: l.g, p_espulsi: lista });
      if (error) return Response.json({ errore: error.message }, { status: 500 });
      const daRifare: { member_id: string; endpoint: string; problema: string }[] = [];
      for (const gruppo of raggruppa(righe ?? [])) {
        const avviso = testoRosa(gruppo, l.g, l.ore);
        const r = gruppo[0];
        let esito = 'riprova';
        if (r.endpoint.startsWith('apns:')) {
          if (!apns) iphoneSaltati++;
          else esito = await spedisciApns(apns, r.endpoint.slice(5), avviso).catch(() => 'riprova');
        } else {
          try {
            await webpush.sendNotification({ endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } }, JSON.stringify(avviso));
            esito = 'ok';
          } catch (err) {
            const code = (err as { statusCode?: number }).statusCode;
            esito = code === 404 || code === 410 ? 'morto' : 'riprova';
          }
        }
        if (esito === 'ok') spedite++;
        else if (esito === 'morto') morti.push(r.endpoint);
        else for (const x of gruppo) daRifare.push({ member_id: x.member_id, endpoint: x.endpoint, problema: x.problema });
      }
      if (daRifare.length) {
        const { data: n } = await sb.rpc('avvisi_rosa_da_rifare', { p_giornata: l.g, p_righe: daRifare });
        rimessi += Number(n ?? 0);
      }
    }
    if (morti.length) await sb.from('push_subscriptions').update({ failed_at: new Date().toISOString() }).in('endpoint', morti);
    return Response.json({ tipo: 'rosa', giornate: giornate.map((l) => l.g), spedite, scaduti: morti.length, da_rifare: rimessi,
      ...(iphoneSaltati ? { iphone_senza_chiave_apns: iphoneSaltati } : {}) });
  }

  // Quali giornate hanno il lock nel giorno che viene? Le date stanno su
  // matchday_locks, cioe' la stessa fonte che regola i permessi: se qui si
  // usasse un'altra formula tornerebbe lo scarto di otto giorni.
  // Quanti telefoni sono iscritti, in ogni risposta. Da fuori la tabella non
  // si legge (RLS: ognuno vede solo i suoi) e non c'e' altro modo di sapere
  // se l'iscrizione fatta dall'app e' arrivata al server: "spedite: 0" da
  // solo non distingue "nessun lock in finestra" da "nessuno iscritto".
  const { count: iscritti, error: e0 } = await sb.from('push_subscriptions')
    .select('endpoint', { count: 'exact', head: true }).is('failed_at', null);
  if (e0) return Response.json({ errore: e0.message }, { status: 500 });

  const ora = Date.now();
  const { data: locks, error: e1 } = await sb.from('matchday_locks').select('matchday, lock_at');
  if (e1) return Response.json({ errore: e1.message }, { status: 500 });

  const candidate = (locks ?? []).map((l) => ({
    ...l, ore: (new Date(l.lock_at).getTime() - ora) / 3600000,
  })).filter((l) => l.ore > 0 && l.ore <= ORE_PRIMA);
  // Il FantaFutsal (supabase/migrations/futsal-01, futsal-03): le sue
  // giornate hanno un calendario proprio, dal lunedi' al giovedi'. Se le
  // tabelle non ci sono (database senza le migrazioni futsal) si salta.
  const { data: locksFutsal } = await sb.from('futsal_lock').select('giornata, lock_at');
  const candidateFutsal = (locksFutsal ?? []).map((l) => ({
    ...l, ore: (new Date(l.lock_at).getTime() - ora) / 3600000,
  })).filter((l) => l.ore > 0 && l.ore <= ORE_PRIMA);

  let spedite = 0; const morti: string[] = []; let rimessi = 0;
  let speditefutsal = 0; let mercatoAperto = 0;
  /** Un avviso a un telefono: 'ok', 'morto' o 'riprova'. */
  const spedisci = async (g: { endpoint: string; p256dh: string; auth: string }, avviso: { titolo: string; corpo: string; tag: string; url: string }) => {
    if (g.endpoint.startsWith('apns:')) {
      if (!apns) { iphoneSaltati++; return 'riprova'; }
      return await spedisciApns(apns, g.endpoint.slice(5), avviso).catch(() => 'riprova');
    }
    try {
      await webpush.sendNotification({ endpoint: g.endpoint, keys: { p256dh: g.p256dh, auth: g.auth } }, JSON.stringify(avviso));
      return 'ok';
    } catch (err) {
      const code = (err as { statusCode?: number }).statusCode;
      return code === 404 || code === 410 ? 'morto' : 'riprova';
    }
  };
  // «Mercato aperto»: la prossima giornata futsal ancora da chiudere, appena ha
  // le quotazioni (arrivano coi referti di quella prima). futsal_mercato_da_avvisare
  // (futsal-11) controlla quotazioni e chiusura e segna chi ha gia' avuto l'avviso.
  const prossimaFutsal = (locksFutsal ?? []).filter((l) => new Date(l.lock_at).getTime() > ora)
    .sort((a, b) => new Date(a.lock_at).getTime() - new Date(b.lock_at).getTime())[0];
  if (prossimaFutsal) {
    const { data: gente } = await sb.rpc('futsal_mercato_da_avvisare', { p_giornata: prossimaFutsal.giornata });
    const quando = new Date(prossimaFutsal.lock_at).toLocaleString('it-IT', { timeZone: 'Europe/Rome', weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
    for (const g of gente ?? []) {
      const esito = await spedisci(g, {
        titolo: `Futsal: mercato aperto per la ${prossimaFutsal.giornata}ª`,
        corpo: `${g.squadra}: sono arrivati i referti, i prezzi sono nuovi. Si chiude ${quando}.`,
        tag: `futsal-mercato-${prossimaFutsal.giornata}`,
        url: './#/futsal/squadra',
      });
      if (esito === 'ok') { spedite++; mercatoAperto++; } else if (esito === 'morto') morti.push(g.endpoint);
    }
  }
  // I PALLEGGI CON TITO (113, Alex 17/12): l'apertura e le ultime ore, a tutti
  // i telefoni iscritti. Il quando lo dice natale.js, il «una volta sola» il
  // database (avvisi_palleggi segna mentre restituisce).
  let palleggi = 0;
  const pall = avvisoPalleggi(ora);
  if (pall) {
    const { data: gente } = await sb.rpc('avvisi_palleggi', { p_tag: pall.tag });
    const daRifare: string[] = [];
    for (const g of gente ?? []) {
      const esito = await spedisci(g, testoPalleggi(pall.tag, g));
      if (esito === 'ok') { spedite++; palleggi++; } else if (esito === 'morto') morti.push(g.endpoint); else daRifare.push(g.endpoint);
    }
    if (daRifare.length) {
      const { data: n } = await sb.rpc('avvisi_da_rifare', { p_tag: pall.tag, p_endpoints: daRifare });
      rimessi += Number(n ?? 0);
    }
  }
  if (!candidate.length && !candidateFutsal.length) {
    if (morti.length) await sb.from('push_subscriptions').update({ failed_at: new Date().toISOString() }).in('endpoint', morti);
    return Response.json({ spedite, iscritti, mercatoAperto, ...(pall ? { palleggi } : {}), motivo: 'nessun lock nella finestra' });
  }

  for (const l of candidateFutsal) {
    const { data: gente, error } = await sb.rpc('futsal_da_avvisare', { p_giornata: l.giornata });
    if (error) break;
    const quanto = l.ore >= 1.5 ? `fra ${Math.round(l.ore)} ore` : "fra meno di un'ora";
    const daRimettere: string[] = [];
    for (const g of gente ?? []) {
      const esito = await spedisci(g, {
        titolo: `Futsal, ${l.giornata}ª giornata: manca la formazione`,
        corpo: `${g.squadra}: si chiude ${quanto}. Senza formazione la giornata vale 0 punti.`,
        tag: `futsal-${l.giornata}`,
        url: './#/futsal/formazione',
      });
      if (esito === 'ok') { spedite++; speditefutsal++; } else if (esito === 'morto') morti.push(g.endpoint); else daRimettere.push(g.endpoint);
    }
    if (daRimettere.length) {
      const { data: n } = await sb.rpc('futsal_promemoria_da_rifare', { p_giornata: l.giornata, p_endpoints: daRimettere });
      rimessi += Number(n ?? 0);
    }
  }
  for (const l of candidate) {
    const { data: gente, error: e2 } = await sb.rpc('da_avvisare', { p_matchday: l.matchday });
    if (e2) return Response.json({ errore: e2.message }, { status: 500 });

    // Quanto manca davvero, non le 24 ore fisse di prima: adesso l'avviso puo'
    // partire a qualunque ora del giorno prima, e dirgli "fra 24 ore" quando ne
    // mancano tre sarebbe una bugia che costa una formazione.
    const quanto = l.ore >= 1.5 ? `fra ${Math.round(l.ore)} ore` : "fra meno di un'ora";
    const daRimettere: string[] = [];
    for (const g of gente ?? []) {
      const avviso = {
        titolo: `Giornata ${l.matchday}: manca la formazione`,
        corpo: `${g.team_name} in ${g.league_name}. Si chiude ${quanto}: senza consegna la partita è persa 0-3 a tavolino.`,
        tag: `formazione-${l.matchday}`,
        url: './#/rosa/formazione',
      };
      if (g.endpoint.startsWith('apns:')) {
        if (!apns) { iphoneSaltati++; daRimettere.push(g.endpoint); continue; }
        const esito = await spedisciApns(apns, g.endpoint.slice(5), avviso).catch(() => 'riprova');
        if (esito === 'ok') spedite++;
        else if (esito === 'morto') morti.push(g.endpoint);
        else daRimettere.push(g.endpoint);
        continue;
      }
      const carico = JSON.stringify(avviso);
      try {
        await webpush.sendNotification(
          { endpoint: g.endpoint, keys: { p256dh: g.p256dh, auth: g.auth } },
          carico,
        );
        spedite++;
      } catch (err) {
        // 404 e 410 vogliono dire che quel dispositivo non esiste piu': si
        // segna e non lo si ritenta all'infinito.
        const code = (err as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) morti.push(g.endpoint);
        // Guasto passeggero: il segno messo da da_avvisare va tolto, se no
        // questa persona resta fuori per sempre da questa giornata.
        else daRimettere.push(g.endpoint);
      }
    }
    if (daRimettere.length) {
      const { data: n } = await sb.rpc('promemoria_da_rifare', { p_matchday: l.matchday, p_endpoints: daRimettere });
      rimessi += Number(n ?? 0);
    }
  }
  if (morti.length) await sb.from('push_subscriptions').update({ failed_at: new Date().toISOString() }).in('endpoint', morti);

  return Response.json({
    giornate: candidate.map((c) => c.matchday), spedite, iscritti, mercatoAperto, scaduti: morti.length, da_rifare: rimessi,
    ...(pall ? { palleggi } : {}),
    ...(candidateFutsal.length ? { futsal: { giornate: candidateFutsal.map((c) => c.giornata), spedite: speditefutsal } } : {}),
    ...(iphoneSaltati ? { iphone_senza_chiave_apns: iphoneSaltati } : {}),
  });
};

/**
 * La rete sotto tutto: qualunque cosa scoppi, esce un messaggio leggibile.
 *
 * Senza questa, un'eccezione qualsiasi diventa "Internal Server Error" e
 * basta: cinque righe piu' su setVapidDetails ne lanciava una, e nel registro
 * dell'azione pianificata arrivava quella frase nuda. Il motivo vero restava
 * nei log di Supabase, che sono un altro pannello, un altro giro e un'altra
 * mezz'ora. E' successo il 17 settembre due volte di fila.
 *
 * Fuori va il messaggio dell'eccezione, non la pila delle chiamate: la pila
 * dice i percorsi dei file del runtime e non serve a chi legge il registro.
 */
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  try {
    return await gestisci(req);
  } catch (err) {
    const messaggio = err instanceof Error ? err.message : String(err);
    console.error('promemoria: eccezione non prevista', err);
    return Response.json({ errore: 'eccezione non prevista', dettaglio: messaggio }, { status: 500 });
  }
});
