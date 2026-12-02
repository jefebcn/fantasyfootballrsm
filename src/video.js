/**
 * Highlights dal canale YouTube della FSGC.
 *
 * Il feed del canale non e' leggibile dal browser (YouTube non manda le
 * intestazioni CORS), quindi i video arrivano da src/video-dati.js, scritto da
 * scripts/importa-video.py insieme al resto dei dati di giornata.
 *
 * Niente parte verso Google finche' non si tocca play: nemmeno la copertina.
 * La si disegna in casa col nome delle squadre e il risultato — che l'app
 * conosce gia' — invece di scaricarla da i.ytimg.com. Cosi' chi apre il
 * calendario non finisce nei registri di Google per il solo fatto di averlo
 * aperto, e la pagina sui cookie puo' continuare a dire il vero.
 */
import { PARTITE, VIDEO_CANALE, CANALE } from './video-dati.js';

const perPartita = new Map(PARTITE.map(([n, casa, ospite, id, quando]) => [`${n}:${casa}:${ospite}`, { id, quando }]));

/** Il video di una partita del campionato, se c'e'. */
export const videoDi = (m) => (m ? perPartita.get(`${m.matchday}:${m.homeClubId}:${m.awayClubId}`) || null : null);
/** Tutti i video di una giornata, in ordine di calendario. */
export const videoGiornata = (partite) => partite.map((m) => ({ m, v: videoDi(m) })).filter((x) => x.v);
/** Le giornate che hanno video, dalla piu' recente. Si guardano i dati dei
 *  video, non la giornata della lega: il campionato va avanti anche se
 *  l'amministratore non ha ancora caricato i risultati. */
export const giornateConVideo = () => [...new Set(PARTITE.map((r) => r[0]))].sort((a, b) => b - a);
/** Video del canale non legati a una partita (sondaggi, coppa). Il titolo
 *  di YouTube comincia col nome della competizione e la stagione: nell'app
 *  quel nome non compare (marchio della FSGC, Alex 02/12), resta solo il
 *  resto, per esempio «Andata dei Quarti | HL Folgore - Virtus 0-1». */
export const senzaCompetizione = (titolo) => titolo.replace(/^\s*(coppa titano|campionato sammarinese|super ?coppa[^,|]*?|bkt[^,|]*?)\s*(\d{4}[-/]\d{2,4})?\s*[,|:-]?\s*/i, '') || titolo;
export const altriVideo = () => VIDEO_CANALE.map(([id, titolo, quando]) => ({ id, titolo: senzaCompetizione(titolo), quando }));
export const urlCanale = `https://www.youtube.com/channel/${CANALE}`;
/** Pagina del video su YouTube, per chi preferisce aprirlo di la'. */
export const urlVideo = (id) => `https://www.youtube.com/watch?v=${id}`;
/**
 * nocookie: fino al play non si carica, e anche dopo Google traccia di meno.
 *
 * playsinline=1: senza, su iPhone il video vuole il lettore a tutto schermo
 * di sistema, e dall'app aperta dalla Home quel passaggio non parte: il
 * riquadro restava nero e l'unica strada era «Apri su YouTube» (Alex, 10/10).
 * origin: YouTube vuole sapere da quale sito e' incorporato, e senza un
 * mittente riconoscibile risponde con l'errore 153 invece del video.
 */
const origine = () => (typeof location !== 'undefined' && /^https?:/.test(location.origin) ? `&origin=${encodeURIComponent(location.origin)}` : '');
export const urlIncorpora = (id) => `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0&modestbranding=1${origine()}`;
export const ciSonoVideo = () => PARTITE.length > 0 || VIDEO_CANALE.length > 0;

/**
 * Il video da far partire appena si apre la pagina Video. Lo segna il tocco
 * su una partita negli highlights della home (data-apri-video): prima si
 * finiva sulla lista e bisognava cercare la partita e toccare play una
 * seconda volta, e sembrava che dall'app non si potesse guardare niente.
 */
let daAprire = null;
export const videoDaAprire = () => { const id = daAprire; daAprire = null; return id; };
if (typeof document !== 'undefined') {
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('[data-apri-video]');
    if (a) daAprire = a.dataset.apriVideo;
  }, true);
}
