/**
 * LE ICONE DEL LANCIO DEL FUTSAL (Alex, 21/11): dal 1° al 14 dicembre la
 * corona e' meta' viola (Fantatitano) e meta' nera (Futsal), su fondo arancio
 * del futsal; il 15 torna da sola la corona di sempre.
 *
 * Cambia solo cio' che si cambia senza un aggiornamento: l'icona della scheda
 * del browser, quella che iPhone usa quando si aggiunge il sito alla
 * schermata Home e, dentro l'app, la corona (classe lancio-futsal su <html>,
 * vedi styles/app.css): meta' del colore di sempre e meta' arancio del
 * futsal. L'icona dell'app sugli store resta la stessa (Alex, 21/11:
 * «lasciamo stare, modifichiamola solamente all'interno»).
 * La corona e' quella originale, non ridisegnata: solo i colori cambiano.
 */
// Alex, 26/11: il futsal apre a tutti il 1° dicembre alle 8 e la corona
// cambia nello stesso momento (prima era la mezzanotte). La stessa data
// accende la sezione in src/views/futsal.js (futsalPerTutti).
export const LANCIO = {
  da: Date.parse('2026-12-01T08:00:00+01:00'),
  // Alex, 11/12: chiuso prima. La corona meta' bianca e meta' arancio, dove la
  // maschera non si applica, diventava un rettangolo bianco e rosso (splash,
  // presentazione, accesso): da qui in poi il logo e' quello di sempre ovunque.
  a: Date.parse('2026-12-12T00:00:00+01:00'),   // escluso
};

export const inLancio = (ora = Date.now()) => ora >= LANCIO.da && ora < LANCIO.a;
/** Dal lancio in poi la sezione Futsal la vedono tutti (anche dopo il 15). */
export const futsalPerTutti = (ora = Date.now()) => ora >= LANCIO.da;

export function iconeLancio(ora = Date.now(), doc = globalThis.document) {
  if (!doc || !inLancio(ora)) return false;
  doc.documentElement?.classList.add('lancio-futsal');
  const metti = (sel, file) => { const l = doc.querySelector(sel); if (l) l.href = `icons/lancio-futsal/${file}`; };
  metti('link[rel="icon"]', 'icon-192.png');
  metti('link[rel="apple-touch-icon"]', 'apple-touch-icon.png');
  return true;
}
