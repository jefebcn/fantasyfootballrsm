import * as S from '../state.js';
import { esc, icon, crest, roleChip, sec, plurale, badgeReclutatore, livelloReclutatore, dateIt } from '../ui.js';
import * as remote from '../backend.js';
import { maglia, kitOf } from '../maglia.js';
import { personaggio, scelto } from '../personaggio.js';
import { PREMI, sbloccato } from '../reclutatori.js';

/**
 * Accanto allo stemma, il personaggio che la squadra ha scelto (Alex, 12/10:
 * «ogni persona si veda in questa schermata il personaggio che hanno
 * scelto»), come nella copertina della home; chi non l'ha scelto tiene la
 * maglia.
 */
const figura = (m) => {
  const n = scelto(m);
  return n ? `<span class="pmg pers-sq">${personaggio(n)}</span>` : `<span class="pmg">${maglia(kitOf(m))}</span>`;
};

/**
 * Il riquadro dei Reclutatori (023), sotto il codice d'invito: quanti amici
 * hai portato, il badge, quanto manca al prossimo. Solo se il database li
 * conosce: prima della 023 non si promette niente che non si possa contare.
 */
function reclutatore() {
  if (!S.reclutatoriAttivi()) return '';
  const n = S.mieiReclutati(); const inv = S.sonoInvitato(); const l = livelloReclutatore(n);
  const prossimo = PREMI.find((p) => !sbloccato(p, n, inv));
  const manca = prossimo ? (prossimo.amici - n === 1 ? 'Ancora un amico' : `Ancora ${prossimo.amici - n} amici`) + ` per <b>${prossimo.nome}</b>.` : 'Hai sbloccato tutto.';
  return `<div class="a-card recl-card">
    <div class="recl-testa">${l ? badgeReclutatore(n, { conNumero: true }) : `<span class="recl vuoto">${icon('userplus', 'ic sm')}Reclutatore</span>`}</div>
    <p>${n ? `Hai portato <b>${n === 1 ? 'un amico' : `${n} amici`}</b> su Fantatitano.` : 'Porta un amico col tuo link: conta quando entra in una lega.'} ${manca}</p>
    <ul class="premi-lista">${PREMI.map((p) => { const si = sbloccato(p, n, inv); return `<li class="${si ? 'si' : 'no'}">${icon(si ? 'check' : 'lock', 'ic')}<span><b>${p.nome}</b> · ${si ? 'sbloccata' : p.come}</span></li>`; }).join('')}</ul>
    ${traguardoHtml()}
    <p class="small muted">Solo da mostrare: nessun premio dà punti o crediti. La maglia e TITO d'oro si scelgono in La mia squadra.</p>
    <button class="a-btn" id="share-recl">${icon('share', 'ic sm')}Manda il tuo link</button>
  </div>`;
}

/**
 * Il traguardo inviti (070, docs/CRESCITA.md): quanti degli amici portati
 * giocano davvero. Lo conta il database, perche' un amico vale solo se ha
 * confermato lui la formazione in 2 giornate diverse (le copie automatiche
 * della lega pubblica non contano). Senza la 070 o senza rete: niente
 * riquadro, non un numero sbagliato.
 */
let traguardo;   // undefined: da chiedere; null: non disponibile
function traguardoHtml() {
  if (!traguardo) return '';
  const { amici = 0, attivi = 0, soglia = 3, giornate = 2 } = traguardo;
  const fatto = attivi >= soglia;
  const fermi = amici - attivi;
  return `<div class="trag${fatto ? ' fatto' : ''}">
    <div class="trag-testa"><b>Traguardo inviti</b><span class="num">${Math.min(attivi, soglia)} su ${soglia}</span></div>
    <div class="trag-barra" role="progressbar" aria-valuemin="0" aria-valuemax="${soglia}" aria-valuenow="${Math.min(attivi, soglia)}" aria-label="Amici attivi"><i style="width:${Math.round(Math.min(1, attivi / soglia) * 100)}%"></i></div>
    <p class="small">${fatto ? '<b>Traguardo raggiunto.</b> ' : ''}Vale un amico arrivato dal tuo link che conferma la formazione in ${giornate} giornate diverse.${fermi > 0 ? ` ${fermi === 1 ? 'Un tuo amico non c\'è ancora arrivato' : `${fermi} tuoi amici non ci sono ancora arrivati`}: ricordaglielo.` : ''}</p>
  </div>`;
}
async function caricaTraguardo(ctx) {
  if (traguardo !== undefined || !S.reclutatoriAttivi()) return;
  traguardo = null;
  const t = await S.traguardoInviti();
  if (t) { traguardo = t; ctx.render(); }
}

// ---------------------------------------------------------------- chat del gruppo (074)
// Una riga discreta (Alex, 29/11: «non deve essere una cosa principale»): il
// tasto per chi e' nella lega, e per l'admin il modo di collegarla. Se la
// colonna non c'e' ancora nel database (chatLink null) non si vede niente.
function chatGruppo(admin) {
  const link = S.base.league.chatLink;
  if (link === null || link === undefined) return '';
  if (link) return `<div class="chat-gruppo"><a class="chip" href="${esc(link)}" target="_blank" rel="noopener">${icon('chat', 'ic sm')} Chat del gruppo</a>${admin ? '<button class="chip" id="chat-mod">Cambia link</button>' : ''}</div>`;
  return admin ? '<div class="chat-gruppo"><button class="chip" id="chat-mod">' + icon('chat', 'ic sm') + ' Collega la chat del gruppo</button></div>' : '';
}

// ---------------------------------------------------------------- bacheca (064)
// I messaggi si caricano quando si apre la pagina; non cambiano con la lega,
// quindi si tengono per id di lega.
let bachecaDi = null, messaggi = null, caricando = false;
function bacheca(admin, me) {
  const L = S.base.league;
  if (bachecaDi !== L.id) { bachecaDi = L.id; messaggi = null; }
  const quando = (iso) => { const d = new Date(iso); return `${dateIt(iso)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const lista = messaggi === null ? '<p class="small muted">Carico…</p>'
    : !messaggi.length ? '<p class="small muted">Nessun messaggio: scrivi il primo.</p>'
    : messaggi.map((x) => { const m = S.managersById.get(x.member_id); const mio = x.member_id === me?.id;
      return `<div class="bmsg${mio ? ' mio' : ''}"><div><b>${esc(m?.teamName || 'Una squadra')}</b><span>${quando(x.created_at)}</span></div><p>${esc(x.testo)}</p>${mio || admin ? `<button class="chip" data-msg-via="${esc(x.id)}" aria-label="Cancella il messaggio">Cancella</button>` : ''}</div>`; }).join('');
  return `${sec('Bacheca', 'solo chi è nella lega')}
    <div class="a-card bacheca"><div class="bscrivi"><textarea class="field-input" id="b-testo" maxlength="280" rows="2" placeholder="Scrivi alla lega…" aria-label="Messaggio alla lega"></textarea><button class="a-btn" id="b-invia">Invia</button></div>
      <div class="blista">${lista}</div></div>`;
}
async function caricaBacheca(ctx) {
  if (messaggi !== null || caricando) return;
  caricando = true;
  try { messaggi = await remote.messaggiLega(S.base.league.id) || []; } catch { messaggi = []; }
  caricando = false; ctx.render();
}

export const lega = {
  title: 'Gestione lega', appbar: 'back', sub: () => 'La tua lega · Partecipanti · Rose',
  render() {
    const L = S.base.league; const ms = S.base.managers; const admin = S.isLeagueAdmin(); const me = S.me();
    const rosterCount = (m) => (S.base.rosters[m.id] || []).length;
    const started = ms.some((m) => rosterCount(m) > 0);
    return `<main class="a-body">
      <div class="a-card" style="display:flex;flex-direction:column;gap:6px"><b style="font:700 18px var(--font-display)">${esc(L.name)}</b><span class="small muted">${ms.length} partecipanti · ${started ? 'rose assegnate' : 'in attesa delle rose'}</span>
        ${L.inviteCode && !S.legaPubblica() ? `<div style="display:flex;gap:8px;align-items:center;margin-top:6px"><span class="small muted">Codice invito</span><b class="num lega-codice" style="font-size:20px;letter-spacing:.12em">${esc(L.inviteCode)}</b><button class="chip" id="share-code" style="margin-left:auto">${icon('share', 'ic sm')} Invita</button></div>` : ''}
        ${S.legaPubblica() ? `<div style="display:flex;gap:8px;align-items:center;margin-top:6px"><span class="small muted">Aperta a tutti, senza codice</span><button class="chip" id="share-code" style="margin-left:auto">${icon('share', 'ic sm')} Invita</button></div>` : ''}</div>
      ${chatGruppo(admin)}
      ${reclutatore()}
      ${bacheca(admin, me)}
      ${sec('Partecipanti', `${ms.length}/${S.maxMembri()}`)}
      <div class="vlist">${ms.map((m) => `<div class="prow conmaglia">${crest(m, 'sm')}${figura(m)}
        <div class="ptxt"><b>${esc(m.teamName)}${m.id === me?.id ? ' <em>tu</em>' : ''}${badgeReclutatore(m.reclutati)}</b><span>${esc(m.owner)}${m.viceName ? ` e ${esc(m.viceName)}` : ''} · ${m.role === 'admin' ? 'admin' : 'fantallenatore'}</span>
          <span class="pmeta">rosa ${rosterCount(m)}/25 · ${plurale(m.credits, 'credito', 'crediti')}</span></div>
        ${admin && m.id !== me?.id ? `<div class="pact"><button class="chip" data-role="${m.id}:${m.role === 'admin' ? 'fantallenatore' : 'admin'}">${m.role === 'admin' ? 'Togli admin' : 'Fai admin'}</button><button class="chip danger" data-kick="${m.id}" aria-label="Rimuovi">✕</button></div>` : ''}</div>`).join('')}</div>
      ${admin ? `${sec('Rose', 'art. 2')}
      <div class="a-card" style="display:flex;flex-direction:column;gap:10px"><p class="small muted">Il draft assegna 25 giocatori a testa (3P 8D 8C 6A) per quotazione, entro 500 crediti. Poi correggi ogni rosa a mano, o inseriscila tutta a mano dopo l'asta.</p><button class="a-btn${started ? ' sec' : ''}" id="draft">${icon('cart', 'ic sm')}${started ? 'Rigenera le rose' : 'Genera le rose'}</button>${started ? '<p class="small muted" style="text-align:center">Rigenerare sostituisce le rose attuali.</p>' : ''}</div>
      ${started ? `<div class="a-sec"><b>Modifica rose</b><span>tocca un giocatore per rimuoverlo</span></div>${ms.map((m) => `<div class="vlist"><div class="vhead">${esc(m.teamName)} <span>${rosterCount(m)}/25 · crediti ${m.credits}</span></div>${(S.base.rosters[m.id] || []).map((r) => { const p = S.playersById.get(r.playerId); return `<button class="vr" data-rm="${m.id}:${r.playerId}">${roleChip(p.role)}<span class="nm"><b>${esc(p.name)}</b><span>${esc(S.clubsById.get(p.clubId).name)} · pagato ${r.pricePaid}</span></span><span class="ev"></span><span class="fv" style="font-size:12px;color:var(--negative-ink)">✕</span></button>`; }).join('')}<button class="vr" data-add="${m.id}" style="color:var(--primary)"><span class="rl rl-piu">+</span><span class="nm"><b>Aggiungi giocatore</b></span><span class="ev"></span><span></span></button></div>`).join('')}` : ''}` : ''}
      ${S.soPossoEliminareLega() ? `${sec('Elimina la lega', S.legaPubblica() ? 'solo chi l\'ha creata' : 'solo gli admin')}
      <div class="a-card pericolo"><p class="small">Eliminare <b>${esc(L.name)}</b> cancella per sempre squadre, rose, formazioni e contestazioni di tutti. Non si torna indietro.</p>
        <button class="a-btn danger" id="elimina">Elimina la lega</button></div>` : ''}
    </main>`;
  },
  mount(root, ctx) {
    caricaBacheca(ctx);
    caricaTraguardo(ctx);
    root.querySelector('main').addEventListener('click', async (e) => {
      if (e.target.closest('#chat-mod')) {
        ctx.sheet(`<h3>Chat del gruppo</h3><p class="small muted">Incolla il link d'invito del gruppo WhatsApp (in WhatsApp: info del gruppo › Invita tramite link) o di Telegram. Lo vede solo chi è nella lega. Lascia vuoto per toglierlo.</p>
          <input class="field-input" id="chat-link" inputmode="url" autocomplete="off" placeholder="https://chat.whatsapp.com/…" value="${esc(S.base.league.chatLink || '')}">
          <button class="a-btn" id="chat-salva" style="margin-top:12px">Salva</button>`);
        document.getElementById('chat-salva').onclick = async () => {
          try { await S.impostaChatLega(document.getElementById('chat-link').value); ctx.sheet(null); ctx.toast('Chat del gruppo aggiornata'); }
          catch (err) { ctx.toast(err.message || 'Non salvato: riprova'); }
        };
        return;
      }
      if (e.target.closest('#b-invia')) {
        const area = root.querySelector('#b-testo'); const testo = area.value.trim();
        if (!testo) return;
        const b = e.target.closest('#b-invia'); b.disabled = true;
        try { await remote.scriviMessaggio(S.base.league.id, S.me().id, testo); area.value = ''; messaggi = null; caricaBacheca(ctx); }
        catch (err) { ctx.toast(err.message || 'Non è partito: riprova'); b.disabled = false; }
        return;
      }
      const via = e.target.closest('[data-msg-via]');
      if (via) {
        if (!confirm('Cancellare il messaggio?')) return;
        try { await remote.cancellaMessaggio(via.dataset.msgVia); messaggi = messaggi.filter((x) => x.id !== via.dataset.msgVia); ctx.render(); }
        catch (err) { ctx.toast(err.message || 'Non è stato cancellato'); }
        return;
      }
      // Il link porta il codice dentro (?invito=): chi lo apre trova il
      // modulo gia' compilato, anche dopo il giro della conferma e-mail. Il
      // codice resta scritto anche nel testo, per chi lo vuole dettare.
      // E porta anche chi lo manda (?da=), per i Reclutatori.
      // LA LEGA PUBBLICA NON SI PASSA COL CODICE (Alex, 11/10: due amici
      // invitati trovavano «lega piena»). Il codice portava in «Entra con
      // codice», cioe' nelle regole delle leghe fra amici: massimo 12, e la
      // pubblica ne ha venti. Il link della pubblica porta solo l'app e chi
      // lo manda: chi lo apre senza leghe trova per prima la pubblica, col
      // suo tasto «Entra». (Per i link gia' mandati col codice c'e' la 029.)
      if (e.target.closest('#share-code, #share-recl')) { const L = S.base.league; const c = L.pubblica ? null : L.inviteCode; const text = L.pubblica ? `Entra con me nella lega pubblica "${L.name}" di Fantatitano, il fantacalcio del campionato del Titano: è aperta a tutti, ti basta iscriverti — ${S.linkInvito()}` : c ? `Entra nella lega "${L.name}" di Fantatitano con il codice ${c} — ${S.linkInvito(c)}` : `Gioca con me a Fantatitano, il fantacalcio del campionato del Titano — ${S.linkInvito()}`; if (navigator.share) { try { await navigator.share({ text }); } catch { /* annullato */ } } else { await navigator.clipboard?.writeText(text); ctx.toast('Invito copiato'); } return; }
      const r = e.target.closest('[data-role]'); if (r) { const [id, role] = r.dataset.role.split(':'); try { await S.setMemberRole(id, role); ctx.toast('Ruolo aggiornato'); } catch (err) { ctx.toast(err.message); } return; }
      const k = e.target.closest('[data-kick]'); if (k && confirm('Rimuovere questo partecipante dalla lega?')) { try { await S.removeMember(k.dataset.kick); } catch (err) { ctx.toast(err.message); } return; }
      if (e.target.closest('#elimina')) {
        const L = S.base.league;
        // Si fa scrivere il nome: un tocco solo non basta per una cosa che
        // cancella anche le squadre degli altri.
        const risposta = prompt(`Questa operazione cancella la lega per tutti e non si può annullare.\n\nPer confermare scrivi il nome della lega:\n${L.name}`);
        if (risposta === null) return;
        if (risposta.trim().toLowerCase() !== L.name.trim().toLowerCase()) { ctx.toast('Nome non corrispondente: non ho eliminato niente'); return; }
        try { await S.deleteLeague(); ctx.toast('Lega eliminata'); ctx.go('leghe'); } catch (err) { ctx.toast(err.message); }
        return;
      }
      if (e.target.closest('#draft')) { if (!confirm('Generare le rose per tutti i partecipanti? Le rose attuali vengono sostituite.')) return; try { await S.draftRosters(); ctx.toast('Rose generate'); } catch (err) { ctx.toast(err.message); } return; }
      const rm = e.target.closest('[data-rm]'); if (rm) { const [mid, pid] = rm.dataset.rm.split(':'); if (!confirm(`Togliere ${S.playersById.get(pid).name} dalla rosa?`)) return; try { await S.removeRosterPlayer(mid, pid); } catch (err) { ctx.toast(err.message); } return; }
      const add = e.target.closest('[data-add]'); if (add) {
        const mid = add.dataset.add; const owned = new Set(); for (const m of S.base.managers) for (const x of S.base.rosters[m.id] || []) owned.add(x.playerId);
        const free = S.base.players.filter((p) => p.isActive && !owned.has(p.id)).sort((a, b) => b.quotation - a.quotation);
        ctx.sheet(`<h3>Aggiungi a ${esc(S.managersById.get(mid).teamName)}</h3><input class="field-input" id="add-q" placeholder="Cerca" autocomplete="off"><div class="row2" style="margin-top:8px"><div><label class="lbl" for="add-price">Prezzo</label><input class="field-input" id="add-price" type="number" min="1" value="1"></div></div><div class="plist" id="add-list">${free.slice(0, 200).map((p) => `<button data-pick="${p.id}">${roleChip(p.role)}<span><b>${esc(p.name)}</b><span>${esc(S.clubsById.get(p.clubId).name)}</span></span><span class="q">${p.quotation}</span></button>`).join('')}</div>`);
        const sh = document.getElementById('sheet');
        document.getElementById('add-q').oninput = (x) => { const q = x.target.value.toLowerCase(); sh.querySelectorAll('[data-pick]').forEach((b) => { b.hidden = !S.playersById.get(b.dataset.pick).name.toLowerCase().includes(q); }); };
        sh.onclick = async (x) => { const b = x.target.closest('[data-pick]'); if (!b) return; const price = Math.max(1, +document.getElementById('add-price').value || 1); try { await S.addRosterPlayer(mid, b.dataset.pick, price); ctx.sheet(null); ctx.toast('Aggiunto'); } catch (err) { ctx.toast(err.message); } };
      }
    });
  },
};
