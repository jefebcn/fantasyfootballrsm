/**
 * La pagina per sponsor e club (sponsor.html): «Prova i tuoi colori».
 * Sta qui e non in src/ perche' non e' dell'app (src/ e' tutto nel guscio del service worker).
 * Un file a parte perche' la CSP accetta solo gli script inline elencati.
 * Nessuna chiamata al database: i numeri sono fissi nella pagina.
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
