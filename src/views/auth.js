import * as S from '../state.js';
import { esc, icon, logo, marchio, t } from '../ui.js';
import { ETA_MINIMA } from '../config.js';
import { erroreRegole } from '../password.js';
import { suggerisciEmail } from '../email-refusi.js';

let tab = 'in';            // 'in' | 'up' | 'link'
let pending = null;        // { email, kind: 'confirm' | 'link' }
let busy = false;
let notice = null;         // { kind: 'ok' | 'err', text }
let emailGia = null;        // l'e-mail che ha gia' un account: la si rimette in «Accedi»
// Quello che si era scritto, rimesso nei campi quando un errore ridisegna la
// schermata: prima ogni «password non corretta» svuotava anche l'e-mail (e il
// nome all'iscrizione), e si ricominciava da capo. La password no: si riscrive.
let scritti = {};
// L'e-mail per cui si e' risposto «No, è giusta» a «Intendevi …?».
let refusoOk = null;

let pendingTab = null;
/** Consente a un'altra vista di aprire l'accesso già sulla scheda giusta. */
export function prepareLogin(scheda) { pendingTab = scheda; }
export function resetLogin() { tab = pendingTab || 'in'; pendingTab = null; pending = null; busy = false; notice = null; }
const valid = (e) => /.+@.+\..+/.test(e);
const field = (id, label, attrs = '') => `<label class="lbl" for="${id}">${label}</label><input class="field-input" id="${id}" ${attrs}>`;
/** Campo della schermata d'accesso: etichetta dentro al campo, come nel modello. */
const campo = (id, ph, attrs = '', extra = '') => `<div class="campo">${extra}<input id="${id}" placeholder="${ph}" ${attrs}></div>`;

/**
 * Chi crea l'account deve poter leggere le regole PRIMA, non cercarle dopo:
 * l'eta' minima stava solo nei termini, e nessuna schermata d'iscrizione li
 * nominava. Le pagine sono quelle statiche, perche' chi non ha un account non
 * arriva alle rotte interne dell'app.
 */
const legale = () => `<p class="nota legale">${t('Creando l\'account confermi di avere almeno {eta} anni e accetti i <a href="termini.html" target="_blank" rel="noopener">Termini</a> e l\'<a href="privacy.html" target="_blank" rel="noopener">Informativa privacy</a>.', { eta: ETA_MINIMA })}</p>`;

const RICORDA = 'fcs:email';
const emailRicordata = () => { try { return localStorage.getItem(RICORDA) || ''; } catch { return ''; } };

export const login = {
  title: 'Accedi', appbar: 'none', nav: false,
  render() {
    if (S.authKind() === 'clerk') return `<main class="a-body auth">
      <div class="auth-hero">${logo('auth-mark')}
        <h1>Fanta<em>titano</em></h1>
        <p>${t('Voto Titano — il fantacalcio del Titano, senza pagelle.')}</p></div>
      <div class="a-card auth-card clerk-card"><div id="clerk-slot"><div class="skel" style="height:280px"></div></div></div>
    </main>`;
    const titolo = pending ? t('Controlla la posta') : tab === 'up' ? t('Registrati') : tab === 'link' ? t('Entra col link') : t('Accedi');
    return `<main class="a-body auth2">
      <div class="sfondo">
        <img src="media/sfondo-accesso.jpg" alt="" fetchpriority="high" decoding="async">
        <i class="velo"></i>
      </div>
      <div class="contenuto">
        <div class="testata">${marchio()}</div>
        <h1 class="tit">${titolo}</h1>
        ${/* Chi arriva da un link d'invito deve sapere perche' gli si chiede
              un account prima della lega, e che il codice non lo deve
              ricopiare: se no pensa di aver sbagliato link. */
    !pending && S.invitoInSospeso() ? `<div class="avviso ok invito">${icon('check', 'ic sm')}<span>${t('Ti hanno invitato in una lega (codice <b>{codice}</b>). Entra col tuo account o creane uno: il codice lo tengo io, e dopo ti porto dentro.', { codice: esc(S.invitoInSospeso()) })}</span></div>` : ''}
        ${notice ? `<div class="avviso ${notice.kind}">${icon(notice.kind === 'ok' ? 'check' : 'warn', 'ic sm')}<span>${esc(notice.text)}</span></div>` : ''}
        ${pending ? pendingPanel() : tab === 'link' ? linkPanel() : credentialsPanel()}
        ${pending ? '' : socialBlock()}
        ${pending ? '' : `<p class="passa">${tab === 'up'
          ? t('Hai già un account? <button data-tab="in">Accedi</button>')
          : t('Non hai ancora un account? <button data-tab="up">Registrati</button>')}</p>`}
      </div>
    </main>`;
  },
  mount(root, ctx) {
    busy = false;
    const slot = root.querySelector('#clerk-slot');
    if (slot) { slot.innerHTML = ''; S.clerkMount(slot, 'sign-in'); return; }
    const val = (s) => root.querySelector(s)?.value.trim() || '';
    const setBusy = (on, label) => { busy = on; const b = root.querySelector('#primary'); if (b) { b.disabled = on; b.dataset.label ||= b.textContent; b.textContent = on ? label : b.dataset.label; } };
    const fail = (e) => { scritti = { email: val('#email'), name: val('#name') }; notice = { kind: 'err', text: t(e.message || String(e)) }; ctx.render(); };

    root.querySelector('main').addEventListener('click', async (e) => {
      const tb = e.target.closest('[data-tab]'); if (tb) { tab = tb.dataset.tab; notice = null; ctx.render(); return; }
      const ap = e.target.closest('#apple');
      if (ap) {
        notice = null; ap.disabled = true;
        try { await S.signInWithApple(); } catch (err) { ap.disabled = false; if (!S.appleAnnullato(err)) fail(err); }
        return;
      }
      const sp = e.target.closest('[data-provider]');
      if (sp) { notice = null; sp.disabled = true; try { await S.signInWithProvider(sp.dataset.provider); } catch (err) { sp.disabled = false; fail(err); } return; }
      if (e.target.closest('#again')) { pending = null; notice = null; ctx.render(); return; }
      if (e.target.closest('#resend')) {
        try { pending.kind === 'confirm' ? await S.resendConfirmation(pending.email) : await S.signInLink(pending.email); notice = { kind: 'ok', text: t('E-mail rimandata.') }; ctx.render(); } catch (err) { fail(err); }
        return;
      }
      const occhio = e.target.closest('#vedi');
      if (occhio) { const c = root.querySelector('#password'); if (c) { const visibile = c.type === 'text'; c.type = visibile ? 'password' : 'text'; occhio.setAttribute('aria-label', visibile ? t('Mostra la password') : t('Nascondi la password')); } return; }
      if (e.target.closest('#vailink')) { tab = 'link'; notice = null; ctx.render(); return; }
      if (e.target.closest('#forgot')) {
        const email = val('#email'); if (!valid(email)) { fail(new Error('Scrivi prima la tua e-mail.')); return; }
        try { await S.resetPassword(email); scritti = { email }; notice = { kind: 'ok', text: t('Link mandato a {email}. Aprilo e scegli subito la password nuova: l\'app te la chiede appena entri. Il link vale una volta sola.', { email }) }; ctx.render(); } catch (err) { fail(err); }
        return;
      }
      const rf = e.target.closest('[data-refuso]');
      if (rf) {
        const box = rf.closest('.refuso'); const campoEmail = root.querySelector('#email');
        if (campoEmail) { if (rf.dataset.refuso === 'si') campoEmail.value = box.dataset.proposta; else refusoOk = campoEmail.value.trim(); }
        box.remove(); root.querySelector('#primary')?.click();
        return;
      }
      if (!e.target.closest('#primary') || busy) return;

      if (pending) {                                       // verifica del codice a 6 cifre
        const code = val('#otp').replace(/\s/g, '');
        if (code.length < 6) { fail(new Error('Il codice ha 6 cifre.')); return; }
        setBusy(true, t('Verifico…')); try { await S.verifyCode(pending.email, code); pending = null; notice = null; } catch (err) { setBusy(false); fail(err); }
        return;
      }
      const email = val('#email');
      if (!valid(email)) { fail(new Error('Inserisci un\'e-mail valida.')); return; }
      // gmail.con, gnail.com, icloud.it: la mail non arriverebbe mai. Si chiede
      // prima di creare l'account, senza ridisegnare (la password resta scritta).
      const proposta = tab !== 'in' && refusoOk !== email ? suggerisciEmail(email) : null;
      if (proposta) { mostraRefuso(root, proposta); return; }
      // «Ricorda la mia e-mail» fa esattamente quello che dice: niente password salvate.
      try {
        const spunta = root.querySelector('#ricorda');
        if (spunta) spunta.checked ? localStorage.setItem(RICORDA, email) : localStorage.removeItem(RICORDA);
      } catch { /* modalità privata */ }

      if (tab === 'link') {
        setBusy(true, t('Invio…'));
        try { await S.signInLink(email); pending = { email, kind: 'link' }; notice = null; ctx.render(); } catch (err) { setBusy(false); fail(err); }
        return;
      }
      const password = val('#password');
      if (password.length < 6) { fail(new Error('La password deve avere almeno 6 caratteri.')); return; }
      // all'iscrizione le regole intere del server (src/password.js), qui e non dopo un giro a vuoto
      if (tab === 'up' && erroreRegole(password)) { fail(new Error(erroreRegole(password))); return; }
      if (tab === 'in') {
        setBusy(true, t('Accedo…')); try { await S.signInPassword(email, password); } catch (err) { setBusy(false); fail(err); }
        return;
      }
      const name = val('#name') || email.split('@')[0];
      setBusy(true, t('Creo l\'account…'));
      try {
        const r = await S.signUpPassword(email, password, name);
        if (r.giaIscritto) {
          tab = 'in'; emailGia = email; busy = false;
          notice = { kind: 'ok', text: t('Con {email} c\'è già un account Fantatitano: non serve crearne un altro. Accedi qui con la tua password; se non la ricordi tocca «Password dimenticata?».', { email }) };
          ctx.render();
          return;
        }
        if (r.needsConfirmation) { pending = { email, kind: 'confirm' }; notice = { kind: 'ok', text: t('Account creato: manca solo la conferma.') }; ctx.render(); }
      } catch (err) { setBusy(false); fail(err); }
    });
    root.querySelector('main').addEventListener('keydown', (e) => { if (e.key === 'Enter') root.querySelector('#primary')?.click(); });
  },
};

/** «Intendevi …?» sotto il campo dell'e-mail: «Sì» corregge e va avanti, «No» va avanti com'era. */
function mostraRefuso(root, proposta) {
  root.querySelector('.refuso')?.remove();
  const campo = root.querySelector('#email')?.closest('.campo');
  if (!campo) return;
  const box = document.createElement('div');
  box.className = 'avviso refuso'; box.setAttribute('role', 'alert'); box.dataset.proposta = proposta;
  box.innerHTML = `${icon('warn', 'ic sm')}<span>${t('Intendevi <b>{email}</b>?', { email: esc(proposta) })}
    <span class="scelte"><button type="button" data-refuso="si">${t('Sì, correggi')}</button><button type="button" data-refuso="no">${t('No, è giusta')}</button></span></span>`;
  campo.after(box);
}

const PROVIDER = { google: ['google', 'Continua con Google'], apple: ['apple', 'Continua con Apple'] };
function socialBlock() {
  const list = S.oauthProviders();
  if (!list.length) return '';
  return `<div class="oppure"><span>${t('oppure accedi con')}</span></div>
    <div class="tondi">${list.map((k) => `<button class="tondo" data-provider="${k}" aria-label="${t(PROVIDER[k][1])}">${icon(PROVIDER[k][0], 'ic')}</button>`).join('')}</div>`;
}
/**
 * «Accedi con Apple» in cima, prima dell'e-mail (Alex, 14/11). Come vogliono
 * le linee guida di Apple: logo e scritta di Apple, alto quanto gli altri
 * pulsanti, bianco su sfondo scuro, e almeno in evidenza quanto gli altri modi
 * di entrare. Con Apple non si sceglie fra accedere e registrarsi: se l'account
 * non c'e' lo si crea, quindi la riga sui termini sta anche qui.
 */
function appleBlock() {
  if (!S.appleDisponibile()) return '';
  const up = tab === 'up';
  return `<button type="button" class="btn-apple" id="apple">${icon('apple', 'ic')}<span>${up ? t('Registrati con Apple') : t('Accedi con Apple')}</span></button>
    <p class="nota apple-nota">${t('Se hai già un account con la tua e-mail, condividila con Apple (non «Nascondi la mia e-mail») e ritrovi le tue leghe. Continuando confermi di avere almeno {eta} anni e accetti i <a href="termini.html" target="_blank" rel="noopener">Termini</a> e l\'<a href="privacy.html" target="_blank" rel="noopener">Informativa privacy</a>.', { eta: ETA_MINIMA })}</p>
    <div class="oppure"><span>${t('oppure con l\'e-mail')}</span></div>`;
}
function credentialsPanel() {
  const up = tab === 'up';
  return `${appleBlock()}${campo('email', t('E-mail'), `type="email" autocomplete="email" inputmode="email" value="${esc(scritti.email || (up ? '' : (emailGia || emailRicordata())))}"`)}
    ${up ? campo('name', t('Come ti chiami'), `autocomplete="name" maxlength="24" value="${esc(scritti.name || '')}"`) : ''}
    ${campo('password', up ? t('Password: 6 caratteri, lettere e numeri') : t('Password'),
      `type="password" autocomplete="${up ? 'new-password' : 'current-password'}"`,
      `<button type="button" class="occhio" id="vedi" aria-label="${t('Mostra la password')}">${icon('eye', 'ic sm')}</button>`)}
    <div class="riga">
      ${up ? '<span></span>' : `<label class="ricorda"><input type="checkbox" id="ricorda" ${emailRicordata() ? 'checked' : ''}>${t('Ricorda la mia e-mail')}</label>`}
      <button class="sottile" id="${up ? 'vailink' : 'forgot'}">${up ? t('Entra senza password') : t('Password dimenticata?')}</button>
    </div>
    <button class="a-btn oro" id="primary">${up ? t('Crea account') : t('Accedi')}</button>
    ${up ? legale() : `<button class="sottile centro" data-tab="link">${t('Entra senza password, con un link')}</button>`}`;
}
function linkPanel() {
  return `${appleBlock()}${campo('email', t('E-mail'), `type="email" autocomplete="email" inputmode="email" value="${esc(scritti.email || emailRicordata())}"`)}
    <button class="a-btn oro" id="primary">${t('Mandami il link')}</button>
    <p class="nota">${t('Senza password: ricevi un\'e-mail, tocchi il link e sei dentro. Se non hai un account, viene creato al primo accesso.')}</p>
    ${legale()}
    <button class="sottile centro" data-tab="in">${t('Torna all\'accesso con password')}</button>`;
}
function pendingPanel() {
  const conferma = pending.kind === 'confirm';
  return `<b class="auth-sent">${conferma ? t('Conferma la tua e-mail') : t('Controlla la posta')}</b>
    <p class="auth-hint">${t('Abbiamo scritto a <b>{email}</b>.', { email: esc(pending.email) })}
      ${t('<b>Apri il link dentro l\'e-mail</b>: {poi}', { poi: conferma ? t("l'account si attiva e rientri da qui.") : t('si apre direttamente l\'app.') })}</p>
    <p class="auth-hint">${t('La manda <b>no-reply@fantatitano.site</b>. Non la vedi? Su Gmail guarda nelle schede <b>Aggiornamenti</b> e <b>Promozioni</b>, poi nello <b>spam</b>.')}</p>
    <div class="auth-links"><button id="resend">${t('Rimanda l\'e-mail')}</button><button id="again">${t('Usa un\'altra e-mail')}</button></div>
    <details class="auth-more">
      <summary>${t('Non è arrivata niente?')}</summary>
      <ul class="auth-list">
        <li>${t('Cerca <b>fantatitano</b> nella casella: la trovi anche se è finita in un\'altra scheda.')}</li>
        <li>${t('Le e-mail di servizio sono <b>poche all\'ora</b>: se hai già premuto «Rimanda» più volte, aspetta un\'ora prima di riprovare.')}</li>
        <li>${t('Chiedi all\'organizzatore della lega di disattivare la conferma via e-mail: si entra subito, senza posta.')}</li>
      </ul>
      <hr class="sep">
      <p class="auth-hint">${t('<b>Solo se</b> l\'e-mail contiene un codice a 6 cifre, scrivilo qui. Molte e-mail contengono solo il link: in quel caso questo campo non serve.')}</p>
      ${field('otp', t('Codice a 6 cifre'), 'inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="123456"')}
      <button class="a-btn ghost" id="primary">${icon('check', 'ic sm')}${t('Entra con il codice')}</button>
    </details>`;
}
