/**
 * Da dove si usa il gioco (077, Alex 30/11: «sapere chi scarica l'app
 * dall'App Store invece che arrivare dal sito»).
 *
 * Le app degli store aprono fantatitano.site dentro Capacitor: il sito lo
 * riconosce da window.Capacitor, come per le notifiche e l'accesso con Apple.
 * Niente aggiornamento sugli store.
 *
 *   app-ios      app iPhone dell'App Store
 *   app-android  app Android del Play Store
 *   sito-home    il sito salvato sulla schermata Home
 *   sito         il sito nel browser
 */
export function origine(w = typeof window !== 'undefined' ? window : null) {
  try {
    const c = w?.Capacitor;
    if (c?.isNativePlatform?.()) return c.getPlatform?.() === 'android' ? 'app-android' : 'app-ios';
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
