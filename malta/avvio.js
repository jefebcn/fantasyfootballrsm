/*
 * FantaTitano Malta, anteprima: parte prima dell'app (script classico in testa a index.html).
 * Niente server: un backend finto nel browser, ogni visitatore ha la sua prova e niente
 * arriva al database di San Marino. Poi il marchio maltese e i ritocchi di testo che
 * l'app non passa ancora da t().
 */
(function () {
  window.__SUPABASE_JS__ = '/src/malta-mock.js';
  try {
    localStorage.setItem('fcs:auth', 'supabase');
    localStorage.setItem('fcs:supabase', JSON.stringify({ url: 'https://anteprima.invalid', key: 'anteprima-anteprima-anteprima' }));
    if (!localStorage.getItem('fcs:prefs')) localStorage.setItem('fcs:prefs', JSON.stringify({ guidaVista: true, lingua: 'en' }));
  } catch (e) { /* senza memoria l'app parte lo stesso */ }

  var MARCHIO = '<span class="mt-marchio"><span class="mt-riga"><span class="mt-croce"></span><span class="mt-nome">FANTA<b>TITANO</b></span></span><span class="mt-motto">Fantasy Football of Malta League</span></span>';
  var GG = { lun: 'Mon', mar: 'Tue', mer: 'Wed', gio: 'Thu', ven: 'Fri', sab: 'Sat', dom: 'Sun' };
  function marchio() {
    document.querySelectorAll('i.marchio:not([data-mt])').forEach(function (i) {
      i.setAttribute('data-mt', '1');
      i.style.cssText = 'background:none;-webkit-mask:none;mask:none;width:auto;height:auto;font-style:normal';
      i.innerHTML = MARCHIO;
    });
  }
  function testi() {
    if (!document.body) return;
    var tw = document.createTreeWalker(document.body, window.NodeFilter.SHOW_TEXT), n;
    while ((n = tw.nextNode())) {
      var v = n.nodeValue;
      var x = v.replace(/\b(lun|mar|mer|gio|ven|sab|dom) (\d)/g, function (m, g, d) { return GG[g] + ' ' + d; })
        .replace('Voto Titano', 'Malta Rating').replace(/^Calcio$/, 'Football');
      if (x !== v) n.nodeValue = x;
    }
  }
  function avviso() {
    if (sessionStorage.getItem('mt:avviso') || !document.querySelector('.a-nav')) return; // solo dentro l'app: sul login coprirebbe i tasti
    var a = document.createElement('div');
    a.className = 'mt-avviso';
    a.textContent = 'Preview · your games stay on this device · player roles and prices are provisional';
    a.onclick = function () { a.remove(); };
    document.body.appendChild(a);
    try { sessionStorage.setItem('mt:avviso', '1'); } catch (e) { /* niente */ }
    setTimeout(function () { a.remove(); }, 9000);
  }
  var attesa = false;
  new MutationObserver(function () {
    if (attesa) return;
    attesa = true;
    requestAnimationFrame(function () { attesa = false; marchio(); testi(); avviso(); });
  }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', function () { marchio(); testi(); avviso(); });
})();
