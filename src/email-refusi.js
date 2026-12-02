/**
 * «Intendevi mario@gmail.com?» all'iscrizione (Alex, 02/12).
 *
 * Fra gli account confermati a mano dalla console c'erano gmail.con, gnail.com,
 * gmaio.com, icloud.it: indirizzi a cui la mail di conferma non arriva mai, e
 * chi li ha scritti aspetta per niente. Qui si propone la correzione PRIMA di
 * creare l'account. E' solo una proposta: «No, è giusta» va avanti com'era.
 */

/** I domini veri, i piu' usati da chi si iscrive (misurati sul progetto). */
export const DOMINI_NOTI = [
  'gmail.com', 'icloud.com', 'hotmail.it', 'hotmail.com', 'live.it', 'live.com', 'libero.it',
  'outlook.com', 'outlook.it', 'alice.it', 'alice.sm', 'yahoo.it', 'yahoo.com', 'tiscali.it',
  'virgilio.it', 'me.com', 'ymail.com', 'email.it', 'tim.it', 'fastwebnet.it',
];

/** Quale finale ha davvero ogni provider: gmail e icloud solo .com. */
const FINALE = {
  gmail: 'com', icloud: 'com', me: 'com', ymail: 'com',
  hotmail: ['it', 'com'], outlook: ['it', 'com'], live: ['it', 'com'], yahoo: ['it', 'com'],
  libero: 'it', virgilio: 'it', tiscali: 'it', alice: ['it', 'sm'],
};

function distanza(a, b) {
  const r = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prec = r[0]; r[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = r[j];
      r[j] = Math.min(r[j] + 1, r[j - 1] + 1, prec + (a[i - 1] === b[j - 1] ? 0 : 1));
      prec = tmp;
    }
  }
  return r[b.length];
}

/**
 * L'indirizzo corretto se il dominio sembra un errore di battitura, altrimenti
 * null. Mai su un dominio che esiste fra quelli noti, mai su domini corti e
 * lontani (ou.com non diventa me.com: meglio niente che una proposta storta).
 */
export function suggerisciEmail(email) {
  const s = String(email || '').trim();
  const at = s.lastIndexOf('@');
  if (at < 1) return null;
  const utente = s.slice(0, at);
  const dominio = s.slice(at + 1).toLowerCase();
  if (!dominio || DOMINI_NOTI.includes(dominio)) return null;

  // 1. Il provider giusto con il finale sbagliato: gmail.con, icloud.it, hotmail.co
  const [nome, ...resto] = dominio.split('.');
  const fin = resto.join('.');
  const giusti = FINALE[nome];
  if (giusti && fin) {
    const elenco = [].concat(giusti);
    if (!elenco.includes(fin)) {
      const vicino = elenco.find((f) => f[0] === fin[0]) || elenco[0];
      return `${utente}@${nome}.${vicino}`;
    }
  }

  // 2. Una lettera sbagliata nel nome: gnail.com, gmaio.com, hotmial.it
  let meglio = null; let dMin = Infinity;
  for (const d of DOMINI_NOTI) {
    const dist = distanza(dominio, d);
    if (dist < dMin) { dMin = dist; meglio = d; }
  }
  const tolleranza = dominio.length >= 8 ? 2 : 1;
  return dMin > 0 && dMin <= tolleranza ? `${utente}@${meglio}` : null;
}
