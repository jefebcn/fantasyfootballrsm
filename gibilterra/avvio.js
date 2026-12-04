/*
 * FantaTitano Gibraltar, anteprima: parte prima dell'app (script classico in testa a index.html).
 * Niente server: un backend finto nel browser, ogni visitatore ha la sua prova e niente
 * arriva al database di San Marino. Poi il marchio di Gibilterra e i ritocchi di testo che
 * l'app non passa ancora da t().
 */
(function () {
  window.__SUPABASE_JS__ = '/src/gibilterra-mock.js';
  // Sempre chiaro, gia' prima che l'app parta: col telefono in modalita' scura niente schermo nero.
  document.documentElement.setAttribute('data-theme', 'light');
  // Sezioni solo di San Marino (video FSGC, Coppa Titano, shop con pagamento, pagina per i
  // calciatori, gioco «Chi è?»): nell'anteprima non ci sono. I collegamenti li nasconde tema.css.
  const SOLO_SM = /^#\/(video|coppa|shop|giocatori|gioco|personaggio|fuori)(\/|$)/;
  const via = function () { if (SOLO_SM.test(location.hash)) location.replace('#/'); };
  via();
  addEventListener('hashchange', via);
  try {
    localStorage.setItem('fcs:auth', 'supabase');
    localStorage.setItem('fcs:supabase', JSON.stringify({ url: 'https://anteprima.invalid', key: 'anteprima-anteprima-anteprima' }));
    // lingua iniziale: spagnolo se il telefono e' in spagnolo, altrimenti inglese (si cambia in Settings)
    if (!localStorage.getItem('fcs:prefs')) localStorage.setItem('fcs:prefs', JSON.stringify({ guidaVista: true, lingua: /^es\b/i.test(navigator.language || '') ? 'es' : 'en' }));
    // La lega pubblica dell'anteprima (Alex, 1/12): c'e' gia' per tutti, si entra dalla scheda
    // «Public» senza codice e la rosa si fa dal negozio, come nella lega pubblica di San Marino.
    // I prezzi del negozio (tabella quotazioni del backend finto) li scrive il build dal listone
    // di Gibilterra, e si riscrivono a ogni apertura: se il listone cambia, il negozio lo segue.
    const QUOTAZIONI = [];
    let mock = JSON.parse(localStorage.getItem('fcs:mock') || '{}');
    mock.tables = mock.tables || {};
    mock.tables.quotazioni = QUOTAZIONI.map(function (q) { return { player_id: q[0], ruolo: q[1], quotazione: q[2] }; });
    // Il backend finto fa giudice il primo iscritto: c'e' gia' lo staff, cosi' chi prova e' un
    // giocatore normale (niente strumenti da amministratore, niente premi da mettere in palio).
    let profili = (mock.tables.profiles = mock.tables.profiles || []);
    if (!profili.some(function (p) { return p.id === 'mt-staff'; })) {
      profili.unshift({ id: 'mt-staff', email: 'staff@anteprima.invalid', display_name: 'FantaTitano Gibraltar', is_judge: true });
    }
    let leghe = (mock.tables.leagues = mock.tables.leagues || []);
    if (!leghe.some(function (l) { return l.id === 'mt-pubblica'; })) {
      leghe.push({ id: 'mt-pubblica', name: 'FantaTitano Gibraltar League', short_name: 'Gibraltar League', invite_code: 'GIB1',
        rules: { budget: 500 }, season_id: 's2026', started: false, created_by: 'mt-staff', created_at: '2026-12-01T12:00:00.000Z',
        pubblica: true, classifica: 'punti', premi: [], max_membri: 500 });
    }
    localStorage.setItem('fcs:mock', JSON.stringify(mock));
  } catch { /* senza memoria l'app parte lo stesso */ }

  let MARCHIO = '<span class="mt-marchio"><span class="mt-riga"><span class="mt-croce"></span><span class="mt-nome">FANTA<b>TITANO</b></span></span><span class="mt-motto">Fantasy Football of Gibraltar League</span></span>';
  let ES = false;
  try { ES = JSON.parse(localStorage.getItem('fcs:prefs') || '{}').lingua === 'es'; } catch { /* inglese */ }
  let GG = ES ? { lun: 'lun', mar: 'mar', mer: 'mié', gio: 'jue', ven: 'vie', sab: 'sáb', dom: 'dom' } : { lun: 'Mon', mar: 'Tue', mer: 'Wed', gio: 'Thu', ven: 'Fri', sab: 'Sat', dom: 'Sun' };
  // Pagine che San Marino scrive senza t() (src/views/lega.js, formazioni.js): testo intero del nodo.
  let FISSE = {
    'Gestione lega': 'League', 'La tua lega · Partecipanti · Rose': 'Your league · Members · Squads',
    'Bacheca': 'Noticeboard', 'solo chi è nella lega': 'members only', 'Invia': 'Send', 'Carico…': 'Loading…',
    'Nessun messaggio: scrivi il primo.': 'No messages yet: write the first one.', 'Cancella': 'Delete',
    'Partecipanti': 'Members', 'Aperta a tutti, senza codice': 'Open to everyone, no code', 'Invita': 'Invite',
    'Codice invito': 'Invite code', 'Rose': 'Squads', 'Togli admin': 'Remove admin', 'Fai admin': 'Make admin',
    'Genera le rose': 'Generate squads', 'Rigenera le rose': 'Regenerate squads', 'Modifica rose': 'Edit squads',
    'tocca un giocatore per rimuoverlo': 'tap a player to remove them', 'Elimina la lega': 'Delete the league',
    "solo chi l'ha creata": 'only its creator', 'solo gli admin': 'admins only', 'tu': 'you',
    "Il draft assegna 25 giocatori a testa (3P 8D 8C 6A) per quotazione, entro 500 crediti. Poi correggi ogni rosa a mano, o inseriscila tutta a mano dopo l'asta.":
      'The draft gives everyone 25 players (3 GK, 8 DEF, 8 MID, 6 FWD) by price, within 500 credits. Then fix each squad by hand, or enter it all by hand after the auction.',
    'Le formazioni di tutti': "Everyone's line-ups",
    'Nessuna giornata ancora chiusa: le formazioni di tutti si vedono dal lock della prima.': "No round has closed yet: everyone's line-ups show from the first lock.",
    'Nessuna giornata ancora chiusa per questa lega: le formazioni degli altri si vedono dal lock della prima.': "No round has closed yet in this league: the others' line-ups show from the first lock.",
    'Quelle della': 'Line-ups for round', 'si vedono da': 'show from',
    ', quando si chiude la consegna: prima restano segrete, così nessuno copia.': ', when line-ups close: until then they stay secret, so nobody copies.'
  };
  if (ES) FISSE = {
    'Gestione lega': 'Liga', 'La tua lega · Partecipanti · Rose': 'Tu liga · Participantes · Plantillas',
    'Bacheca': 'Tablón', 'solo chi è nella lega': 'solo para miembros', 'Invia': 'Enviar', 'Carico…': 'Cargando…',
    'Nessun messaggio: scrivi il primo.': 'Aún no hay mensajes: escribe el primero.', 'Cancella': 'Borrar',
    'Partecipanti': 'Participantes', 'Aperta a tutti, senza codice': 'Abierta a todos, sin código', 'Invita': 'Invitar',
    'Codice invito': 'Código de invitación', 'Rose': 'Plantillas', 'Togli admin': 'Quitar admin', 'Fai admin': 'Hacer admin',
    'Genera le rose': 'Generar plantillas', 'Rigenera le rose': 'Regenerar plantillas', 'Modifica rose': 'Editar plantillas',
    'tocca un giocatore per rimuoverlo': 'toca un jugador para quitarlo', 'Elimina la lega': 'Eliminar la liga',
    "solo chi l'ha creata": 'solo quien la creó', 'solo gli admin': 'solo los admin', 'tu': 'tú',
    "Il draft assegna 25 giocatori a testa (3P 8D 8C 6A) per quotazione, entro 500 crediti. Poi correggi ogni rosa a mano, o inseriscila tutta a mano dopo l'asta.":
      'El draft da 25 jugadores a cada uno (3 POR, 8 DEF, 8 MED, 6 DEL) por precio, con 500 créditos. Luego corrige cada plantilla a mano, o métela entera a mano después de la subasta.',
    'Le formazioni di tutti': 'Las alineaciones de todos',
    'Nessuna giornata ancora chiusa: le formazioni di tutti si vedono dal lock della prima.': 'Aún no se ha cerrado ninguna jornada: las alineaciones de todos se ven desde el cierre de la primera.',
    'Nessuna giornata ancora chiusa per questa lega: le formazioni degli altri si vedono dal lock della prima.': 'Aún no se ha cerrado ninguna jornada en esta liga: las alineaciones de los demás se ven desde el cierre de la primera.',
    'Quelle della': 'Las de la jornada', 'si vedono da': 'se ven desde',
    ', quando si chiude la consegna: prima restano segrete, così nessuno copia.': ', cuando se cierran las alineaciones: hasta entonces son secretas, así nadie copia.'
  };
  let SEGNAPOSTO = ES ? { 'Scrivi alla lega…': 'Escribe a la liga…', 'Messaggio alla lega': 'Mensaje a la liga', 'Cancella il messaggio': 'Borrar el mensaje', 'Rimuovi': 'Quitar' } : { 'Scrivi alla lega…': 'Write to the league…', 'Messaggio alla lega': 'Message to the league', 'Cancella il messaggio': 'Delete the message', 'Rimuovi': 'Remove' };
  function marchio() {
    document.querySelectorAll('i.marchio:not([data-mt])').forEach(function (i) {
      i.setAttribute('data-mt', '1');
      i.style.cssText = 'background:none;-webkit-mask:none;mask:none;width:auto;height:auto;font-style:normal';
      i.innerHTML = MARCHIO;
    });
  }
  function testi() {
    if (!document.body) return;
    let tw = document.createTreeWalker(document.body, window.NodeFilter.SHOW_TEXT), n;
    while ((n = tw.nextNode())) {
      let v = n.nodeValue;
      const s = v.trim(); let x;
      if (FISSE[s]) x = v.replace(s, FISSE[s]);
      else {
        x = v.replace(/\b(lun|mar|mer|gio|ven|sab|dom) (\d)/g, function (m, g, d) { return GG[g] + ' ' + d; });
        if (ES) x = x.replace('Voto Titano', 'Nota Gibraltar').replace(/^Calcio$/, 'Fútbol')
          .replace(/^(\d+) partecipanti · rose assegnate$/, '$1 participantes · plantillas listas').replace(/^(\d+) partecipanti · in attesa delle rose$/, '$1 participantes · esperando plantillas').replace(/^1 participantes/, '1 participante')
          .replace(/^rosa (\d+)\/25 · (\d+) credit[io]$/, 'plantilla $1/25 · $2 créditos').replace(/ · fantallenatore$/, ' · entrenador')
          .replace(/^(\w{3} \d+\/\d+) alle (\d)/, '$1 a las $2').replace(/^(\d+) · crediti (\d+)$/, '$1 · créditos $2');
        else x = x.replace('Voto Titano', 'Gibraltar Rating').replace(/^Calcio$/, 'Football')
          .replace(/^(\d+) partecipanti · rose assegnate$/, '$1 members · squads set').replace(/^(\d+) partecipanti · in attesa delle rose$/, '$1 members · waiting for squads').replace(/^1 members/, '1 member')
          .replace(/^rosa (\d+)\/25 · (\d+) credit[io]$/, 'squad $1/25 · $2 credits').replace(/ · fantallenatore$/, ' · manager')
          .replace(/^(\w{3} \d+\/\d+) alle (\d)/, '$1 at $2').replace(/^(\d+) · crediti (\d+)$/, '$1 · credits $2');
        if (!ES && /^\d+ª$/.test(s) && n.parentNode && n.parentNode.previousSibling && /round $/.test(n.parentNode.previousSibling.nodeValue || '')) x = s.slice(0, -1);
      }
      if (x !== v) n.nodeValue = x;
    }
    document.querySelectorAll('[placeholder], [aria-label]').forEach(function (e) {
      ['placeholder', 'aria-label'].forEach(function (a) { let v = e.getAttribute(a); if (v && SEGNAPOSTO[v]) e.setAttribute(a, SEGNAPOSTO[v]); });
    });
  }
  function avviso() {
    if (sessionStorage.getItem('mt:avviso') || !document.querySelector('.a-nav')) return; // solo dentro l'app: sul login coprirebbe i tasti
    let a = document.createElement('div');
    a.className = 'mt-avviso';
    a.textContent = ES ? 'Vista previa · tus partidas se guardan en este dispositivo · posiciones y precios provisionales' : 'Preview · your games stay on this device · player roles and prices are provisional';
    a.onclick = function () { a.remove(); };
    document.body.appendChild(a);
    try { sessionStorage.setItem('mt:avviso', '1'); } catch { /* niente */ }
    setTimeout(function () { a.remove(); }, 9000);
  }
  let attesa = false;
  new MutationObserver(function () {
    if (attesa) return;
    attesa = true;
    requestAnimationFrame(function () { attesa = false; marchio(); testi(); avviso(); });
  }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', function () { marchio(); testi(); avviso(); });
})();
