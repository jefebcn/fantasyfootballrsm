/**
 * Avvisi sulla formazione consegnata (migrazione 103, Alex 11/12): titolari
 * squalificati, infortunati o indisponibili, e capitano non scelto.
 *
 * JavaScript puro, senza niente di Deno: lo usa index.ts e lo provano i test
 * in node (tests/avvisi-rosa.test.js).
 */

export const ORE_MIN = 2;   // piu' vicino alla chiusura no: non c'e' tempo per cambiare
export const ORE_MAX = 48;  // piu' lontano no: le squalifiche si scrivono in settimana

const oraItalia = (t) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', hour: '2-digit', hourCycle: 'h23' }).format(new Date(t)));

/** Si avvisa per questa chiusura adesso? Fra 48 e 2 ore prima, e solo dalle 8 alle 22. */
export function inFinestra(oreAllaChiusura, adesso = Date.now()) {
  if (!(oreAllaChiusura >= ORE_MIN && oreAllaChiusura <= ORE_MAX)) return false;
  const h = oraItalia(adesso);
  return h >= 8 && h < 22;
}

/** Le righe del database, una per problema, messe insieme per telefono e squadra. */
export function raggruppa(righe) {
  const per = new Map();
  for (const r of righe || []) {
    const k = `${r.endpoint}|${r.member_id}`;
    if (!per.has(k)) per.set(k, []);
    per.get(k).push(r);
  }
  return [...per.values()];
}

// «Cremonini L.» -> «Cremonini»: l'iniziale in coda in una notifica e' rumore
// senza nome in quotazioni arriva l'id (folgore_12): meglio non dirlo
const cognome = (n) => (/^[a-z]+_\d+$/.test(String(n)) ? '' : String(n || '').replace(/\s+[A-ZÀ-Ý]\.$/u, '')) || 'Un tuo titolare';
const PERCHE = { sq: 'squalificato', inf: 'infortunato', out: 'indisponibile' };

const quanto = (ore) => (ore >= 1.5 ? `fra ${Math.round(ore)} ore` : "fra meno di un'ora");

/**
 * Il testo di un avviso per una squadra. gruppo: righe con lo stesso telefono
 * e la stessa squadra. Apre la formazione di quella lega.
 */
export function testoRosa(gruppo, giornata, ore) {
  const r0 = gruppo[0];
  const fuori = gruppo.filter((r) => r.problema !== 'capitano')
    .map((r) => ({ nome: cognome(r.nome), perche: PERCHE[String(r.problema).split(':')[0]] || 'fuori' }));
  const senzaCapitano = gruppo.some((r) => r.problema === 'capitano');
  const dove = `${r0.team_name} in ${r0.league_name}`;
  const chiude = `Si chiude ${quanto(ore)}.`;
  const base = {
    tag: `rosa-${giornata}-${r0.member_id}`,
    url: `./#/rosa/formazione?lega=${r0.league_id}`,
  };
  if (!fuori.length) {
    return { ...base,
      titolo: `Giornata ${giornata}: non hai scelto il capitano`,
      corpo: `${dove}: senza capitano nessun voto vale doppio. ${chiude} Tocca per sceglierlo.` };
  }
  const anche = senzaCapitano ? ' Manca anche il capitano.' : '';
  if (fuori.length === 1) {
    const f = fuori[0];
    return { ...base,
      titolo: `Hai un giocatore ${f.perche} in formazione`,
      corpo: `${f.nome} è ${f.perche} per la ${giornata}ª giornata (${dove}). ${chiude} Cambialo adesso.${anche}` };
  }
  const elenco = fuori.map((f) => `${f.nome} (${f.perche})`).join(', ');
  return { ...base,
    titolo: `${fuori.length} titolari non giocano la ${giornata}ª`,
    corpo: `${elenco} in ${dove}. ${chiude} Cambiali adesso.${anche}` };
}
