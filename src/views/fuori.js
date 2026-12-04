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

export const fuori = {
  title: 'Non ci sei?', appbar: 'back', sub: () => 'Segnala che non ci sei',
  render() {
    const n = S.giornataDaSchierare();
    if (esito?.ok) {
      const testo = esito.giornate
        ? `Fatto: sei segnato fuori ${esito.giornate === 1 ? `per la ${esito.dal}ª giornata` : `dalla ${esito.dal}ª per ${esito.giornate} giornate`}. Nell'app c'è il bollino e non ti mettiamo nei consigli.`
        : 'Fatto: risulti di nuovo disponibile. Le segnalazioni fatte col tuo codice sono tolte.';
      return `<main class="a-body"><div class="a-card testo"><p><b>${esc(testo)}</b></p><p class="small muted">Se cambia qualcosa, torna qui.</p></div>
        <button class="a-btn sec" type="button" id="fu-ancora" style="width:100%">Fai un'altra segnalazione</button></main>`;
    }
    const cod = ricordaPersonaggio()?.codice || '';
    return `<main class="a-body">
      <div class="a-card testo">
        <p><b>Infortunato o fuori questa settimana?</b> Segnalacelo qui: nell'app compare il bollino accanto al tuo nome e non ti mettiamo nella formazione consigliata.</p>
        <p class="small muted">Serve il codice del tuo personaggio (FT-…), quello che hai ricevuto quando l'hai chiesto. Il personaggio non ce l'hai? Scrivici su Instagram @fantatitano.</p>
      </div>
      <form id="fu" class="a-card" novalidate>
        <label class="lbl" for="fu-codice">Il tuo codice</label>
        <input class="field-input" id="fu-codice" maxlength="12" placeholder="FT-XXXX" value="${esc(cod)}" autocomplete="off" autocapitalize="characters" required>
        <label class="lbl" for="fu-motivo">Perché</label>
        <select class="field-input" id="fu-motivo"><option value="infortunato">Sono infortunato</option><option value="indisponibile">Non ci sono per altri motivi</option></select>
        <label class="lbl" for="fu-quante">Per quanto</label>
        <select class="field-input" id="fu-quante">
          <option value="1">Solo la ${n || ''}ª giornata</option>
          ${[2, 3, 4, 5].map((k) => `<option value="${k}">${k} giornate</option>`).join('')}
          <option value="0">Ci sono di nuovo: togli la segnalazione</option>
        </select>
        <button class="a-btn" type="submit" style="width:100%;margin-top:12px">Invia</button>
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
      const giornate = parseInt(f.querySelector('#fu-quante').value, 10);
      const btn = f.querySelector('button[type=submit]'); btn.disabled = true;
      try {
        const r = await S.segnalaAssenza(codice, dal, giornate, f.querySelector('#fu-motivo').value);
        if (!r?.ok) { ctx.toast(r?.motivo || 'Codice non trovato'); btn.disabled = false; return; }
        esito = { ok: true, giornate: r.giornate, dal }; ctx.render();
      } catch (err) { ctx.toast(err.message || 'Non è stato possibile'); btn.disabled = false; }
    });
  },
};
