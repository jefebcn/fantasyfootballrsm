/**
 * CHI HA CAMBIATO SQUADRA RESTANDO NEL CAMPIONATO (mercato d'inverno).
 *
 * Il giocatore tiene il suo id, quindi resta in rosa con i voti che ha gia' preso.
 * Dalla giornata `dalla` vale la squadra nuova; prima vale quella vecchia, cosi'
 * voti, MVP e storico delle giornate giocate non si spostano.
 *
 * Forma: id del listone -> { a: id della squadra nuova, dalla: prima giornata con lei }.
 * Una riga per giocatore: la legge anche scripts/trasferiti.py (storie dei gol).
 */
export const TRASFERITI = {
  virtus_24: { a: 'academy', dalla: 14 },     // Marco Gasperoni (referto della 14a, FSGC 731)
  trefiori_10: { a: 'academy', dalla: 14 },   // Alberto Guerra (referto della 14a, FSGC 164)
  juvenes_11: { a: 'domagnano', dalla: 15 },  // Mattia Aprea (RTV, 28/12)
  folgore_24: { a: 'domagnano', dalla: 15 },  // Raul Ura (RTV, 28/12)
};

/** La squadra del giocatore nella giornata n: quella di allora per le giornate passate. */
export function clubNella(p, n) {
  return p?.primaClubId && n && n < p.dallaGiornata ? p.primaClubId : p?.clubId;
}

/** Lo stesso partendo dal solo id. */
function clubDallId(pid, n) {
  const tr = TRASFERITI[pid];
  return tr && n >= tr.dalla ? tr.a : pid.replace(/_\d+$/, '');
}

/**
 * La squadra di ognuno in un referto: la dice il lato del tabellino, perche' chi
 * ha cambiato squadra tiene l'id di quella vecchia. Chi entra sta con chi esce;
 * se le formazioni non ci sono ancora (diretta) decide l'id.
 */
export function squadreDelReferto(r, casa, ospite, giornata) {
  const lato = new Map();
  (r.titolari || []).forEach((l, i) => l.forEach((pid) => lato.set(pid, i ? ospite : casa)));
  for (const [dentro, esce] of r.cambi || []) if (!lato.has(dentro) && lato.has(esce)) lato.set(dentro, lato.get(esce));
  return (pid) => lato.get(pid) || (clubDallId(pid, giornata) === casa ? casa : ospite);
}
