/**
 * L'AVVISO «SCARICA L'APP» DOPO L'ISCRIZIONE (Alex, 15/12: «fai l'avviso
 * dopo l'iscrizione con i pulsanti degli store e anche link»).
 *
 * Il 14/12 si sono iscritte 8 persone, tutte dal browser del telefono e
 * nessuna ha poi aperto l'app: il sito lascia fare tutto, e nessun passo
 * rimandava agli store. Adesso chi ha appena creato l'account dal browser di
 * un iPhone o di un Android vede, una volta sola, un foglio con:
 *   - il tasto del suo store (App Store o Google Play) e, sotto, l'altro;
 *   - il link fantatitano.site/app da copiare (apre lo store giusto da solo);
 *   - «Continua dal sito»: si gioca lo stesso, non e' un muro.
 *
 * Non compare: dentro le app (Capacitor o TWA), sul sito salvato nella Home,
 * sul computer, a Malta e a Gibilterra (l'app degli store e' la nostra), a
 * chi e' iscritto da piu' di 7 giorni, a chi l'ha gia' visto su questo telefono.
 */
import { APP_STORE, sistema } from './collegamento.js';
import { linkPlay, ICONA_PLAY } from './play.js';

export const LINK_APP = 'https://fantatitano.site/app';
const GIORNI = 7;
const chiave = (id) => `ft.scaricaApp.${id}`;

/**
 * A chi mostrarlo: 'ios', 'android' oppure null. Tutto passato da fuori,
 * cosi' si prova senza browser.
 */
export function daMostrare({ utente, ua = '', tocchi = 0, host = '', dentroApp = false, visto = false, ora = Date.now() } = {}) {
  if (!utente?.id || dentroApp || visto) return null;
  if (!/^(www\.)?fantatitano\.site$|^localhost$|^127\.0\.0\.1$/.test(host)) return null;
  const s = sistema(ua, tocchi);
  if (!s) return null;
  // Supabase da' sempre created_at: senza data (utente di prova, accesso
  // d'altro tipo) non si sa se e' nuovo, e il foglio non si apre
  const nato = Date.parse(utente.created_at || utente.createdAt || '');
  if (!Number.isFinite(nato) || ora - nato > GIORNI * 86400000) return null;
  return s;
}

const MELA = '<svg class="ic sm" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.37 12.6c-.02-2.16 1.77-3.2 1.85-3.25-1.01-1.47-2.58-1.67-3.13-1.7-1.33-.13-2.6.79-3.28.79-.68 0-1.72-.77-2.83-.75-1.45.02-2.8.85-3.55 2.15-1.52 2.63-.39 6.52 1.09 8.66.72 1.04 1.58 2.21 2.71 2.17 1.09-.04 1.5-.7 2.82-.7 1.31 0 1.69.7 2.84.68 1.17-.02 1.91-1.06 2.62-2.11.83-1.21 1.17-2.38 1.19-2.44-.03-.01-2.28-.87-2.33-3.5zM14.23 6.25c.6-.73 1-1.73.89-2.75-.86.04-1.91.58-2.53 1.3-.55.64-1.04 1.67-.91 2.66.96.07 1.95-.49 2.55-1.21z"/></svg>';

/** Il contenuto del foglio: prima lo store del telefono, poi l'altro. */
export function foglio(s, t) {
  const ios = `<a class="store-btn${s === 'ios' ? ' primo' : ''}" href="${APP_STORE}" target="_blank" rel="noopener" data-store="ios">${MELA}${t('Scarica dall\'App Store')}</a>`;
  const play = `<a class="store-btn${s === 'android' ? ' primo' : ''}" href="${linkPlay('sito', 'dopo-iscrizione')}" target="_blank" rel="noopener" data-store="android">${ICONA_PLAY}${t('Scarica da Google Play')}</a>`;
  return `<div class="scarica-app">
    <h3>${t('Gioca dall\'app di Fantatitano')}</h3>
    <p class="sheet-sub">${t('È gratis: si apre a tutto schermo e ti arrivano le notifiche quando segnano i tuoi giocatori. Entri con la stessa e-mail e la stessa password.')}</p>
    <div class="store-btns">${s === 'android' ? play + ios : ios + play}</div>
    <div class="scarica-link"><span>${t('Oppure dal link')}</span><b>fantatitano.site/app</b><button type="button" class="a-btn sec" data-copia-link>${t('Copia il link')}</button></div>
    <button type="button" class="sottile centro" data-continua>${t('Continua dal sito')}</button>
  </div>`;
}

/** iPhone o iPad nel browser, sul sito di San Marino: c'e' l'app dell'App Store. */
export const iphoneNelBrowser = (w = typeof window !== 'undefined' ? window : null, dentroApp = false) => !dentroApp
  && /^(www\.)?fantatitano\.site$|^localhost$|^127\.0\.0\.1$/.test(w?.location?.hostname || '')
  && sistema(w?.navigator?.userAgent || '', w?.navigator?.maxTouchPoints || 0) === 'ios';

let fatto = false;
/**
 * Lo apre se serve. `sheet` e `toast` sono quelli di app.js; `t` la traduzione.
 * Una volta per persona e per telefono: si segna appena si mostra.
 */
export function forse({ utente, sheet, toast, t, w = typeof window !== 'undefined' ? window : null, dentroApp = false }) {
  if (fatto || !w) return false;
  let visto = false;
  try { visto = w.localStorage.getItem(chiave(utente?.id)) === '1'; } catch { /* senza memoria: una volta per apertura */ }
  const s = daMostrare({ utente, ua: w.navigator?.userAgent, tocchi: w.navigator?.maxTouchPoints, host: w.location?.hostname, dentroApp, visto });
  if (!s) return false;
  fatto = true;
  try { w.localStorage.setItem(chiave(utente.id), '1'); } catch { /* resta «fatto» per questa apertura */ }
  sheet(foglio(s, t));
  const el = w.document.querySelector('#sheet .scarica-app');
  el?.querySelector('[data-continua]')?.addEventListener('click', () => sheet(null));
  el?.querySelector('[data-copia-link]')?.addEventListener('click', async () => {
    try { await w.navigator.clipboard.writeText(LINK_APP); toast(t('Link copiato')); } catch { toast(LINK_APP); }
  });
  return true;
}
