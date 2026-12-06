import * as S from '../state.js';
import { esc, roleChip, t } from '../ui.js';
import { avatar } from '../avatar.js';
import { coloreSicuro } from '../colore.js';
import { PERSONAGGI_ATTIVI } from '../config.js';
import { oggi } from '../gioco.js';
import { numero, duelliDel, DOMANDE, giusto, condivisione, tentativiDel } from '../duello.js';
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
  // per le domande dal 7/12: record e totale dei fantavoti, porte inviolate
  // dei portieri, eta' (dove il listone ce l'ha) e posto della squadra
  const extra = new Map();
  for (let n = 1; n <= S.currentMatchday(); n++) {
    for (const [id, r] of S.ratingsOf(n)) {
      if (!r || r.live || r.isSV) continue;
      const x = extra.get(id) || { record: -Infinity, totale: 0 };
      x.record = Math.max(x.record, r.fantaVote); x.totale = Math.round((x.totale + r.fantaVote) * 10) / 10;
      if (S.playersById.get(id)?.role === 'P') x.inviolate = (x.inviolate || 0) + (r.breakdown || []).filter((l) => l.label === 'Porta inviolata').length;
      extra.set(id, x);
    }
  }
  const eta = new Map(giocatori.filter((p) => p.age > 0).map((p) => [p.id, p.age]));
  let posizione = new Map();
  try {
    const posti = new Map(S.classificaCampionato().righe.filter((r) => r.g > 0).map((r) => [r.club.id, r.pos]));
    posizione = new Map(giocatori.filter((p) => posti.has(p.clubId)).map((p) => [p.id, posti.get(p.clubId)]));
  } catch { /* senza classifica la domanda non esce */ }
  cache = { chiave, giornata, fantapunti, stagione, giocatori, quotazioni, extra, eta, posizione }; cacheDi = S.base;
  return cache;
}

const giaFatti = new Map();
/** Anche per le prove nel browser (prove/duello-tentativi.cjs): i duelli che vede la schermata. */
export function duelliDiOggi(giorno, k = 1) {
  const chiave = `${giorno}|${k}`;
  if (!giaFatti.get(chiave)?.length) { if (giaFatti.size > 6) giaFatti.clear(); giaFatti.set(chiave, duelliDel(giorno, dati(), k)); }
  return giaFatti.get(chiave);
}

/**
 * Le scelte di un tentativo nel telefono: il tentativo 1 sta in `scelte`
 * (com'era prima della 094), il 2 e il 3 in `t2` e `t3`, che esistono da
 * quando il tentativo e' cominciato (anche vuoti).
 */
const scelteDi = (p, k) => (k === 1 ? p.scelte || [] : p[`t${k}`]);
function tentativo(giorno, p, k) {
  const scelte = scelteDi(p, k) || [];
  const lista = duelliDiOggi(giorno, k);
  let fila = 0, finito = false;
  for (let i = 0; i < scelte.length; i++) { if (lista[i] && giusto(lista[i], scelte[i])) fila++; else { finito = true; break; } }
  if (!finito && scelte.length >= lista.length && lista.length) finito = true;
  return { scelte, fila, finito };
}

/**
 * Com'e' andata oggi: il tentativo in corso (k di max), le sue scelte, quante
 * giuste di fila, se e' finito; il migliore del giorno e se sono finiti tutti.
 */
function partita(giorno) {
  const storico = leggi();
  const p = storico[giorno] || { scelte: [] };
  const max = tentativiDel(giorno);
  let k = 1; while (k < max && Array.isArray(scelteDi(p, k + 1))) k++;
  const tutti = Array.from({ length: k }, (_, j) => tentativo(giorno, p, j + 1));
  const ora = tutti[k - 1];
  const migliore = Math.max(...tutti.map((x) => x.fila));
  return { ...ora, k, max, migliore, tuttiFiniti: ora.finito && k === max, record: Math.max(storico.record || 0, migliore) };
}

/** Per la tessera in Home (views/dashboard.js). */
export function duelloDiOggi() {
  const giorno = oggi(S.now());
  if (!duelliDiOggi(giorno).length) return null;
  const p = partita(giorno);
  return { numero: numero(giorno), iniziato: p.k > 1 || p.scelte.length > 0, finito: p.tuttiFiniti, fila: Math.max(p.migliore, p.fila) };
}

function spiegazione() {
  return `<h3>${t('Come si gioca il Duello')}</h3>
    <div class="ce-perche">
      <p>${t('<b>🆚 Due giocatori, una domanda</b>Chi ha fatto più fantapunti, più gol, più presenze? Tocca quello che secondo te ne ha di più.')}</p>
      <p>${t('<b>🔥 Più di fila che puoi</b>Giusto, arriva il duello dopo. Al primo errore la partita finisce: il tuo punteggio è quanti ne hai presi di fila.')}</p>
      ${tentativiDel(oggi(S.now())) > 1 ? `<p>${t('<b>🔁 Tre tentativi al giorno</b>Sbagli? Ne hai altri due, con duelli nuovi. In classifica conta il migliore.')}</p>` : ''}
      <p>${t('<b>📅 Un duello nuovo ogni giorno</b>Gli stessi per tutti: confronta il tuo punteggio con gli amici. I numeri sono quelli veri dei referti ufficiali.')}</p>
    </div>
    <button class="a-btn" data-chiudi>${t('Ho capito, si gioca')}</button>`;
}

// l'ultimo duello risposto resta scoperto finche' non si tocca «Avanti»
let scoperto = null;

/**
 * La classifica del mese (093): la somma dei «di fila» di ogni giorno, cosi'
 * conta anche giocare tutti i giorni. «Tutti» o solo la propria lega.
 */
let vistaClassifica = 'tutti';
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
function righeClassifica(righe) {
  if (righe === null) return `<p class="small muted">${t('La classifica arriva presto.')}</p>`;
  if (!righe.length) return `<p class="small muted">${t('Ancora nessuno questo mese: il primo posto è libero.')}</p>`;
  const mia = righe.find((r) => r.mio);
  const prime = righe.slice(0, 10);
  const riga = (r) => `<li class="${r.mio ? 'mio' : ''}"><span class="du-pos">${r.pos}</span><span class="du-chi">${esc(r.nome)}</span><span class="du-tot"><b>${r.totale}</b><small>${t('record {n}', { n: r.migliore })}</small></span></li>`;
  return `<ol class="du-righe">${prime.map(riga).join('')}</ol>${mia && !prime.includes(mia) ? `<ol class="du-righe du-tu">${riga(mia)}</ol>` : ''}`;
}
async function caricaClassifica(root) {
  const box = root.querySelector('#du-cl-righe');
  if (!box) return;
  const lega = vistaClassifica === 'lega' ? S.currentLeagueId() : null;
  const righe = await S.duelloClassifica(oggi(S.now()), lega);
  if (box.isConnected) box.innerHTML = righeClassifica(righe);
}
function classifica() {
  const mese = MESI[Number(oggi(S.now()).slice(5, 7)) - 1];
  const lega = S.currentLeagueId();
  return `<section class="a-card du-cl">
    <div class="du-cl-testa"><h3>${t('Classifica di {mese}', { mese: t(mese) })}</h3>
      ${lega ? `<div class="du-schede"><button data-cl="tutti" class="${vistaClassifica === 'tutti' ? 'on' : ''}">${t('Tutti')}</button><button data-cl="lega" class="${vistaClassifica === 'lega' ? 'on' : ''}">${t('La mia lega')}</button></div>` : ''}</div>
    <p class="small muted">${t('Ogni giorno conta il tuo tentativo migliore: si sommano i duelli presi di fila.')}</p>
    <div id="du-cl-righe"><p class="small muted">…</p></div>
  </section>`;
}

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
    <span class="du-val">${stato ? `<b>${esc(D.mostra(v))}</b><small>${esc(D.corta())}</small>` : '<b>?</b>'}</span>
  </button>`;
}

export const duello = {
  title: 'Duello', sub: () => t('Duello'),
  render() {
    const giorno = oggi(S.now());
    if (!duelliDiOggi(giorno).length) return `<main class="a-body"><div class="empty"><p>${t('Il Duello parte a stagione iniziata: torna dopo le prime giornate.')}</p></div></main>`;
    const pt = partita(giorno);
    const lista = duelliDiOggi(giorno, pt.k);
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
    const domanda = `<p class="du-dom"><small>${t('Duello {n}', { n: i + 1 })}${pt.max > 1 ? ` · ${t('tentativo {k} di {n}', { k: pt.k, n: pt.max })}` : ''}</small>${esc(DOMANDE[d.domanda].testo(dati()))}</p>`;
    const campo = `<div class="du-campo">${carta(d.a, 'a', d, stato('a'))}<span class="du-vs" aria-hidden="true">VS</span>${carta(d.b, 'b', d, stato('b'))}</div>`;
    let sotto = `<p class="du-aiuto small muted">${DOMANDE[d.domanda].aiuto?.() || t('Tocca chi ne ha di più')}</p>`;
    if (fatto && ok && !pt.finito) sotto = `<div class="du-esito si"><b>${t('Giusto!')}</b><button class="a-btn" data-avanti>${t('Avanti')} ›</button></div>`;
    if (pt.finito) {
      sotto = `<div class="a-card du-fine">
        <span class="du-fine-n">${pt.fila}</span>
        <b>${pt.fila === 1 ? t('1 duello di fila') : t('{n} duelli di fila', { n: pt.fila })}</b>
        <p class="small muted">${pt.fila >= pt.record && pt.fila ? t('È il tuo record!') : t('Il tuo record: {n}', { n: pt.record })}</p>
        ${pt.max > 1 ? `<p class="small muted">${t('Conta il migliore di oggi: {n}', { n: pt.migliore })}</p>` : ''}
        ${pt.k < pt.max ? `<button class="a-btn" data-riprova>${t('Riprova · tentativo {k} di {n}', { k: pt.k + 1, n: pt.max })}</button>` : ''}
        <button class="a-btn${pt.k < pt.max ? ' sec' : ''}" id="du-condividi">${t('Condividi il risultato')}</button>
        ${pt.k < pt.max ? '' : `<p class="small muted">${t('Domani un duello nuovo, dalla mezzanotte.')}</p>`}
      </div>`;
    }
    return `<main class="a-body du">${testa}${domanda}${campo}${sotto}${classifica()}</main>`;
  },
  mount(root, ctx) {
    let gia = true; try { gia = !!localStorage.getItem(VISTA); } catch { /* niente */ }
    if (!gia) { try { localStorage.setItem(VISTA, '1'); } catch { /* niente */ } ctx.sheet(spiegazione()); }
    const foglio = document.getElementById('sheet');
    if (foglio && !foglio.dataset.duelloChiudi) { foglio.dataset.duelloChiudi = '1'; foglio.addEventListener('click', (e) => { if (e.target.closest('[data-chiudi]')) ctx.sheet(null); }); }
    caricaClassifica(root);
    // la partita di oggi giocata su un altro telefono: la si ritrova dal server
    const oggiG = oggi(S.now());
    if (!(leggi()[oggiG]?.scelte?.length)) {
      S.mioDuello(oggiG).then((righe) => {
        const prima = righe?.find((r) => (r.tentativo || 1) === 1);
        if (!prima?.scelte || leggi()[oggiG]?.scelte?.length) return;
        const storico = leggi(); const p = { scelte: prima.scelte.split('') };
        for (const r of righe) if (r.tentativo > 1 && r.tentativo <= tentativiDel(oggiG) && r.scelte) p[`t${r.tentativo}`] = r.scelte.split('');
        storico[oggiG] = p;
        storico.record = Math.max(storico.record || 0, ...righe.map((r) => r.fila || 0)); scrivi(storico);
        if (root.querySelector('main.du')) ctx.render();
      });
    }
    root.querySelector('main').addEventListener('click', async (e) => {
      const scheda = e.target.closest('[data-cl]');
      if (scheda) {
        vistaClassifica = scheda.dataset.cl;
        root.querySelectorAll('[data-cl]').forEach((b) => b.classList.toggle('on', b === scheda));
        caricaClassifica(root);
        return;
      }
      if (e.target.closest('[data-info]')) { ctx.sheet(spiegazione()); return; }
      if (e.target.closest('[data-avanti]')) { scoperto = null; ctx.render(); return; }
      if (e.target.closest('[data-riprova]')) {
        const giorno = oggi(S.now()); const pt = partita(giorno);
        if (!pt.finito || pt.k >= pt.max) return;
        const storico = leggi(); const p = storico[giorno] || { scelte: [] };
        p[`t${pt.k + 1}`] = []; storico[giorno] = p; scrivi(storico);
        scoperto = null; ctx.render(); root.querySelector('.a-body')?.scrollTo?.(0, 0);
        return;
      }
      const c = e.target.closest('.du-card[data-lato]');
      if (c && !c.disabled) {
        const giorno = oggi(S.now());
        const pt = partita(giorno);
        if (pt.finito) return;
        const storico = leggi();
        const p = storico[giorno] || { scelte: [] };
        if (pt.k === 1) p.scelte = p.scelte || [];
        const scelte = pt.k === 1 ? p.scelte : (p[`t${pt.k}`] ||= []);
        const i = scelte.length;
        scelte.push(c.dataset.lato);
        storico[giorno] = p;
        const lista = duelliDiOggi(giorno, pt.k);
        const ok = giusto(lista[i], c.dataset.lato);
        if (!ok) storico.record = Math.max(storico.record || 0, pt.fila);
        else storico.record = Math.max(storico.record || 0, pt.fila + 1);
        scrivi(storico);
        const dopo = partita(giorno);
        S.salvaDuello(giorno, scelte.join(''), dopo.fila, dopo.finito, pt.k);
        vibra(ok ? 'successo' : 'leggera');
        scoperto = i;
        ctx.render();
        return;
      }
      if (e.target.closest('#du-condividi')) {
        const text = condivisione(oggi(S.now()), partita(oggi(S.now())).migliore);
        if (navigator.share) { try { await navigator.share({ text }); } catch { /* annullato */ } } else { try { await navigator.clipboard.writeText(text); ctx.toast(t('Risultato copiato')); } catch { ctx.toast(t('Copia non riuscita')); } }
      }
    });
  },
};
