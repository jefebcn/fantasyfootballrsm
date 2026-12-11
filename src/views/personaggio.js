import * as S from '../state.js';
import { esc, icon } from '../ui.js';
import { PERSONAGGI_URL, esempiPersonaggi } from '../config.js';
import { SQUADRE as SQUADRE_FUTSAL } from '../futsal.js';

/**
 * «VUOI IL TUO PERSONAGGIO?» (Alex, 01/12). Aperta anche senza account: il
 * link si manda ai calciatori. Le scelte di Alex, in ordine:
 *  - niente nome e statistiche in apertura: si parla subito del personaggio;
 *  - niente foto da caricare (le ha lui) e niente approvazione del disegno:
 *    verificato il codice, il personaggio entra nell'app;
 *  - il codice si vede PRIMA di inviare, e «Invia» apre Instagram: chi
 *    manda il modulo sa gia' che cosa scrivere e a chi;
 *  - in alto gli esempi da scorrere, per far vedere che il prodotto e' buono.
 * Toglierlo («ritira») sta nel profilo (084, src/views/impostazioni.js):
 * con l'accesso fatto la richiesta e' gia' dell'account, senza si collega
 * col codice che si legge qui sotto.
 *
 * Il testo del consenso e' la «p2» della 102 (la p1 della 082 resta com'e'
 * per chi l'ha firmata): se cambia qui, cambia anche li', e appena qualcuno
 * l'ha firmato diventa p3. La p2 apre il modulo ad allenatori e staff (Alex,
 * 11/12: «prendiamo consensi anche a loro»): niente numero di maglia ma il
 * ruolo, e il personaggio sta nella scheda della squadra (listone filtrato
 * per societa', STAFF_ATTIVI in src/config.js) e nei social.
 */
const IG = 'fantatitano';
const CHIAVE = 'ft.personaggio';
export const ricordaPersonaggio = () => { try { return JSON.parse(localStorage.getItem(CHIAVE) || 'null'); } catch { return null; } };
const salva = (v) => { try { v ? localStorage.setItem(CHIAVE, JSON.stringify(v)) : localStorage.removeItem(CHIAVE); } catch { /* niente */ } };
// il codice resta lo stesso finche' la pagina e' aperta: e' quello che si legge sopra il tasto
let codice = null;

// i ruoli dello staff, come compaiono nella scheda della squadra (tradotti con t() li')
export const RUOLI_STAFF = ['Allenatore', 'Vice allenatore', 'Preparatore atletico', 'Preparatore dei portieri', 'Dirigente'];
// le due frasi che si spuntano: stanno anche nella 102, parola per parola
export const FRASE_SI = 'Voglio il mio personaggio e sono d\'accordo che compaia in Fantatitano, nel gioco e nei social.';
export const FRASE_IO = 'Dichiaro di essere la persona indicata.';
export const TESTO = `
  <h3>Cosa comprende</h3>
  <ul>
    <li>Un personaggio a fumetto che ti somiglia, disegnato da Fantatitano con la maglia o i colori della tua squadra. Se giochi, compare accanto al tuo nome nell'app (listone, rose, formazioni, voti, classifiche e la tua pagina); se sei allenatore o fai parte dello staff, nella scheda della tua squadra. In tutti e due i casi anche nei post e nelle storie dei social di Fantatitano.</li>
    <li>Il tuo nome, la squadra e il ruolo (in campo o nello staff), nel gioco e nei social. Se giochi, anche le statistiche di gara (presenze, minuti, gol, assist, cartellini).</li>
  </ul>
  <h3>Come lo disegniamo</h3>
  <p>Partiamo da foto in cui ci sei tu. Le usiamo solo per fare il disegno, con un servizio a pagamento che non le usa per addestrarsi, e non le pubblichiamo.</p>
  <h3>Cosa non comprende</h3>
  <p>Sponsor, premi, shop e pubblicità: lì il personaggio non compare senza un tuo accordo scritto a parte. Foto, video e voce restano fuori.</p>
  <h3>Per chi</h3>
  <p>Solo per chi ha 18 anni o più.</p>
  <h3>Se cambi idea</h3>
  <p>Puoi ritirare il consenso quando vuoi: dal tuo profilo nell'app, scrivendo a @${IG} su Instagram o a support@fantatitano.site. Entro 7 giorni il personaggio sparisce dall'app e torna l'avatar di sempre. Ritirarlo non costa niente e non ha conseguenze.</p>
  <h3>Cosa conserviamo</h3>
  <p>La tua scelta, il nome, la squadra, il numero di maglia o il ruolo nello staff, il profilo Instagram se lo hai dato, data e ora, l'indirizzo IP e il tipo di dispositivo da cui hai inviato, la versione di questo testo e come abbiamo verificato che sei tu, compreso lo screenshot del messaggio di verifica. Lo legge solo chi gestisce l'app. Lo teniamo finché il consenso vale e per 2 anni dopo un ritiro, come prova di cosa avevi scelto.</p>`;

function esempi() {
  const PERSONAGGI_ESEMPI = esempiPersonaggi((id) => S.playersById.get(id)?.lastName);
  // fino a tre stanno tutti in vista: al centro e senza puntini
  const pochi = PERSONAGGI_ESEMPI.length <= 3;
  return `<div class="pg-giro${pochi ? ' pochi' : ''}" id="pg-giro">
      ${PERSONAGGI_ESEMPI.map((e) => `<figure class="pg-es${e.stretto ? ' stretto' : ''}"><img src="${esc(PERSONAGGI_URL + e.file)}" alt="${esc(e.nome ? `Il personaggio di ${e.nome}` : 'Un personaggio di esempio')}" width="104" height="128" loading="lazy" decoding="async">${e.nome
    ? `<figcaption>${esc(e.nome)}${e.numero ? ` <span>${esc(e.numero)}</span>` : ''}</figcaption>` : ''}</figure>`).join('')}
    </div>
    ${pochi ? '' : `<div class="pg-punti" aria-hidden="true">${PERSONAGGI_ESEMPI.map((_, i) => `<i${i < 3 ? ' class="on"' : ''}></i>`).join('')}</div>`}`;
}

function fatto(r) {
  return `<main class="a-body">
    <div class="a-card testo ades-fatto">
      <p><b>Ricevuto${r.nome ? `, ${esc(r.nome.split(/\s+/)[0])}` : ''}. Manca un passo: dimostrarci che sei tu.</b></p>
      <div class="ades-codice" id="pg-codice" aria-label="Codice di verifica">${esc(r.codice)}</div>
      <ol class="ades-passi">
        <li>Manda questo codice in un messaggio privato a <b>@${IG}</b> su Instagram, <b>dal tuo profilo</b>.</li>
        <li>Se non hai Instagram, chiedi al dirigente della tua squadra di scriverci il codice.</li>
      </ol>
      <div class="ades-azioni">
        <a class="a-btn" href="https://ig.me/m/${IG}" target="_blank" rel="noopener">${icon('chat', 'ic sm')}Apri Instagram</a>
        <button class="a-btn sec" type="button" id="pg-copia">Copia il codice</button>
      </div>
      <p class="small muted">Appena verifichiamo che sei tu, il tuo personaggio entra nell'app al posto dell'avatar di sempre.</p>
      <p class="small muted">${S.currentUser()
    ? 'La richiesta è collegata al tuo account: la trovi nel Profilo, alla voce «Il tuo personaggio», dove puoi anche annullarla.'
    : 'Usi l\'app? Nel Profilo, alla voce «Il tuo personaggio», scrivi questo codice: la richiesta diventa tua e da lì puoi annullarla quando vuoi.'}</p>
    </div>
    <button class="a-btn sec" type="button" id="pg-nuova" style="width:100%">Fai un'altra richiesta</button>
  </main>`;
}

export const personaggio = {
  title: 'Il tuo personaggio', appbar: 'back', sub: () => 'Il tuo personaggio',
  render() {
    const r = ricordaPersonaggio();
    if (r?.codice) return fatto(r);
    codice = codice || S.nuovoCodice();
    const club = S.base.clubs.slice().sort((a, b) => a.name.localeCompare(b.name));
    // il futsal ha le sue squadre: si scrive «Futsal» nel nome, cosi' in console si distinguono (Alex, 02/12)
    const futsal = SQUADRE_FUTSAL.map((q) => q.nome).sort((a, b) => a.localeCompare(b));
    return `<main class="a-body">
      <div class="a-card testo pg-testa">
        ${esempi()}
        <p><b>Il tuo personaggio in Fantatitano.</b> Ti disegniamo noi un personaggio a fumetto che ti somiglia, con la maglia della tua squadra. Gratis.</p>
        <p class="small muted">Appena verifichiamo che sei tu, il personaggio entra nell'app.</p>
      </div>
      <form id="pg" class="pg-form" novalidate>
        <div class="a-card">
          <label class="lbl" for="pg-nome">Nome e cognome</label>
          <input class="field-input" id="pg-nome" maxlength="80" autocomplete="name" required>
          <label class="lbl" for="pg-squadra">Squadra</label>
          <select class="field-input" id="pg-squadra"><option value="">Scegli la squadra</option>
            <optgroup label="Calcio a 11">${club.map((c) => `<option>${esc(c.name)}</option>`).join('')}</optgroup>
            <optgroup label="Futsal">${futsal.map((n) => `<option>${esc(n)} Futsal</option>`).join('')}</optgroup>
          </select>
          <span class="small" id="pg-futsal" hidden><b>I personaggi del futsal arrivano la prossima settimana:</b> manda pure il modulo, ti disegniamo con la maglia della tua squadra di futsal.</span>
          <p class="lbl" id="pg-l-chi">Nella squadra sei</p>
          <div class="ades-seg" role="radiogroup" aria-labelledby="pg-l-chi">
            <label><input type="radio" name="pg-chi" value="giocatore" checked>Giocatore</label>
            <label><input type="radio" name="pg-chi" value="staff">Allenatore o staff</label>
          </div>
          <div id="pg-b-numero">
            <label class="lbl" for="pg-numero">Numero di maglia</label>
            <input class="field-input" id="pg-numero" inputmode="numeric" maxlength="2" autocomplete="off">
          </div>
          <div id="pg-b-ruolo" hidden>
            <label class="lbl" for="pg-ruolo">Ruolo nello staff</label>
            <select class="field-input" id="pg-ruolo"><option value="">Scegli il ruolo</option>${RUOLI_STAFF.map((r) => `<option>${esc(r)}</option>`).join('')}</select>
            <span class="small muted">Il tuo personaggio compare nella scheda della tua squadra e nei social.</span>
          </div>
          <label class="lbl" for="pg-ig">Il tuo profilo Instagram</label>
          <input class="field-input" id="pg-ig" maxlength="60" placeholder="@" autocapitalize="off" autocomplete="off" spellcheck="false">
          <span class="small muted">Serve a verificare che sei tu. Se non hai Instagram lascia vuoto: lo confermerà la tua società.</span>
        </div>
        <div class="a-card">
          <p class="lbl" id="pg-l-eta">Hai 18 anni o più?</p>
          <div class="ades-seg" role="radiogroup" aria-labelledby="pg-l-eta">
            <label><input type="radio" name="pg-eta" value="si">Sì</label>
            <label><input type="radio" name="pg-eta" value="no">No</label>
          </div>
          <span class="small muted" id="pg-eta-nota">Per ora il personaggio è solo per i maggiorenni.</span>
        </div>
        <div class="a-card">
          <details class="ades-testo"><summary>Leggi cosa vuol dire, per intero</summary>${TESTO}</details>
          <label class="ades-chk"><input type="checkbox" id="pg-si"> <span>${esc(FRASE_SI)}</span></label>
          <label class="ades-chk"><input type="checkbox" id="pg-io"> <span>${esc(FRASE_IO)}</span></label>
          <div class="pg-cod">
            <p class="lbl">Il tuo codice</p>
            <div class="ades-codice" id="pg-codice">${esc(codice)}</div>
            <p class="small">Toccando <b>Invia</b> si apre Instagram: manda questo codice in un messaggio privato a <b>@${IG}</b>, dal tuo profilo. Così sappiamo che sei tu.</p>
            <p class="small muted">Senza Instagram, chiedi al dirigente della tua squadra di scriverci il codice.</p>
          </div>
          <a class="a-btn pg-invia" id="pg-invia" href="https://ig.me/m/${IG}" target="_blank" rel="noopener" aria-disabled="true">${icon('check', 'ic sm')}Invia e apri Instagram</a>
          <p class="small muted" style="margin:10px 2px 0">Testo <span class="mono">${esc(S.VERSIONE_PERSONAGGIO)}</span>. Quello che mandi lo vede solo chi gestisce l'app. Il dettaglio è nell'<a href="#/privacy">informativa</a>.</p>
        </div>
      </form>
    </main>`;
  },
  mount(root, ctx) {
    // un esempio che non si carica (non ancora nel bucket, rete giu') sparisce, non resta un riquadro rotto
    const via = (img) => { img.closest('figure')?.remove(); };
    root.querySelectorAll('.pg-es img').forEach((img) => {
      if (img.complete && !img.naturalWidth) via(img); else img.addEventListener('error', () => via(img), { once: true });
    });
    const giro = root.querySelector('#pg-giro');
    giro?.addEventListener('scroll', () => {
      const figs = giro.querySelectorAll('figure'); if (!figs.length) return;
      const passo = figs[0].offsetWidth + 10; const primo = Math.round(giro.scrollLeft / passo);
      const vis = Math.max(1, Math.floor(giro.clientWidth / passo));
      root.querySelectorAll('.pg-punti i').forEach((p, i) => p.classList.toggle('on', i >= primo && i < primo + vis));
    }, { passive: true });

    const f = root.querySelector('#pg');
    const btn = root.querySelector('#pg-invia');
    const leggi = () => {
      const v = (sel) => f.querySelector(sel);
      const eta = v('input[name="pg-eta"]:checked')?.value;
      v('#pg-eta-nota').classList.toggle('pg-avviso', eta === 'no');
      v('#pg-futsal').hidden = !/ Futsal$/.test(v('#pg-squadra').value);
      const staff = v('input[name="pg-chi"]:checked')?.value === 'staff';
      v('#pg-b-numero').hidden = staff; v('#pg-b-ruolo').hidden = !staff;
      const dati = { nome: v('#pg-nome').value.trim().replace(/\s+/g, ' '), squadra: v('#pg-squadra').value,
        numero: staff ? '' : v('#pg-numero').value.replace(/\D/g, ''), ruolo: staff ? v('#pg-ruolo').value : '',
        instagram: v('#pg-ig').value.trim().replace(/^@+/, '').replace(/^(.+)$/, '@$1') };
      const ok = dati.nome.length >= 3 && dati.squadra
        && (staff ? RUOLI_STAFF.includes(dati.ruolo) : +dati.numero >= 1 && +dati.numero <= 99)
        && eta === 'si' && v('#pg-si').checked && v('#pg-io').checked;
      btn.setAttribute('aria-disabled', ok ? 'false' : 'true');
      return ok ? dati : null;
    };
    if (f) {
      f.addEventListener('input', leggi); f.addEventListener('change', leggi);
      f.addEventListener('submit', (e) => e.preventDefault());
      // Il tasto e' un link vero a Instagram: lo apre il tocco stesso, cosi'
      // nessun telefono lo blocca come finestra non richiesta. Intanto la
      // richiesta parte; il codice e' gia' scritto sopra e finisce negli appunti.
      btn.addEventListener('click', (e) => {
        const dati = leggi();
        if (!dati) {
          e.preventDefault();
          const eta = f.querySelector('input[name="pg-eta"]:checked')?.value;
          ctx.toast(eta === 'no' ? 'Per ora il personaggio è solo per i maggiorenni' : 'Manca qualcosa: completa il modulo e spunta le due caselle');
          return;
        }
        // copia «di cortesia»: se il telefono non la permette, il codice resta scritto a schermo
        try { navigator.clipboard?.writeText(codice)?.catch(() => {}); } catch { /* idem */ }
        const mio = codice; salva({ codice: mio, nome: dati.nome, inCorso: true });
        S.inviaPersonaggio({ ...dati, codice: mio }).then((r) => {
          if (r.preso) {
            salva(null); codice = S.nuovoCodice(); ctx.render();
            ctx.toast('Quel codice era già usato: manda questo nuovo e tocca di nuovo Invia');
            return;
          }
          salva({ codice: mio, nome: dati.nome }); codice = null; ctx.render(); window.scrollTo(0, 0);
        }).catch((err) => {
          salva(null); ctx.render();
          ctx.toast(err.message || 'Non è stato possibile inviare: riprova');
        });
      });
    }
    root.querySelector('#pg-copia')?.addEventListener('click', async () => {
      const t = root.querySelector('#pg-codice')?.textContent || '';
      try { await navigator.clipboard.writeText(t); ctx.toast('Codice copiato'); }
      catch { const r = document.createRange(); r.selectNodeContents(root.querySelector('#pg-codice')); window.getSelection().removeAllRanges(); window.getSelection().addRange(r); }
    });
    root.querySelector('#pg-nuova')?.addEventListener('click', () => { salva(null); codice = null; ctx.render(); window.scrollTo(0, 0); });
  },
};
