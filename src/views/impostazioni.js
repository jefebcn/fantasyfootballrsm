import * as S from '../state.js';
import { esc, icon, pic, t, lingua } from '../ui.js';
import { tintaLeggibile } from '../colore.js';
import { applyTheme } from '../app.js';
import { CONTATTO, LINGUE, INVITO_PERSONAGGIO, PERSONAGGI_ATTIVI } from '../config.js';
import * as AV from '../notifiche.js';
import { VERSIONE } from '../versione.js';
import * as diagnostica from '../diagnostica.js';
import { scaricaMieiDati } from '../miei-dati.js';
import { misure } from '../schermo.js';
import { apriNuovaPassword } from './nuova-password.js';
import { ricordaPersonaggio } from './personaggio.js';

const row = (ic, title, sub, action = '', cls = '') => `<button class="setting ${cls}" ${action ? `data-act="${action}"` : 'disabled style="cursor:default"'}><i class="ico${typeof ic === 'object' ? ' illus' : ''}">${typeof ic === 'object' ? pic(ic.m, 'menu') : icon(ic)}</i><span class="txt"><b>${title}</b>${sub ? `<span>${sub}</span>` : ''}</span>${action ? icon('chev', 'ic sm chev') : ''}</button>`;
/**
 * Preferenze notifiche. Il permesso lo chiede davvero il browser, e il testo
 * dice fino a dove arrivano: il promemoria ad app aperta scatta all'apertura
 * della dashboard; a telefono chiuso servono le push, che ora hanno la chiave
 * VAPID e quindi l'iscrizione avviene per davvero. Il foglio dice a che punto
 * è QUESTO dispositivo — chiave presente, permesso dato, iscrizione viva sono
 * tre cose diverse — invece di promettere in blocco.
 */
function apriAvvisi(ctx) {
  // getSubscription() e' una promessa, il foglio si disegna subito: si parte da
  // "non iscritto", si chiede, e si ridisegna solo se la risposta cambia le cose.
  let iscritto = false;
  const disegna = () => {
    const d = S.store.get(); const on = d.avvisi !== false;
    const perm = AV.permesso();
    const motivo = AV.motivoNonSupportate();
    ctx.sheet(`<h3>Preferenze notifiche</h3>
      <button class="setting" data-avvisi="${on ? 'off' : 'on'}"><i class="ico">${icon('bell')}</i>
        <span class="txt"><b>Notifiche di Fantatitano</b><span>Il gol di un tuo titolare, la giornata finita coi punti pronti e il promemoria quando manca poco al lock e non hai ancora schierato</span></span>
        <span class="sw${on ? ' on' : ''}"></span></button>
      ${on && perm === 'default' ? `<button class="a-btn" data-avvisi="permesso" style="margin-top:10px">Consenti le notifiche</button>` : ''}
      ${perm === 'denied' ? `<p class="auth-hint">Le notifiche sono bloccate dalle impostazioni del telefono per questo sito: vanno riattivate da lì.</p>` : ''}
      ${motivo === 'ios-nel-browser' ? `<p class="auth-hint avvisi-ios"><b>Su iPhone le notifiche funzionano solo con l'app installata.</b> Tocca <b>Condividi</b> (${esc(AV.doveCondividi().replace(/^Il quadrato/, 'il quadrato').replace(/\.$/, ''))}), poi <b>Aggiungi alla schermata Home</b>, e apri l'app da lì: qui comparirà il bottone per consentirle.</p>` : ''}
      ${motivo === 'browser-senza' ? `<p class="auth-hint">Questo browser non supporta le notifiche: da qui l'avviso arriva solo ad app aperta.</p>` : ''}
      ${on && perm === 'granted' ? `<button class="a-btn sec" data-avvisi="prova" style="margin-top:10px">Mandami una notifica di prova</button>` : ''}
      <p class="auth-hint"><b>Ad app aperta</b> l'avviso arriva${perm === 'granted' ? '' : ' appena dai il permesso'}: si controlla ogni volta che apri la dashboard, e ne arriva uno solo per giornata.</p>
      <p class="auth-hint"><b>A telefono chiuso</b> ${!AV.pushConfigurato()
    ? 'servono le notifiche push, e la chiave non è ancora configurata. Il codice c\'è tutto — i passi che restano sono nelle istruzioni del promemoria — ma finché la chiave manca questa parte è spenta, e preferiamo dirlo che lasciartelo scoprire.'
    : iscritto ? 'questo dispositivo è iscritto alle notifiche push.'
      : perm === 'granted' ? 'le push sono configurate ma questo dispositivo non risulta iscritto: spegni e riaccendi il promemoria qui sopra.'
        : perm === 'denied' ? 'le push sono configurate, ma le notifiche per questo sito sono bloccate dal telefono: finché non le riattivi da lì non arriva niente.'
          : 'le push sono configurate: appena dai il permesso, questo dispositivo si iscrive.'}</p>`);
    const sh = document.getElementById('sheet');
    sh.onclick = async (e) => {
      const b = e.target.closest('[data-avvisi]'); if (!b) return;
      const v = b.dataset.avvisi;
      if (v === 'prova') {
        // Una prova vera, non un finto "ok": se le notifiche non funzionano su
        // questo telefono e' meglio saperlo adesso che la settimana del lock.
        // Dal 15/11 passa dal SERVER, come i promemoria veri (anche nell'app
        // iPhone): se arriva questa, arrivano anche quelle a telefono chiuso.
        // Senza iscrizione sul server resta la prova locale di prima.
        b.disabled = true;
        try {
          const r = await S.notificaDiProva();
          if (r?.spedite) ctx.toast(r.spedite > 1 ? `Notifica mandata a ${r.spedite} dispositivi: guarda il telefono` : 'Notifica mandata: guarda il telefono');
          else if (r?.dispositivi) ctx.toast('Il server non è riuscito a spedirla: riprova fra poco');
          else {
            const fatta = await AV.avvisaFormazione({ giornata: 0, ore: 24 }, { giaAvvisato: null, segna: () => {} });
            ctx.toast(fatta ? 'Avviso mostrato qui. A telefono chiuso: spegni e riaccendi le notifiche qui sopra' : 'Questo dispositivo non risulta iscritto alle notifiche');
          }
        } catch (err) { ctx.toast(err.message || 'Non riesco a mandare la prova'); }
        b.disabled = false;
        return;
      }
      if (v === 'permesso') {
        const esito = await AV.chiediPermesso();
        if (esito === 'granted') await S.iscriviAvvisi().catch(() => { /* push non configurate */ });
        disegna(); riallinea(); return;
      }
      S.store.set({ avvisi: v === 'on' });
      if (v === 'on') {
        if (AV.permesso() === 'default') {
          const esito = await AV.chiediPermesso();
          if (esito === 'granted') await S.iscriviAvvisi().catch(() => {});
        } else if (AV.permesso() === 'granted') { await S.iscriviAvvisi().catch(() => {}); }
      } else { await S.disiscriviAvvisi().catch(() => {}); }
      disegna(); riallinea();
    };
  };
  const riallinea = () => AV.iscrittoPush().then((v) => {
    if (v !== iscritto) { iscritto = v; disegna(); }
  }).catch(() => {});
  disegna();
  riallinea();
}

/**
 * «Il tuo personaggio» (084, Alex 02/12). Il testo del consenso promette il
 * ritiro «dal tuo profilo nell'app»: qui. Le richieste mandate con l'accesso
 * fatto sono gia' dell'account; quella mandata da questo telefono senza
 * accesso si collega da sola; quella mandata altrove (il link nelle storie
 * apre il browser di Instagram) si collega scrivendo il codice FT-XXXX.
 * Il ritiro scrive la data; togliere il disegno dall'app resta un passo di
 * chi amministra (la console lo segnala), entro i 7 giorni promessi.
 */
let pers = null;          // le mie richieste; null finche' non arrivano, o senza la 084
let persDi = null;        // di quale account sono
let persConferma = null;  // la richiesta per cui si sta chiedendo «sei sicuro?»
const provati = new Set(); // codici di questo telefono gia' tentati: uno sbagliato non si ritenta a ogni visita
const dataBreve = (d) => new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' });
const viva = (a) => !a.ritirato_at && a.stato !== 'respinto';
function statoPers(a) {
  if (a.ritirato_at) return `Richiesta annullata il ${dataBreve(a.ritirato_at)}`;
  if (a.stato === 'verificato') return PERSONAGGI_ATTIVI[a.player_id] ? 'Attivo: è nell\'app al posto dell\'avatar' : 'Verificato: lo stiamo disegnando';
  if (a.stato === 'respinto') return 'Non siamo riusciti a verificarla';
  return 'In attesa di verifica: manda il codice a @fantatitano su Instagram';
}
function persSotto() {
  const l = pers || [];
  const a = l.find(viva) || l[0];
  return a ? statoPers(a) : 'Chiedilo, o collega la richiesta che hai già mandato';
}
async function caricaPers() {
  const io = S.currentUser()?.id || null;
  if (!io || persDi === io) return false;
  const lista = await S.mieiPersonaggi().catch(() => null);
  if (!lista) return false;
  pers = lista; persDi = io;
  const mio = ricordaPersonaggio();
  if (mio?.codice && !mio.inCorso && !provati.has(mio.codice) && !lista.some((a) => a.codice === mio.codice)) {
    provati.add(mio.codice);
    const r = await S.collegaPersonaggio(mio.codice).catch(() => null);
    if (r?.ok) pers = (await S.mieiPersonaggi().catch(() => null)) || pers;
  }
  return true;
}
function apriPersonaggio(ctx, dopo) {
  const disegna = (msg = '') => {
    const lista = pers || [];
    const vive = lista.filter(viva);
    ctx.sheet(`<h3>Il tuo personaggio</h3>
      ${lista.map((a) => `<div class="pf-pg${a.ritirato_at ? ' via' : ''}">
          <b>${esc(a.nome)}${a.squadra ? ` <span>· ${esc(a.squadra)}</span>` : ''}</b>
          <span class="pf-pg-st">${esc(statoPers(a))}</span>
          <span class="small muted">Codice <b class="mono">${esc(a.codice || '—')}</b> · inviata il ${dataBreve(a.created_at)}</span>
          ${!a.ritirato_at && a.stato === 'verificato' && PERSONAGGI_ATTIVI[a.player_id]
    ? `<a class="a-btn" href="#/giocatore/${esc(a.player_id)}">Guarda il tuo personaggio</a>` : ''}
          ${a.ritirato_at ? '' : persConferma === a.id
    ? `<p class="auth-hint">Vuoi davvero annullarla? Entro 7 giorni il personaggio sparisce dall'app e torna l'avatar di sempre. Per riaverlo serve una richiesta nuova.</p>
             <div class="pf-pg-az"><button class="a-btn danger" data-pg="ritira-si" data-id="${a.id}">Sì, annulla la richiesta</button><button class="a-btn sec" data-pg="tieni">No, la tengo</button></div>`
    : `<button class="a-btn sec" data-pg="ritira" data-id="${a.id}">Annulla la richiesta</button>`}
        </div>`).join('')}
      ${vive.length ? '' : `${lista.length ? '' : '<p class="auth-hint">Giochi nel campionato del Titano? Ti disegniamo un personaggio a fumetto che ti somiglia, con la maglia della tua squadra. Gratis.</p>'}
        <a class="a-btn" href="#/personaggio">${lista.length ? 'Fai una richiesta nuova' : 'Chiedi il tuo personaggio'}</a>
        <label class="lbl" for="pg-cod" style="margin-top:16px">L'hai già chiesto dal link, senza accesso? Scrivi il codice che hai ricevuto</label>
        <input class="field-input mono" id="pg-cod" placeholder="FT-XXXX" maxlength="8" autocapitalize="characters" autocomplete="off" spellcheck="false">
        ${msg ? `<p class="auth-hint pf-pg-msg" role="alert">${esc(msg)}</p>` : ''}
        <button class="a-btn sec" data-pg="collega" style="margin-top:10px">Collega la richiesta</button>`}
      <p class="auth-hint">Annullarla non costa niente e non ha conseguenze. Puoi farlo anche scrivendo a @fantatitano su Instagram o a support@fantatitano.site.</p>`);
    const sh = document.getElementById('sheet');
    sh.onclick = async (e) => {
      const b = e.target.closest('[data-pg]'); if (!b) return;
      const v = b.dataset.pg; const id = Number(b.dataset.id);
      if (v === 'ritira') { persConferma = id; disegna(); return; }
      if (v === 'tieni') { persConferma = null; disegna(); return; }
      b.disabled = true;
      if (v === 'ritira-si') {
        try {
          const q = await S.ritiraPersonaggio(id);
          pers = pers.map((a) => (a.id === id ? { ...a, ritirato_at: q || new Date().toISOString() } : a));
          persConferma = null; disegna(); dopo();
          ctx.toast('Richiesta annullata: entro 7 giorni torna l\'avatar di sempre');
        } catch (err) { b.disabled = false; ctx.toast(err.message || 'Non è stato possibile annullarla: riprova'); }
        return;
      }
      if (v === 'collega') {
        const c = document.getElementById('pg-cod')?.value || '';
        if (!c.trim()) { b.disabled = false; disegna('Scrivi il codice che hai ricevuto, tipo FT-AB12'); return; }
        try {
          const r = await S.collegaPersonaggio(c);
          if (!r?.ok) { disegna(r?.motivo || 'Codice non trovato'); return; }
          pers = (await S.mieiPersonaggi().catch(() => null)) || pers;
          disegna(); dopo(); ctx.toast('Richiesta collegata al tuo account');
        } catch (err) { disegna(err.message || 'Non è stato possibile collegarla: riprova'); }
      }
    };
  };
  persConferma = null;
  disegna();
}

const group = (title, inner) => `<section class="group"><h3>${title}</h3>${inner}</section>`;

/** Il sottotitolo della riga nel profilo: guarda la preferenza e il permesso,
 *  che è quello che l'utente può cambiare da qui. */
const avvisiSottotitolo = (d) => {
  const on = d.avvisi !== false;
  const perm = AV.permesso();
  if (!on) return 'Spenti';
  if (perm === 'granted') return 'Promemoria della formazione attivi';
  if (perm === 'denied') return 'Bloccati dal telefono';
  // "Da attivare" su un iPhone dentro Safari era una promessa senza bottone.
  if (AV.motivoNonSupportate() === 'ios-nel-browser') return 'Installa l\'app sulla schermata Home per attivarli';
  return 'Da attivare';
};

export const impostazioni = {
  title: 'Profilo', appbar: 'back', sub: () => 'Account, preferenze e privacy',
  render() {
    const d = S.store.get(); const u = S.currentUser(); const p = S.profileInfo(); const me = S.me();

    const ruolo = p?.is_judge ? 'Giudice Dati' : me?.role === 'admin' ? 'Amministratore di lega' : me ? 'Fantallenatore' : 'Nessuna lega';
    const iniziale = (p?.display_name || u?.email || '?').trim()[0]?.toUpperCase() || '?';
    const tinta = tintaLeggibile(me?.color);

    const testa = `<div class="pf-testa">
      <!-- Il colore della squadra e' assegnato a caso alla creazione, e su una
           tinta chiara (l'oro del listone dei colori) l'iniziale bianca fissa
           scendeva a 2,38 di contrasto. Qui vale la stessa regola degli
           stemmi: tintaLeggibile() sceglie l'inchiostro e sposta il fondo
           quanto basta. -->
      <span class="pf-av" style="--c:${tinta.fondo};color:${tinta.inchiostro}">${esc(iniziale)}</span>
      <div class="pf-dati">
        <span class="pf-et">E-mail</span><b>${esc(u?.email || '—')}</b>
        <span class="pf-et">Nome</span><b>${esc(p?.display_name || '—')}</b>
        <span class="pf-et">Profilo</span><b>${esc(ruolo)}</b>
      </div>
      <button class="pf-pen" data-act="name" aria-label="Cambia nome">${icon('edit', 'ic sm')}</button>
    </div>`;

    const generale = group('Generale', `
      ${row('book', 'Come si gioca', 'La guida di TITO in tre passi', 'guida')}
      ${row('globe', t('Impostazione lingua'), LINGUE.find(([k]) => k === lingua())?.[1] || 'Italiano', 'lingua')}
      ${row('bell', 'Preferenze notifiche', avvisiSottotitolo(d), 'avvisi')}
      ${row('chat', 'Contattaci', CONTATTO || 'Indirizzo non ancora impostato', 'contatto')}
      ${CONTATTO ? row('star', 'Sponsor e collaborazioni', 'Per proporre uno sponsor, una collaborazione o chiedere informazioni', 'collabora') : ''}
      ${row('gear', 'Impostazioni avanzate', 'Tema, lega, server e diagnostica', 'avanzate')}`);

    // la riga resta anche a invito spento: chi ha una richiesta deve poterla ritirare
    const personaggio = u && (INVITO_PERSONAGGIO || pers?.length)
      ? group('Personaggio', row('shirt', 'Il tuo personaggio', persSotto(), 'personaggio')) : '';

    const conto = group('Account', `
      ${row('shield', 'Privacy e dati', 'Cosa salva l\'app, chi lo vede, come si cancella', 'privacy')}
      ${row('down', 'Scarica i tuoi dati', 'Un file con account, squadra, rosa e formazioni', 'esporta')}
      ${row('warn', 'Segnala un problema', diagnostica.quantiErrori() ? `${diagnostica.quantiErrori()} errori in questa sessione` : 'Manda com\'è fatto il telefono e cos\'è andato storto', 'segnala')}
      ${row('book', 'Termini d\'uso', 'Com\'è fatto il gioco e cosa ci si aspetta', 'termini')}
      ${row('lock', 'Cookie e memoria locale', 'Nessun cookie: cosa resta su questo telefono', 'archiviazione')}
      ${row('img', 'Licenze e crediti', 'Da dove vengono dati, immagini e codice', 'licenze')}
      ${S.authKind() === 'clerk' ? row('gear', 'Gestisci account', 'Nome, e-mail, password e accessi collegati', 'clerk-profile')
    : row('lock', 'Cambia password', 'Imposta una nuova password per questo account', 'password')}
      ${row('out', 'Esci', 'Torni alla schermata di accesso', 'logout', 'danger')}
      ${row('trash', 'Cancella il profilo', 'Via account, squadre, rose e formazioni. Non si torna indietro', 'elimina-profilo', 'danger')}`);

    return `<main class="a-body">${testa}${generale}${personaggio}${conto}
      <p class="auth-foot">Versione ${VERSIONE} · motore ${S.rules().engineVersion}<br>FANTATITANO™ · marchio depositato</p></main>`;
  },

  mount(root, ctx) {
    const prompt2 = (title, label, attrs, onSave, nota = '') => {
      ctx.sheet(`<h3>${title}</h3><label class="lbl" for="pv">${label}</label><input class="field-input" id="pv" ${attrs}>${nota ? `<p class="auth-hint" style="margin:8px 0 0">${nota}</p>` : ''}<button class="a-btn" id="pv-save" style="margin-top:12px">Salva</button>`);
      document.getElementById('pv-save').onclick = () => onSave(document.getElementById('pv').value.trim());
    };
    // le richieste del personaggio arrivano dopo: si aggiorna solo il sottotitolo
    const aggiornaPers = () => {
      const r = root.querySelector('[data-act="personaggio"] .txt span');
      if (r) r.textContent = persSotto(); else if (pers?.length && root.querySelector('.pf-testa')) ctx.render(); // la stessa mount serve anche le avanzate
    };
    caricaPers().then((nuove) => { if (nuove) aggiornaPers(); });
    root.querySelector('main').addEventListener('click', async (e) => {
      // button[data-theme] e non [data-theme]: applyTheme() scrive data-theme
      // sull'<html>, quindi closest('[data-theme]') risaliva fino alla radice
      // e trovava SEMPRE qualcosa. Ogni tocco su una riga delle impostazioni
      // veniva preso per un cambio di tema e la funzione tornava subito:
      // con il tema su Chiaro o Scuro NESSUNA riga funzionava piu' — ne'
      // Privacy, ne' Lingua, ne' il server, ne' il caricamento delle giornate.
      // Con il tema su "Sistema" l'attributo non c'e' e sembrava tutto a posto,
      // ed e' per questo che non salta all'occhio.
      const tema = e.target.closest('button[data-theme]'); if (tema) { S.store.set({ theme: tema.dataset.theme }); applyTheme(); return; }
      const a = e.target.closest('[data-act]'); if (!a) return;
      const act = a.dataset.act;
      if (act === 'logout') { await S.signOut(); ctx.go('login'); return; }
      if (act === 'personaggio') { apriPersonaggio(ctx, aggiornaPers); return; }
      if (act === 'avanzate') { ctx.go('impostazioni/avanzate'); return; }
      if (act === 'guida') { ctx.go('guida'); return; }
      if (act === 'sfondo') { S.store.set({ sfondoFoto: !S.store.get().sfondoFoto }); ctx.render(); return; }
      if (act === 'privacy') { ctx.go('privacy'); return; }
      if (act === 'licenze') { ctx.go('licenze'); return; }
      // le schede tecniche solo a chi amministra, anche se il tasto arrivasse da altrove
      if (['server', 'diagnostica', 'schermo'].includes(act) && !S.isAdmin()) return;
      if (act === 'esporta') {
        // Il file si costruisce qui e non passa da nessun server: e' roba tua,
        // non c'e' motivo di farla viaggiare per consegnartela.
        const dati = scaricaMieiDati();
        const quante = dati.legaAperta ? dati.legaAperta.formazioniConsegnate.length : 0;
        ctx.toast(`Scaricato: ${dati.legheACuiPartecipi.length} leghe, ${quante} formazioni`);
        return;
      }
      if (act === 'segnala') {
        const testo = diagnostica.rapporto({ versione: await diagnostica.versioneInCache() });
        if (CONTATTO) {
          location.href = `mailto:${CONTATTO}?subject=${encodeURIComponent('Fantatitano — segnalazione')}`
            + `&body=${encodeURIComponent(testo)}`;
          return;
        }
        // Senza un indirizzo a cui mandarlo, almeno te lo mettiamo negli
        // appunti: cosi' lo incolli dove vuoi invece di non poterlo dare a
        // nessuno.
        try { await navigator.clipboard.writeText(testo); ctx.toast('Segnalazione copiata'); }
        catch { ctx.sheet(`<h3>Segnalazione</h3><pre class="sm-link">${esc(testo)}</pre>`); }
        return;
      }
      if (act === 'elimina-profilo') {
        ctx.sheet(`<h3>Cancellare il profilo?</h3>
          <p class="auth-hint">Spariscono account, squadre in ogni lega, rose, formazioni consegnate e contestazioni.
          Le leghe in cui sei rimasto solo se ne vanno con te. <b>Non si torna indietro.</b></p>
          <p class="auth-hint">Resta il registro delle modifiche ai voti, senza più il tuo nome attaccato:
          è la prova di come è venuto fuori un punteggio e serve agli altri della lega.</p>
          <button class="a-btn sec" data-conferma="no" style="margin-top:10px">Lascia stare</button>
          <button class="a-btn danger" data-conferma="si" style="margin-top:8px">Sì, cancella tutto</button>`);
        const foglio = document.getElementById('sheet');
        foglio.onclick = async (ev) => {
          const b = ev.target.closest('[data-conferma]'); if (!b) return;
          if (b.dataset.conferma === 'no') { ctx.sheet(''); return; }
          try {
            // entrato con Apple: prima si chiude l'accesso presso Apple
            try { await S.revocaAppleSeServe(); } catch (e) {
              if (S.appleAnnullato(e)) { ctx.toast('Per cancellare l\'account conferma con Apple'); return; }
            }
            const esito = await S.eliminaProfilo();
            ctx.toast(esito || 'Profilo cancellato');
            await S.signOut();
          } catch (err) { ctx.toast(err?.message || 'Non è stato possibile cancellare'); }
        };
        return;
      }
      if (act === 'termini') { ctx.go('termini'); return; }
      if (act === 'lock-cal') {
        // Il calendario dei lock lo scrive solo il Giudice Dati: se manca, un
        // amministratore di lega puo' accorgersene ma non rimediare, e il
        // messaggio deve dire a chi tocca invece di lasciarlo indovinare.
        const n = S.lockDaSistemare();
        if (!n) { ctx.sheet(`<h3>Calendario dei lock</h3><p class="auth-hint">Tutte le 30 giornate sul server hanno la stessa data di chiusura che usa l'app. È così che deve stare.</p>`); return; }
        if (S.isJudge()) {
          ctx.sheet(`<h3>Calendario dei lock</h3><p class="auth-hint">${n} giornate sul server hanno una data di chiusura diversa da quella dell'app. Finché è così, le formazioni degli avversari non si vedono quando dovrebbero.</p>
            <button class="a-btn" id="allinea" style="margin-top:12px">${icon('check', 'ic sm')}Allinea ora</button>`);
          document.getElementById('allinea').onclick = async (ev) => {
            ev.target.disabled = true;
            try { const q = await S.sincronizzaLock({ forza: true }); ctx.sheet(null); ctx.toast(`Allineate ${q} giornate`); }
            catch (err) { ctx.toast(err.message || 'Non è stato possibile allineare'); }
            ctx.render();
          };
          return;
        }
        // Per chi non e' giudice non c'e' un comando da incollare: il
        // calendario arriva con la migrazione 012, e se qui manca e' il
        // progetto a non averla, non l'utente a dover fare qualcosa. Il foglio
        // con l'SQL da copiare c'era, ed era una cosa da non dare in mano a
        // chi crea una lega.
        ctx.sheet(`<h3>Calendario dei lock</h3><p class="auth-hint">${n} giornate sul server hanno una data di chiusura diversa da quella dell'app. Finché è così, le formazioni degli avversari non si vedono quando dovrebbero.</p>
          <p class="auth-hint">Non dipende da te: il calendario si installa con il database (migrazione <code>012-calendario-lock.sql</code>) e si allinea da sé quando il Giudice Dati apre l'app. Se resta così, segnalalo a chi gestisce il progetto.</p>`);
        return;
      }
      if (act === 'archiviazione') { ctx.go('archiviazione'); return; }
      if (act === 'licenze') { ctx.go('licenze'); return; }
      if (act === 'lingua') {
        // Cambiare lingua ricarica l'app (src/lingua.js): i testi si scrivono
        // una volta sola, e ricaricare e' l'unico modo di riscriverli tutti.
        ctx.sheet(`<h3>${t('Lingua')}</h3>${LINGUE.map(([k, l]) => `<button class="setting${k === lingua() ? ' on' : ''}" data-lingua="${k}" aria-pressed="${k === lingua()}"><i class="ico">${k === lingua() ? icon('check') : ''}</i><span class="txt"><b>${l}</b></span></button>`).join('')}
          <p class="auth-hint">${t('La lingua dell\'app. Cambiandola l\'app si ricarica.')} ${lingua() === 'it' ? '' : t('Alcune parti (regolamento, privacy e termini, notizie) sono ancora in italiano.')}</p>`);
        const sh = document.getElementById('sheet');
        if (sh) sh.onclick = (e) => {
          const b = e.target.closest('[data-lingua]'); if (!b) return;
          if (b.dataset.lingua === lingua()) { ctx.sheet(null); return; }
          S.store.set({ lingua: b.dataset.lingua });
          location.reload();
        };
        return;
      }
      // Sponsor e collaborazioni (Alex, 1/12): stesso indirizzo di Contattaci, oggetto suo
      if (act === 'collabora' && CONTATTO) {
        location.href = `mailto:${CONTATTO}?subject=${encodeURIComponent('Fantatitano — sponsor e collaborazioni')}`;
        return;
      }
      if (act === 'contatto') {
        if (CONTATTO) { location.href = `mailto:${CONTATTO}?subject=${encodeURIComponent('Fantatitano')}`; return; }
        ctx.sheet(`<h3>Contattaci</h3><p class="auth-hint">Non c'è ancora un indirizzo a cui scrivere: si imposta in <code>src/config.js</code>, alla voce <code>CONTATTO</code>. Finché resta vuoto questa voce non manda niente, invece di aprire una mail verso il nulla.</p>`);
        return;
      }
      if (act === 'avvisi') { apriAvvisi(ctx); return; }
      if (act === 'clerk-profile') { S.clerkProfile(); return; }
      if (act === 'lega') { ctx.go('lega'); return; }
      if (act === 'leghe') { ctx.go('leghe'); return; }
      if (act === 'regolamento') { ctx.go('regolamento'); return; }
      if (act === 'admin') { ctx.go('admin'); return; }
      if (act === 'diagnostica') {
        ctx.sheet('<h3>Diagnostica accessi</h3><p class="auth-hint">Lettura in corso dal progetto\u2026</p>');
        let esiti; try { esiti = await S.checkSetup(); } catch (err) { ctx.sheet(`<h3>Diagnostica accessi</h3><p class="auth-hint">${esc(err?.message || String(err))}</p>`); return; }
        const segno = { ok: '\u2713', attenzione: '!', errore: '\u2715', info: 'i' };
        ctx.sheet(`<h3>Diagnostica accessi</h3>
          <div class="diag">${esiti.map((r) => `<div class="d-r ${r.livello}"><i>${segno[r.livello]}</i><span><b>${esc(r.voce)}</b><span>${esc(r.esito)}</span>${r.dove ? `<small>${esc(r.dove)}</small>` : ''}</span></div>`).join('')}</div>
          <p class="auth-hint">Gli interruttori stanno nel pannello Supabase: qui si legge soltanto come sono messi adesso.</p>`);
        return;
      }
      if (act === 'schermo') {
        // I numeri veri del telefono: nel sandbox Chromium dvh, lvh e svh
        // coincidono sempre e le tacche non esistono, quindi la fascia
        // scoperta in fondo si vede solo da qui.
        const { righe, testo } = await misure();
        ctx.sheet(`<h3>Misure dello schermo</h3>
          <div class="diag">${righe.map(([k, v]) => `<div class="d-r info"><i>i</i><span><b>${esc(k)}</b><span>${esc(String(v))}</span></span></div>`).join('')}</div>
          <button class="a-btn sec" id="mis-copia" style="margin-top:12px">Copia le misure</button>
          <p class="auth-hint">«Scoperto sotto» è quanto resta fra la barra in basso e il bordo dello schermo: deve essere <b>0</b>. Le tacche sono lo spazio che il telefono si tiene per l'isola e per la barretta di casa.</p>`);
        document.getElementById('mis-copia').onclick = async () => {
          try { await navigator.clipboard.writeText(testo); ctx.toast('Misure copiate'); }
          catch { ctx.toast('Copia non permessa: fai uno screenshot'); }
        };
        return;
      }
      if (act === 'server') {
        ctx.sheet(`<h3>Server della lega</h3><p class="auth-hint">Valori pubblici del progetto Supabase (Settings → API). Cambiarli scollega questo dispositivo dalla lega attuale.</p>
          <label class="lbl" for="sv-url" style="margin-top:8px">Project URL</label><input class="field-input" id="sv-url" value="${esc(S.serverUrl() || '')}" autocomplete="off">
          <label class="lbl" for="sv-key" style="margin-top:8px">Publishable / anon key</label><input class="field-input" id="sv-key" placeholder="lascia vuoto per non cambiarla" autocomplete="off">
          <button class="a-btn" id="sv-save" style="margin-top:12px">Collega</button>`);
        document.getElementById('sv-save').onclick = () => {
          const url = document.getElementById('sv-url').value.trim().replace(/\/$/, ''); const key = document.getElementById('sv-key').value.trim() || S.serverKey();
          if (!/^https:\/\/.+\.supabase\.co$/.test(url) || !key || key.length < 20) { ctx.toast('URL o chiave non validi'); return; }
          S.setSupabaseConfig(url, key);
        };
        return;
      }
      if (act === 'seed') {
        // Le giornate gia' in lega non si ricaricano: lo decide state.js, qui
        // si dice solo cosa e' successo. Premerlo due volte non fa danno.
        const mancanti = S.gareDaCaricare();
        if (!mancanti.length) { ctx.toast('I referti sono già tutti in lega'); return; }
        const gio = S.giornateDi(mancanti);
        if (!confirm(`Caricare in lega i referti ufficiali di ${mancanti.length === 1 ? 'una partita' : `${mancanti.length} partite`} (${gio.length === 1 ? `giornata ${gio[0]}` : `giornate ${gio.join(', ')}`})? Formazioni, marcatori, assist e cartellini veri.`)) return;
        try { const e = await S.caricaRefertiMancanti(); ctx.toast(`Caricati: ${e.eventi} eventi, ${e.presenze} presenze`); } catch (err) { ctx.toast(err.message); }
        return;
      }
      if (act === 'riallinea') {
        const gare = S.refertiDaAggiornare();
        if (!gare.length) { ctx.toast('In lega i referti sono già come quelli ufficiali'); return; }
        const nomi = gare.map((id) => { const m = S.match(id); return `${m.matchday}ª ${S.clubsById.get(m.homeClubId)?.name || m.homeClubId}–${S.clubsById.get(m.awayClubId)?.name || m.awayClubId}`; });
        if (!confirm(`È stato completato il referto di ${gare.length === 1 ? 'una partita' : `${gare.length} partite`}:\n${nomi.join('\n')}\n\nRiscriverle in lega col referto? Eventuali modifiche fatte a mano su queste partite si perdono.`)) return;
        try { const e = await S.aggiornaReferti(); ctx.toast(`Aggiornate ${e.gare.length === 1 ? 'una partita' : `${e.gare.length} partite`}: ${e.presenze} presenze, ${e.eventi} eventi`); } catch (err) { ctx.toast(err.message); }
        return;
      }
      if (act === 'password') { apriNuovaPassword({ sheet: ctx.sheet, toast: ctx.toast }); return; }
      if (act === 'name') { prompt2('Cambia nome', 'Come ti chiami', `maxlength="24" value="${esc(S.profileInfo()?.display_name || '')}"`, async (v) => { if (!v) { ctx.toast('Scrivi un nome'); return; } try { await S.updateDisplayName(v); ctx.sheet(null); ctx.toast('Nome aggiornato'); } catch (err) { ctx.toast(err.message); } },
        'E\' il nome che si vede in tutte le tue leghe: nel menu, sulla scheda dello scontro e in classifica.'); }
    });
  },
};

/** Tutto il tecnico che prima stava in mezzo ai dati dell'account. */
export const avanzate = {
  title: 'Impostazioni avanzate', appbar: 'back', sub: () => 'Tema, lega, server e diagnostica',
  render() {
    const d = S.store.get(); const p = S.profileInfo();

    const look = group('Aspetto', `<div class="a-card"><label class="lbl">Tema</label><div class="seg">${[['system', 'Sistema'], ['light', 'Chiaro'], ['dark', 'Scuro']].map(([k, l]) => `<button class="${d.theme === k ? 'on' : ''}" data-theme="${k}">${l}</button>`).join('')}</div></div>
      <button class="setting" data-act="sfondo"><i class="ico">${icon('img')}</i>
        <span class="txt"><b>Foto in copertina</b><span>Il Titano con le tre torri dietro la squadra, invece della tinta piena</span></span>
        <span class="sw${d.sfondoFoto ? ' on' : ''}"></span></button>`);

    const league = S.hasLeague() ? group('Lega', `
      ${row({ m: 'squadre' }, esc(S.base.league.name), `${S.base.managers.length} partecipanti${S.base.league.inviteCode ? ` · codice ${esc(S.base.league.inviteCode)}` : ''}`, 'lega')}
      ${row({ m: 'leghe' }, 'Cambia o crea lega', `${S.myLeagues().length} ${S.myLeagues().length === 1 ? 'lega' : 'leghe'} · entra con un codice invito`, 'leghe')}
      ${row({ m: 'guide' }, 'Regole del gioco', 'Voto Titano, bonus, soglie di conversione', 'regolamento')}`)
      : group('Lega', row({ m: 'leghe' }, 'Entra in una lega', 'Crea la tua oppure usa un codice invito', 'leghe'));

    const judge = p?.is_judge ? group('Giudice Dati', `
      ${row({ m: 'voti' }, 'Inserisci eventi', `Giornata ${S.currentMatchday()}`, 'admin')}
      ${row({ m: 'statistiche' }, 'Carica i referti mancanti', 'Succede da solo all\'apertura: qui si forza a mano', 'seed')}
      ${(() => { const n = S.refertiDaAggiornare().length; return row({ m: 'statistiche' }, 'Aggiorna i referti cambiati',
    n ? `${n === 1 ? 'Una partita diversa' : `${n} partite diverse`} dal referto ufficiale` : 'In lega come nei referti ufficiali', 'riallinea'); })()}`) : '';

    // Le righe tecniche (server, diagnostica, misure) le vede solo chi
    // amministra l'app: Alex, 13/10, non vuole in vetrina che server si usa.
    const tecnico = S.isAdmin();
    const data = group('Dati', `
      ${row({ m: 'quotazioni' }, 'Da dove vengono i dati', 'Lega, formazioni e voti sul nostro server; listone e calendario generati dall\'app')}
      ${row('shield', 'Atleti e società', 'Nomi e statistiche dai referti pubblici: i dettagli in Licenze', 'licenze')}
      ${S.isLeagueAdmin() ? row('clock', 'Calendario dei lock',
    S.lockDaSistemare() === 0 ? 'Allineato: il server chiude le formazioni quando le chiude l\'app'
      : `${S.lockDaSistemare()} giornate da allineare — toccami`, 'lock-cal',
    S.lockDaSistemare() === 0 ? '' : 'danger') : ''}
      ${tecnico ? `${row('gear', 'Server della lega', esc(S.serverHost() || '—'), 'server')}
      ${row('shield', 'Diagnostica accessi', 'Controlla sul progetto cosa manca ancora per far entrare la gente', 'diagnostica')}
      ${row('calc', 'Misure dello schermo', 'Quanto occupa davvero l\'app su questo telefono, tacche comprese', 'schermo')}` : ''}`);

    return `<main class="a-body">${look}${league}${judge}${data}
      <p class="auth-foot">Versione ${VERSIONE} · motore ${S.rules().engineVersion}<br>FANTATITANO™ · marchio depositato</p></main>`;
  },
  mount: (root, ctx) => impostazioni.mount(root, ctx),
};
