/**
 * IL GIOCATORE DELLA GIORNATA (Alex, 16/12): ogni giornata i quattro con piu'
 * fantapunti vanno nel sondaggio delle storie di Instagram, e chi vince resta
 * qui, nel menu (voce «Giocatori della giornata», pagina #/giocatori-giornata).
 * Una riga per giornata, aggiunta a mano a sondaggio chiuso: `id` dal listone,
 * `voti` la percentuale del sondaggio, `fv` i fantapunti di quella giornata
 * (li ricalcola l'app quando ha i voti), `candidati` gli altri tre col loro %.
 * Mai inventare: numeri dallo screenshot del sondaggio e dai referti.
 */
export const GIOCATORI_GIORNATA = [
  { g: 13, id: 'juvenes_10', voti: 45, fv: 11.25, candidati: [['folgore_23', 20], ['murata_18', 19], ['trefiori_11', 15]] },
  { g: 14, id: 'virtus_23', voti: 44, fv: 12.5, candidati: [['folgore_12', 32], ['murata_18', 16], ['libertas_22', 9]] },
];
