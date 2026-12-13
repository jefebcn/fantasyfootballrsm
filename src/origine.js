/**
 * Da dove si usa il gioco (077, Alex 30/11: «sapere chi scarica l'app
 * dall'App Store invece che arrivare dal sito»).
 *
 * L'app iPhone apre fantatitano.site dentro Capacitor: il sito lo riconosce
 * da window.Capacitor, come per le notifiche e l'accesso con Apple. L'app
 * Android del Play Store (09/12) e' una TWA: apre il sito a tutto schermo e
 * lo si riconosce dal referrer android-app://, ricordato per tutta la visita
 * (dopo il primo cambio di pagina il referrer non c'e' piu').
 * Niente aggiornamento sugli store.
 *
 *   app-ios      app iPhone dell'App Store
 *   app-android  app Android del Play Store
 *   sito-home    il sito salvato sulla schermata Home
 *   sito         il sito nel browser
 */
export const PACCHETTO_ANDROID = 'app.fantatitano.site';

/** Siamo dentro l'app Android del Play Store (TWA)? */
export function appAndroid(w = typeof window !== 'undefined' ? window : null) {
  try {
    if (String(w?.document?.referrer || '').startsWith(`android-app://${PACCHETTO_ANDROID}`)) {
      try { w.sessionStorage?.setItem('ft.twa', '1'); } catch { /* vale per questa pagina */ }
      return true;
    }
    return w?.sessionStorage?.getItem('ft.twa') === '1';
  } catch { return false; }
}

export function origine(w = typeof window !== 'undefined' ? window : null) {
  try {
    const c = w?.Capacitor;
    if (c?.isNativePlatform?.()) return c.getPlatform?.() === 'android' ? 'app-android' : 'app-ios';
    if (appAndroid(w)) return 'app-android';
    if (w?.navigator?.standalone === true) return 'sito-home';
    if (typeof w?.matchMedia === 'function' && w.matchMedia('(display-mode: standalone)').matches) return 'sito-home';
  } catch { /* nel dubbio e' il sito */ }
  return 'sito';
}

export const ORIGINI = {
  'app-ios': 'App Store (iPhone)',
  'app-android': 'App Android',
  'sito-home': 'Sito sulla Home',
  sito: 'Sito nel browser',
  '?': 'Non si sa',
};
