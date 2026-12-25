import * as S from '../state.js';
import { esc, faccia, icon, ROLE_NAME, plurale, t, fmt, avatar, roleChip, stemmaClub } from '../ui.js';
import { vibra } from '../nativo.js';
import { proponiRosa } from '../rosa-auto.js';
import { locale } from '../lingua.js';

/**
 * Il negozio della lega aperta: la rosa te la fai da solo, subito.
 *
 * PERCHE' NON E' UN'ASTA. In una lega aperta lo stesso giocatore puo' stare
 * in dieci squadre: non c'e' niente da contendersi, e un'asta sarebbe una
 * fila per comprare aria. Qui si tocca un nome e il giocatore e' tuo, col
 * prezzo del listino.
 *
 * IL PREZZO E LE QUOTE NON LI DECIDE QUESTA SCHERMATA. Li applica il
 * database (migrazione 019), che ha il listino e guarda chi chiama. Qui si
 * disegna, si spengono i bottoni che verrebbero rifiutati, e si dice perche'.
 * Se qualcuno aggira la schermata, trova la stessa regola un livello sotto.
 */
let q = '', ruolo = null, ordine = 'forti', proposta = null;
/** Quanti se ne vedono: si riparte da 30 a ogni filtro, «Mostra altri» ne aggiunge 30. */
const PASSO = 30;
let quanti = PASSO;
const RUOLI = ['P', 'D', 'C', 'A'];
const UNO = { P: 'portiere', D: 'difensore', C: 'centrocampista', A: 'attaccante' };

const euro = (n) => `${n}`;
const crediti = (n) => plurale(n, t('credito'), t('crediti'));
const giocatori = (n) => plurale(n, t('giocatore'), t('giocatori'));
const ruoli = (r) => ROLE_NAME[r].toLowerCase();
/** «mar 4/11 alle 13:00» */
const quandoDi = (d) => t('{giorno} alle {ora}', { giorno: d.toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'numeric' }), ora: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` });
const giornoDi = (d) => d.toLocaleDateString(locale(), { day: 'numeric', month: 'long' });
const fm = (id) => S.rendimento(id);
const fmTesto = (id) => { const r = fm(id); return `<i class="fm ${r.media == null ? '' : r.media >= 7 ? 'fm-su' : r.media < 6 ? 'fm-giu' : ''}">${r.media == null ? t('mai in campo') : `FM ${fmt(r.media, 2)}`}</i>`; };
/** Fantapunti attesi a giornata: la media, per quanto spesso gioca davvero. */
const rende = (id) => {
  const r = fm(id); const giocate = Math.max(1, S.currentMatchday() - 1);
  return (r.media ?? 0) * Math.min(1, (r.presenze || 0) / giocate) + (S.playersById.get(id)?.quotation || 0) / 20;
};
const attivi = () => S.base.players.filter((p) => p.isActive !== false && !p.doppioneDi);

export const negozio = {
  title: 'Costruisci la rosa', appbar: 'back',
  sub: () => t('Compra i tuoi 25 giocatori'),
  render() {
    const n = S.negozio();
    if (!n) {
      return `<main class="a-body"><div class="empty">${icon('lock')}
        <p>${t('Il negozio è solo delle leghe aperte.')}</p>
        <p class="small muted">${t('Nelle leghe private la rosa si fa con l\'asta: i giocatori sono esclusivi, e chi arriva prima se li prende.')}</p></div></main>`;
    }
    const io = S.me();
    const miei = new Set(S.rosterIds(io.id));
    // Si apre sul primo ruolo che manca; coi crediti finiti, dove sta il
    // giocatore piu' caro: e' uno di quelli da togliere.
    if (!ruolo) ruolo = (n.scoperto && S.rosterOf(io.id).sort((a, b) => b.pricePaid - a.pricePaid)[0]?.player.role) || RUOLI.find((r) => n.manca[r]) || 'P';
    const rosa = S.rosterOf(io.id).filter((r) => r.player.role === ruolo).sort((a, b) => b.pricePaid - a.pricePaid);

    // Chi non entra piu' per quota o per crediti resta in elenco ma spento:
    // toglierlo farebbe sembrare che il giocatore non esista.
    const compra = (p) => {
      if (miei.has(p.id)) return ['dentro', ''];
      if (!n.compra) return ['', t('chiuso')];
      if (!n.manca[p.role]) return ['', t('hai già {n} {ruolo}', { n: n.quote[p.role], ruolo: ruoli(p.role) })];
      if (p.quotation > n.crediti) return ['', t('crediti finiti')];
      // 038: la riserva per completare la rosa coi meno cari
      if (n.crediti - p.quotation < n.riserva(p.role, p.id)) return ['', t('troppo caro ora')];
      return ['libero', ''];
    };

    // Si cerca in tutti i ruoli: chi scrive un nome non deve sapere prima dove gioca.
    let list = attivi().filter((p) => (q ? p.name.toLowerCase().includes(q) || p.firstName.toLowerCase().includes(q) : p.role === ruolo));
    const primo = { forti: (a, b) => b.quotation - a.quotation,
      media: (a, b) => rende(b.id) - rende(a.id) || b.quotation - a.quotation,
      economici: (a, b) => a.quotation - b.quotation || rende(b.id) - rende(a.id) }[ordine];
    // PRIMA CHI PUOI PRENDERE (Alex, 25/12): l'elenco si fermava ai piu' cari, e
    // con pochi crediti erano tutti spenti. Chi hai gia' resta al suo posto col
    // segno: le carte non si spostano sotto il dito mentre si sceglie.
    list = list.sort(primo).map((p) => ({ p, stato: compra(p) }));
    const buoni = list.filter((x) => x.stato[0]);
    const altri = list.filter((x) => !x.stato[0]);
    const visti = buoni.slice(0, quanti);
    const vistiAltri = altri.slice(0, Math.max(0, quanti - buoni.length));
    const carta = ({ p, stato: [stato, perche] }) => {
      const cb = S.clubsById.get(p.clubId); const mio = stato === 'dentro';
      const fa = mio ? (n.vende ? `data-vendi="${esc(p.id)}" aria-label="${t('Togli {nome}', { nome: esc(p.name) })}"` : 'disabled')
        : `data-compra="${esc(p.id)}" ${stato ? '' : 'disabled'} aria-label="${t('Compra {nome}', { nome: esc(p.name) })}, ${crediti(p.quotation)}"`;
      return `<button class="nz-carta${mio ? ' mia' : ''}" ${fa}>
        ${stemmaClub(cb, 'mini')}${faccia(p, cb)}<b>${esc(p.name)}</b><span class="club">${esc(cb.name)}</span>
        ${perche ? `<i class="perche">${esc(perche)}</i>` : fmTesto(p.id)}
        <span class="prezzo">${mio ? icon('check', 'ic sm') : '<i>+</i>'}${p.quotation}</span></button>`;
    };

    const quando = n.chiude ? quandoDi(n.chiude) : null;
    const presi = n.totale - n.mancanti;
    const massimo = n.manca[ruolo] ? Math.max(0, ...attivi().filter((p) => p.role === ruolo && compra(p)[0] === 'libero').map((p) => p.quotation)) : 0;
    const vuoti = Array.from({ length: n.manca[ruolo] }, () => '<span class="nz-posto vuoto"></span>').join('');

    return `<main class="a-body nz">
      <div class="nz-testa">
        <div class="nz-conto">
          <div class="neg-num"><b>${euro(n.crediti)}</b><span>${t('crediti')}</span></div>
          <div class="nz-barra"><span><b>${presi}</b>/${n.totale} ${t('giocatori')}</span><i style="--q:${Math.round(presi / n.totale * 100)}%"></i></div>
          ${n.compra && !n.completa ? `<button class="nz-auto" data-auto>${icon('star', 'ic sm')}${t(presi ? 'Completa per me' : 'Falla per me')}</button>` : ''}
        </div>
        <div class="nz-ruoli" role="tablist">${RUOLI.map((r) => `<button role="tab" aria-selected="${ruolo === r && !q}" aria-label="${ROLE_NAME[r]} ${n.per[r]}/${n.quote[r]}" class="${ruolo === r && !q ? 'on' : ''}${n.manca[r] ? '' : ' pieno'}" data-ruolo="${r}">
          ${roleChip(r)}<b>${n.manca[r] ? `${n.per[r]}/${n.quote[r]}` : icon('check', 'ic sm')}</b></button>`).join('')}</div>
      </div>
      ${n.riparazione
    ? `<p class="neg-quando riparazione">${icon('clock', 'ic sm')}<span>${t('<b>{nome} aperto</b> fino a {quando}: togli e compra liberamente. Poi la rosa torna bloccata.', { nome: esc(n.riparazione.nome), quando: quandoDi(n.riparazione.fine) })}</span></p>`
    : n.aperto
    ? `<p class="neg-quando corta">${icon('clock', 'ic sm')}<span>${t('Si cambia fino a {quando}', { quando: quando ? `<b>${quando}</b>` : t('l\'inizio della tua prima giornata') })}</span><button class="nz-come" data-come>${t('Come funziona')}${icon('chev', 'ic sm')}</button></p>`
    : n.compra
    // 037: la finestra e' passata ma la rosa e' a meta'. Si compra solo
    // quello che manca, e senza rosa intera la formazione non si consegna.
    ? `<p class="neg-quando">${icon('clock', 'ic sm')}<span>${t('<b>Completa la rosa</b>: {manca}, e senza rosa intera la formazione non si consegna. Puoi comprare e, se ti servono crediti, anche togliere giocatori: a 25 la rosa è quella.', { manca: n.mancanti === 1 ? t('ti manca 1 giocatore') : t('ti mancano {n} giocatori', { n: n.mancanti }) })}</span></p>`
    : `<p class="neg-quando chiuso">${icon('lock', 'ic sm')}<span>${t('<b>Il mercato è chiuso</b>: la tua prima giornata è già cominciata.')}</span></p>`}
      ${n.scoperto && n.vende ? `<p class="neg-quando neg-scoperto">${icon('cart', 'ic sm')}<span>${t('<b>Così non ci arrivi</b>: per i {giocatori} che mancano servono almeno <b>{crediti}</b>, anche coi meno cari, e ne hai {n}. Togli uno dei giocatori più cari qui sotto: ti tornano i crediti che l\'avevi pagato, e con quelli completi la rosa.', { giocatori: giocatori(n.mancanti), crediti: crediti(n.riserva()), n: n.crediti })}</span></p>` : ''}
      ${n.completa ? `<div class="neg-fatto">${icon('check', 'ic sm')}<div><b>${t('Rosa completa')}</b><span>${t('25 giocatori. Ora puoi schierare la formazione.')}</span></div>
        <a class="a-btn" href="#/rosa/formazione">${t('Schiera')}</a></div>` : ''}

      <div class="nz-tuoi">
        <p><b>${n.manca[ruolo] ? (n.manca[ruolo] === 1 ? t('Scegli ancora 1 {ruolo}', { ruolo: t(UNO[ruolo]) }) : t('Scegli {n} {ruoli}', { n: n.manca[ruolo], ruoli: ruoli(ruolo) })) : t('{ruoli} al completo', { ruoli: ROLE_NAME[ruolo] })}</b>
          ${massimo && !n.scoperto ? `<span class="neg-riserva">${t('fino a <b>{n}</b> crediti l\'uno', { n: massimo })}</span>` : ''}</p>
        <div class="nz-posti" style="--n:${Math.max(6, n.quote[ruolo])}">${rosa.map((r) => `<${n.vende ? `button data-vendi="${esc(r.playerId)}" aria-label="${t('Togli {nome}', { nome: esc(r.player.name) })}"` : 'span'} class="nz-posto">${avatar(r.player, r.club)}</${n.vende ? 'button' : 'span'}>`).join('')}${vuoti}</div>
      </div>

      <div class="nz-filtri">
        <label class="nz-cerca"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg><input id="q" type="search" placeholder="${t('Cerca un giocatore')}" value="${esc(q)}" autocomplete="off" enterkeyhint="search"></label>
        <div class="nz-ordine">${[['forti', 'Più forti'], ['media', 'Rendimento'], ['economici', 'Economici']].map(([k, nome]) => `<button class="chip${ordine === k ? ' on' : ''}" data-ordine="${k}">${t(nome)}</button>`).join('')}</div>
      </div>
      ${visti.length ? `<div class="nz-griglia neg-liberi">${visti.map(carta).join('')}</div>` : ''}
      ${vistiAltri.length ? `<div class="a-sec neg-altri"><b>${t('Gli altri')}</b><span>${t('adesso non li puoi prendere')}</span></div>
      <div class="nz-griglia">${vistiAltri.map(carta).join('')}</div>` : ''}
      ${visti.length + vistiAltri.length < list.length ? `<button class="a-btn sec neg-ancora" data-ancora>${t('Mostra altri')}</button>` : ''}
      ${list.length ? '' : `<p class="small muted nota">${t('Nessun giocatore con questo nome.')}</p>`}
    </main>`;
  },
  mount(root, ctx) {
    const main = root.querySelector('main'); if (!main.classList.contains('nz')) return;
    const inp = root.querySelector('#q');
    if (inp) inp.oninput = () => { q = inp.value.trim().toLowerCase(); quanti = PASSO; ctx.render(); const c = document.querySelector('#q'); if (c) { c.focus(); c.setSelectionRange(c.value.length, c.value.length); } };

    const comeFunziona = () => {
      const n = S.negozio(); const rip = n.chiude ? S.prossimaRiparazione(n.chiude) : null;
      // Dopo la prima giornata la rosa si riapre solo nella riparazione: se le
      // date ci sono si dicono, invece di «resta quella per tutta la stagione».
      const finoA = { quando: n.chiude ? `<b>${quandoDi(n.chiude)}</b>` : t('l\'inizio della tua prima giornata'), comincia: n.giornata ? t(', quando comincia la {n}ª giornata', { n: n.giornata }) : '' };
      ctx.sheet(`<h3>${t('Come si fa la squadra')}</h3><ul class="come-lista">
        <li><b>1</b><span>${t('Tocca un giocatore e lo prendi, toccalo di nuovo e lo togli: ti tornano tutti i crediti.')}</span></li>
        <li><b>2</b><span>${t('Riserva crediti: tieni da parte almeno <b>{crediti}</b> per i {giocatori} che mancano, coi meno cari di ogni ruolo.', { crediti: crediti(n.riserva()), giocatori: giocatori(n.mancanti) })}</span></li>
        <li><b>3</b><span>${t('Il modulo non si sceglie qui: con {p} portieri, {d} difensori, {c} centrocampisti e {a} attaccanti giochi con tutti ({moduli}), e lo cambi a ogni giornata in Formazione.', { p: n.quote.P, d: n.quote.D, c: n.quote.C, a: n.quote.A, moduli: S.rules().modules.join(', ') })}</span></li>
        <li><b>4</b><span>${rip
    ? t('Puoi cambiare la rosa fino a {quando}{comincia}. Dopo si cambia solo nel mercato di riparazione, dal {inizio} al {fine}.', { ...finoA, inizio: giornoDi(rip.inizio), fine: giornoDi(rip.fine) })
    : t('Puoi cambiare la rosa fino a {quando}{comincia}. Poi resta quella per tutta la stagione.', finoA)}</span></li>
      </ul>`, { chiudi: true });
    };

    /** «Completa per me»: prima si vede, poi si compra. */
    const proponi = () => {
      const n = S.negozio(); const miei = new Set(S.rosterIds(S.me().id));
      proposta = proponiRosa({ giocatori: attivi().filter((p) => !miei.has(p.id)), manca: n.manca, haGia: n.per, crediti: n.crediti, valore: rende });
      if (!proposta) { ctx.toast(t('Coi crediti che hai non ci si arriva: togli prima un giocatore caro')); return; }
      const g = proposta.map((id) => S.playersById.get(id)); const spesa = g.reduce((x, p) => x + p.quotation, 0);
      ctx.sheet(`<h3>${t('Ecco la tua squadra')}</h3>
        <p class="sheet-sub">${t('{giocatori} per {crediti}: te ne restano {n}. Li prendi tutti e poi cambi chi vuoi.', { giocatori: giocatori(g.length), crediti: crediti(spesa), n: n.crediti - spesa })}</p>
        ${RUOLI.filter((r) => g.some((p) => p.role === r)).map((r) => `<p class="pl-gruppo">${ROLE_NAME[r]}</p><div class="nz-proposta">${g.filter((p) => p.role === r).map((p) => `<div>${avatar(p, S.clubsById.get(p.clubId))}<b>${esc(p.lastName)}</b><span>${p.quotation}</span></div>`).join('')}</div>`).join('')}
        <div class="nz-azioni"><button class="a-btn sec" data-altra>${icon('undo', 'ic sm')}${t('Un\'altra')}</button><button class="a-btn" data-prendi>${icon('check', 'ic sm')}${t('Prendili tutti')}</button></div>`, { chiudi: true });
      document.getElementById('sheet').onclick = async (ev) => {
        if (ev.target.closest('[data-altra]')) { proponi(); return; }
        const b = ev.target.closest('[data-prendi]'); if (!b || b.disabled) return;
        const lista = proposta; b.disabled = true; document.querySelector('#sheet [data-altra]').disabled = true;
        let presi = 0, guaio = '';
        // Uno alla volta, come se si toccassero: le regole le applica il
        // database su ogni acquisto. Se uno non va ci si ferma e lo si dice.
        for (const id of lista) {
          b.textContent = t('Prendo {n} di {tot}…', { n: presi + 1, tot: lista.length });
          try { await S.compraGiocatore(id); presi++; } catch (err) { guaio = err.message || t('Non è stato possibile comprarlo'); break; }
        }
        ctx.sheet(null); ruolo = null; q = ''; ctx.render();
        ctx.toast(guaio ? `${t('Presi {n} di {tot}', { n: presi, tot: lista.length })}: ${guaio}` : t('Rosa completa')); if (!guaio) vibra('successo');
      };
    };

    main.addEventListener('click', async (e) => {
      const r = e.target.closest('[data-ruolo]');
      if (r) { ruolo = r.dataset.ruolo; q = ''; quanti = PASSO; ctx.render(); return; }
      const o = e.target.closest('[data-ordine]'); if (o) { ordine = o.dataset.ordine; quanti = PASSO; ctx.render(); return; }
      if (e.target.closest('[data-ancora]')) { quanti += PASSO; ctx.render(); return; }
      if (e.target.closest('[data-come]')) { comeFunziona(); return; }
      if (e.target.closest('[data-auto]')) { proponi(); return; }
      const c = e.target.closest('[data-compra]');
      if (c && !c.disabled) {
        const id = c.dataset.compra; const p = S.playersById.get(id); vibra('leggera');
        try {
          const fatto = S.compraGiocatore(id); const n = S.negozio();
          // ruolo pieno: si passa da soli al prossimo che manca
          if (!q && !n.manca[p.role] && n.mancanti) {
            const pieno = p.role; ruolo = RUOLI.find((x) => n.manca[x]); quanti = PASSO; ctx.render();
            const m = document.querySelector('main.nz'); if (m) m.scrollTop = 0;
            ctx.toast(t('{pieno} al completo: ora i {ruoli}', { pieno: ROLE_NAME[pieno], ruoli: ruoli(ruolo) }));
            await fatto;
          } else { const esito = await fatto; ctx.toast(t('{nome} preso per {crediti}', { nome: p.lastName, crediti: crediti(esito?.prezzo ?? 0) })); }
        } catch (err) { ctx.toast(err.message || t('Non è stato possibile comprarlo')); }
        ctx.render(); return;
      }
      const v = e.target.closest('[data-vendi]');
      if (v && !v.disabled) {
        const id = v.dataset.vendi; const l = S.savedLineup(S.giornataDaSchierare(), S.me().id);
        // si chiede solo se c'e' qualcosa da perdere: la formazione consegnata
        if (l && [...(l.starters || []), ...(l.bench || [])].includes(id)
          && !confirm(t('{chi}? Se era nella formazione consegnata, dovrai confermarla di nuovo.', { chi: v.getAttribute('aria-label') || t('questo giocatore') }))) return;
        v.disabled = true;
        try { const esito = await S.vendiGiocatore(id); ctx.toast(esito?.formazioni_tolte ? t('Tolto, +{crediti}. Era nella tua formazione: confermala di nuovo', { crediti: crediti(esito?.reso ?? 0) }) : t('Tolto, +{crediti}', { crediti: crediti(esito?.reso ?? 0) })); }
        catch (err) { ctx.toast(err.message || t('Non è stato possibile toglierlo')); }
        ctx.render();
      }
    });
  },
};
