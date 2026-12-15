/**
 * «Voti arrivati» del futsal (futsal-18, Alex 15/12): il testo dell'avviso,
 * con il migliore della squadra se ha fatto bene.
 *
 * JavaScript puro, senza niente di Deno: lo usa index.ts e lo provano i test
 * in node (tests/avvisi-futsal.test.js).
 *
 * voti arriva da scripts/avvisi-futsal.mjs, calcolato con il motore dell'app:
 *   { giocatori: { id: [voto, nome, gol] }, porta: { club: [voto, nome] } }
 * Ci sono solo i voti veri: chi riposa o non era in distinta non c'e'.
 */

/** Da qui in su «ha fatto bene»: un gol (6 + 3) o la porta inviolata. */
export const BENE = 8;

const numero = (x) => String(Math.round(x * 100) / 100).replace('.', ',');

/** Il migliore fra Porta, quattro in campo e sesto uomo, o null. A pari voto vince il capitano. */
export function migliore(formazione, voti) {
  const f = formazione && typeof formazione === 'object' ? formazione : {};
  const gio = (voti && voti.giocatori) || {};
  const por = (voti && voti.porta) || {};
  const candidati = [];
  const p = por[f.porta];
  if (Array.isArray(p) && Number.isFinite(p[0])) candidati.push({ porta: true, voto: p[0], nome: String(p[1] || '') });
  const ids = [...(Array.isArray(f.titolari) ? f.titolari : []), f.sesto].filter((x) => typeof x === 'string');
  for (const id of new Set(ids)) {
    const v = gio[id];
    if (Array.isArray(v) && Number.isFinite(v[0])) candidati.push({ id, voto: v[0], nome: String(v[1] || ''), gol: Number(v[2]) || 0, capitano: id === f.capitano });
  }
  candidati.sort((a, b) => b.voto - a.voto || Number(!!b.capitano) - Number(!!a.capitano));
  return candidati[0] || null;
}

/**
 * L'avviso per un dispositivo: { titolo, corpo, tag, url }.
 * parziale (futsal-19): mancano ancora delle partite, il migliore è «finora».
 * Il tag è lo stesso dell'avviso completo: sul telefono quello lo sostituisce.
 */
export function testoVotiFutsal(riga, giornata, voti, parziale = false) {
  const squadra = String((riga && riga.squadra) || 'la tua squadra');
  const m = migliore(riga && riga.formazione, voti);
  const finora = parziale ? ' finora' : '';
  const base = {
    titolo: parziale ? `Futsal · primi voti della ${giornata}ª giornata` : `Futsal · voti della ${giornata}ª giornata`,
    tag: `futsal-voti-${giornata}`, url: `./#/futsal/squadra/${giornata}`,
  };
  if (!m || m.voto < BENE || !m.nome) {
    return { ...base, corpo: parziale
      ? `Sono arrivati i primi referti ufficiali: guarda i punti di ${squadra}.`
      : `Sono arrivati i referti ufficiali: guarda i punti di ${squadra} e la classifica.` };
  }
  if (m.porta) {
    return { ...base, corpo: `Porta ${m.nome} a ${numero(m.voto)}, senza gol subiti: il meglio di ${squadra}${finora}. Guarda i tuoi punti.` };
  }
  const gol = m.gol === 1 ? ' con un gol' : m.gol > 1 ? ` con ${m.gol} gol` : '';
  const fascia = m.capitano ? ', il tuo capitano' : '';
  return { ...base, corpo: `${m.nome} a ${numero(m.voto)}${gol}${fascia}: il migliore di ${squadra}${finora}. Guarda i tuoi punti.` };
}

/**
 * «Referto corretto» (futsal-20, Alex 15/12): titolo e corpo li sceglie la
 * correzione in scripts/avvisi-futsal.mjs; {squadra} diventa il nome della
 * squadra di chi lo riceve.
 */
export function testoCorrezione(riga, avviso) {
  const squadra = String((riga && riga.squadra) || 'la tua squadra');
  const testo = (x, riserva) => String(x || riserva).slice(0, 200).replaceAll('{squadra}', squadra);
  return {
    titolo: testo(avviso && avviso.titolo, 'Futsal · referto corretto'),
    corpo: testo(avviso && avviso.corpo, 'Un referto ufficiale è stato corretto: guarda i punti di {squadra}.'),
    tag: String(avviso && avviso.tag), url: `./#/futsal/squadra/${Number(avviso && avviso.giornata)}`,
  };
}
