/**
 * IL CICLO DELLA CORNICE (106, Alex 15/12): la cornice intorno al campo, in
 * tutte le formazioni (calcio e futsal), gira a giorni fissi: 4 giorni Time
 * Off, 4 Pepitos, 2 il Matterello, poi da capo. I giorni e l'ordine stanno
 * nel database (cornice_giorni, cornice_ordine): un nuovo sponsor si mette
 * nel giro senza toccare il codice.
 *
 * Il giorno e' quello di San Marino, cosi' il cambio cade a mezzanotte e non
 * all'una. Il ciclo parte il 15/12/2026 con il primo dell'ordine.
 *
 * Qui solo il conto, senza stato: si prova da node.
 */
export const INIZIO_CICLO = '2026-12-15';

/** La data di San Marino (AAAA-MM-GG) di un istante. */
export function giornoSanMarino(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

/**
 * Di chi e' la cornice nel giorno `giorno`. `giro` sono gli sponsor gia'
 * filtrati (attivi, con la cornice e dei giorni nel ciclo); qui si ordinano.
 * Nessuno nel giro: null.
 */
export function turnoCornice(giro, giorno, inizio = INIZIO_CICLO) {
  const lista = giro.filter((s) => s.corniceGiorni > 0)
    .sort((a, b) => (a.corniceOrdine - b.corniceOrdine) || String(a.dal).localeCompare(String(b.dal)) || String(a.id).localeCompare(String(b.id)));
  if (!lista.length) return null;
  const totale = lista.reduce((n, s) => n + s.corniceGiorni, 0);
  const passati = Math.round((Date.parse(`${giorno}T00:00:00Z`) - Date.parse(`${inizio}T00:00:00Z`)) / 86400000);
  let k = ((passati % totale) + totale) % totale;
  for (const s of lista) { if (k < s.corniceGiorni) return s; k -= s.corniceGiorni; }
  return lista[0];
}
