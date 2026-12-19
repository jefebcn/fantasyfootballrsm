import * as S from '../state.js';
import { esc, icon } from '../ui.js';
import { PERSONAGGI_URL, esempiPersonaggi } from '../config.js';
import { SQUADRE as SQUADRE_FUTSAL, GIOCATORI_FUTSAL } from '../futsal.js';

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
 * Il testo del consenso e' la «p4» della 112 (p1 della 082, p2 della 102 e p3 della 111
 * restano com'erano per chi le ha firmate): se cambia qui, cambia anche li',
 * e appena qualcuno l'ha firmato diventa p5. La p2 apre il modulo ad
 * allenatori e staff (Alex, 11/12: «prendiamo consensi anche a loro»): niente
 * numero di maglia ma il ruolo, e il personaggio sta nella scheda della
 * squadra (listone filtrato per societa', STAFF_ATTIVI in src/config.js) e
 * nei social. La p3 (17/12) aggiunge la casella FACOLTATIVA per i contenuti a
 * pagamento dentro l'app, con un testo generico (Alex, 17/12: il gioco non e'
 * ancora uscito, niente nomi ne' dettagli): separata e mai gia' spuntata, perche' un consenso
 * legato per forza al personaggio gratuito non sarebbe libero (GDPR art. 7.4).
 * Si salva nella colonna `sponsor` di adesioni_giocatori, che il gioco legge.
 * Ex giocatori e collaboratori (Alex, 19/12: chi non e' nel listone ne' nello
 * staff di oggi, come Liverani): stesso testo p4 e stesse caselle, nome e
 * cognome scritti come lo staff, squadra facoltativa; la nota e' EX_NOTA e la
 * console propone la chiave leggenda_<cognome>.
 */
export const EX_NOTA = 'Personaggio · ex giocatore o collaboratore';
const IG = 'fantatitano';
/** Da quando si disegnano i personaggi del futsal (Alex, 15/12: «già da oggi»). */
export const PERSONAGGI_FUTSAL_DA = Date.parse('2026-12-15T00:00:00+01:00');
const CHIAVE = 'ft.personaggio';
export const ricordaPersonaggio = () => { try { return JSON.parse(localStorage.getItem(CHIAVE) || 'null'); } catch { return null; } };
const salva = (v) => { try { v ? localStorage.setItem(CHIAVE, JSON.stringify(v)) : localStorage.removeItem(CHIAVE); } catch { /* niente */ } };
// il codice resta lo stesso finche' la pagina e' aperta: e' quello che si legge sopra il tasto
let codice = null;

/**
 * IL NOME SI SCEGLIE, NON SI SCRIVE (Alex, 13/12: «non deve essere possibile
 * mandare il nome a caso per intasare la lista»). Il giocatore sceglie se
 * stesso dalla rosa della squadra: il listone del calcio (senza chi ha chiesto
 * di non comparire) o la rosa del futsal. Chi non c'e' non invia: ci scrive su
 * Instagram. Solo lo staff, che nel listone non c'e', scrive il nome.
 */
export function rosaDi(squadra) {
  const f = String(squadra || '').match(/^(.+) Futsal$/);
  const voce = (id, nome, cognome, numero) => ({ id, nome: `${nome} ${cognome}`.trim(), ordine: `${cognome} ${nome}`.trim(), numero: numero ? String(numero) : '' });
  let rosa;
  if (f) {
    const club = SQUADRE_FUTSAL.find((q) => q.nome === f[1]);
    rosa = club ? GIOCATORI_FUTSAL.filter((g) => g.club === club.id).map((g) => voce(g.id, g.nome, g.cognome, g.numero)) : [];
  } else {
    const club = S.base.clubs.find((c) => c.name === squadra);
    rosa = club ? S.base.players.filter((p) => p.clubId === club.id && !p.doppioneDi && !S.escluso(p.id))
      .map((p) => { const n = S.nomeVero(p); return voce(p.id, n.firstName, n.lastName, ''); }) : [];
  }
  return rosa.sort((a, b) => a.ordine.localeCompare(b.ordine, 'it'));
}
/** Il nome dello staff: lettere, almeno nome e cognome; tutto maiuscolo o minuscolo si sistema da solo. */
export function nomeStaff(testo) {
  let n = String(testo || '').trim().replace(/\s+/g, ' ');
  if (n === n.toUpperCase() || n === n.toLowerCase()) n = n.toLowerCase().replace(/(^|[\s'’-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
  const parole = n.split(' ');
  const ok = n.length <= 60 && /^[\p{L}'’ -]+$/u.test(n) && parole.length >= 2 && parole.length <= 5 && parole.every((w) => w.replace(/['’-]/g, '').length >= 2);
  return ok ? n : '';
}

// i ruoli dello staff, come compaiono nella scheda della squadra (tradotti con t() li')
export const RUOLI_STAFF = ['Allenatore', 'Vice allenatore', 'Preparatore atletico', 'Preparatore dei portieri', 'Dirigente'];
// le due frasi che si spuntano: stanno anche nella 102, parola per parola
export const FRASE_SI = 'Voglio il mio personaggio e sono d\'accordo che compaia in Fantatitano, nel gioco e nei social.';
export const FRASE_IO = 'Dichiaro di essere la persona indicata.';
// la casella facoltativa (dalla p3; la p4 la dice con parole piu' generiche): si salva come sponsor = true
export const FRASE_PAGA = 'Il mio personaggio (disegno e nome) può comparire anche in contenuti digitali a pagamento dentro l\'app di Fantatitano, come pacchetti di gioco acquistabili. Foto, video e voce no.';
export const TESTO = `
  <h3>Cosa comprende</h3>
  <ul>
    <li>Un personaggio a fumetto che ti somiglia, disegnato da Fantatitano con la maglia o i colori della tua squadra. Se giochi, compare accanto al tuo nome nell'app (listone, rose, formazioni, voti, classifiche e la tua pagina); se sei allenatore o fai parte dello staff, nella scheda della tua squadra. In tutti e due i casi anche nei post e nelle storie dei social di Fantatitano.</li>
    <li>Il tuo nome, la squadra e il ruolo (in campo o nello staff), nel gioco e nei social. Se giochi, anche le statistiche di gara (presenze, minuti, gol, assist, cartellini).</li>
  </ul>
  <h3>Come lo disegniamo</h3>
  <p>Partiamo da foto in cui ci sei tu. Le usiamo solo per fare il disegno, con un servizio a pagamento che non le usa per addestrarsi, e non le pubblichiamo.</p>
  <h3>Contenuti a pagamento, solo se spunti la casella</h3>
  <p>Se spunti la casella facoltativa, il tuo personaggio (disegno e nome) può comparire anche in contenuti digitali a pagamento dentro l'app di Fantatitano, come pacchetti di gioco acquistabili nell'app su App Store e Google Play.</p>
  <p>Se non la spunti, il personaggio compare solo nelle parti gratuite: lo facciamo lo stesso e il resto vale uguale.</p>
  <h3>Cosa non comprende</h3>
  <p>Sponsor, premi, shop e pubblicità: lì il personaggio non compare senza un tuo accordo scritto a parte. Foto, video e voce restano fuori, anche nei contenuti a pagamento.</p>
  <h3>Per chi</h3>
  <p>Solo per chi ha 18 anni o più.</p>
  <h3>Se cambi idea</h3>
  <p>Puoi ritirare il consenso quando vuoi: dal tuo profilo nell'app, scrivendo a @${IG} su Instagram o a support@fantatitano.site. Entro 7 giorni il personaggio sparisce dall'app e torna l'avatar di sempre. Puoi anche ritirare solo il consenso per i contenuti a pagamento: entro 7 giorni il personaggio non compare più lì e resta nel resto dell'app. Ritirarlo non costa niente e non ha conseguenze.</p>
  <h3>Cosa conserviamo</h3>
  <p>La tua scelta (anche quella sui contenuti a pagamento), il nome, la squadra, il numero di maglia o il ruolo nello staff, il profilo Instagram se lo hai dato, data e ora, l'indirizzo IP e il tipo di dispositivo da cui hai inviato, la versione di questo testo e come abbiamo verificato che sei tu, compreso lo screenshot del messaggio di verifica. Lo legge solo chi gestisce l'app. Lo teniamo finché il consenso vale e per 2 anni dopo un ritiro, come prova di cosa avevi scelto.</p>`;

// Due file da scorrere, ognuna per conto suo: sopra il calcio a 11, sotto il futsal (Alex, 16/12).
// Fino a tre in una fila stanno tutti in vista, al centro.
const FUTSAL_ID = /^f\d+$/;
function fila(lista) {
  if (!lista.length) return '';
  const pochi = lista.length <= 3;
  return `<div class="pg-giro${pochi ? ' pochi' : ''}">
      ${lista.map((e) => `<figure class="pg-es${e.stretto ? ' stretto' : ''}"><img src="${esc(PERSONAGGI_URL + e.file)}" alt="${esc(e.nome ? `Il personaggio di ${e.nome}` : 'Un personaggio di esempio')}" width="104" height="128" loading="lazy" decoding="async">${e.nome
    ? `<figcaption>${esc(e.nome)}${e.numero ? ` <span>${esc(e.numero)}</span>` : ''}</figcaption>` : ''}</figure>`).join('')}
    </div>`;
}
function esempi() {
  const tutti = esempiPersonaggi((id) => S.playersById.get(id)?.lastName);
  const futsal = tutti.filter((e) => FUTSAL_ID.test(e.id || ''));
  return `<div class="pg-file">${fila(tutti.filter((e) => !futsal.includes(e)))}${fila(futsal)}</div>`;
}

// La chat con @fantatitano. Il codice viaggia nel «ref» del link: Instagram
// non lo scrive nel messaggio, ma quando i messaggi di @fantatitano saranno
// collegati all'app (docs/INSTAGRAM-MESSAGGI.md) ci dice chi ha aperto la chat.
const linkIg = (cod) => `https://ig.me/m/${IG}${cod ? `?ref=${encodeURIComponent(cod)}` : ''}`;

function fatto(r) {
  return `<main class="a-body">
    <div class="a-card testo ades-fatto">
      <p class="pg-passo">Ultimo passo</p>
      <p><b>${r.nome ? `${esc(r.nome.split(/\s+/)[0])}, manda` : 'Manda'} questo codice a @${IG} su Instagram, dal tuo profilo.</b> Finché non ci arriva la richiesta non vale e il personaggio non si fa.</p>
      <div class="ades-codice" id="pg-codice" aria-label="Codice di verifica">${esc(r.codice)}</div>
      <ol class="ades-passi">
        <li>Tocca <b>Apri Instagram</b>: si apre la chat con @${IG}.</li>
        <li>Incolla il codice, è già copiato, e premi invio.</li>
      </ol>
      <div class="ades-azioni">
        <a class="a-btn" id="pg-apri" href="${linkIg(r.codice)}" target="_blank" rel="noopener">${icon('chat', 'ic sm')}Apri Instagram</a>
        <button class="a-btn sec" type="button" id="pg-copia">Copia il codice</button>
      </div>
      <p class="small muted">Senza Instagram, chiedi al dirigente della tua squadra di scriverci il codice.</p>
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
          <label class="lbl" for="pg-squadra">Squadra</label>
          <select class="field-input" id="pg-squadra"><option value="">Scegli la squadra</option>
            <optgroup label="Calcio a 11">${club.map((c) => `<option>${esc(c.name)}</option>`).join('')}</optgroup>
            <optgroup label="Futsal">${futsal.map((n) => `<option>${esc(n)} Futsal</option>`).join('')}</optgroup>
          </select>
          <span class="small" id="pg-futsal" hidden><b>Futsal:</b> ti disegniamo con la maglia della tua squadra di futsal, e il personaggio compare accanto al tuo nome nel FantaFutsal.</span>
          <p class="lbl" id="pg-l-chi">Nella squadra sei</p>
          <div class="ades-seg" role="radiogroup" aria-labelledby="pg-l-chi">
            <label><input type="radio" name="pg-chi" value="giocatore" checked>Giocatore</label>
            <label><input type="radio" name="pg-chi" value="staff">Allenatore o staff</label>
            <label><input type="radio" name="pg-chi" value="ex">Ex giocatore o collaboratore</label>
          </div>
          <div id="pg-b-gioc">
            <label class="lbl" for="pg-gioc">Chi sei</label>
            <select class="field-input" id="pg-gioc" disabled><option value="">Prima scegli la squadra</option></select>
            <span class="small" id="pg-manca" hidden>Nella lista ci sono i giocatori dei referti ufficiali: se non ti trovi, scrivici su Instagram a <b>@${IG}</b> e ti aggiungiamo noi.</span>
          </div>
          <div id="pg-b-ruolo" hidden>
            <label class="lbl" for="pg-nome">Nome e cognome</label>
            <input class="field-input" id="pg-nome" maxlength="60" autocomplete="name">
            <label class="lbl" for="pg-ruolo">Ruolo nello staff</label>
            <select class="field-input" id="pg-ruolo"><option value="">Scegli il ruolo</option>${RUOLI_STAFF.map((r) => `<option>${esc(r)}</option>`).join('')}</select>
            <span class="small muted">Il tuo personaggio compare nella scheda della tua squadra e nei social.</span>
          </div>
          <div id="pg-b-ex" hidden>
            <label class="lbl" for="pg-nome-ex">Nome e cognome</label>
            <input class="field-input" id="pg-nome-ex" maxlength="60" autocomplete="name">
            <span class="small muted">Se non hai mai giocato in una squadra del campionato, la squadra puoi lasciarla vuota.</span>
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
        <div class="a-card pg-paga">
          <p class="lbl">Anche nei contenuti a pagamento? <span class="muted">Facoltativo</span></p>
          <p class="small">Dentro l'app di Fantatitano potranno esserci anche contenuti di gioco a pagamento. Se sei d'accordo che ci sia anche il tuo personaggio, spunta qui. <b>Se non la spunti, il personaggio lo facciamo lo stesso.</b></p>
          <label class="ades-scelta"><input type="checkbox" id="pg-paga"> <span>${esc(FRASE_PAGA)}</span></label>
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
          <a class="a-btn pg-invia" id="pg-invia" href="${linkIg(codice)}" target="_blank" rel="noopener" aria-disabled="true">${icon('check', 'ic sm')}Invia e apri Instagram</a>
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

    const f = root.querySelector('#pg');
    const btn = root.querySelector('#pg-invia');
    const leggi = () => {
      const v = (sel) => f.querySelector(sel);
      const eta = v('input[name="pg-eta"]:checked')?.value;
      v('#pg-eta-nota').classList.toggle('pg-avviso', eta === 'no');
      v('#pg-futsal').hidden = !/ Futsal$/.test(v('#pg-squadra').value);
      const chi = v('input[name="pg-chi"]:checked')?.value;
      const staff = chi === 'staff', ex = chi === 'ex';
      v('#pg-b-gioc').hidden = staff || ex; v('#pg-b-ruolo').hidden = !staff; v('#pg-b-ex').hidden = !ex;
      const squadra = v('#pg-squadra').value;
      const sel = v('#pg-gioc');
      if (sel.dataset.squadra !== squadra) {
        sel.dataset.squadra = squadra;
        const rosa = rosaDi(squadra);
        sel.disabled = !squadra;
        sel.innerHTML = squadra ? `<option value="">Scegli il tuo nome</option>${rosa.map((x) => `<option value="${esc(x.id)}">${esc(x.ordine)}${x.numero ? ` · ${esc(x.numero)}` : ''}</option>`).join('')}<option value="__manca">Non trovo il mio nome</option>`
          : '<option value="">Prima scegli la squadra</option>';
      }
      v('#pg-manca').hidden = staff || ex || sel.value !== '__manca';
      const io = staff || ex ? null : rosaDi(squadra).find((x) => x.id === sel.value);
      const dati = { nome: staff ? nomeStaff(v('#pg-nome').value) : ex ? nomeStaff(v('#pg-nome-ex').value) : io?.nome || '', squadra,
        giocatore: io?.id || '', numero: io?.numero || '', ruolo: staff ? v('#pg-ruolo').value : '', ex,
        instagram: v('#pg-ig').value.trim().replace(/^@+/, '').replace(/^(.+)$/, '@$1'),
        sponsor: v('#pg-paga').checked };
      const ok = !!dati.nome && (ex || !!dati.squadra) && (staff ? RUOLI_STAFF.includes(dati.ruolo) : ex || !!io)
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
    root.querySelector('#pg-apri')?.addEventListener('click', () => {
      try { navigator.clipboard?.writeText(root.querySelector('#pg-codice')?.textContent.trim() || '')?.catch(() => {}); } catch { /* resta scritto a schermo */ }
    });
    root.querySelector('#pg-copia')?.addEventListener('click', async () => {
      const t = root.querySelector('#pg-codice')?.textContent || '';
      try { await navigator.clipboard.writeText(t); ctx.toast('Codice copiato'); }
      catch { const r = document.createRange(); r.selectNodeContents(root.querySelector('#pg-codice')); window.getSelection().removeAllRanges(); window.getSelection().addRange(r); }
    });
    root.querySelector('#pg-nuova')?.addEventListener('click', () => { salva(null); codice = null; ctx.render(); window.scrollTo(0, 0); });
  },
};
