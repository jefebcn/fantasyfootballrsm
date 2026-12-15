/**
 * LE 4 SFIDE DI NATALE (#/futsal/natale, migrazione 085). Alex, 02/12/2026.
 *
 * La pagina dell'evento, con i colori del futsal e l'aria di Natale. Per ora
 * c'è la prima sfida, SCARTA I REGALI (futsal, 13ª giornata):
 *
 *  - tre pacchi, Porta, Difesa e Attacco; aprendone uno il database estrae 3
 *    carte a caso dal gruppo di quel reparto e le scrive una volta sola, così
 *    riaprire la pagina ridà le stesse carte (natale_apri);
 *  - si tiene una carta per pacco, e la scelta non si cambia (natale_scegli);
 *  - contano i fantapunti della 13ª del futsal, calcolati qui dai referti
 *    FSGC con lo stesso motore del gioco (votiGiornata); un senza voto vale 0;
 *  - vince chi fa più punti, a pari punti chi ha completato la squadra prima.
 *
 * Basta un account: non serve una squadra di futsal né una lega di calcio.
 * La classifica con nomi e carte degli altri si vede solo a pacchi chiusi.
 */
import * as S from '../state.js';
import * as remote from '../backend.js';
import * as F from '../futsal.js';
import { CLUBS } from '../data.js';
import { esc, fmt, sec, dateIt, timeIt } from '../ui.js';
import { magliaFs } from '../futsal-grafica.js';
import { SFIDE, CHIUDE_REGALI, pacco, sfideOra, palleggiScoperti, PALLEGGI, COLPO, COPPIA, coppiaAperta } from '../natale.js';

const SFIDA = 1;
const GIORNATA = 13;
const REPARTI = [['P', 'Porta', 'una porta di squadra'], ['D', 'Difesa', 'un difensore'], ['A', 'Attacco', 'un attaccante']];
const colore = new Map(CLUBS.map((c) => [c.id, c.color]));
const nomeSq = (id) => F.squadra.get(id)?.nome || id;
const uid = () => S.currentUser()?.id || null;

let st = { per: null, caricato: false, errore: null, sfida: null, pacchi: new Map(), classifica: null };
let aprendo = null;            // il reparto che si sta aprendo (animazione)
const scelta = new Map();      // reparto -> carta toccata, non ancora confermata
const appenaAperti = new Set(); // per l'animazione dello strappo, una volta
let caricando = false;

// la fine di Scarta i Regali nel calendario (8/12): da lì la pagina mette in cima le sfide in corso
const FINE_REGALI = '2026-12-08T23:00:00Z';
const chiude = () => Date.parse(st.sfida?.chiude_at || CHIUDE_REGALI);
const chiusa = () => S.now().getTime() >= chiude();
const aperta = () => !chiusa() && (!st.sfida || S.now().getTime() >= Date.parse(st.sfida.apre_at));

/** Le partite della 13ª: l'avversario di una squadra. */
function avversario(club) {
  const p = F.PARTITE.find((x) => x.g === GIORNATA && (x.casa === club || x.ospite === club));
  if (!p) return 'riposa';
  return `${p.casa === club ? 'vs' : '@'} ${nomeSq(p.casa === club ? p.ospite : p.casa)}`;
}

/** I fantapunti di una carta nella 13ª: null finché non c'è il referto, 0 se senza voto. */
export function puntiCarta(reparto, carta) {
  if (!F.giocate().includes(GIORNATA)) return null;
  const v = F.votiGiornata(GIORNATA);
  const x = reparto === 'P' ? v.porta.get(carta) : v.giocatori.get(carta);
  if (!x || x.sv) return 0;
  return x.totale;
}
const somma = (r) => Math.round(((puntiCarta('P', r.porta) || 0) + (puntiCarta('D', r.difesa) || 0) + (puntiCarta('A', r.attacco) || 0)) * 100) / 100;

/** Le classifiche: più punti, poi chi ha finito prima. */
export function ordina(righe) {
  return righe.map((r) => ({ ...r, punti: somma(r) }))
    .sort((a, b) => b.punti - a.punti || Date.parse(a.finito_at) - Date.parse(b.finito_at));
}

async function carica(ctx, forza = false) {
  const io = uid();
  if (!io || caricando || (!forza && st.caricato && st.per === io)) return;
  caricando = true;
  try {
    const [sfida, miei, classifica] = await Promise.all([remote.nataleSfida(SFIDA), remote.nataleMiei(SFIDA), remote.nataleClassifica(SFIDA)]);
    st = { per: io, caricato: true, errore: null, sfida, pacchi: new Map(miei.map((p) => [p.reparto, p])), classifica };
  } catch (e) {
    st = { ...st, per: io, caricato: true, errore: e.message };
  }
  caricando = false;
  ctx.render();
}

/** Una carta: maglia o stemma, nome, squadra, i numeri della stagione e l'avversario. */
function carta(reparto, id, { scelta: sc = false, tocca = false, spenta = false, i = 0 } = {}) {
  let viso, nome, club, righe;
  if (reparto === 'P') {
    const s = F.statistichePorte().get(id) || {};
    club = id; nome = nomeSq(id);
    viso = `<img class="nt-stemma" src="./media/stemmi/${encodeURIComponent(id)}-mini.webp" alt="" width="62" height="68" decoding="async">`;
    righe = [['media', s.partite ? fmt(s.punti / s.partite, 1) : '–'], ['subiti', s.subiti ?? 0]];
  } else {
    const g = F.giocatore(id) || { id, club: '' };
    const s = F.statistiche().get(id) || {};
    club = g.club; nome = F.nomeBreve(g) || id;
    viso = `<span class="nt-maglia">${magliaFs({ colore: colore.get(club), numero: g.numero || '' })}</span>`;
    righe = [['media', s.presenze ? fmt(s.media, 1) : '–'], ['gol', s.gol ?? 0]];
  }
  const p = puntiCarta(reparto, id);
  const tag = tocca ? 'button' : 'div';
  return `<${tag} class="nt-carta${sc ? ' on' : ''}${spenta ? ' off' : ''}${appenaAperti.has(reparto) ? ' entra' : ''}" style="--i:${i}"${tocca ? ` type="button" data-carta="${esc(id)}" data-reparto="${reparto}" aria-pressed="${sc}"` : ''}>
    ${reparto === 'P' ? '<small class="nt-ruolo">Porta</small>' : ''}${viso}<b>${esc(nome)}</b><span class="nt-club">${reparto === 'P' ? esc(avversario(club)) : `${esc(nomeSq(club))} · ${esc(avversario(club))}`}</span>
    <span class="nt-num">${righe.map(([k, v]) => `<span><b>${esc(String(v))}</b>${k}</span>`).join('')}</span>
    ${p != null && sc ? `<span class="nt-punti">${fmt(p)} pt</span>` : ''}
  </${tag}>`;
}

/** Un pacco: chiuso (da aprire), aperto con le 3 carte (da scegliere) o con la carta tenuta. */
function bloccoPacco([r, nome, cosa]) {
  const p = st.pacchi.get(r);
  if (!p) {
    const puo = aperta() && st.caricato && !st.errore;
    return `<div class="nt-blocco chiuso">
      <button class="nt-apri${aprendo === r ? ' scarta' : ''}" type="button" data-apri="${r}" ${puo && !aprendo ? '' : 'disabled'} aria-label="Apri il pacco ${esc(nome)}">
        ${pacco('', nome)}<span class="nt-apri-t">${chiusa() ? 'Pacchi chiusi' : aprendo === r ? 'Lo scarto…' : 'Tocca per scartare'}</span>
      </button></div>`;
  }
  if (p.scelta) {
    return `<div class="nt-blocco fatto"><h3>${esc(nome)} <span>tenuta</span></h3>
      <div class="nt-carte uno">${carta(r, p.scelta, { scelta: true })}</div>
      <p class="nt-altre small">Le altre due: ${p.carte.filter((c) => c !== p.scelta).map((c) => esc(r === 'P' ? `Porta ${nomeSq(c)}` : F.nomeBreve(F.giocatore(c)) || c)).join(' · ')}</p></div>`;
  }
  const sc = scelta.get(r);
  const puo = !chiusa();
  return `<div class="nt-blocco aperto"><h3>${esc(nome)} <span>scegline una</span></h3>
    <div class="nt-carte">${p.carte.map((c, i) => carta(r, c, { scelta: sc === c, tocca: puo, spenta: !!sc && sc !== c, i })).join('')}</div>
    ${puo ? `<button class="nt-tieni" type="button" data-tieni="${r}" ${sc ? '' : 'disabled'}>${sc ? `Tengo ${esc(r === 'P' ? `Porta ${nomeSq(sc)}` : F.nomeBreve(F.giocatore(sc)) || sc)}` : `Tocca ${cosa}`}</button>
      <p class="nt-nota small">La scelta non si cambia.</p>` : '<p class="nt-nota small">I pacchi si sono chiusi senza una scelta.</p>'}</div>`;
}

function squadraNatale() {
  const fatti = REPARTI.filter(([r]) => st.pacchi.get(r)?.scelta).length;
  if (fatti < 3) return '';
  const riga = { porta: st.pacchi.get('P').scelta, difesa: st.pacchi.get('D').scelta, attacco: st.pacchi.get('A').scelta };
  const conPunti = F.giocate().includes(GIORNATA);
  return `<div class="nt-pronta">
    <small>La tua squadra di Natale</small>
    <b>${conPunti ? `${fmt(somma(riga))} punti` : 'Pronta!'}</b>
    <span>${conPunti ? (F.conclusa(GIORNATA) ? '13ª giornata finita' : 'punti provvisori, si aggiornano coi referti') : `Si gioca il 7 e l'8 dicembre: i punti arrivano con i referti della 13ª.`}</span>
  </div>`;
}

function classifica() {
  if (!st.caricato || st.errore) return '';
  if (!chiusa()) return `${sec('Classifica')}<div class="a-card nt-card"><p class="small muted" style="margin:0">Si vede quando i pacchi si chiudono, ${dateIt(CHIUDE_REGALI)} alle ${timeIt(CHIUDE_REGALI)}: prima nessuno vede le carte degli altri.</p></div>`;
  const righe = ordina(st.classifica || []);
  if (!righe.length) return `${sec('Classifica')}<div class="a-card nt-card"><p class="small muted" style="margin:0">Nessuna squadra completa.</p></div>`;
  const conPunti = F.giocate().includes(GIORNATA);
  const io = righe.findIndex((r) => r.mio);
  const mostra = righe.slice(0, 20);
  if (io >= 20) mostra.push(righe[io]);
  return `${sec('Classifica', conPunti ? (F.conclusa(GIORNATA) ? 'finale' : 'provvisoria') : `${righe.length} squadre`)}
    <div class="a-card nt-card nt-class">${mostra.map((r) => {
      const pos = righe.indexOf(r) + 1;
      const nomi = [`Porta ${nomeSq(r.porta)}`, F.nomeBreve(F.giocatore(r.difesa)) || r.difesa, F.nomeBreve(F.giocatore(r.attacco)) || r.attacco];
      return `<div class="nt-riga${r.mio ? ' mio' : ''}"><span class="nt-pos">${pos === 1 && conPunti ? '🎁' : `${pos}º`}</span><span class="nt-nome"><b>${esc(r.nome)}</b><small>${nomi.map(esc).join(' · ')}</small></span><span class="nt-tot">${conPunti ? fmt(r.punti) : '–'}</span></div>`;
    }).join('')}</div>`;
}

function calendario() {
  const oggi = S.now().getTime();
  return `${sec('Le 4 sfide')}
    <div class="nt-cal">${sfideOra(oggi).map((s) => {
      const ora = oggi >= Date.parse(`${s.da}T00:00:00+01:00`) && oggi < Date.parse(`${s.a}T23:59:59+01:00`);
      const g = (d) => Number(d.slice(8));
      const tag = s.href ? 'a' : 'div';
      return `<${tag} class="nt-sf${ora ? ' ora' : ''}${s.n === 4 && !s.href ? ' sorpresa' : ''}"${s.href ? ` href="${s.href}"` : ''}><span class="nt-sf-n">${s.n}</span>
        <span class="nt-sf-t"><b>${esc(s.nome)}</b><small>${g(s.da)}–${g(s.a)} dicembre · ${esc(s.sport)}</small></span>
        <span class="nt-sf-p">${esc(s.premio)}</span></${tag}>`;
    }).join('')}</div>
    <p class="nt-nota small">Un vincitore per sfida, due nella Coppia di Natale. I premi li consegniamo tutti alla fine dell'evento.</p>`;
}

function regole() {
  return `${sec('Come si gioca')}
    <div class="a-card nt-card nt-regole">
      <p><b>1.</b> Scarta i 3 pacchi: Porta, Difesa e Attacco. In ognuno ci sono 3 carte a sorpresa, uguali per te anche se riapri la pagina.</p>
      <p><b>2.</b> Tieni una carta per pacco. La scelta non si cambia.</p>
      <p><b>3.</b> Contano i fantapunti della 13ª giornata del futsal (7 e 8 dicembre), dai referti ufficiali. Un senza voto vale 0.</p>
      <p><b>4.</b> Vince chi fa più punti; a pari punti chi ha completato la squadra prima. Premio: ${esc(SFIDE[0].premio)}.</p>
      <p class="small muted">Gratis, basta un account. I pacchi si chiudono ${dateIt(CHIUDE_REGALI)} alle ${timeIt(CHIUDE_REGALI)}.</p>
    </div>`;
}

export const futsalNatale = {
  title: 'Natale', appbar: 'futsal',
  sub: () => 'Le sfide di Natale',
  render() {
    const io = uid();
    if (st.per !== io) { st = { per: null, caricato: false, errore: null, sfida: null, pacchi: new Map(), classifica: null }; scelta.clear(); }
    const fatti = REPARTI.filter(([r]) => st.pacchi.get(r)?.scelta).length;
    const ora = S.now().getTime();
    // finita Scarta i Regali (8/12), in cima la sfida in corso; le classifiche
    // delle sfide finite restano in fondo, da aprire (Alex, 15/12)
    const finita1 = ora >= Date.parse(FINE_REGALI);
    const banda = (cc, href, passo, nome, riga, go) => `<a class="nt-banda${cc ? ' nt-cc' : ''}" href="${href}"><i class="nt-neve" aria-hidden="true"></i>${pacco('nt-banda-pacco', '', cc ? 'calcio' : '')}<span class="nt-banda-t"><small>${cc ? `<i class="nt-passo">${passo}</i>Calcio a 11` : passo}</small><b>${esc(nome)}</b><span>${riga}</span></span><span class="nt-banda-go">${go}</span></a>`;
    const colpoVisto = !!COLPO.apre && ora >= Date.parse(COLPO.apre);
    const colpoFinito = ora >= Date.parse(COLPO.fine);
    const bandaColpo = colpoVisto ? banda(true, COLPO.href, 'Sfida 2 di 4', COLPO.nome, ora < Date.parse(COLPO.chiude) ? 'Un pacco, 3 giocatori a sorpresa: tienine uno' : colpoFinito ? 'Finita: guarda la classifica' : 'Pacco chiuso: guarda la classifica', ora < Date.parse(COLPO.chiude) ? 'Apri' : 'Classifica') : '';
    const bandaCoppia = coppiaAperta(ora) && ora < Date.parse(COPPIA.fine) ? banda(true, COPPIA.href, 'Sfida 3 di 4', COPPIA.nome, ora < Date.parse(COPPIA.chiude) ? 'In coppia con un amico, un giocatore a testa' : 'Coppie chiuse: guarda la classifica', ora < Date.parse(COPPIA.chiude) ? 'Gioca' : 'Classifica') : '';
    const regali = `<section class="nt-testa${finita1 ? ' nt-finita' : ''}"><i class="nt-neve" aria-hidden="true"></i>
        <small>Sfida 1 di 4 · Futsal</small>
        <h1>Scarta i Regali</h1>
        <p>${finita1 ? 'Finita: qui sotto le tue carte e la classifica.' : 'Tre pacchi, tre carte a sorpresa in ognuno. Tienine una per pacco e fai più punti di tutti nella 13ª giornata.'}</p>
        <span class="nt-premio">In palio ${esc(SFIDE[0].premio)}</span>
      </section>
      ${!io && !finita1 ? `<div class="a-card nt-card"><p style="margin:0 0 10px">Per scartare i pacchi serve un account, gratis.</p><a class="a-btn" href="#/login">Entra</a></div>` : ''}
      ${io && st.errore ? `<div class="a-card nt-card"><p class="small" style="margin:0">Non riesco a caricare i pacchi: ${esc(st.errore)}</p><button class="a-btn sec" type="button" data-riprova style="margin-top:10px">Riprova</button></div>` : ''}
      ${io && !st.caricato ? '<div class="a-card nt-card"><p class="small muted" style="margin:0">Carico i pacchi…</p></div>' : ''}
      ${io && st.caricato && !st.errore && (!finita1 || st.pacchi.size) ? `${sec('I tuoi pacchi', `${fatti} su 3`)}${squadraNatale()}<div class="nt-pacchi">${REPARTI.map(bloccoPacco).join('')}</div>` : ''}
      ${classifica()}`;
    const palleggi = palleggiScoperti() ? `<a class="nt-banda" href="${PALLEGGI.href}"><i class="nt-neve" aria-hidden="true"></i>${pacco('nt-banda-pacco')}<span class="nt-banda-t"><small>Sfida 4 di 4</small><b>${esc(PALLEGGI.nome)}</b><span>Il minigioco di Natale: conta il record</span></span><span class="nt-banda-go">Gioca</span></a>` : '';
    const html = finita1 ? `<main class="a-body fs natale">
      ${palleggi}
      ${bandaCoppia}
      ${colpoFinito ? '' : bandaColpo}
      ${calendario()}
      ${sec('Sfide finite', 'le classifiche')}
      ${colpoFinito ? bandaColpo : ''}
      ${regali}
    </main>` : `<main class="a-body fs natale">
      ${palleggi}
      ${bandaColpo}
      ${regali}
      ${regole()}
      ${calendario()}
    </main>`;
    appenaAperti.clear();
    return html;
  },
  mount(root, ctx) {
    carica(ctx);
    root.querySelector('[data-riprova]')?.addEventListener('click', () => carica(ctx, true));
    root.querySelectorAll('[data-apri]').forEach((b) => b.addEventListener('click', async () => {
      const r = b.dataset.apri; if (aprendo) return;
      aprendo = r; ctx.render();
      try {
        const [carte] = await Promise.all([remote.nataleApri(SFIDA, r), new Promise((ok) => setTimeout(ok, 650))]);
        st.pacchi.set(r, { reparto: r, carte, scelta: null, scelto_at: null });
        appenaAperti.add(r);
      } catch (e) { ctx.toast(e.message); }
      aprendo = null; ctx.render();
    }));
    root.querySelectorAll('[data-carta]').forEach((b) => b.addEventListener('click', () => {
      const r = b.dataset.reparto; const c = b.dataset.carta;
      if (scelta.get(r) === c) scelta.delete(r); else scelta.set(r, c);
      ctx.render();
    }));
    root.querySelectorAll('[data-tieni]').forEach((b) => b.addEventListener('click', async () => {
      const r = b.dataset.tieni; const c = scelta.get(r); const p = st.pacchi.get(r);
      if (!c || !p) return;
      b.disabled = true;
      try {
        await remote.nataleScegli(SFIDA, r, c);
        st.pacchi.set(r, { ...p, scelta: c, scelto_at: new Date().toISOString() });
        scelta.delete(r);
        if (REPARTI.every(([x]) => st.pacchi.get(x)?.scelta)) { ctx.toast('Squadra di Natale pronta!'); carica(ctx, true); }
      } catch (e) { ctx.toast(e.message); carica(ctx, true); }
      ctx.render();
    }));
  },
};

/** Per le prove: si riparte da zero. */
export function azzera() { st = { per: null, caricato: false, errore: null, sfida: null, pacchi: new Map(), classifica: null }; aprendo = null; scelta.clear(); appenaAperti.clear(); caricando = false; }
