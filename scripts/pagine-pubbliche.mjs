#!/usr/bin/env node
/**
 * Le pagine pubbliche per campionati, sponsor, club e per chi vuole giocare:
 * pagine/<nome>.html (contenuto) + testata, contatti e piede comuni (pagine/_*.html)
 * -> <nome>.html nella radice, servita a fantatitano.site/<nome>.
 *
 *   node scripts/pagine-pubbliche.mjs            le riscrive
 *   (tests/sponsor-pagina.test.js controlla che siano aggiornate)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const RADICE = new URL('../', import.meta.url);
const leggi = (f) => readFileSync(new URL(f, RADICE), 'utf8');
export const NOMI = ['partner', 'campionati', 'sponsor', 'club', 'san-marino'];
const CONTATTI = {
  campionato: ['Raccontaci il tuo campionato', 'Bastano due righe. Guardiamo insieme cosa hai già e cosa può fare un fantacalcio per te.'],
  sponsor: ['Vediamo il tuo marchio in campo', 'Bastano due righe: chi sei e cosa ti piacerebbe ottenere. Ti rispondiamo con una proposta su misura.'],
  club: ['Prepariamo la lega del tuo club', 'Bastano il nome del club e i colori. Al resto pensiamo noi.'],
};
const riempi = (t, v) => t.replace(/\{\{(\w+)\}\}/g, (tutto, k) => v[k] ?? tutto);

export function pagina(nome) {
  const [, testa, corpo] = leggi(`pagine/${nome}.html`).match(/^<!--\n([\s\S]*?)\n-->\n([\s\S]*)$/);
  const meta = Object.fromEntries(testa.split('\n').map((r) => [r.slice(0, r.indexOf(':')), r.slice(r.indexOf(':') + 2)]));
  const conModulo = corpo.includes('{{contatti ');
  const contatto = conModulo ? '#contatti' : '/partner#contatti';
  const [parola, tasto] = (meta.tasto || `Parliamone|${contatto}`).split('|');
  const v = {
    nome, contatto, parola, tasto, titolo: meta.titolo, descrizione: meta.testo,
    anteprima: meta.anteprima || '/media/pagina-sponsor/anteprima.jpg',
    gioca: nome === 'san-marino' ? '' : leggi('pagine/_gioca.html'),
  };
  const dentro = corpo.replace(/\{\{contatti (\w+)\}\}/, (_, tipo) => riempi(leggi('pagine/_contatti.html'), { tipo, h2: CONTATTI[tipo][0], testo: CONTATTI[tipo][1] }));
  // la voce della pagina in cui si e'
  const testata = riempi(leggi('pagine/_testata.html'), v).replaceAll(`href="/${nome}">`, `href="/${nome}" aria-current="page">`);
  return `${riempi(leggi('pagine/_capo.html'), v)}${testata}
<main id="inizio">
${dentro.trim()}
</main>

${riempi(leggi('pagine/_fine.html'), v)}<script type="module" src="/media/pagina-sponsor/pagina.js"></script>
</body>
</html>
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const n of NOMI) writeFileSync(new URL(`${n}.html`, RADICE), pagina(n));
}
