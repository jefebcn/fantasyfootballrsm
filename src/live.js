/**
 * LE PARTITE IN DIRETTA (083, Alex 01/12: «risultati live solo per le
 * partite del campionato», con i fantapunti).
 *
 * Il turno dei gol legge la pagina FSGC ogni 15 secondi e scrive in
 * partite_live punteggio, titolari, eventi e cambi di ogni partita del
 * campionato in corso. Qui quelle righe diventano presenze ed eventi nello
 * stesso formato del referto ufficiale, cosi' i voti si fanno con lo stesso
 * motore: sono i fantapunti «se finisse adesso».
 *
 * Solo da vedere. Niente di qui finisce nel database della lega: appena una
 * partita ha il referto in lega, la diretta non si guarda piu'.
 */
import { presenzeDalReferto } from './data.js';

/** Dopo quanto una riga non vale piu': un giorno e mezzo dall'ultimo aggiornamento. */
export const VALIDA_MS = 36 * 3600 * 1000;

export const chiaveLive = (giornata, casa, ospite) => `${giornata}:${casa}:${ospite}`;

const gol = (n) => (Number.isInteger(n) && n >= 0 && n < 100 ? n : null);

/**
 * Le righe di partite_live in una mappa «giornata:casa:ospite» → diretta.
 * Scarta quelle vecchie o rotte: una riga senza punteggio non dice niente.
 */
export function mappaLive(righe, ora = Date.now()) {
  const out = new Map();
  for (const r of Array.isArray(righe) ? righe : []) {
    if (!r || !Number.isInteger(r.giornata) || !r.casa || !r.ospite) continue;
    const gc = gol(r.gc), go = gol(r.go);
    if (gc === null || go === null) continue;
    const quando = Date.parse(r.aggiornato_at);
    if (!Number.isFinite(quando) || ora - quando > VALIDA_MS) continue;
    const ref = r.referto && typeof r.referto === 'object' ? r.referto : {};
    out.set(chiaveLive(r.giornata, r.casa, r.ospite), {
      gc, go, finita: r.stato === 'finished', aggiornato: new Date(quando).toISOString(),
      referto: {
        titolari: Array.isArray(ref.titolari) ? ref.titolari.map((x) => (Array.isArray(x) ? x.filter((id) => typeof id === 'string') : [])) : [[], []],
        eventi: Array.isArray(ref.eventi) ? ref.eventi.filter((e) => Array.isArray(e) && typeof e[0] === 'string' && Number.isFinite(+e[1]) && typeof e[2] === 'string') : [],
        cambi: Array.isArray(ref.cambi) ? ref.cambi.filter((c) => Array.isArray(c) && typeof c[0] === 'string' && typeof c[1] === 'string' && Number.isFinite(+c[2])) : [],
      },
    });
  }
  return out;
}

/** La partita col punteggio di adesso, come se fosse finita cosi': e' quella che vuole computeRating. */
export const partitaLive = (m, d) => ({ ...m, homeGoals: d.gc, awayGoals: d.go, status: 'played' });

/**
 * Presenze ed eventi della diretta, con id che non si confondono con quelli
 * veri. I titolari restano in campo fino al 90': i cambi la FSGC li scrive
 * quasi sempre a fine partita, e un titolare a 20 minuti sarebbe S.V. e
 * farebbe entrare la panchina.
 */
export function presenzeLive(d, m) {
  let n = 0;
  return presenzeDalReferto(d.referto, m, () => `live-${m.id}-${++n}`);
}

/**
 * Le parole per il bollino: «LIVE» in corso, «FINALE» a fischio finale ma
 * col referto ufficiale ancora da arrivare.
 */
export const etichettaLive = (d) => (d.finita ? 'FINALE' : 'LIVE');
