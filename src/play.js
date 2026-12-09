import { installata, nativa } from './notifiche.js';

/**
 * L'APP ANDROID SU GOOGLE PLAY (Alex, 09/12: «Su Android mostrare un banner
 * con il link»). Il pacchetto e' la TWA app.fantatitano.site (PLAY.md): apre
 * questo stesso sito a tutto schermo, quindi dentro l'app il tasto non serve.
 *
 * Il «referrer» porta la fonte del download in Play Console › Statistiche ›
 * Acquisizione: «sito» per il banner della Home e la presentazione,
 * «instagram» per link.html (il link in bio).
 */
export const PLAY_PACCHETTO = 'app.fantatitano.site';
export const PLAY_STORE = `https://play.google.com/store/apps/details?id=${PLAY_PACCHETTO}`;
export const linkPlay = (fonte, mezzo) =>
  `${PLAY_STORE}&referrer=${encodeURIComponent(`utm_source=${fonte}&utm_medium=${mezzo}`)}`;

// La TWA apre la prima pagina con referrer android-app://<pacchetto>; i giri
// dopo (hash, ricarica) non lo hanno piu', quindi lo ricordiamo per la sessione.
let dentroApp = false;
try {
  dentroApp = document.referrer.startsWith(`android-app://${PLAY_PACCHETTO}`) || sessionStorage.getItem('ft.twa') === '1';
  if (dentroApp) sessionStorage.setItem('ft.twa', '1');
} catch { /* niente memoria: resta l'altro controllo, installata() */ }

// Solo il sito di San Marino: Malta e Gibilterra sono costruiti da questo
// codice ma l'app di Play e' la nostra (malta/gibraltar.fantatitano.site).
const SITO_SM = () => /^(www\.)?fantatitano\.site$|^localhost$|^127\.0\.0\.1$/.test(location.hostname);

/** Android nel browser (Chrome, Instagram, WhatsApp…), non dentro l'app. */
export const androidNelBrowser = () => SITO_SM()
  && /android/i.test(navigator.userAgent || '')
  && !dentroApp && !nativa() && !installata();

export const ICONA_PLAY = '<svg class="ic sm" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4.6 2.3c-.3.2-.4.6-.4 1v17.4c0 .4.1.8.4 1l9.6-9.7zm10.7 8.6 2.7-2.7-11.8-6.8c-.3-.2-.6-.2-.9-.2zm0 2.2-10 9.7c.3 0 .6 0 .9-.2l11.8-6.8zm4.3-4.1-2.9-1.7-3 3 3 3 2.9-1.7c.9-.5.9-1.9 0-2.6z"/></svg>';
