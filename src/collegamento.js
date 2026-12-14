/**
 * fantatitano.site/app?to=<schermata> — il collegamento intelligente
 * (Alex, 11/12: «la prima cosa che vede chi arriva da Instagram»).
 *
 *   dentro l'app (iPhone o Android)   apre la schermata chiesta da «to»
 *   iPhone e iPad, senza l'app        App Store (che mostra «Apri» se c'e')
 *   Android, senza l'app              Google Play; da Chrome prima prova ad
 *                                     aprire l'app (intent://), Play se manca
 *   computer, o telefono non chiaro   la pagina app.html con le tre scelte
 *
 * Con l'app installata il collegamento di solito non arriva nemmeno qui:
 * iPhone apre l'app da solo (link universali, .well-known/apple-app-site-
 * association: /app non e' escluso) e Android la TWA (assetlinks). L'app
 * iPhone poi passa da src/notifiche.js (appUrlOpen), che traduce /app?to=x in
 * #/x; l'app Android carica questa pagina e la riconosce dal referrer.
 *
 * «to» accetta solo un percorso dell'app (lettere, cifre, - _ /): niente
 * indirizzi esterni, cosi' il collegamento non porta fuori da fantatitano.site.
 */
export const APP_STORE = 'https://apps.apple.com/it/app/fantatitano/id6834601552';
export const PACCHETTO = 'app.fantatitano.site';
export const PLAY = `https://play.google.com/store/apps/details?id=${PACCHETTO}&referrer=utm_source%3Dlink-app%26utm_medium%3Dsocial`;

/** Il percorso dell'app chiesto da «to», ripulito; '' se manca o non vale. */
export function percorso(to) {
  const p = String(to ?? '').trim().replace(/^[#/]+/, '').replace(/\/+$/, '');
  return /^[a-z0-9][a-z0-9_\-/]{0,80}$/i.test(p) && !p.includes('//') ? p : '';
}

/** L'indirizzo della schermata dentro il gioco (il router dell'app va a hash). */
export const schermata = (to) => { const p = percorso(to); return p ? `/#/${p}` : '/'; };

/** Il sistema del telefono dal browser: 'ios', 'android' o '' (computer o non chiaro). */
export function sistema(ua = '', tocchi = 0) {
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  if (/Macintosh/i.test(ua) && tocchi > 1) return 'ios';   // iPad che si presenta da Mac
  if (/Android/i.test(ua)) return 'android';
  return '';
}

/** Chrome vero su Android (non il browser dentro Instagram, Facebook o un'altra app). */
const chromeVero = (ua) => /Chrome\/\d/.test(ua) && !/; wv\)|FBAN|FBAV|Instagram|Line\/|SamsungBrowser/i.test(ua);

/**
 * Dove mandare chi apre /app. Restituisce { tipo, url }:
 * tipo 'app' (gia' nell'app), 'ios', 'android', 'scelta' (resta la pagina).
 */
export function destinazione({ to = '', ua = '', referrer = '', capacitor = false, tocchi = 0, twa = false } = {}) {
  const dentro = schermata(to);
  if (capacitor || twa || String(referrer).startsWith(`android-app://${PACCHETTO}`)) return { tipo: 'app', url: dentro };
  const s = sistema(ua, tocchi);
  if (s === 'ios') return { tipo: 'ios', url: APP_STORE };
  if (s === 'android') {
    if (!chromeVero(ua)) return { tipo: 'android', url: PLAY };
    // intent:// con il pacchetto: apre l'app se c'e', se no Chrome va al fallback
    const qui = `fantatitano.site/app${percorso(to) ? `?to=${encodeURIComponent(percorso(to))}` : ''}`;
    return { tipo: 'android', url: `intent://${qui}#Intent;scheme=https;package=${PACCHETTO};S.browser_fallback_url=${encodeURIComponent(PLAY)};end` };
  }
  return { tipo: 'scelta', url: dentro };
}

/** Sulla pagina app.html: decide, sistema i tre tasti e, se serve, parte. */
/**
 * L'avviso sulla formazione (103) apre la lega giusta: #/rosa/formazione?lega=<id>.
 * Finche' le leghe non sono caricate il parametro resta e si riprova al giro
 * dopo; poi si toglie dall'indirizzo, e si cambia lega solo se e' una delle sue.
 */
export function legaDallIndirizzo(hash, leghe, attuale) {
  const m = /[?&]lega=([0-9a-f-]{36})/i.exec(hash || '');
  if (!m || !leghe?.length) return null;
  const pulito = hash.replace(/[?&]lega=[0-9a-f-]{36}/i, '');
  return { pulito, lega: leghe.some((l) => l.id === m[1]) && m[1] !== attuale ? m[1] : null };
}
export function avvia(w = typeof window !== 'undefined' ? window : null) {
  if (!w?.document) return null;
  let to = '';
  try { to = new URLSearchParams(w.location.search).get('to') || ''; } catch { /* resta la Home */ }
  let twa = false;
  try { twa = w.sessionStorage?.getItem('ft.twa') === '1'; } catch { /* niente memoria */ }
  const d = destinazione({
    to, ua: w.navigator?.userAgent || '', referrer: w.document.referrer || '',
    capacitor: !!w.Capacitor?.isNativePlatform?.(), tocchi: w.navigator?.maxTouchPoints || 0, twa,
  });
  // l'app Android si riconosce dal referrer solo alla prima pagina: lo si ricorda (come src/origine.js)
  if (String(w.document.referrer || '').startsWith(`android-app://${PACCHETTO}`)) { try { w.sessionStorage?.setItem('ft.twa', '1'); } catch { /* pazienza */ } }
  const gioca = w.document.getElementById('gioca');
  if (gioca) gioca.href = schermata(to);
  if (d.tipo !== 'scelta') w.location.replace(d.url);
  return d;
}

if (typeof document !== 'undefined' && document.body?.dataset.pagina === 'app') avvia();
