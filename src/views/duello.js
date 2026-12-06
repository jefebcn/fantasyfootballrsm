import * as S from '../state.js';
import { esc, roleChip, t } from '../ui.js';
import { avatar } from '../avatar.js';
import { coloreSicuro } from '../colore.js';
import { PERSONAGGI_ATTIVI } from '../config.js';
import { oggi } from '../gioco.js';
import { numero, duelliDel, DOMANDE, giusto, condivisione } from '../duello.js';
import { vibra } from '../nativo.js';

/**
 * «Duello», la schermata. La logica (i duelli del giorno, le domande) sta in
 * src/duello.js.
 *
 * Due carte affiancate: il personaggio del calciatore se ce l'ha (082), se no
 * la figura di sempre dell'app; cognome, nome, ruolo e squadra. Si tocca chi
 * ha il numero piu' alto, i numeri si scoprono, giusto si va avanti, sbagliato
 * finisce. Un giro al giorno: la partita sta sul telefono (localStorage).
 */

const CHIAVE = 'fcs:duello';
const VISTA = 'fcs:duello:spiegato';
const leggi = () => { try { return JSON.parse(localStorage.getItem(CHIAVE)) || {}; } catch { return {}; } };
const scrivi = (s) => { try { localStorage.setItem(CHIAVE, JSON.stringify(s)); } catch { /* telefono senza spazio o in privato: si gioca lo stesso */ } };

/** I numeri veri che servono alle domande, rifatti solo quando cambiano i dati. */
let cache = null, cacheDi = null;
function dati() {
  const chiave = `${S.currentMatchday()}|${S.base.players.length}`;
  if (cache && cacheDi === S.base && cache.chiave === chiave) return cache;
  // l'ultima giornata coi fantapunti veri (non la diretta, non i senza voto)
  let giornata = S.currentMatchday(), fantapunti = new Map();
  for (let n = giornata; n >= 1 && !fantapunti.size; n--) {
    fantapunti = new Map([...S.ratingsOf(n)].filter(([, r]) => r && !r.live && !r.isSV).map(([id, r]) => [id, r.fantaVote]));
    giornata = n;
  }
  const stagione = S.statisticheStagione();
  const giocatori = S.base.players.filter((p) => p.isActive && !p.doppioneDi);
  const quotazioni = new Map(giocatori.map((p) => [p.id, p.quotation]));
  cache = { chiave, giornata, fantapunti, stagione, giocatori, quotazioni }; cacheDi = S.base;
  return cache;
}

let giornoDuelli = null, duelli = [];
function duelliDiOggi(giorno) {
  if (giornoDuelli !== giorno || !duelli.length) { duelli = duelliDel(giorno, dati()); giornoDuelli = giorno; }
  return duelli;
}

/** Com'e' andata oggi: quante scelte, quante giuste di fila, se e' finita. */
function partita(giorno) {
  const storico = leggi();
  const p = storico[giorno] || { scelte: [] };
  const lista = duelliDiOggi(giorno);
  let fila = 0, finito = false;
  for (let i = 0; i < p.scelte.length; i++) { if (lista[i] && giusto(lista[i], p.scelte[i])) fila++; else { finito = true; break; } }
  if (!finito && p.scelte.length >= lista.length && lista.length) finito = true;
  return { scelte: p.scelte, fila, finito, record: Math.max(storico.record || 0, fila) };
}

/** Per la tessera in Home (views/dashboard.js). */
export function duelloDiOggi() {
  const giorno = oggi(S.now());
  if (!duelliDiOggi(giorno).length) return null;
  const p = partita(giorno);
  return { numero: numero(giorno), iniziato: p.scelte.length > 0, finito: p.finito, fila: p.fila };
}

function spiegazione() {
  return `<h3>${t('Come si gioca il Duello')}</h3>
    <div class="ce-perche">
      <p>${t('<b>⚔️ Due giocatori, una domanda</b>Chi ha fatto più fantapunti, più gol, più presenze? Tocca quello che secondo te ne ha di più.')}</p>
      <p>${t('<b>🔥 Più di fila che puoi</b>Giusto, arriva il duello dopo. Al primo errore la partita finisce: il tuo punteggio è quanti ne hai presi di fila.')}</p>
      <p>${t('<b>📅 Un duello nuovo ogni giorno</b>Gli stessi per tutti: confronta il tuo punteggio con gli amici. I numeri sono quelli veri dei referti ufficiali.')}</p>
    </div>
    <button class="a-btn" data-chiudi>${t('Ho capito, si gioca')}</button>`;
}

// l'ultimo duello risposto resta scoperto finche' non si tocca «Avanti»
let scoperto = null;

function carta(id, lato, d, stato) {
  const p = S.playersById.get(id); const club = S.clubsById.get(p?.clubId);
  if (!p) return '';
  const D = DOMANDE[d.domanda];
  const v = lato === 'a' ? d.va : d.vb;
  const pg = !!PERSONAGGI_ATTIVI[p.id];
  return `<button class="du-card${stato ? ` ${stato}` : ''}${pg ? ' con-pg' : ''}" data-lato="${lato}" style="--c:${coloreSicuro(club?.color, '#2B4C7E')}"${stato ? ' disabled' : ''}>
    <span class="du-fig">${avatar(p, club, 'du-av')}</span>
    <span class="du-nome"><b>${esc(p.lastName)}</b><small>${esc(p.firstName)}</small></span>
    <span class="du-club">${roleChip(p.role)}<span>${esc(club?.name || '')}</span></span>
    <span class="du-val">${stato ? `<b>${esc(D.mostra(v))}</b><small>${esc(D.corta)}</small>` : '<b>?</b>'}</span>
  </button>`;
}

export const duello = {
  title: 'Duello', sub: () => t('Duello'),
  render() {
    const giorno = oggi(S.now());
    const lista = duelliDiOggi(giorno);
    if (!lista.length) return `<main class="a-body"><div class="empty"><p>${t('Il Duello parte a stagione iniziata: torna dopo le prime giornate.')}</p></div></main>`;
    const pt = partita(giorno);
    const i = scoperto !== null && scoperto < pt.scelte.length ? scoperto : (pt.finito ? pt.scelte.length - 1 : pt.scelte.length);
    const d = lista[i];
    const scelta = pt.scelte[i];
    const fatto = scelta !== undefined;
    const ok = fatto && giusto(d, scelta);
    const stato = (lato) => (!fatto ? '' : lato === scelta ? (ok ? 'ok' : 'ko') : (giusto(d, lato) ? 'giusto' : 'perde'));

    const testa = `<div class="du-testa">
      <div class="du-tit"><span>${t('Duello')}</span><b>#${numero(giorno)}</b><button class="ce-info" data-info aria-label="${t('Come si gioca il Duello')}">ⓘ</button></div>
      <div class="du-conti"><span class="du-fila${pt.fila ? ' on' : ''}">🔥 <b>${pt.fila}</b> ${t('di fila')}</span><span>${t('record')} <b>${pt.record}</b></span></div>
    </div>`;
    const domanda = `<p class="du-dom"><small>${t('Duello {n}', { n: i + 1 })}</small>${esc(DOMANDE[d.domanda].testo(dati()))}</p>`;
    const campo = `<div class="du-campo">${carta(d.a, 'a', d, stato('a'))}<span class="du-vs" aria-hidden="true">VS</span>${carta(d.b, 'b', d, stato('b'))}</div>`;
    let sotto = `<p class="du-aiuto small muted">${t('Tocca chi ne ha di più')}</p>`;
    if (fatto && ok && !pt.finito) sotto = `<div class="du-esito si"><b>${t('Giusto!')}</b><button class="a-btn" data-avanti>${t('Avanti')} ›</button></div>`;
    if (pt.finito) {
      sotto = `<div class="a-card du-fine">
        <span class="du-fine-n">${pt.fila}</span>
        <b>${pt.fila === 1 ? t('1 duello di fila') : t('{n} duelli di fila', { n: pt.fila })}</b>
        <p class="small muted">${pt.fila >= pt.record && pt.fila ? t('È il tuo record!') : t('Il tuo record: {n}', { n: pt.record })}</p>
        <button class="a-btn" id="du-condividi">${t('Condividi il risultato')}</button>
        <p class="small muted">${t('Domani un duello nuovo, dalla mezzanotte.')}</p>
      </div>`;
    }
    return `<main class="a-body du">${testa}${domanda}${campo}${sotto}</main>`;
  },
  mount(root, ctx) {
    let gia = true; try { gia = !!localStorage.getItem(VISTA); } catch { /* niente */ }
    if (!gia) { try { localStorage.setItem(VISTA, '1'); } catch { /* niente */ } ctx.sheet(spiegazione()); }
    const foglio = document.getElementById('sheet');
    if (foglio && !foglio.dataset.duelloChiudi) { foglio.dataset.duelloChiudi = '1'; foglio.addEventListener('click', (e) => { if (e.target.closest('[data-chiudi]')) ctx.sheet(null); }); }
    root.querySelector('main').addEventListener('click', async (e) => {
      if (e.target.closest('[data-info]')) { ctx.sheet(spiegazione()); return; }
      if (e.target.closest('[data-avanti]')) { scoperto = null; ctx.render(); return; }
      const c = e.target.closest('.du-card[data-lato]');
      if (c && !c.disabled) {
        const giorno = oggi(S.now());
        const pt = partita(giorno);
        if (pt.finito) return;
        const storico = leggi();
        const p = storico[giorno] || { scelte: [] };
        const i = p.scelte.length;
        p.scelte.push(c.dataset.lato);
        storico[giorno] = p;
        const lista = duelliDiOggi(giorno);
        const ok = giusto(lista[i], c.dataset.lato);
        if (!ok) storico.record = Math.max(storico.record || 0, pt.fila);
        else storico.record = Math.max(storico.record || 0, pt.fila + 1);
        scrivi(storico);
        vibra(ok ? 'successo' : 'leggera');
        scoperto = i;
        ctx.render();
        return;
      }
      if (e.target.closest('#du-condividi')) {
        const text = condivisione(oggi(S.now()), partita(oggi(S.now())).fila);
        if (navigator.share) { try { await navigator.share({ text }); } catch { /* annullato */ } } else { try { await navigator.clipboard.writeText(text); ctx.toast(t('Risultato copiato')); } catch { ctx.toast(t('Copia non riuscita')); } }
      }
    });
  },
};
