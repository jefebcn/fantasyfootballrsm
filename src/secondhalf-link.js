/**
 * fantatitano.site/secondhalf — il link per le storie che porta DENTRO L'APP,
 * al modulo d'iscrizione della lega Second Half (Alex, 27/12: «il link non
 * deve portare al browser ma nell'app»).
 *
 * Instagram apre i link nel suo browser interno, che non passa la mano
 * all'app da solo. Da li' si esce cosi':
 *   Android   intent:// col nome del pacchetto: parte da solo, e resta il
 *             tasto se il browser lo blocca. Senza l'app torna qui con ?p=2.
 *   iPhone    un link universale apre l'app solo se lo TOCCHI e se la pagina
 *             sta su un altro indirizzo: per questo si passa dal PONTE (www;
 *             se www rimanda ancora al sito si torna con ?p=1 e si usa RISERVA).
 *             Se anche cosi' Instagram lo trattiene, si torna qui con ?p=2 e
 *             il tasto apre Safari, dove il tocco dopo porta nell'app.
 * Dentro l'app, o su un computer, si va dritti all'iscrizione.
 */
import { sistema, APP_STORE, PACCHETTO, PLAY } from './collegamento.js';

export const CODICE = '38A87B';
export const PONTE = 'www.fantatitano.site';
export const RISERVA = 'fantatitano-app.vercel.app';
const SITO = 'https://fantatitano.site';
export const ISCRIZIONE = `/?invito=${CODICE}`;
const RITORNO = `${SITO}/secondhalf?p=2`;
export const INTENT = `intent://fantatitano.site${ISCRIZIONE}#Intent;scheme=https;package=${PACCHETTO};S.browser_fallback_url=${encodeURIComponent(RITORNO)};end`;

/** Safari vero, non il browser dentro Instagram o un'altra app. */
const safariVero = (ua) => /Version\/[\d.]+.*Safari\//.test(ua) && !/Instagram|FBAN|FBAV|Line\//i.test(ua);

/**
 * Cosa fare: { tipo, url, store }.
 * 'vai' = si parte subito · 'intent' = si parte subito e resta il tasto ·
 * 'tasto' = tasto che apre l'app · 'safari' = tasto che apre Safari ·
 * 'store' = l'app non risponde: scaricala.
 */
export function mossa({ ua = '', host = '', search = '', referrer = '', capacitor = false, twa = false, tocchi = 0 } = {}) {
  if (capacitor || twa || String(referrer).startsWith(`android-app://${PACCHETTO}`)) return { tipo: 'vai', url: ISCRIZIONE };
  const s = sistema(ua, tocchi);
  const p = new URLSearchParams(search).get('p'); const tornato = p === '2';
  if (s === 'android') return tornato ? { tipo: 'store', url: PLAY, store: PLAY } : { tipo: 'intent', url: INTENT, store: PLAY };
  if (s === 'ios') {
    if (host === PONTE || host === RISERVA) return { tipo: 'tasto', url: RITORNO, store: APP_STORE };
    if (!tornato) return { tipo: 'vai', url: p === '1' ? `https://${RISERVA}/secondhalf` : `https://${PONTE}/secondhalf?p=1` };
    return safariVero(ua) ? { tipo: 'store', url: APP_STORE, store: APP_STORE }
      : { tipo: 'safari', url: 'x-safari-https://fantatitano.site/secondhalf', store: APP_STORE };
  }
  return { tipo: 'vai', url: `${SITO}${ISCRIZIONE}` };
}

const TESTI = {
  intent: ['Apri nell\'app', 'Se l\'app non si è aperta da sola, tocca il tasto.'],
  tasto: ['Apri nell\'app', 'Un tocco e sei sul modulo d\'iscrizione.'],
  safari: ['Apri con Safari', 'Instagram trattiene il link. Passa da Safari, poi tocca «Apri nell\'app».'],
  store: ['Scarica l\'app', 'L\'app non risulta installata. Scaricala gratis, poi tocca di nuovo il link della storia.'],
};

export function avvia(w) {
  let twa = false;
  try { twa = w.sessionStorage.getItem('ft.twa') === '1'; } catch { /* niente memoria */ }
  const m = mossa({
    ua: w.navigator.userAgent, host: w.location.host, search: w.location.search, referrer: w.document.referrer,
    capacitor: !!w.Capacitor?.isNativePlatform?.(), twa, tocchi: w.navigator.maxTouchPoints || 0,
  });
  if (m.tipo === 'vai') { w.location.replace(m.url); return m; }
  const el = (id) => w.document.getElementById(id);
  el('apri').href = m.url;
  [el('apri').textContent, el('nota').textContent] = TESTI[m.tipo];
  el('store').href = m.store;
  el('store').hidden = m.tipo === 'store';
  w.document.body.classList.add('pronta');
  // a pagina finita: se il browser blocca il salto, il tasto e' gia' li'
  if (m.tipo === 'intent') {
    const salta = () => w.setTimeout(() => { w.location.href = m.url; }, 60);
    if (w.document.readyState === 'complete') salta(); else w.addEventListener('load', salta, { once: true });
  }
  return m;
}

if (typeof document !== 'undefined' && document.body?.dataset.pagina === 'secondhalf') avvia(window);
