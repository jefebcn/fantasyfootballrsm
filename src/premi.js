/**
 * Cosa si vince (Alex, 29/11: «premi per la vittoria del campionato e delle
 * leghe»). Due livelli:
 *
 *  - IN APP, subito: niente soldi e niente oggetti, solo cose da mostrare,
 *    come i premi dei Reclutatori (src/reclutatori.js). Non spostano un punto.
 *  - PREMI VERI offerti dai partner (SanderBV, FreshDrops: docs/CRESCITA.md,
 *    tabella in legale/premi-regolamento-bozza.md): spenti finche' il legale
 *    non conferma le regole sui concorsi a premio in Italia e a San Marino.
 *    Si accendono mettendo PREMI_VERI_ATTIVI a true, e non prima.
 *
 * L'assegnazione a fine stagione (TITO d'oro e cornice ai vincitori anche
 * senza amici portati) va ancora fatta lato database: docs/PIANO-LAVORI.md.
 */
export const PREMI_VERI_ATTIVI = false;

export const PREMI_APP = {
  // il campionato di Fantatitano e' la lega pubblica, aperta a tutti
  campione: {
    titolo: 'Campione Fantatitano',
    chi: 'il primo della lega pubblica a fine campionato',
    cosa: ['il nome nell\'albo d\'oro di Fantatitano', 'TITO d\'oro come personaggio', 'la cornice d\'oro allo stemma'],
  },
  lega: {
    titolo: 'Chi vince la lega',
    chi: 'il primo della classifica della lega a fine campionato',
    cosa: ['la coppa nell\'albo d\'oro della lega', 'TITO d\'oro come personaggio', 'la cornice d\'oro allo stemma'],
  },
};

/** Il premio in app che vale per questa lega: campione nella pubblica, vincitore nelle altre. */
export const premioApp = (pubblica) => (pubblica ? PREMI_APP.campione : PREMI_APP.lega);
