/**
 * «COMPLETA PER ME»: la proposta per i posti vuoti della rosa (Alex, 25/12).
 *
 * Venticinque scelte una per una sono tante per chi arriva adesso, e un iscritto su
 * tre si fermava prima della fine. Qui si propone, non si decide: la schermata
 * fa vedere i nomi e compra solo se si dice di si', e dopo si cambia tutto.
 *
 * Come si sceglie: si parte dai meno cari di ogni ruolo, che ci stanno sempre,
 * poi si spende quello che avanza dove rende di piu' per credito. I primi di
 * ogni ruolo (quelli che vanno in campo) pesano piu' delle riserve. Un pizzico
 * di caso fa si' che due persone non si trovino la stessa squadra.
 *
 * Niente stato e niente schermo: si prova da solo (tests/rosa-auto.test.js).
 */
const RUOLI = ['P', 'D', 'C', 'A'];
/** Quanti di ogni ruolo vanno in campo, piu' o meno (4-4-2). */
const TITOLARI = { P: 1, D: 4, C: 4, A: 2 };
const PESO_RISERVA = 0.35;

/**
 * @param giocatori [{ id, role, quotation }] fra cui scegliere (gia' senza i propri)
 * @param manca { P, D, C, A } posti vuoti
 * @param haGia { P, D, C, A } posti gia' presi: contano per capire chi sara' riserva
 * @param crediti quanto si puo' spendere
 * @param valore (id) => quanto rende, in fantapunti attesi a giornata
 * @returns [id, …] in ordine di ruolo, o null se coi crediti non ci si arriva
 */
export function proponiRosa({ giocatori, manca, haGia = {}, crediti, valore, caso = Math.random }) {
  const v = new Map(giocatori.map((g) => [g.id, valore(g.id) * (0.92 + caso() * 0.16)]));
  const per = {}; const posti = []; const usati = new Set(); let spesa = 0;
  for (const r of RUOLI) {
    per[r] = giocatori.filter((g) => g.role === r).sort((a, b) => a.quotation - b.quotation || v.get(b.id) - v.get(a.id));
    const quanti = manca[r] || 0;
    if (per[r].length < quanti) return null;
    for (let i = 0; i < quanti; i++) {
      const g = per[r][i]; usati.add(g.id); spesa += g.quotation;
      posti.push({ r, g, peso: (haGia[r] || 0) + i < TITOLARI[r] ? 1 : PESO_RISERVA });
    }
  }
  if (spesa > crediti) return null;
  for (let giro = 0; giro < 400; giro++) {
    let meglio = null; const resto = crediti - spesa;
    for (const p of posti) {
      for (const g of per[p.r]) {
        const costa = g.quotation - p.g.quotation;
        if (costa > resto) break;                       // in ordine di prezzo: oltre non ci si arriva
        if (usati.has(g.id)) continue;
        const guadagno = p.peso * (v.get(g.id) - v.get(p.g.id));
        if (guadagno <= 1e-9) continue;
        const resa = guadagno / Math.max(costa, 0.5);
        if (!meglio || resa > meglio.resa) meglio = { p, g, resa };
      }
    }
    if (!meglio) break;
    usati.delete(meglio.p.g.id); usati.add(meglio.g.id);
    spesa += meglio.g.quotation - meglio.p.g.quotation; meglio.p.g = meglio.g;
  }
  return posti.sort((a, b) => RUOLI.indexOf(a.r) - RUOLI.indexOf(b.r) || b.g.quotation - a.g.quotation).map((p) => p.g.id);
}
