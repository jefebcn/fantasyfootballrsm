// Impronte del service worker dopo le modifiche di Malta e Gibilterra.
// costruisci.mjs scrive in sw.js l'impronta di ogni file del guscio di San
// Marino; i build di Malta e Gibilterra poi sostituiscono parecchi di quei file
// (Fenek al posto di TITO, stemmi, sfondi, testi). Con le impronte di San Marino
// il telefono che aveva in cache il file vecchio (TITO) lo trovava «uguale» e
// non lo riscaricava mai (Alex, 10/12: «qui vedo ancora tito»). Qui si
// ricalcolano sui file come escono davvero.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export function rifaiImpronte(uscita) {
  const swPath = join(uscita, 'sw.js');
  const sw = readFileSync(swPath, 'utf8');
  let n = 0;
  const nuovo = sw.replace(/"(\.\/[^"]*)":"([0-9a-f]{16})"/g, (tutto, u) => {
    let buf;
    try { buf = readFileSync(join(uscita, u === './' ? 'index.html' : u.slice(2))); } catch { return tutto; }
    n += 1;
    return `"${u}":"${createHash('sha256').update(buf).digest('hex').slice(0, 16)}"`;
  });
  if (!n) throw new Error('sw.js: nessuna impronta trovata da ricalcolare');
  writeFileSync(swPath, nuovo);
  return n;
}
