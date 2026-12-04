import * as S from '../state.js';
import { esc } from '../ui.js';
import { ricordaPersonaggio } from './personaggio.js';

/**
 * «QUESTA SETTIMANA NON CI SEI?» (Alex, 04/12, 091). Gli infortuni non li
 * pubblica nessuno: la 12ª formazione consigliata aveva dentro Prandelli e
 * Babboni, infortunati, che pero' avevano gia' il personaggio. Da qui il
 * calciatore col personaggio verificato si segna fuori col suo codice
 * FT-XXXX, anche senza account: nell'app compare il bollino e i post lo
 * saltano. Aperta a tutti (app.js, SEMPRE): il link si manda ai calciatori.
 */
let esito = null;   // { ok, giornate, dal } dopo l'invio

// il codice si scrive una volta sola: la volta dopo c'e' gia' (Alex, 04/12: «piu' semplice»)
const CHIAVE = 'ft.fuori.codice';
const codiceSalvato = () => { try { return localStorage.getItem(CHIAVE) || ''; } catch { return ''; } };
const salvaCodice = (c) => { try { localStorage.setItem(CHIAVE, c); } catch { /* niente */ } };

export const fuori = {
  title: 'Non ci sei?', appbar: 'back', sub: () => 'Segnala che non ci sei',
  render() {
    const n = S.giornataDaSchierare();
    if (esito?.ok) {
      const testo = esito.giornate
        ? `Fatto: sei segnato fuori per la ${esito.dal}ª giornata. Nell'app c'è il bollino e non ti mettiamo nei consigli.`
        : 'Fatto: risulti di nuovo disponibile.';
      return `<main class="a-body"><div class="a-card testo"><p><b>${esc(testo)}</b></p><p class="small muted">Se cambia qualcosa, torna qui.</p></div>
        <button class="a-btn sec" type="button" id="fu-ancora" style="width:100%">Indietro</button></main>`;
    }
    const cod = codiceSalvato() || ricordaPersonaggio()?.codice || '';
    return `<main class="a-body">
      <form id="fu" class="a-card" novalidate>
        <p><b>Infortunato o fuori${n ? ` per la ${n}ª giornata` : ''}?</b> Premi il tasto: nell'app compare il bollino e non ti mettiamo nella formazione consigliata.</p>
        <label class="lbl" for="fu-codice">Il codice del tuo personaggio</label>
        <input class="field-input" id="fu-codice" maxlength="12" placeholder="FT-XXXX" value="${esc(cod)}" autocomplete="off" autocapitalize="characters" required>
        <button class="a-btn" type="submit" data-quante="1" style="width:100%;margin-top:12px">Questa giornata non ci sono</button>
        <button class="a-btn sec" type="submit" data-quante="0" style="width:100%;margin-top:8px">Ci sono di nuovo</button>
        <p class="small muted" style="margin-top:10px">Fuori per più giornate? Torna qui ogni settimana, oppure scrivici su Instagram @fantatitano.</p>
      </form>
    </main>`;
  },
  mount(root, ctx) {
    root.querySelector('#fu-ancora')?.addEventListener('click', () => { esito = null; ctx.render(); });
    const f = root.querySelector('#fu'); if (!f) return;
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const codice = f.querySelector('#fu-codice').value.trim();
      if (!/^(FT-?)?[A-Z0-9]{4}$/i.test(codice.replace(/\s/g, ''))) { ctx.toast('Scrivi il codice come FT-XXXX'); return; }
      const dal = S.giornataDaSchierare();
      if (!dal) { ctx.toast('Il campionato non ha giornate da giocare'); return; }
      const giornate = parseInt(e.submitter?.dataset.quante ?? '1', 10);
      const tasti = f.querySelectorAll('button'); tasti.forEach((b) => { b.disabled = true; });
      try {
        const r = await S.segnalaAssenza(codice, dal, giornate, 'infortunato');
        if (!r?.ok) { ctx.toast(r?.motivo || 'Codice non trovato'); tasti.forEach((b) => { b.disabled = false; }); return; }
        salvaCodice(codice.toUpperCase());
        esito = { ok: true, giornate: r.giornate, dal }; ctx.render();
      } catch (err) { ctx.toast(err.message || 'Non è stato possibile'); tasti.forEach((b) => { b.disabled = false; }); }
    });
  },
};
