/**
 * Identificativi fissi dei giocatori di Malta e Gibilterra.
 *
 * In src/data.js l'id e' la posizione nel listone dentro la squadra
 * (`${club}_${n}`). I build ordinavano per minuti giocati, quindi a ogni import
 * gli id scivolavano: a Malta (17/12) 36 giocatori comprati su 101 mostravano
 * un altro giocatore. Qui l'ordine dentro ogni squadra e' quello salvato in
 * `id-giocatori.json` (chiave: id dei referti, o nome per chi non ce l'ha);
 * chi e' nuovo va in coda alla sua squadra e si aggiunge al file.
 *
 * Un giocatore salvato che sparisce dai dati ferma il build: toglierlo
 * sposterebbe tutti quelli dopo di lui.
 */
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';

const chiave = (p) => (p.mfa ? `mfa:${p.mfa}` : `nuovo:${p.nome}|${p.cognome}`);

/** `lista` gia' ordinata come si vuole per i nuovi; restituisce la lista nell'ordine degli id, con p.id. */
export async function ordinaConIdFissi(lista, file) {
  const salvati = existsSync(file) ? JSON.parse(await readFile(file, 'utf8')) : {};
  const perChiave = new Map(lista.map((p) => [chiave(p), p]));
  if (perChiave.size !== lista.length) throw new Error('id-fissi: due giocatori con la stessa chiave');
  const club = [...new Set([...Object.keys(salvati), ...lista.map((p) => p.club)])].sort((a, b) => a.localeCompare(b));
  const fuori = []; const nuovo = {}; let aggiunti = 0; let entrati = 0;
  const tutte = new Set(Object.values(salvati).flat());
  for (const c of club) {
    const vecchi = salvati[c] || [];
    for (const [i, k] of vecchi.entries()) {
      if (perChiave.has(k) || !k.startsWith('nuovo:')) continue;
      // chi era solo nelle rose ed e' entrato nei referti (Archibald, 15/12): stesso posto, chiave nuova
      const [nome, cognome] = k.slice(6).split('|');
      const uguali = lista.filter((p) => p.mfa && p.club === c && p.cognome === cognome && p.nome.startsWith(nome) && !tutte.has(chiave(p)));
      if (uguali.length === 1) { vecchi[i] = chiave(uguali[0]); tutte.add(vecchi[i]); entrati++; }
    }
    const presi = new Set(vecchi);
    for (const k of vecchi) {
      const p = perChiave.get(k);
      if (!p || p.club !== c) throw new Error(`id-fissi: ${k} (${c}) non e' piu' nei dati: rimetterlo, o gli id dopo di lui cambiano`);
      fuori.push(p);
    }
    const coda = lista.filter((p) => p.club === c && !presi.has(chiave(p)));
    fuori.push(...coda); aggiunti += coda.length;
    nuovo[c] = [...vecchi, ...coda.map(chiave)];
  }
  const n = {};
  for (const p of fuori) { n[p.club] = (n[p.club] || 0) + 1; p.id = `${p.club}_${n[p.club]}`; }
  if (aggiunti || entrati || !existsSync(file)) {
    const testo = `{\n${Object.entries(nuovo).map(([c, v]) => `  ${JSON.stringify(c)}: [\n${v.map((k) => `    ${JSON.stringify(k)}`).join(',\n')}\n  ]`).join(',\n')}\n}\n`;
    await writeFile(file, testo);
    console.log(`id-fissi: ${aggiunti} giocatori nuovi in coda, ${entrati} dalle rose ai referti (${file})`);
  }
  return fuori;
}
