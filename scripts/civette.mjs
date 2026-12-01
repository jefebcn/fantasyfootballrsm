/**
 * Dati civetta (Alex, 1/12/2026). Se un'altra app copia i nostri file dei
 * dati, deve potersi dimostrare. Al momento di pubblicare il sito si aggiunge
 * in fondo al listone del calcio e ai giocatori del futsal qualche riga
 * inventata (un giocatore che non esiste), segnata con un settimo campo a 1.
 * L'app scarta quelle righe (src/data.js, src/futsal.js) e nessuno le vede;
 * chi copia i file le porta con se'.
 *
 * Le righe NON stanno nel repository (che e' pubblico): arrivano dalla
 * variabile FT_CIVETTE del progetto Vercel, in JSON:
 *   {"listone": [[club, nome, cognome, ruolo, quotazione, eta]],
 *    "futsal":  [[id, club, nome, cognome, ruoloFsgc, numero]]}
 * Senza la variabile (prove, sviluppo) i file escono come sono.
 */
export function leggiCivette(testo = process.env.FT_CIVETTE) {
  if (!testo) return null;
  try { return JSON.parse(testo); } catch { console.warn('FT_CIVETTE non e\' JSON valido: niente civette'); return null; }
}

const DOVE = { 'src/listone-dati.js': ['listone', 'LISTONE'], 'src/futsal-dati.js': ['futsal', 'GIOCATORI'] };

export function conCivette(rel, testo, civette) {
  const [chiave, nome] = DOVE[rel] || [];
  const righe = chiave && civette?.[chiave];
  if (!Array.isArray(righe) || !righe.length) return testo;
  const re = new RegExp(`(export const ${nome} = \\[[\\s\\S]*?)\\n\\];`);
  // Se il file cambia forma non si ferma la pubblicazione: si avvisa e basta.
  if (!re.test(testo)) { console.warn(`civette: ${rel} non ha la forma attesa, saltato`); return testo; }
  const nuove = righe.map((r) => `  ${JSON.stringify([...r.slice(0, 6), 1])},`).join('\n');
  return testo.replace(re, (_, corpo) => `${corpo}\n${nuove}\n];`);
}
