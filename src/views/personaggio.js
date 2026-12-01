import * as S from '../state.js';
import { esc, icon } from '../ui.js';

/**
 * IL TUO PERSONAGGIO (082). La pagina che i calciatori aprono dal bollino
 * dei personaggi, dalla loro scheda o dalla Home. Due strade, mai insieme:
 *  - chi il consenso al personaggio l'ha gia' dato (casella o accordo
 *    scritto) lo vede col suo codice e puo' soltanto ritirarlo;
 *  - chi non l'ha dato legge cos'e', con calma, e se vuole fa la richiesta
 *    dal modulo di #/giocatori. Finche' il legale non ha dato il via la
 *    casella e' spenta (interruttore 'personaggi_aperti') e la pagina lo dice.
 * Niente conti alla rovescia, niente «ultimi posti»: si chiede, non si spinge.
 */
const CHIAVE = 'ft.adesione';
const codiceSalvato = () => { try { return JSON.parse(localStorage.getItem(CHIAVE) || 'null')?.codice || ''; } catch { return ''; } };
let stato = null; // { codice, r } dopo «Controlla»
const data = (d) => (d ? new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' }) : '');

function esito() {
  if (!stato) return '';
  const { r } = stato;
  if (!r) return `<div class="a-card testo pers-esito"><p>Con questo codice non troviamo una richiesta verificata. Se l'hai appena mandata, aspetta che la verifichiamo; se hai perso il codice scrivici in privato su Instagram.</p></div>`;
  const ciao = r.nome ? `Ciao ${esc(r.nome)}. ` : '';
  if (r.consenso) {
    const come = r.come === 'scritto' ? 'con il tuo accordo scritto' : 'con la casella del modulo';
    const disegno = { approvato: 'Il disegno che hai approvato è nell\'app.', da_approvare: 'Il disegno è pronto e aspetta la tua approvazione.', lavorazione: 'Il disegno è in lavorazione: prima di pubblicarlo te lo mostriamo.' }[r.disegno] || 'Il disegno non è ancora pronto: prima di pubblicarlo te lo mostriamo.';
    return `<div class="a-card testo pers-esito si">
      <p><b>${ciao}Il consenso al tuo personaggio vale${r.dal ? ` dal ${esc(data(r.dal))}` : ''}</b>, ${come}. ${disegno}</p>
      <p class="small muted">Il consenso l'hai già dato: da qui puoi solo ritirarlo. Ritirandolo torni subito all'avatar generico e resti col tuo nome. Non costa niente e non ha conseguenze.</p>
      <button class="a-btn sec pericolo" type="button" id="pe-ritira">${icon('undo', 'ic sm')}Ritira il personaggio</button>
      <p class="small muted" style="margin-top:10px">Vuoi togliere anche il nome? Si fa dalla pagina <a href="#/giocatori">Per i calciatori</a>, scegliendo «Non voglio comparire».</p>
    </div>`;
  }
  return `<div class="a-card testo pers-esito">
    <p><b>${ciao}Per ora non hai un personaggio</b>${r.disegno === 'ritirato' ? ': l\'avevi ritirato, e nell\'app hai l\'avatar generico' : ''}.</p>
    <p class="small muted">${S.personaggiAperti() ? 'Se lo vuoi, fai una richiesta nuova dalla pagina <a href="#/giocatori">Per i calciatori</a> e spunta la casella del personaggio.' : 'Le richieste si aprono a breve: quando sarà il momento lo trovi qui.'}</p>
  </div>`;
}

export const ilTuoPersonaggio = {
  title: 'Il tuo personaggio', appbar: 'back', sub: () => 'Per i calciatori',
  render() {
    const aperti = S.personaggiAperti();
    return `<main class="a-body">
      <div class="a-card testo pers-intro">
        <p><b>Al posto dell'avatar generico, un personaggio a fumetto che ti somiglia.</b> Lo disegniamo partendo da due tue foto, con la maglia nei colori della tua squadra e un tocco a sorpresa: un mantello, una macchina, un animale. Compare dove compare il tuo nome, nel gioco e nei social di Fantatitano, con un bordo che lo distingue.</p>
        <p class="small muted">È facoltativo. Se non lo chiedi resti come sei, col tuo nome e l'avatar di sempre.</p>
      </div>
      <div class="a-card testo">
        <h3>Come funziona</h3>
        <ol class="ades-passi">
          <li>Spunti la casella del personaggio nel modulo e mandi due foto del viso, una di fronte e una di tre quarti.</li>
          <li>Verifichiamo che sei tu, come per il nome: un codice da mandarci dal tuo profilo Instagram.</li>
          <li>Ti mostriamo il disegno. Compare solo se lo approvi: puoi chiedere di rifarlo o lasciar perdere.</li>
        </ol>
        <h3>Perché ti chiediamo un consenso</h3>
        <p>Un disegno che ti somiglia è la tua immagine, e la tua immagine è tua. Il consenso scritto mette in chiaro cosa possiamo fare e cosa no: tutela te, che decidi e puoi tornare indietro quando vuoi, e tutela noi, che possiamo mostrare il personaggio sapendo che sei d'accordo.</p>
        <ul>
          <li>Le foto le mandi tu e le cancelliamo entro 30 giorni. Non usiamo foto prese altrove.</li>
          <li>Niente magliette, gadget o pubblicità col tuo personaggio.</li>
          <li>Solo per maggiorenni, per ora.</li>
          <li>Lo ritiri quando vuoi, da questa pagina, col tuo codice.</li>
        </ul>
        <p class="small muted">${aperti ? 'Il testo per intero è nel modulo, alla voce «Leggi cosa vuol dire».' : 'Il testo per intero lo sta rileggendo il nostro legale: lo pubblichiamo quando si aprono le richieste.'}</p>
        ${aperti ? '<a class="a-btn" href="#/giocatori" style="width:100%;margin-top:6px">Fai la richiesta</a>' : '<p class="pers-presto">Le richieste si aprono a breve.</p>'}
      </div>
      <form class="a-card" id="pe-form" novalidate>
        <label class="lbl" for="pe-codice">Hai già un codice? Guarda a che punto sei</label>
        <div class="pers-codice">
          <input class="field-input mono" id="pe-codice" maxlength="7" placeholder="FT-XXXX" autocapitalize="characters" autocomplete="off" spellcheck="false" value="${esc(stato?.codice || codiceSalvato())}">
          <button class="a-btn sec" type="submit" id="pe-vai">Controlla</button>
        </div>
        <span class="small muted">È il codice che ti abbiamo dato quando hai mandato la richiesta per il nome o per il personaggio.</span>
      </form>
      ${esito()}
    </main>`;
  },
  mount(root, ctx) {
    root.querySelector('#pe-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const codice = root.querySelector('#pe-codice').value.trim().toUpperCase();
      if (!/^FT-[A-Z0-9]{4}$/.test(codice)) { ctx.toast('Il codice è fatto così: FT- e quattro lettere o numeri'); return; }
      const btn = root.querySelector('#pe-vai'); btn.disabled = true;
      try { stato = { codice, r: await S.statoPersonaggio(codice) }; ctx.render(); }
      catch (err) { ctx.toast(err.message || 'Non è stato possibile controllare'); btn.disabled = false; }
    });
    root.querySelector('#pe-ritira')?.addEventListener('click', async (e) => {
      if (!window.confirm('Ritiri il personaggio? Torni subito all\'avatar generico e resti col tuo nome.')) return;
      const btn = e.currentTarget; btn.disabled = true;
      try {
        await S.ritiraPersonaggio(stato.codice);
        stato = { codice: stato.codice, r: await S.statoPersonaggio(stato.codice) };
        ctx.toast('Fatto: il personaggio è ritirato'); ctx.render();
      } catch (err) { ctx.toast(err.message || 'Non è stato possibile ritirarlo'); btn.disabled = false; }
    });
  },
};
