/**
 * CHI HA LASCIATO IL CAMPIONATO nel mercato d'inverno (Alex, 25/12).
 *
 * Scritto a mano, solo a uscita ufficiale o data per fatta dai giornali. Chi e'
 * qui resta nel listone, perche' gli id sono posizioni e i voti gia' presi
 * contano, ma non si compra piu', non si schiera e ha il bollino PARTITO.
 * Se torna in un'altra squadra del campionato si toglie da qui.
 *
 * Forma: id del listone -> { verso } (la nuova squadra, o niente se non si sa).
 */
export const PARTITI = {
  libertas_5: {},                         // Alex De Biagi (comunicato Libertas, 24/12)
  libertas_6: { verso: 'Cesenatico' },    // Angelo Gregorio (comunicato Libertas, 24/12)
  libertas_21: { verso: 'Santarcangelo' }, // Osagie Osayande (altarimini, 18/12)
  domagnano_24: { verso: 'Rimini' },      // Scott Arlotti (RTV 28 e 30/12, Carlino 29/12; in campo il 30/12)
  pennarossa_13: { verso: 'Rimini' },     // Soufiane Belward (RTV 28/12: tesserato; in campo il 30/12)
};
