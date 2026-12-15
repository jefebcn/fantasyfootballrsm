/**
 * fantatitano.site/coppia?c=<CODICE>&da=<chi invita> → la pagina della Coppia
 * di Natale dentro l'app (coppia.html spiega perche' c'e' una pagina a parte).
 *
 * Il codice passa solo se ha la forma della coppia (6 tra lettere e cifre,
 * come natale_coppie.codice) e il «da» solo se ha quella dei reclutatori
 * (state.js, daValido): il resto si scarta, cosi' il link non porta altrove.
 */
export function destinazione(search) {
  const q = new URLSearchParams(search || '');
  const c = String(q.get('c') || '').trim().toUpperCase();
  const da = String(q.get('da') || '').trim();
  const prima = /^[A-Za-z0-9_-]{6,64}$/.test(da) ? `/?da=${encodeURIComponent(da)}` : '/';
  return `${prima}#/natale/coppia${/^[A-Z0-9]{6}$/.test(c) ? `?c=${c}` : ''}`;
}

if (typeof location !== 'undefined' && typeof document !== 'undefined') {
  const dove = destinazione(location.search);
  const tasto = document.getElementById('vai');
  if (tasto) tasto.href = dove;
  location.replace(dove);
}
