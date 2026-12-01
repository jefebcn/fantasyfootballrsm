import * as S from '../state.js';
import { esc, icon } from '../ui.js';

/**
 * PER I CALCIATORI (041, 044). Una pagina sola, aperta senza account, per due
 * cose opposte: «ci sto, mettetemi pure» e «non voglio comparire». La
 * seconda e' un diritto (i nomi e le prestazioni sono dati personali, anche
 * se pubblici); la prima e' quella che conta se un giorno qualcuno dice che
 * i nomi non si possono usare.
 *
 * Dalla 044 il «si'» regge come consenso: nessuna scelta gia' spuntata, gli
 * sponsor a parte e facoltativi, il genitore sotto i 18 anni, la versione del
 * testo letto e soprattutto la verifica. Dopo l'invio il calciatore riceve un
 * codice e lo manda in DM a @fantatitano dal suo Instagram (o lo conferma la
 * societa'): finche' chi amministra non l'ha verificato, non vale.
 *
 * Si scrive soltanto — chi ha mandato cosa lo vede solo chi amministra, dalla
 * console. Il codice resta su questo telefono, per poterlo rivedere.
 */
const IG = 'fantatitano';
const CHIAVE = 'ft.adesione';
const ricorda = () => { try { return JSON.parse(localStorage.getItem(CHIAVE) || 'null'); } catch { return null; } };
const salva = (v) => { try { v ? localStorage.setItem(CHIAVE, JSON.stringify(v)) : localStorage.removeItem(CHIAVE); } catch { /* niente */ } };
let inviato = null;

// Il testo del consenso, versione S.VERSIONE_CONSENSO. Cambiandolo si cambia
// anche la versione: chi ha aderito prima ha letto quello vecchio.
export const TESTO_CONSENSO = `
  <h3>Cosa comprende il «Ci sto»</h3>
  <ul>
    <li>Il tuo nome, ruolo, squadra e statistiche di gara (presenze, minuti, gol, assist, cartellini) nel gioco: listone, rose, formazioni, voti e classifiche.</li>
    <li>Lo stesso nei post e nelle storie dei social di Fantatitano, per esempio «i migliori della giornata».</li>
    <li><b>Solo se spunti anche la casella sponsor:</b> le stesse informazioni in iniziative con uno sponsor o con premi.</li>
  </ul>
  <h3>Cosa non comprende</h3>
  <ul>
    <li>Foto, video, voce e ogni altro uso della tua immagine: per quelli ti scriviamo a parte e serve un tuo accordo scritto, caso per caso.</li>
    <li>Dati diversi da quelli di gara: età, contatti e residenza non compaiono mai nell'app.</li>
  </ul>
  <h3>Se sei minorenne</h3>
  <p>Sotto i 18 anni il consenso lo dà anche un genitore o chi ne fa le veci, indicato nel modulo.</p>
  <h3>Come verifichiamo che sei tu</h3>
  <p>Dopo l'invio ricevi un codice. Ce lo mandi in privato dal tuo profilo Instagram a <b>@${IG}</b>, oppure ce lo conferma il dirigente della tua squadra. Finché non è verificato il consenso non vale e nell'app non cambia niente.</p>
  <h3>Se cambi idea</h3>
  <p>Puoi ritirare il consenso quando vuoi: da questa pagina, scegliendo «Non voglio comparire», oppure scrivendo a support@fantatitano.site. Entro 7 giorni nell'app compari come «Giocatore», con ruolo e squadra. Se ce lo chiedi togliamo il tuo nome anche dai post già pubblicati. Ritirarlo non costa niente e non ha conseguenze.</p>
  <h3>Cosa conserviamo</h3>
  <p>La tua scelta, il nome, la squadra, il profilo Instagram se lo hai dato, se sei maggiorenne (e il nome del genitore), data e ora, l'indirizzo IP e il tipo di dispositivo da cui hai inviato, la versione di questo testo e come abbiamo verificato che sei tu, compreso lo screenshot del messaggio di verifica. Lo legge solo chi gestisce l'app. Lo teniamo finché il consenso vale e per 2 anni dopo un ritiro, come prova di cosa avevi scelto.</p>`;

// Il testo v2 (082): lo stesso, con il personaggio. Si legge solo a casella
// aperta (interruttore 'personaggi_aperti', dopo il via del legale); fino ad
// allora chi aderisce legge e firma la v1. Una prova lo confronta con la 082.
export const TESTO_CONSENSO_V2 = `
  <h3>Cosa comprende il «Ci sto»</h3>
  <ul>
    <li>Il tuo nome, ruolo, squadra e statistiche di gara (presenze, minuti, gol, assist, cartellini) nel gioco: listone, rose, formazioni, voti e classifiche.</li>
    <li>Lo stesso nei post e nelle storie dei social di Fantatitano, per esempio «i migliori della giornata».</li>
    <li><b>Solo se spunti anche la casella sponsor:</b> le stesse informazioni in iniziative con uno sponsor o con premi.</li>
  </ul>
  <h3>Il personaggio, se spunti la sua casella</h3>
  <ul>
    <li><b>Le foto.</b> Due foto del tuo viso, una di fronte e una di tre quarti, le mandi tu da questa pagina. Non usiamo foto prese da altre parti: federazione, giornali, social.</li>
    <li><b>Come lo disegniamo.</b> Con un servizio di intelligenza artificiale (Google Gemini), alle condizioni che non usano le tue foto per addestrarlo; poi lo rifiniamo noi, nello stile delle figurine di Fantatitano, con la maglia nei colori della tua squadra ma senza stemmi o marchi ufficiali. Ogni personaggio ha un tocco a sorpresa, per esempio un mantello, una macchina o un animale: lo vedi prima di approvarlo.</li>
    <li><b>La tua approvazione.</b> Prima di pubblicarlo ti mostriamo il disegno: compare solo se lo approvi. Puoi chiedere di rifarlo o rinunciare. Ogni versione nuova la riapprovi tu.</li>
    <li><b>Dove compare.</b> Dove compare il tuo nome: listone, rose, formazioni, schede dei giocatori, card da condividere, post e storie dei social di Fantatitano. In iniziative con uno sponsor o con premi solo se hai spuntato anche quella casella.</li>
    <li><b>Cosa non comprende.</b> Prodotti in vendita (magliette, gadget, lo shop), pubblicità a pagamento, l'uso da parte di altri, versioni del disegno che non hai approvato.</li>
    <li><b>Le tue foto.</b> Le teniamo solo finché il disegno non è approvato o rifiutato, e comunque al massimo 30 giorni; poi le cancelliamo, anche dal servizio usato per disegnarlo. Conserviamo solo il disegno approvato e la prova della tua approvazione.</li>
    <li><b>Solo per i maggiorenni.</b> Per ora il personaggio non si fa sotto i 18 anni, nemmeno con il consenso di un genitore.</li>
  </ul>
  <h3>Cosa non comprende il «Ci sto»</h3>
  <ul>
    <li>Foto, video, voce e ogni altro uso della tua immagine, salvo il personaggio se spunti la sua casella: per gli altri usi ti scriviamo a parte e serve un tuo accordo scritto, caso per caso.</li>
    <li>Dati diversi da quelli di gara: età, contatti e residenza non compaiono mai nell'app.</li>
  </ul>
  <h3>Se sei minorenne</h3>
  <p>Sotto i 18 anni il consenso lo dà anche un genitore o chi ne fa le veci, indicato nel modulo.</p>
  <h3>Come verifichiamo che sei tu</h3>
  <p>Dopo l'invio ricevi un codice. Ce lo mandi in privato dal tuo profilo Instagram a <b>@${IG}</b>, oppure ce lo conferma il dirigente della tua squadra. Finché non è verificato il consenso non vale e nell'app non cambia niente; anche il personaggio si disegna solo dopo la verifica.</p>
  <h3>Se cambi idea</h3>
  <p>Puoi ritirare il consenso quando vuoi: da questa pagina, scegliendo «Non voglio comparire», oppure scrivendo a support@fantatitano.site. Entro 7 giorni nell'app compari come «Giocatore», con ruolo e squadra. Puoi anche ritirare solo il personaggio e restare col tuo nome, da questa pagina con il tuo codice: torni subito all'avatar generico. Se ce lo chiedi togliamo il tuo nome e il tuo personaggio anche dai post già pubblicati. Ritirarlo non costa niente e non ha conseguenze.</p>
  <h3>Cosa conserviamo</h3>
  <p>La tua scelta, il nome, la squadra, il profilo Instagram se lo hai dato, se sei maggiorenne (e il nome del genitore), data e ora, l'indirizzo IP e il tipo di dispositivo da cui hai inviato, la versione di questo testo e come abbiamo verificato che sei tu, compreso lo screenshot del messaggio di verifica. Se hai chiesto il personaggio, anche le due foto (per il tempo detto sopra), il disegno approvato e come e quando l'hai approvato. Lo legge solo chi gestisce l'app. Lo teniamo finché il consenso vale e per 2 anni dopo un ritiro, come prova di cosa avevi scelto.</p>`;

// Le frasi che il calciatore spunta: sono il consenso vero e proprio, e la
// 044 le conserva parola per parola insieme al testo (consensi_testi).
export const SCELTE = {
  aderisco: '<b>Ci sto.</b> Il mio nome e le mie statistiche di gara possono comparire in Fantatitano: nel gioco, nelle classifiche e nei post dei social di Fantatitano.',
  sponsor: '<b>Anche con sponsor e premi</b> (facoltativo). Il mio nome può comparire anche in iniziative con uno sponsor o con premi. Foto, video e voce no: per quelli mi chiederete a parte, per iscritto.',
  personaggio: '<b>Voglio il mio personaggio</b> (facoltativo). Fantatitano può disegnare un personaggio a fumetto che mi somiglia, partendo da due mie foto che mando io, e usarlo al posto dell\'avatar generico nel gioco e nei post e nelle storie dei social di Fantatitano.',
  escludimi: '<b>Non voglio comparire.</b> Mostratemi solo come «Giocatore», con ruolo e squadra. Formazioni e punteggi degli altri non cambiano.',
  genitore: 'Sono il genitore o il tutore e sono d\'accordo con la scelta qui sopra.',
  dichiaro: 'Dichiaro di essere la persona indicata (o il suo genitore) e di aver letto cosa vuol dire.',
};

function verifica(r) {
  const si = r.scelta === 'aderisco';
  return `<main class="a-body">
    <div class="a-card testo ades-fatto">
      <p><b>Ricevuto${r.nome ? `, ${esc(r.nome.split(/\s+/)[0])}` : ''}. Manca un passo: dimostrarci che sei tu.</b></p>
      ${r.codice ? `<div class="ades-codice" id="ad-codice" aria-label="Codice di verifica">${esc(r.codice)}</div>
      <ol class="ades-passi">
        <li>Manda questo codice in un messaggio privato a <b>@${IG}</b> su Instagram, <b>dal tuo profilo</b>.</li>
        <li>Se non hai Instagram, chiedi al dirigente della tua squadra di scriverci il codice.</li>
      </ol>
      <div class="ades-azioni">
        <a class="a-btn" href="https://ig.me/m/${IG}" target="_blank" rel="noopener">${icon('chat', 'ic sm')}Apri Instagram</a>
        <button class="a-btn sec" type="button" id="ad-copia">Copia il codice</button>
      </div>` : `<p>Ti contatteremo noi per confermare che sei tu.</p>`}
      <p class="small muted">${si
    ? 'Finché non è verificato nell\'app non cambia niente. Il codice resta su questo telefono: riaprendo la pagina lo ritrovi.'
    : 'Appena verificato, entro 7 giorni nell\'app comparirai come «Giocatore» con ruolo e squadra. Formazioni e punteggi degli altri non cambiano.'}</p>
    </div>
    <button class="a-btn sec" type="button" id="ad-nuova" style="width:100%">Fai un'altra richiesta</button>
  </main>`;
}

export const adesione = {
  title: 'Per i calciatori', appbar: 'back', sub: () => 'Il tuo nome in Fantatitano',
  render() {
    const r = inviato || ricorda();
    if (r) return verifica(r);
    const club = S.base.clubs.slice().sort((a, b) => a.name.localeCompare(b.name));
    const v2 = S.personaggiAperti();
    return `<main class="a-body">
      <div class="a-card testo">
        <p><b>Fantatitano è un fantacalcio gratuito sul campionato sammarinese.</b> Per il momento non è affiliato alla FSGC né alle società, e non usa i loro loghi o marchi. Usa nome, ruolo, squadra e statistiche dei giocatori, presi dai referti pubblici delle partite.</p>
        <p class="small muted">Qui ci dici se sei d'accordo. Non serve un account e puoi cambiare idea quando vuoi.</p>
      </div>
      <form id="ades" novalidate>
        <div class="a-card">
          <label class="lbl" for="ad-nome">Nome e cognome</label>
          <input class="field-input" id="ad-nome" maxlength="80" autocomplete="name" required>
          <label class="lbl" for="ad-squadra">Squadra</label>
          <select class="field-input" id="ad-squadra"><option value="">Scegli la squadra</option>${club.map((c) => `<option>${esc(c.name)}</option>`).join('')}</select>
          <label class="lbl" for="ad-ig">Il tuo profilo Instagram</label>
          <input class="field-input" id="ad-ig" maxlength="60" placeholder="@" autocapitalize="off" autocomplete="off" spellcheck="false">
          <span class="small muted">Serve a verificare che sei tu. Se non hai Instagram lascia vuoto: lo confermerà la tua società.</span>
        </div>
        <div class="a-card" role="radiogroup" aria-labelledby="ad-l-scelta">
          <p class="lbl" id="ad-l-scelta">Cosa preferisci?</p>
          <label class="ades-scelta"><input type="radio" name="ad-scelta" value="aderisco"> <span>${SCELTE.aderisco}</span></label>
          <label class="ades-scelta ades-sub" id="ad-sponsor-box" hidden><input type="checkbox" id="ad-sponsor"> <span>${SCELTE.sponsor}</span></label>
          ${v2 ? `<div class="ades-sub" id="ad-pers-box" hidden>
            <label class="ades-scelta"><input type="checkbox" id="ad-pers"> <span>${SCELTE.personaggio} <a href="#/personaggio">Com'è fatto</a></span></label>
            <div id="ad-foto-box" class="ades-foto" hidden>
              <label class="lbl" for="ad-f1">Foto del viso, di fronte</label>
              <input class="field-input" id="ad-f1" type="file" accept="image/*">
              <label class="lbl" for="ad-f2">Foto del viso, di tre quarti</label>
              <input class="field-input" id="ad-f2" type="file" accept="image/*">
              <span class="small muted">Luce buona, niente occhiali da sole né cappello. Le vede solo chi disegna e le cancelliamo entro 30 giorni.</span>
            </div>
          </div>` : ''}
          <label class="ades-scelta"><input type="radio" name="ad-scelta" value="escludimi"> <span>${SCELTE.escludimi}</span></label>
        </div>
        <div class="a-card">
          <p class="lbl" id="ad-l-eta">Hai 18 anni o più?</p>
          <div class="ades-seg" role="radiogroup" aria-labelledby="ad-l-eta">
            <label><input type="radio" name="ad-eta" value="si">Sì</label>
            <label><input type="radio" name="ad-eta" value="no">No</label>
          </div>
          <div id="ad-gen-box" class="ades-gen" hidden>
            <span class="small muted">Sotto i 18 anni serve anche un genitore o chi ne fa le veci.</span>
            <label class="lbl" for="ad-gen">Nome e cognome del genitore</label>
            <input class="field-input" id="ad-gen" maxlength="80" autocomplete="off">
            <label class="ades-chk"><input type="checkbox" id="ad-gen-ok"> <span>${SCELTE.genitore}</span></label>
          </div>
        </div>
        <div class="a-card">
          <details class="ades-testo"><summary>Leggi cosa vuol dire, per intero</summary>${v2 ? TESTO_CONSENSO_V2 : TESTO_CONSENSO}</details>
          <label class="ades-chk"><input type="checkbox" id="ad-io"> <span>${SCELTE.dichiaro}</span></label>
          <button class="a-btn" type="submit" id="ad-invia" style="margin-top:12px;width:100%" disabled>${icon('check', 'ic sm')}Invia</button>
          <p class="small muted" style="margin:10px 2px 0">Testo <span class="mono">${esc(v2 ? S.VERSIONE_CONSENSO_V2 : S.VERSIONE_CONSENSO)}</span>. Quello che scrivi lo legge solo chi gestisce l'app. Il dettaglio è nell'<a href="#/privacy">informativa</a>.</p>
        </div>
      </form>
    </main>`;
  },
  mount(root, ctx) {
    S.contaBannerUnaVolta('pagina');
    const f = root.querySelector('#ades');
    const leggi = () => {
      const v = (sel) => f.querySelector(sel);
      const scelta = v('input[name="ad-scelta"]:checked')?.value;
      const eta = v('input[name="ad-eta"]:checked')?.value;
      v('#ad-sponsor-box').hidden = scelta !== 'aderisco';
      if (scelta !== 'aderisco') v('#ad-sponsor').checked = false;
      v('#ad-gen-box').hidden = eta !== 'no';
      // il personaggio: solo con «Ci sto» e solo maggiorenni (082)
      const persBox = v('#ad-pers-box');
      const pers = !!persBox && scelta === 'aderisco' && eta === 'si' && v('#ad-pers').checked;
      if (persBox) { persBox.hidden = scelta !== 'aderisco' || eta !== 'si'; if (persBox.hidden) v('#ad-pers').checked = false; v('#ad-foto-box').hidden = !pers; }
      const foto = pers ? { fronte: v('#ad-f1').files?.[0], treQuarti: v('#ad-f2').files?.[0] } : null;
      const dati = { nome: v('#ad-nome').value.trim(), squadra: v('#ad-squadra').value, scelta,
        instagram: v('#ad-ig').value.trim().replace(/^@+/, '').replace(/^(.+)$/, '@$1'),
        sponsor: scelta === 'aderisco' && v('#ad-sponsor').checked,
        maggiorenne: eta ? eta === 'si' : null, genitore: eta === 'no' ? v('#ad-gen').value.trim() : '',
        v2: !!persBox, personaggio: pers, foto };
      const ok = dati.nome.length >= 3 && dati.squadra && scelta && eta
        && (eta === 'si' || (dati.genitore.length >= 3 && v('#ad-gen-ok').checked)) && v('#ad-io').checked
        && (!pers || (foto.fronte && foto.treQuarti));
      v('#ad-invia').disabled = !ok;
      return ok ? dati : null;
    };
    if (f) {
      f.addEventListener('input', leggi); f.addEventListener('change', leggi);
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        const dati = leggi(); if (!dati) { ctx.toast('Manca qualcosa: completa il modulo e spunta la dichiarazione'); return; }
        const btn = f.querySelector('#ad-invia'); btn.disabled = true;
        try {
          const { foto, ...resto } = dati;
          const { codice } = await S.inviaAdesione(resto);
          if (foto && codice) await S.inviaSelfie(codice, foto).catch((err) => ctx.toast(err.message));
          inviato = { codice, nome: dati.nome, scelta: dati.scelta };
          salva(inviato); ctx.render(); window.scrollTo(0, 0);
        } catch (err) { ctx.toast(err.message || 'Non è stato possibile inviare'); btn.disabled = false; }
      });
    }
    root.querySelector('#ad-copia')?.addEventListener('click', async () => {
      const t = root.querySelector('#ad-codice')?.textContent || '';
      try { await navigator.clipboard.writeText(t); ctx.toast('Codice copiato'); }
      catch { const r = document.createRange(); r.selectNodeContents(root.querySelector('#ad-codice')); window.getSelection().removeAllRanges(); window.getSelection().addRange(r); }
    });
    root.querySelector('#ad-nuova')?.addEventListener('click', () => { inviato = null; salva(null); ctx.render(); window.scrollTo(0, 0); });
  },
};
