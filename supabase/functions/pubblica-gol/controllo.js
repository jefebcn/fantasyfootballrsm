/**
 * IL CONTROLLO A FINE TURNO (Alex, 12/12: «hai pubblicato il 2-0 del Cailungo
 * senza il 1-0»). Buffer accetta la storia (createPost risponde bene, la riga
 * va in storie_pubblicate) e solo dopo, da solo, prova a mandarla a Instagram:
 * se li' fallisce, la storia resta «error» su Buffer ma per noi e' gia' fatta,
 * e nessuno la rimanda. Cosi' e' sparito il 1-0 di Zonzini.
 *
 * A fine turno pubblica-gol fa UNA lettura a Buffer delle storie in errore,
 * le confronta con le righe del turno e rimanda UNA volta quelle che trova.
 * Qui c'e' solo il pezzo che decide, senza Deno ne' rete, per poterlo provare
 * in node (tests/storie-gol-controllo.test.js).
 *
 * Il campo media_id dice a che punto e' la storia:
 *   buffer:<post>:ia    mandata a Buffer con l'etichetta IA, ancora da controllare
 *   buffer:<post>:foto  mandata senza etichetta IA (la sola foto vera)
 *   buffer:<post>       scritta prima di questo controllo: etichetta non nota,
 *                       si rimanda CON l'etichetta (toglierla a una storia
 *                       disegnata sarebbe peggio che metterla a una foto)
 *   ritentata:<post>    rimandata una volta: non si tocca piu'
 *   ritentata:fallita   rimandata, ma Buffer ha detto no: non si tocca piu'
 */

/** media_id di una storia appena mandata a Buffer. */
export function mediaBuffer(post, ai) {
  return `buffer:${post}:${ai ? 'ia' : 'foto'}`;
}

/** Dal media_id: il post di Buffer e l'etichetta IA, o null se non e' da controllare. */
export function leggiMedia(media) {
  const m = /^buffer:([A-Za-z0-9]+)(?::(ia|foto))?$/.exec(media || '');
  if (!m) return null;
  return { post: m[1], ai: m[2] !== 'foto' };
}

/**
 * Le storie da rimandare: le righe del turno ancora «buffer:» il cui post
 * Buffer e' fra quelli in errore.
 */
export function daRitentare(righe, errori) {
  const sbagliate = new Set(errori);
  const fuori = [];
  for (const r of righe || []) {
    const m = leggiMedia(r.media_id);
    if (!m || !sbagliate.has(m.post) || !r.url) continue;
    fuori.push({ id: r.id, url: r.url, post: m.post, ai: m.ai });
  }
  return fuori;
}
