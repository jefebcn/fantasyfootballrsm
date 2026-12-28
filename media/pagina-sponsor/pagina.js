/**
 * Lo script delle pagine pubbliche (scripts/pagine-pubbliche.mjs): menu, linguette, colori, modulo dei contatti.
 * Sta qui e non in src/ perche' non e' dell'app (src/ e' tutto nel guscio del service worker).
 * Un file a parte perche' la CSP accetta solo gli script inline elencati.
 * Nessuna chiamata al database: il modulo prepara un'email, che parte dalla posta di chi scrive.
 */
const lega = document.getElementById('lega');
const colori = [...document.querySelectorAll('[data-a][data-b]')];
for (const b of colori) {
  b.addEventListener('click', () => {
    for (const x of colori) x.setAttribute('aria-pressed', String(x === b));
    lega.style.setProperty('--a', b.dataset.a);
    lega.style.setProperty('--b', b.dataset.b);
    lega.style.setProperty('--t', b.dataset.t);
  });
}

// L'entrata del gioco di carte: il logo cade al suo posto quando la scheda arriva
// sullo schermo. Senza script, o con «riduci movimento», e' gia' al suo posto.
const carte = document.getElementById('carte');
if (carte && 'IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  carte.classList.add('attende');
  const guarda = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    carte.classList.remove('attende');
    guarda.disconnect();
  }, { threshold: 0.35 });
  guarda.observe(carte);
}

// Il menu del telefono si chiude quando si sceglie una voce.
const menu = document.querySelector('.menu');
menu.addEventListener('click', (e) => { if (e.target.closest('a')) menu.open = false; });

// La tendina del computer: si chiude toccando fuori o con Esc.
const tendina = document.querySelector('.tendina');
document.addEventListener('click', (e) => { if (!tendina.contains(e.target)) tendina.open = false; });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { tendina.open = false; menu.open = false; } });

// I modi di giocare: una linguetta alla volta, anche con le frecce. Senza script si vedono tutti.
const linguette = [...document.querySelectorAll('[role="tab"]')];
function apri(t) {
  for (const x of linguette) {
    const si = x === t;
    x.setAttribute('aria-selected', String(si));
    x.tabIndex = si ? 0 : -1;
    document.getElementById(x.getAttribute('aria-controls')).hidden = !si;
  }
}
linguette.forEach((t, i) => {
  t.addEventListener('click', () => apri(t));
  t.addEventListener('keydown', (e) => {
    const passo = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!passo) return;
    e.preventDefault();
    const n = linguette[(i + passo + linguette.length) % linguette.length];
    apri(n);
    n.focus();
  });
});
if (linguette.length) apri(linguette[0]);

// Il modulo: ogni «Parliamone» sceglie gia' chi sta scrivendo.
const modulo = document.getElementById('modulo');
if (modulo) {
  const tipo = document.getElementById('tipo');
  const ENTE = { campionato: 'Campionato e paese', fantacalcio: 'Nome del fantacalcio', sponsor: 'Azienda', club: 'Club', altro: 'Per chi scrivi' };
  const etichetta = () => { document.getElementById('ente-t').textContent = ENTE[tipo.value]; };
  tipo.addEventListener('change', etichetta);
  for (const a of document.querySelectorAll('[data-tipo]')) {
    a.addEventListener('click', () => { tipo.value = a.dataset.tipo; etichetta(); });
  }
  // la pagina da cui si scrive, o ?tipo= nell'indirizzo
  const chiesto = new URLSearchParams(location.search).get('tipo');
  tipo.value = Object.hasOwn(ENTE, chiesto) ? chiesto : modulo.dataset.iniziale;
  etichetta();

  function messaggio() {
    const d = new FormData(modulo);
    const v = (k) => String(d.get(k) || '').trim();
    return {
      oggetto: `Fantatitano: ${v('ente')}`,
      testo: [`Chi sono: ${tipo.selectedOptions[0].text}`, `Nome: ${v('nome')}`, `${ENTE[tipo.value]}: ${v('ente')}`, '', v('testo')].join('\r\n'),
    };
  }
  modulo.addEventListener('submit', (e) => {
    e.preventDefault();
    const m = messaggio();
    document.getElementById('esito').hidden = false;
    location.href = `mailto:support@fantatitano.site?subject=${encodeURIComponent(m.oggetto)}&body=${encodeURIComponent(m.testo)}`;
  });
  document.getElementById('copia').addEventListener('click', async (e) => {
    const m = messaggio();
    try {
      await navigator.clipboard.writeText(`${m.oggetto}\n\n${m.testo}`);
      e.target.textContent = 'Copiato';
    } catch { e.target.textContent = 'Copia non riuscita: scrivici tu'; }
  });
}
