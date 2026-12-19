/**
 * Mock minimale di supabase-js per lo smoke test end-to-end del flusso remoto (senza rete).
 * Emula auth OTP, query builder in memoria, rpc create_league/join_league, realtime no-op.
 */
/* Persistenza: il client vero usa persistSession, quindi senza questo il mock
   non permette di provare cosa vede l'utente RICARICANDO la pagina. */
const CHIAVE = 'fcs:mock';
const salvato = (() => { try { return JSON.parse(localStorage.getItem(CHIAVE) || '{}'); } catch { return {}; } })();
const tables = salvato.tables || {};
const T = (n) => (tables[n] ||= []);
// le prove scrivono «dall'altro telefono» mentre la pagina è aperta (coppia: la scelta dell'amico)
if (typeof globalThis !== 'undefined') globalThis.__MOCK_TABELLE__ = tables;
let userId = salvato.userId || null; const authListeners = [];
const persisti = () => { try { localStorage.setItem(CHIAVE, JSON.stringify({ tables, userId })); } catch { /* quota */ } };
const uid = () => 'u' + Math.random().toString(36).slice(2, 10);
const now = () => new Date().toISOString();
// I Reclutatori (023) esistono solo se la prova lo chiede: le altre prove
// girano come un database senza la 023, e cosi' provano anche quel caso.
const con023 = () => typeof window !== 'undefined' && !!window.__MOCK_023__;
const campi023 = () => (con023() ? { reclutati: 0, invitato_da: null, invito_contato_at: null, created_at: now() } : {});
// Come conta_reclutato() del database: una volta sola, e solo se gioca.
function contaReclutato(id) {
  if (!con023()) return;
  const p = T('profiles').find((x) => x.id === id);
  if (!p || !p.invitato_da || p.invito_contato_at || !T('league_members').some((m) => m.user_id === id)) return;
  p.invito_contato_at = now();
  const chi = T('profiles').find((x) => x.id === p.invitato_da); if (chi) chi.reclutati = (chi.reclutati || 0) + 1;
}

function builder(table) {
  const filters = []; let op = 'select'; let cols = '*'; let payload = null; let single = false; let maybe = false; let orderBy = []; let lim = null; let da = null; let a = null; 
  const apply = (rows) => rows.filter((r) => filters.every((f) => f(r)));
  const b = {
    select(c) { if (op === 'select') cols = c || '*'; return b; },   // il finto server torna sempre le righe
    eq(k, v) { filters.push((r) => r[k] === v); return b; },
    // "is null" in SQL prende anche le colonne mai scritte. Qui invece
    // undefined === null e' falso, quindi .is('released_at', null) scartava
    // TUTTE le righe delle rose: le prove col browser girano da sempre con le
    // rose vuote, e nessuna se n'era accorta perche' le schermate si
    // disegnavano comunque.
    gte(k, v) { filters.push((r) => r[k] >= v); return b; },
    is(k, v) { filters.push((r) => (v === null ? r[k] === null || r[k] === undefined : r[k] === v)); return b; },
    in(k, vs) { filters.push((r) => vs.includes(r[k])); return b; },
    order(k, o) { orderBy.push([k, o?.ascending !== false]); return b; },
    limit(n) { lim = n; return b; },
    range(x, y) { da = x; a = y; return b; },
    single() { single = true; return b; }, maybeSingle() { maybe = true; return b; },
    insert(rows) { op = 'insert'; payload = rows; return b; },
    upsert(rows) { op = 'upsert'; payload = rows; return b; },
    update(patch) { op = 'update'; payload = patch; return b; },
    delete() { op = 'delete'; return b; },
    then(res, rej) {
      // la rete vera ha una latenza per richiesta: con __RITARDO_QUERY__ la
      // si simula, per misurare quante richieste l'app fa una dopo l'altra
      const ritardo = typeof window !== 'undefined' ? window.__RITARDO_QUERY__ : 0;
      if (ritardo) { setTimeout(() => esegui(res, rej), ritardo); return; }
      esegui(res, rej);
    },
  };
  function esegui(res) {
    {
      try {
        // database senza le migrazioni futsal: le tabelle non ci sono
        if (String(table).startsWith('futsal_') && typeof window !== 'undefined' && window.__MOCK_SENZA_FUTSAL__) { res({ data: null, error: { code: '42P01', message: `relation "public.${table}" does not exist` } }); return; }
        // __MOCK_RETE_GIU__: il telefono è senza rete, le scritture delle formazioni non arrivano
        if (table === 'lineups' && op !== 'select' && typeof window !== 'undefined' && window.__MOCK_RETE_GIU__) { res({ data: null, error: { message: 'TypeError: Load failed' } }); return; }
        let data = null; const rows = T(table);
        const pk = { lineups: ['league_id', 'member_id', 'matchday'], match_overrides: ['match_id'], referti_a_mano: ['match_id'], match_appearances: ['match_id', 'player_id'], matchday_status: ['matchday'], matchday_locks: ['matchday'], formazioni_bozze: ['league_id', 'member_id', 'matchday'], profiles: ['id'], app_interruttori: ['chiave'], giocatori_esclusi: ['player_id'], squalifiche: ['player_id', 'matchday'], indisponibili: ['player_id', 'matchday'], futsal_iscritti: ['user_id'], futsal_formazioni: ['user_id', 'giornata'], futsal_membri: ['lega_id', 'user_id'], futsal_risultati_provvisori: ['giornata', 'casa'], futsal_premi: ['classifica', 'posto'], pronostici: ['user_id', 'matchday', 'casa', 'ospite'] }[table] || ['id'];
        const withDefaults = (r) => ({ id: uid(), created_at: now(), ...r });
        // __MOCK_SESSIONE_PERSA__: il token e' scaduto e la rete non l'ha
        // rinnovato, le richieste partono come anonimo. Come Supabase vero: i
        // profili non si vedono e scriverne uno lo rifiuta la RLS.
        // Come dalla 026: dei profili si leggono solo id, nome e amici
        // portati. Il resto (anche select('*')) lo rifiuta il database.
        if (table === 'profiles' && op === 'select' && String(cols).split(',').some((c) => !['id', 'display_name', 'reclutati'].includes(c.trim()))) {
          res({ data: null, error: { code: '42501', message: 'permission denied for table profiles' } }); return;
        }
        // i nomi della lega leggono i profili: da anonimo, rifiutati (026)
        if (globalThis.__MOCK_SESSIONE_PERSA__ && table === 'league_members' && op === 'select' && /profiles/.test(cols)) {
          res({ data: null, error: { code: '42501', message: 'permission denied for table profiles' } }); return;
        }
        if (globalThis.__MOCK_SESSIONE_PERSA__ && table === 'profiles') {
          if (op === 'select') { res({ data: (single || maybe) ? null : [], error: null }); return; }
          if (op === 'upsert' || op === 'insert') { res({ data: null, error: { code: '42501', message: 'new row violates row-level security policy for table "profiles"' } }); return; }
        }
        if (op === 'select') { data = apply(rows).map(expand); if (orderBy.length) data.sort((x, y) => { for (const [k, su] of orderBy) { if (x[k] !== y[k]) return (x[k] > y[k] ? 1 : -1) * (su ? 1 : -1); } return 0; });
          if (da !== null) data = data.slice(da, a + 1);
          if (lim) data = data.slice(0, lim);
          // come Supabase: al massimo max_rows righe per richiesta (1000), il
          // resto non arriva e nessuno lo dice. Le prove possono abbassarlo.
          data = data.slice(0, globalThis.__MAX_RIGHE__ ?? 1000); }
        // 085: dei pacchi di Natale si leggono solo i propri (RLS)
        if (op === 'select' && table === 'natale_pacchi') data = data.filter((r) => r.user_id === userId);
        if (op === 'insert') { const list = (Array.isArray(payload) ? payload : [payload]).map(withDefaults); guardFrozen(table, list); if (table === 'adesioni_giocatori') list.forEach((r) => sigillo(r, null)); if (table === 'prove_consenso') list.forEach((r) => { r.id = T('prove_consenso').length + 1; r.impronta = Math.random().toString(16).slice(2).padEnd(64, '0'); r.caricata_at = now(); r.caricata_da = userId; }); rows.push(...list); data = list.map(expand); }
        if (op === 'upsert' && table === 'profiles') globalThis.__mockProfiloScritto = true;
        if (op === 'upsert') { const list = (Array.isArray(payload) ? payload : [payload]); guardFrozen(table, list); for (const r of list) { const i = rows.findIndex((x) => pk.every((k) => x[k] === r[k])); if (i >= 0) rows[i] = { ...rows[i], ...r }; else rows.push(withDefaults(r)); } data = list; }
        if (op === 'upsert' && table === 'lineups') inAvanti(Array.isArray(payload) ? payload : [payload]);
        if (op === 'update') { data = []; for (const r of rows) if (filters.every((f) => f(r))) { const prima = { ...r }; Object.assign(r, payload); if (table === 'adesioni_giocatori') sigillo(r, prima); data.push(expand(r)); } }
        if (op === 'delete') { let del = apply(rows); if (table === 'leagues') del = del.filter((l) => l.created_by === userId || (!l.pubblica && T('league_members').some((m) => m.league_id === l.id && m.user_id === userId && m.role === 'admin'))); /* 090: RLS, le righe non permesse restano senza errore */ guardFrozen(table, del); tables[table] = rows.filter((r) => !del.includes(r)); data = del; }
        if (single || maybe) data = data[0] || null;
        if (single && !data) throw new Error('no rows');
        if (op !== 'select') persisti();
        res({ data, error: null });
      } catch (e) { res({ data: null, error: { message: e.message } }); }
    }
  }
  return b;
}
// Il consenso dei calciatori (044), come i trigger del database: data, IP e
// dispositivo li scrive il server, chi verifica pure, e ogni passaggio va nel
// registro con la sua impronta (qui finta: le impronte vere le prova l'SQL).
function sigillo(r, prima) {
  if (!prima) {
    r.id = T('adesioni_giocatori').length + 1;
    Object.assign(r, { created_at: now(), ip: '127.0.0.1', dispositivo: (typeof navigator !== 'undefined' && navigator.userAgent) || 'prova', stato: r.stato || 'attesa' });
    r.utente = userId || null; // 084: l'account lo scrive il database, non il telefono
  } else if (r.stato === 'verificato' && prima.stato !== 'verificato') { r.verificato_at = now(); r.verificato_da = userId; }
  const ev = !prima ? 'inviata' : (r.ritirato_at && !prima.ritirato_at) ? 'ritirata'
    : (r.stato === 'verificato' && prima.stato !== 'verificato') ? 'verificata' : (r.stato === 'respinto' && prima.stato !== 'respinto') ? 'respinta' : null;
  if (!ev) return;
  const reg = T('consensi_registro'); const prec = reg.length ? reg[reg.length - 1].impronta : null;
  reg.push({ id: reg.length + 1, adesione_id: r.id, evento: ev, chi: prima ? userId : null, quando: now(), dati: { ...r },
    impronta_prec: prec, impronta: Math.random().toString(16).slice(2).padEnd(64, '0') });
}
// 050: nella lega pubblica la formazione consegnata vale anche per le
// giornate dopo ancora aperte (il trigger formazione_in_avanti).
function inAvanti(list) {
  const adesso = new Date(); const L = T('lineups');
  for (const r of list) {
    if (!T('leagues').find((l) => l.id === r.league_id)?.pubblica) continue;
    if (T('matchday_locks').some((k) => k.matchday === r.matchday && new Date(k.lock_at) <= adesso)) continue;
    for (const k of T('matchday_locks')) {
      if (k.matchday <= r.matchday || new Date(k.lock_at) <= adesso) continue;
      const copia = { league_id: r.league_id, member_id: r.member_id, matchday: k.matchday, lineup: r.lineup, submitted_at: r.submitted_at };
      const i = L.findIndex((x) => x.member_id === r.member_id && x.league_id === r.league_id && x.matchday === k.matchday);
      if (i >= 0) L[i] = { ...L[i], ...copia }; else L.push(copia);
    }
  }
}
function guardFrozen(table, list) {
  // 037: nella lega pubblica la formazione si consegna con la rosa completa.
  if (table === 'lineups') {
    for (const r of list) {
      const lega = T('leagues').find((l) => l.id === r.league_id);
      if (!lega || !lega.pubblica) continue;
      const serve = Object.values({ P: 3, D: 8, C: 8, A: 6, ...(lega.rules?.roster || {}) }).reduce((x, y) => x + y, 0);
      const ha = T('rosters').filter((x) => x.member_id === r.member_id && !x.released_at).length;
      if (ha < serve) throw new Error(`Nella lega pubblica la formazione si consegna con la rosa completa: hai ${ha} giocatori su ${serve}. Completala dal Negozio.`);
    }
    return;
  }
  if (!['match_events', 'match_appearances', 'match_overrides'].includes(table)) return;
  for (const r of list) { const n = +((r.match_id || '').match(/^md(\d+)/) || [])[1]; if (T('matchday_status').some((s) => s.matchday === n && s.status === 'frozen')) throw new Error(`Giornata ${n} congelata (art. 9.2)`); }
}
function expand(r) {
  const out = { ...r };
  if ('league_id' in r && !('league' in out)) out.league = T('leagues').find((l) => l.id === r.league_id) || null;
  if ('user_id' in r) out.profile = T('profiles').find((p) => p.id === r.user_id) || null;
  if ('member_id' in r) out.member = T('league_members').find((m) => m.id === r.member_id) || null;
  return out;
}
export function createClient(_url, _key, opts) {
  if (opts && opts.accessToken) { Promise.resolve(opts.accessToken()).then((t) => { globalThis.__lastAccessToken = t; }); }
  return {
    auth: {
      async getSession() {
        // con la sessione persa, la prima lettura (quella dell'avvio) trova
        // ancora la sessione in memoria; dopo, il rinnovo fallisce
        if (globalThis.__MOCK_SESSIONE_PERSA__ && (globalThis.__mockLettureSessione = (globalThis.__mockLettureSessione || 0) + 1) > 1) return { data: { session: null } };
        return { data: { session: userId ? { user: { id: userId, email: T('profiles').find((p) => p.id === userId)?.email } } : null } };
      },
      async getUser() { return { data: { user: { id: userId, email: T('profiles').find((p) => p.id === userId)?.email } } }; },
      async signInWithOtp({ email }) { globalThis.__lastOtpEmail = email; return { data: {}, error: null }; },
      async signUp({ email, password, options }) {
        // Come il vero Supabase: con la conferma e-mail accesa un indirizzo gia'
        // iscritto NON da' errore (non si rivela chi e' iscritto): torna un
        // utente senza «identities», senza sessione, e nessuna mail parte.
        if (T('profiles').some((x) => x.email === email)) {
          if (globalThis.__MOCK_CONFIRM__) { return { data: { user: { id: uid(), email, identities: [] }, session: null }, error: null }; }
          return { data: null, error: { message: 'User already registered' } };
        }
        if (!password || password.length < 6) return { data: null, error: { message: 'Password should be at least 6 characters' } };
        const p = { id: uid(), email, password, display_name: options?.data?.display_name || email.split('@')[0], is_judge: T('profiles').length === 0, ...campi023() };
        T('profiles').push(p); persisti();
        // l'indirizzo a cui tornera' la conferma e-mail: le prove guardano che
        // porti il codice d'invito, quando c'e'
        globalThis.__ULTIMO_RITORNO__ = options?.emailRedirectTo || null;
        if (globalThis.__MOCK_CONFIRM__) return { data: { user: { id: p.id, email }, session: null }, error: null };
        userId = p.id; persisti();
        authListeners.forEach((fn) => fn('SIGNED_IN', { user: { id: userId, email } }));
        return { data: { user: { id: p.id, email }, session: { user: { id: p.id, email } } }, error: null };
      },
      async signInWithPassword({ email, password }) {
        const p = T('profiles').find((x) => x.email === email && x.password === password);
        if (!p) return { data: null, error: { message: 'Invalid login credentials' } };
        userId = p.id; persisti(); authListeners.forEach((fn) => fn('SIGNED_IN', { user: { id: userId, email } }));
        return { data: { user: { id: p.id, email }, session: {} }, error: null };
      },
      async signInWithOAuth({ provider }) { globalThis.__lastOAuth = provider; return { data: { url: 'about:blank' }, error: null }; },
      async resetPasswordForEmail(email) { globalThis.__lastResetEmail = email; return { data: {}, error: null }; },
      async updateUser({ password }) { const p = T('profiles').find((x) => x.id === userId); if (p) p.password = password; persisti(); return { data: { user: { id: userId } }, error: null }; },
      async verifyOtp({ email, token }) { if (token !== '123456') return { data: null, error: { message: 'Codice errato' } }; let p = T('profiles').find((x) => x.email === email); if (!p) { p = { id: uid(), email, display_name: email.split('@')[0], is_judge: T('profiles').length === 0, ...campi023() }; T('profiles').push(p); } userId = p.id; persisti(); authListeners.forEach((fn) => fn('SIGNED_IN', { user: { id: userId, email } })); return { data: { user: { id: userId } }, error: null }; },
      async signOut() { userId = null; persisti(); authListeners.forEach((fn) => fn('SIGNED_OUT', null)); },
      onAuthStateChange(fn) { authListeners.push(fn); },
    },
    from: builder,

    async rpc(name, args) {
      try {
        // I calciatori col bollino (044): aperta anche a chi non ha un account.
        // L'ultima richiesta verificata di ognuno decide.
        // il tasto THE GAME (tretorri_ammesso): con __TRETORRI_AMMESSO__ le
        // prove fanno finta di essere un tester del gioco, come il proprietario
        if (name === 'tretorri_ammesso') return { data: typeof window !== 'undefined' && window.__TRETORRI_AMMESSO__ === true, error: null };
        if (name === 'giocatori_aderenti') {
          const ultima = new Map();
          T('adesioni_giocatori').filter((r) => r.stato === 'verificato' && r.player_id)
            .sort((x, y) => String(x.verificato_at).localeCompare(String(y.verificato_at)))
            .forEach((r) => ultima.set(r.player_id, r.ritirato_at ? 'ritirato' : r.scelta));
          return { data: [...ultima].filter(([, sc]) => sc === 'aderisco').map(([pid]) => pid), error: null };
        }
        if (name === 'conta_banner') {
          const giorno = new Date().toISOString().slice(0, 10);
          const r = T('banner_conteggi').find((x) => x.giorno === giorno && x.evento === args.p_evento);
          if (r) r.n++; else T('banner_conteggi').push({ giorno, evento: args.p_evento, n: 1 });
          // Si scrive SOLO il contatore, dentro quello che c'e' gia' salvato: il
          // banner si conta all'apertura della Home, e un persisti() qui
          // riscriveva tutto il finto database con la copia in memoria,
          // cancellando i dati che le prove avevano appena preparato.
          try {
            const salv = JSON.parse(localStorage.getItem(CHIAVE) || '{}');
            salv.tables = salv.tables || {}; salv.tables.banner_conteggi = T('banner_conteggi');
            localStorage.setItem(CHIAVE, JSON.stringify(salv));
          } catch { /* quota */ }
          return { data: null, error: null };
        }
        // 091: il calciatore si segna fuori col codice del personaggio, anche senza account
        if (name === 'segnala_assenza') {
          let cod = String(args.p_codice || '').replace(/\s/g, '').toUpperCase();
          if (/^[A-Z0-9]{4}$/.test(cod)) cod = 'FT-' + cod;
          const a = T('adesioni_giocatori').find((r) => r.codice === cod && /^Personaggio/.test(r.nota || '') && r.stato === 'verificato' && r.player_id && !r.ritirato_at);
          if (!a) return { data: { ok: false, motivo: 'Codice non trovato, o personaggio non ancora verificato' }, error: null };
          const k = Math.max(0, Math.min(args.p_giornate ?? 1, 5));
          const righe = T('indisponibili');
          if (k === 0) {
            for (let i = righe.length - 1; i >= 0; i--) if (righe[i].player_id === a.player_id && righe[i].matchday >= args.p_dal && righe[i].fonte === 'giocatore') righe.splice(i, 1);
          } else {
            for (let g = args.p_dal; g < args.p_dal + k; g++) if (!righe.some((r) => r.player_id === a.player_id && r.matchday === g))
              righe.push({ player_id: a.player_id, matchday: g, motivo: args.p_motivo === 'indisponibile' ? 'indisponibile' : 'infortunato', nota: 'segnalato dal giocatore', fonte: 'giocatore' });
          }
          persisti(); return { data: { ok: true, player_id: a.player_id, giornate: k }, error: null };
        }
        // 084: il personaggio nel profilo, come le funzioni vere
        if (name === 'miei_personaggi' || name === 'collega_personaggio' || name === 'ritira_personaggio') {
          if (!userId) throw new Error('permission denied for function ' + name);
          const pg = (r) => /^Personaggio/.test(r.nota || '');
          if (name === 'miei_personaggi') {
            return { data: T('adesioni_giocatori').filter((r) => pg(r) && r.utente === userId).slice().reverse()
              .map(({ id, nome, squadra, codice, stato, player_id, created_at, ritirato_at }) => ({ id, nome, squadra, codice, stato, player_id, created_at, ritirato_at: ritirato_at || null })), error: null };
          }
          if (name === 'collega_personaggio') {
            let c = String(args.p_codice || '').replace(/\s/g, '').toUpperCase(); if (/^[A-Z0-9]{4}$/.test(c)) c = 'FT-' + c;
            const r = T('adesioni_giocatori').find((x) => pg(x) && x.codice === c);
            if (!r) return { data: { ok: false, motivo: 'Nessuna richiesta del personaggio con questo codice' }, error: null };
            if (r.utente === userId) return { data: { ok: true, id: r.id }, error: null };
            if (r.utente) return { data: { ok: false, motivo: 'Questa richiesta è già collegata a un altro account' }, error: null };
            if (r.ritirato_at) return { data: { ok: false, motivo: 'Questa richiesta è già stata ritirata' }, error: null };
            r.utente = userId; persisti(); return { data: { ok: true, id: r.id }, error: null };
          }
          const r = T('adesioni_giocatori').find((x) => pg(x) && x.id === args.p_id && x.utente === userId && !x.ritirato_at);
          if (!r) throw new Error('Non c\'è una richiesta tua da ritirare');
          const prima = { ...r }; r.ritirato_at = now(); sigillo(r, prima); persisti();
          return { data: r.ritirato_at, error: null };
        }
        if (name === 'verifica_registro') return { data: { righe: T('consensi_registro').length, integro: true, prima_rotta: null }, error: null };
        // Il contatore dello sponsor (018) sta PRIMA del controllo
        // dell'account: nel vero si puo' chiamare anche da anonimo, e una
        // prova che lo chiama sempre da iscritto non proverebbe quel caso.
        // La finestra e' la stessa del database: fuori non si conta e non si
        // sbaglia, si torna indietro e basta.
        // Gli errori dei telefoni (022): anche questa porta e' aperta a chi
        // non ha un account. Stesse regole della funzione vera: una riga per
        // errore al giorno col suo contatore, e le e-mail che si cancellano.
        if (name === 'segnala_errore') {
          const posta = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
          const m = String(args.p_messaggio || '').trim().slice(0, 300).replace(posta, '[e-mail]');
          if (!m) return { data: null, error: null };
          const giorno = new Date().toISOString().slice(0, 10);
          const v = String(args.p_versione || '').slice(0, 40); const sc = String(args.p_schermata || '').slice(0, 60);
          const gia = T('errori_app').find((e) => e.giorno === giorno && e.messaggio === m && e.versione === v && e.schermata === sc);
          if (gia) { gia.quante++; gia.ultimo = now(); }
          else T('errori_app').push({ id: uid(), giorno, primo: now(), ultimo: now(), quante: 1, messaggio: m,
            dettaglio: String(args.p_dettaglio || '').slice(0, 1200).replace(posta, '[e-mail]'), versione: v, schermata: sc,
            dispositivo: String(args.p_dispositivo || '').slice(0, 60) });
          persisti(); return { data: null, error: null };
        }
        if (name === 'conta_sponsor') {
          if (args.p_tipo !== 'vista' && args.p_tipo !== 'tocco') throw new Error('tipo sconosciuto: ' + args.p_tipo);
          const oggi = new Date().toISOString().slice(0, 10);
          const sp = T('sponsor').find((x) => x.id === args.p_sponsor);
          if (!sp || sp.attivo === false || sp.dal > oggi || (sp.al && sp.al < oggi)) return { data: null, error: null };
          // 021: lo sponsor di una lega lo conta solo chi ci gioca dentro. Se
          // qui fosse piu' largo, una prova direbbe che il rendiconto regge
          // mentre in produzione il database non conta niente.
          if (sp.lega_id && !T('league_members').some((m) => m.league_id === sp.lega_id && m.user_id === userId)) {
            return { data: null, error: null };
          }
          // 081: il posto. La firma a due argomenti conta la Home; la cornice
          // (formazione e futsal) conta solo se lo sponsor l'ha accesa.
          const posto = args.p_posto || 'home';
          if (!['home', 'formazione', 'futsal', 'fila', 'fila_futsal', 'pagina'].includes(posto)) throw new Error('posto sconosciuto: ' + posto);
          if ((posto === 'formazione' || posto === 'futsal') && !sp.cornice) return { data: null, error: null };
          // 101: i posti del principale non contano un partner, la fila non conta il principale
          const partner = sp.livello === 'partner';
          // 106: la cornice (formazione e futsal) la puo' avere anche un
          // partner, nel ciclo; la fila del calcio non conta un «solo futsal»
          if (posto === 'home' && partner) return { data: null, error: null };
          if ((posto === 'fila' || posto === 'fila_futsal') && !partner) return { data: null, error: null };
          if (posto === 'fila' && sp.solo_futsal) return { data: null, error: null };
          let riga = T('sponsor_conteggi').find((x) => x.sponsor_id === args.p_sponsor && x.giorno === oggi && (x.posto || 'home') === posto);
          if (!riga) { riga = { sponsor_id: args.p_sponsor, giorno: oggi, posto, viste: 0, tocchi: 0 }; T('sponsor_conteggi').push(riga); }
          if (args.p_tipo === 'vista') riga.viste++; else riga.tocchi++;
          persisti(); return { data: null, error: null };
        }
        // 095: arrivi dai link dei siti amici, anche senza accesso
        if (name === 'segna_arrivo') {
          if (args.p_fonte !== 'titanpulse') return { data: null, error: null };
          const pagina = /^[a-z0-9-]{1,20}$/.test(String(args.p_pagina || '').toLowerCase()) ? String(args.p_pagina).toLowerCase() : 'altro';
          const giorno = new Date().toISOString().slice(0, 10);
          let r = T('arrivi').find((x) => x.giorno === giorno && x.fonte === args.p_fonte && x.pagina === pagina);
          if (!r) { r = { giorno, fonte: args.p_fonte, pagina, volte: 0 }; T('arrivi').push(r); }
          r.volte++;
          persisti(); return { data: null, error: null };
        }
        if (!userId) throw new Error('non autenticato');
        // Il negozio della lega aperta (019). Le regole sono quelle della
        // funzione vera, nello stesso ordine: se qui fossero piu' larghe, la
        // prova direbbe che si puo' fare una cosa che in produzione il
        // database rifiuta.
        if (name === 'mercato_aperto' || name === 'compra_giocatore' || name === 'vendi_giocatore') {
          // La rete vera non risponde subito: le prove lo simulano per
          // guardare che lo schermo non la aspetti.
          if (name !== 'mercato_aperto' && typeof window !== 'undefined' && window.__RITARDO_RPC__) await new Promise((r) => setTimeout(r, window.__RITARDO_RPC__));
          const lega = T('leagues').find((l) => l.id === args.p_league);
          const mio = T('league_members').find((m) => m.league_id === args.p_league && m.user_id === userId);
          const aperto = () => {
            if (!lega || !lega.pubblica || !mio) return false;
            // 039: una finestra di riparazione aperta adesso
            if (T('finestre_mercato').some((f) => new Date(f.inizio) <= new Date() && new Date() <= new Date(f.fine))) return true;
            const entrato = new Date(mio.created_at || 0);
            const prossimi = T('matchday_locks').filter((k) => new Date(k.lock_at) > entrato)
              .sort((a, b) => a.matchday - b.matchday);
            return prossimi.length ? new Date(prossimi[0].lock_at) > new Date() : false;
          };
          if (name === 'mercato_aperto') return { data: aperto(), error: null };
          if (!mio) throw new Error('Non sei in questa lega');
          if (!lega.pubblica) throw new Error("In questa lega la rosa si fa con l'asta, non dal negozio");
          const mie = () => T('rosters').filter((r) => r.league_id === args.p_league && r.member_id === mio.id && !r.released_at);
          // 037: chi ha la rosa incompleta puo' sempre COMPRARE (vendere no).
          const serve = Object.values({ P: 3, D: 8, C: 8, A: 6, ...(lega.rules?.roster || {}) }).reduce((x, y) => x + y, 0);
          // 038: finche' la rosa non e' completa si vende anche, per liberare crediti.
          if (!aperto() && mie().length >= serve) throw new Error('Il mercato è chiuso: la tua prima giornata è già cominciata');
          if (name === 'vendi_giocatore') {
            const r = mie().find((x) => x.player_id === args.p_player);
            if (!r) throw new Error('Questo giocatore non è in rosa');
            tables.rosters = T('rosters').filter((x) => x !== r);
            mio.credits += r.price_paid;
            // 040: le formazioni ancora da giocare che lo contengono si tolgono
            const aperta = (n) => !T('matchday_locks').some((k) => k.matchday === n && new Date(k.lock_at) <= new Date());
            const prima = T('lineups').length;
            tables.lineups = T('lineups').filter((l) => !(l.member_id === mio.id && aperta(l.matchday)
              && [...(l.lineup?.starters || []), ...(l.lineup?.bench || [])].includes(args.p_player)));
            const tolte = prima - tables.lineups.length;
            persisti();
            return { data: { player_id: args.p_player, reso: r.price_paid, crediti: mio.credits, formazioni_tolte: tolte }, error: null };
          }
          const q = T('quotazioni').find((x) => x.player_id === args.p_player);
          if (!q) throw new Error(`Giocatore sconosciuto (${args.p_player})`);
          if (mie().some((x) => x.player_id === args.p_player)) throw new Error("Ce l'hai già in rosa");
          const quote = { P: 3, D: 8, C: 8, A: 6, ...(lega.rules?.roster || {}) };
          const quanti = mie().filter((x) => (T('quotazioni').find((z) => z.player_id === x.player_id) || {}).ruolo === q.ruolo).length;
          if (quanti >= quote[q.ruolo]) throw new Error(`Hai già ${quote[q.ruolo]} giocatori in quel ruolo: è il massimo`);
          if (mio.credits < q.quotazione) throw new Error(`Ti restano ${mio.credits} crediti e ne servono ${q.quotazione}`);
          // 038: riserva crediti per completare la rosa coi giocatori meno cari
          const ruoloDi = (id) => (T('quotazioni').find((z) => z.player_id === id) || {}).ruolo;
          const ho = new Set(mie().map((x) => x.player_id));
          let riserva = 0;
          for (const r of Object.keys(quote)) {
            const vuoti = Math.max(0, quote[r] - mie().filter((x) => ruoloDi(x.player_id) === r).length - (r === q.ruolo ? 1 : 0));
            const prezzi = T('quotazioni').filter((z) => z.ruolo === r && !ho.has(z.player_id)).map((z) => z.quotazione);
            riserva += vuoti * (prezzi.length ? Math.min(...prezzi) : 0);
          }
          if (mio.credits - q.quotazione < riserva) throw new Error(`Riserva crediti: dopo questo acquisto te ne resterebbero ${mio.credits - q.quotazione}, ma ne servono almeno ${riserva} per completare la rosa coi giocatori meno cari`);
          T('rosters').push({ id: uid(), league_id: args.p_league, member_id: mio.id, player_id: args.p_player,
            price_paid: q.quotazione, released_at: null });
          mio.credits -= q.quotazione; persisti();
          return { data: { player_id: args.p_player, prezzo: q.quotazione, crediti: mio.credits }, error: null };
        }
        const prof = T('profiles').find((p) => p.id === userId);
        // Il traguardo inviti (070): stesse regole del vero. Una conferma e'
        // un submitted_at; vale la giornata piu' bassa che lo porta, cosi' le
        // copie della lega pubblica (050) non contano due volte.
        const giornateConfermate = (uid0) => {
          const mie = new Set(T('league_members').filter((m) => m.user_id === uid0).map((m) => m.id));
          const prima = new Map();
          T('lineups').filter((l) => mie.has(l.member_id) && l.submitted_at)
            .forEach((l) => prima.set(l.submitted_at, Math.min(prima.get(l.submitted_at) ?? Infinity, l.matchday)));
          return new Set(prima.values()).size;
        };
        // futsal-15: il traguardo inviti del futsal. Attivo = squadra salvata per una
        // giornata g e una chiusura (futsal_lock) dalla g in poi già passata
        const inCampoFs = (u) => T('futsal_formazioni').some((f) => f.user_id === u
          && T('futsal_lock').some((l) => l.giornata >= f.giornata && new Date(l.lock_at).getTime() <= Date.now()));
        if (name === 'futsal_traguardo_inviti') {
          const amici = T('futsal_iscritti').filter((x) => x.invitato_da && x.invitato_da === userId);
          return { data: { amici: amici.length, attivi: amici.filter((x) => inCampoFs(x.user_id)).length, aura: 3, maglietta: 10 }, error: null };
        }
        if (name === 'futsal_aure') {
          const n = new Map();
          T('futsal_iscritti').filter((x) => x.invitato_da && inCampoFs(x.user_id)).forEach((x) => n.set(x.invitato_da, (n.get(x.invitato_da) || 0) + 1));
          return { data: [...n].filter(([, k]) => k >= 3).map(([id]) => id), error: null };
        }
        if (name === 'futsal_traguardo_elenco') {
          if (!prof?.is_admin) throw new Error("Serve essere amministratore dell'app");
          const per = new Map();
          T('futsal_iscritti').filter((x) => x.invitato_da).forEach((x) => {
            const r0 = T('futsal_iscritti').find((y) => y.user_id === x.invitato_da);
            const r = per.get(x.invitato_da) || { utente: x.invitato_da, nome: T('profiles').find((y) => y.id === x.invitato_da)?.display_name || null, squadra: r0?.squadra || null, amici: 0, attivi: 0 };
            r.amici++; if (inCampoFs(x.user_id)) r.attivi++; per.set(x.invitato_da, r);
          });
          return { data: [...per.values()].sort((a, b) => b.attivi - a.attivi || b.amici - a.amici), error: null };
        }
        if (name === 'traguardo_inviti') {
          const amici = T('profiles').filter((x) => x.invitato_da && x.invitato_da === userId);
          return { data: { amici: amici.length, attivi: amici.filter((x) => giornateConfermate(x.id) >= 2).length, soglia: 3, giornate: 2 }, error: null };
        }
        if (name === 'traguardo_inviti_elenco') {
          if (!prof?.is_admin) throw new Error('Solo per l\'amministratore');
          const per = new Map();
          T('profiles').filter((x) => x.invitato_da).forEach((x) => {
            const r = per.get(x.invitato_da) || { utente: x.invitato_da, nome: T('profiles').find((y) => y.id === x.invitato_da)?.display_name || null, amici: 0, attivi: 0 };
            r.amici++; if (giornateConfermate(x.id) >= 2) r.attivi++; per.set(x.invitato_da, r);
          });
          return { data: [...per.values()].sort((a, b) => b.attivi - a.attivi || b.amici - a.amici), error: null };
        }
        if (name === 'registra_invito') {
          if (!con023()) throw new Error('function public.registra_invito(p_da => text) does not exist');
          const io = T('profiles').find((x) => x.id === userId); const da = String(args.p_da || '').trim();
          let esito;
          if (!da || !T('profiles').some((x) => x.id === da)) esito = 'sconosciuto';
          else if (da === userId) esito = 'se-stesso';
          else if (io.invitato_da) esito = 'gia';
          else if (Date.now() - new Date(io.created_at || 0).getTime() > 7 * 86400000) esito = 'tardi';
          else { io.invitato_da = da; contaReclutato(userId); esito = 'ok'; }
          globalThis.__ULTIMO_INVITO__ = esito;
          persisti(); return { data: esito, error: null };
        }
        if (name === 'create_league') { const l = { id: uid(), name: args.p_name, short_name: args.p_short, invite_code: Math.random().toString(36).slice(2, 8).toUpperCase(), rules: {}, started: false, created_by: userId, created_at: now() }; T('leagues').push(l); T('league_members').push({ id: uid(), league_id: l.id, user_id: userId, role: 'admin', team_name: args.p_team, owner_name: prof.display_name, color: args.p_color, initials: args.p_initials, credits: 500, created_at: now() }); contaReclutato(userId); persisti(); return { data: l.id, error: null }; }
        // Chiudere la giornata (008): il finto database applica le stesse tre
        // condizioni del vero, se no la prova passa dove il server direbbe di
        // no. Qui mancava del tutto, e il pezzo di prova che ci contava non
        // girava mai — il tasto restava spento per altri motivi.
        if (name === 'chiudi_giornata') {
          const n = args.p_matchday;
          if (!T('league_members').some((m) => m.user_id === userId)) throw new Error('Solo chi è in una lega può chiudere la giornata');
          if (T('matchday_status').some((x) => x.matchday === n && x.status === 'frozen')) throw new Error(`La giornata ${n} è già chiusa`);
          const gare = new Set(T('match_events').map((e) => e.match_id).filter((id) => +((id.match(/^md(\d+)_m/) || [])[1]) === n));
          if (!gare.size) throw new Error(`La giornata ${n} non ha ancora nessun evento: non c'è niente da chiudere`);
          const riga = T('matchday_status').find((x) => x.matchday === n);
          if (riga) { riga.status = 'frozen'; riga.changed_at = now(); riga.changed_by = userId; }
          else T('matchday_status').push({ matchday: n, status: 'frozen', changed_by: userId, changed_at: now() });
          persisti(); return { data: null, error: null };
        }
        // --- console amministrativa (014)
        const amministro = () => !!T('profiles').find((x) => x.id === userId)?.is_admin;
        if (name === 'admin_riepilogo') {
          if (!amministro()) throw new Error("Serve essere amministratore dell'app");
          return { data: {
            utenti: T('profiles').length,
            giudici: T('profiles').filter((x) => x.is_judge).length,
            amministratori: T('profiles').filter((x) => x.is_admin).length,
            leghe: T('leagues').length,
            leghe_pubbliche: T('leagues').filter((l) => l.pubblica).length,
            squadre: T('league_members').length,
            rose_complete: 0, formazioni: T('lineups').length,
            telefoni_push: T('push_subscriptions').filter((x) => !x.failed_at).length,
            contestazioni_aperte: T('contestazioni').filter((c) => c.status === 'open').length,
            giornate_congelate: T('matchday_status').filter((m) => m.status === 'frozen').length,
            iscritti_7_giorni: T('profiles').length,
            // 020: la serie delle consegne. Stesse due regole del database:
            // solo le giornate col lock passato, e il denominatore preso al
            // momento della chiusura, non di oggi.
            consegne: T('matchday_locks')
              .filter((l) => new Date(l.lock_at) <= new Date(now()))
              .sort((x, y) => y.matchday - x.matchday).slice(0, 10)
              .sort((x, y) => x.matchday - y.matchday)
              .map((l) => ({
                giornata: l.matchday,
                consegne: T('lineups').filter((x) => x.matchday === l.matchday).length,
                squadre: T('league_members').filter((m) => new Date(m.created_at || 0) <= new Date(l.lock_at)).length,
              })),
          }, error: null };
        }
        // 015: le persone portano anche "sospeso", le squadre si cercano e si
        // rinominano, e la sospensione la impone il vero database — qui si
        // riproducono i controlli che la migrazione fa nel corpo delle funzioni.
        if (name === 'admin_persone') {
          if (!amministro()) throw new Error("Serve essere amministratore dell'app");
          const q = (args.p_cerca || '').trim().toLowerCase();
          return { data: T('profiles')
            .filter((p2) => !q || (p2.display_name || '').toLowerCase().includes(q) || (p2.email || '').toLowerCase().includes(q))
            .map((p2) => ({ id: p2.id, nome: p2.display_name, email: p2.email || `${p2.id}@example.org`,
              is_judge: !!p2.is_judge, is_admin: !!p2.is_admin, sospeso: !!p2.sospeso,
              iscritto: p2.created_at || now(),
              ultimo_accesso: p2.created_at || now(), email_confermata: p2.created_at || now(),
              leghe: T('league_members').filter((m) => m.user_id === p2.id).length,
              squadre: T('league_members').filter((m) => m.user_id === p2.id).length })), error: null };
        }
        if (name === 'admin_persone_giochi') {
          if (!amministro()) throw new Error("Serve essere amministratore dell'app");
          return { data: (args.p_ids || []).slice(0, 200).map((id) => ({ id, futsal_squadra: T('futsal_iscritti').find((x) => x.user_id === id)?.squadra ?? null, futsal_leghe: T('futsal_membri').filter((m) => m.user_id === id).length })), error: null };
        }
        if (name === 'admin_giochi_conteggi') {
          if (!amministro()) throw new Error("Serve essere amministratore dell'app");
          const g = T('profiles').map((p2) => ({ c: T('league_members').some((m) => m.user_id === p2.id), f: T('futsal_iscritti').some((x) => x.user_id === p2.id) }));
          return { data: [{ persone: g.length, calcio: g.filter((x) => x.c).length, futsal: g.filter((x) => x.f).length, entrambi: g.filter((x) => x.c && x.f).length, nessuno: g.filter((x) => !x.c && !x.f).length }], error: null };
        }
        // 030: chi non ha confermato l'e-mail (sul vero database: auth.users
        // senza email_confirmed_at). Le prove lo mettono in «da_confermare».
        if (name === 'admin_da_confermare') {
          if (!amministro()) throw new Error("Serve essere amministratore dell'app");
          return { data: T('da_confermare').filter((u) => !u.confermata), error: null };
        }
        // 048: «Chi è?». Stesse regole della funzione vera: una riga per
        // persona e giorno, i tentativi solo in su, l'admin legge i conteggi.
        if (name === 'salva_partita_gioco') {
          const t = Number(args.p_tentativi); const g = String(args.p_giorno || '');
          if (!g || !(t >= 0 && t <= 6)) return { data: null, error: null };
          const r = T('gioco_partite').find((x) => x.user_id === userId && x.giorno === g);
          if (!r) T('gioco_partite').push({ user_id: userId, giorno: g, tentativi: t, vinto: !!args.p_vinto });
          else if (t >= r.tentativi) { r.tentativi = t; r.vinto = r.vinto || !!args.p_vinto; }
          persisti(); return { data: null, error: null };
        }
        // 085: le sfide di Natale, con le stesse regole del database
        if (name === 'natale_apri' || name === 'natale_scegli' || name === 'natale_classifica') {
          const sf = T('natale_sfide').find((x) => x.sfida === args.p_sfida);
          const chiusa = sf && new Date(sf.chiude_at) <= new Date();
          const mio = (r) => T('natale_pacchi').find((x) => x.user_id === userId && x.sfida === args.p_sfida && x.reparto === r);
          if (name === 'natale_apri') {
            const c = mio(args.p_reparto); if (c) return { data: c.carte, error: null };
            if (!sf) return { data: null, error: { message: 'Sfida sconosciuta' } };
            if (new Date(sf.apre_at) > new Date()) return { data: null, error: { message: 'La sfida non è ancora aperta' } };
            if (chiusa) return { data: null, error: { message: 'La sfida è chiusa' } };
            const g = T('natale_gruppo').filter((x) => x.sfida === args.p_sfida && x.reparto === args.p_reparto).map((x) => x.carta).sort(() => Math.random() - 0.5).slice(0, 3);
            if (g.length !== 3) return { data: null, error: { message: 'Pacco vuoto' } };
            T('natale_pacchi').push({ user_id: userId, sfida: args.p_sfida, reparto: args.p_reparto, carte: g, scelta: null, aperto_at: now(), scelto_at: null });
            persisti(); return { data: g, error: null };
          }
          if (name === 'natale_scegli') {
            const c = mio(args.p_reparto);
            if (chiusa) return { data: null, error: { message: 'La sfida è chiusa' } };
            if (!c || c.scelta || !c.carte.includes(args.p_carta)) return { data: null, error: { message: 'Scelta non valida o già fatta' } };
            c.scelta = args.p_carta; c.scelto_at = now(); persisti(); return { data: null, error: null };
          }
          const per = new Map();
          for (const p of T('natale_pacchi').filter((x) => x.sfida === args.p_sfida && x.scelta)) (per.get(p.user_id) || per.set(p.user_id, []).get(p.user_id)).push(p);
          // 099 e 104: Il Colpo (sfida 2) e la Coppia di Natale (3) hanno un pacco solo
          const serve = args.p_sfida === 2 || args.p_sfida === 3 ? 1 : 3;
          const righe = [...per].filter(([, ps]) => ps.length === serve).map(([u, ps]) => ({ user_id: u, nome: T('profiles').find((q) => q.id === u)?.display_name || 'Giocatore',
            porta: ps.find((x) => x.reparto === 'P')?.scelta ?? null, difesa: ps.find((x) => x.reparto === 'D')?.scelta ?? null, attacco: ps.find((x) => x.reparto === 'A')?.scelta ?? null,
            finito_at: ps.map((x) => x.scelto_at).sort().at(-1), mio: u === userId }));
          return { data: righe.filter((r) => chiusa || r.mio), error: null };
        }
        // 104: la Coppia di Natale, con le stesse regole del database
        if (name.startsWith('natale_coppia_') || name === 'natale_classifica_coppie') {
          const sf = T('natale_sfide').find((x) => x.sfida === args.p_sfida);
          const chiusa = sf && new Date(sf.chiude_at) <= new Date();
          const K = T('natale_coppie');
          const mia = () => K.find((k) => k.sfida === args.p_sfida && (k.a === userId || k.b === userId));
          const nomeDi = (u) => T('profiles').find((q) => q.id === u)?.display_name || 'Giocatore';
          const sceltaDi = (u) => T('natale_pacchi').find((x) => x.user_id === u && x.sfida === args.p_sfida && x.reparto === 'A');
          const no = (m) => ({ data: null, error: { message: m } });
          const cod = String(args.p_codice || '').trim().toUpperCase();
          const aperta = () => !sf ? 'Sfida sconosciuta' : new Date(sf.apre_at) > new Date() ? 'La sfida non è ancora aperta' : chiusa ? 'La sfida è chiusa' : null;
          if (name === 'natale_coppia_crea') {
            const m = mia(); if (m) return { data: m.codice, error: null };
            const e = aperta(); if (e) return no(e);
            const c = Math.random().toString(36).slice(2, 8).toUpperCase().padEnd(6, 'X');
            K.push({ sfida: args.p_sfida, codice: c, a: userId, b: null, creata_at: now(), unita_at: null }); persisti();
            return { data: c, error: null };
          }
          if (name === 'natale_coppia_entra') {
            const e = aperta(); if (e) return no(e);
            const k = K.find((x) => x.sfida === args.p_sfida && x.codice === cod);
            if (!k) return no('Codice non trovato');
            if (k.a === userId || k.b === userId) return { data: null, error: null };
            if (k.b) return no('Questa coppia è già completa');
            const m = mia();
            if (m) { if (m.b || m.a !== userId) return no('Sei già in una coppia'); K.splice(K.indexOf(m), 1); }
            k.b = userId; k.unita_at = now(); persisti(); return { data: null, error: null };
          }
          if (name === 'natale_coppia_lascia') {
            const m = mia(); if (!m || m.b || m.a !== userId) return no('In due la coppia non si cambia');
            K.splice(K.indexOf(m), 1); persisti(); return { data: null, error: null };
          }
          if (name === 'natale_coppia_vedi') {
            const k = K.find((x) => x.sfida === args.p_sfida && x.codice === cod);
            return { data: k ? [{ nome: nomeDi(k.a), libera: !k.b, mia: k.a === userId || k.b === userId }] : [], error: null };
          }
          if (name === 'natale_coppia_mia') {
            const m = mia(); if (!m) return { data: [], error: null };
            const altro = m.a === userId ? m.b : m.a; const p = altro && sceltaDi(altro);
            return { data: [{ codice: m.codice, creatore: m.a === userId, compagno: altro ? nomeDi(altro) : null, compagno_scelta: p?.scelta ?? null, compagno_scelto_at: p?.scelto_at ?? null }], error: null };
          }
          const righe = K.filter((k) => k.sfida === args.p_sfida && k.b).map((k) => ({ k, pa: sceltaDi(k.a), pb: sceltaDi(k.b) }))
            .filter(({ k, pa, pb }) => pa?.scelta && pb?.scelta && (chiusa || k.a === userId || k.b === userId))
            .map(({ k, pa, pb }) => ({ codice: k.codice, nome_a: nomeDi(k.a), scelta_a: pa.scelta, nome_b: nomeDi(k.b), scelta_b: pb.scelta, finito_at: [pa.scelto_at, pb.scelto_at].sort().at(-1), mio: k.a === userId || k.b === userId }));
          return { data: righe, error: null };
        }
        // 087: Palleggi con Tito, con le stesse regole del database
        if (name === 'natale_palleggi_via') {
          const sf = T('natale_sfide').find((x) => x.sfida === 4);
          if (!sf) return { data: null, error: { message: 'Sfida sconosciuta' } };
          const admin = !!T('profiles').find((x) => x.id === userId)?.is_admin;
          const prova = new Date(sf.apre_at) > new Date();
          if (prova && !admin) return { data: null, error: { message: 'La sfida non è ancora aperta' } };
          if (new Date(sf.chiude_at) <= new Date()) return { data: null, error: { message: 'La sfida è chiusa' } };
          for (const x of T('natale_palleggi').filter((x) => x.user_id === userId && x.stato === 'in corso')) { x.stato = 'scartata'; x.motivo = 'lasciata a metà'; }
          const r = { id: T('natale_palleggi').length + 1, user_id: userId, seme: Math.floor(Math.random() * 4294967296), via_at: now(), stato: 'in corso', palleggi: null, tocchi: null, prova };
          T('natale_palleggi').push(r); persisti();
          return { data: [{ id: r.id, seme: r.seme, via_at: r.via_at }], error: null };
        }
        if (name === 'natale_palleggi_classifica') {
          const admin = !!T('profiles').find((x) => x.id === userId)?.is_admin;
          const per = new Map();
          const sf4 = T('natale_sfide').find((x) => x.sfida === 4);
          const prima = sf4 && new Date(sf4.apre_at) > new Date();
          for (const x of T('natale_palleggi').filter((x) => x.stato === 'valida' && x.palleggi > 0 && (!x.prova || (admin && prima)))) {
            const m = per.get(x.user_id);
            if (!m || x.palleggi > m.r.palleggi) per.set(x.user_id, { r: x, n: (m?.n || 0) + 1 }); else m.n++;
          }
          const righe = [...per].map(([u, { r, n }]) => ({ nome: T('profiles').find((q) => q.id === u)?.display_name || 'Giocatore', record: r.palleggi, fatto_at: r.fine_at, partite: n, mio: u === userId, partita: admin ? r.id : null }));
          righe.sort((a, b) => b.record - a.record || a.fatto_at.localeCompare(b.fatto_at));
          return { data: righe, error: null };
        }
        if (name === 'natale_palleggi_tocchi') {
          if (!T('profiles').find((x) => x.id === userId)?.is_admin) return { data: null, error: { message: 'Solo chi amministra l\'app' } };
          const r = T('natale_palleggi').find((x) => x.id === args.p_id);
          return { data: r ? [{ seme: r.seme, tocchi: r.tocchi, palleggi: r.palleggi, durata_ms: r.durata_ms, via_at: r.via_at, fine_at: r.fine_at }] : [], error: null };
        }
        // 071: i pronostici, con gli stessi conti del database (solo giornate chiuse)
        if (name === 'pronostici_classifica' || name === 'pronostici_percentuali') {
          const chiusa = (n) => T('matchday_locks').some((k) => k.matchday === n && new Date(k.lock_at) <= new Date());
          if (name === 'pronostici_percentuali') {
            const per = new Map();
            for (const p of T('pronostici').filter((x) => x.matchday === args.p_giornata && chiusa(x.matchday))) {
              const k = `${p.casa}:${p.ospite}`; const x = per.get(k) || per.set(k, { casa: p.casa, ospite: p.ospite, uno: 0, ics: 0, due: 0, totale: 0 }).get(k);
              x[{ 1: 'uno', X: 'ics', 2: 'due' }[p.segno]]++; x.totale++;
            }
            return { data: [...per.values()], error: null };
          }
          const lega = args.p_lega || null;
          const membri = lega ? T('league_members').filter((m) => m.league_id === lega) : null;
          if (lega && !membri.some((m) => m.user_id === userId)) return { data: [], error: null };
          const ris = (args.p_risultati || []).filter((r) => chiusa(r.g));
          const per = new Map();
          for (const p of T('pronostici').filter((x) => !membri || membri.some((m) => m.user_id === x.user_id))) {
            const r = ris.find((y) => y.g === p.matchday && y.c === p.casa && y.o === p.ospite); if (!r) continue;
            const x = per.get(p.user_id) || per.set(p.user_id, { user_id: p.user_id, segni: 0, esatti: 0, giocate: 0 }).get(p.user_id);
            x.giocate++; if (p.segno === (r.gc > r.go ? '1' : r.gc < r.go ? '2' : 'X')) x.segni++; if (p.gol_casa === r.gc && p.gol_ospite === r.go) x.esatti++;
          }
          // 075: la serie e il record, con gli stessi conti del database
          const giornate = [...new Set(ris.map((r) => r.g))].filter((g) => g !== (args.p_in_corso ?? null)).sort((a, b) => b - a);
          for (const x of per.values()) {
            const giuste = giornate.map((g) => {
              const partite = ris.filter((r) => r.g === g);
              const ok = partite.filter((r) => { const p = T('pronostici').find((q) => q.user_id === x.user_id && q.matchday === g && q.casa === r.c && q.ospite === r.o); return p && p.segno === (r.gc > r.go ? '1' : r.gc < r.go ? '2' : 'X'); }).length;
              return ok * 2 >= partite.length;
            });
            const rotta = giuste.indexOf(false); x.serie = rotta < 0 ? giuste.length : rotta;
            let run = 0; x.record = 0; for (const v of giuste) { run = v ? run + 1 : 0; x.record = Math.max(x.record, run); }
          }
          const righe = [...per.values()].map((x) => ({ ...x, punti: x.segni + 2 * x.esatti })).sort((a, b) => b.punti - a.punti || b.esatti - a.esatti);
          return { data: righe.map((x) => ({ ...x, posto: righe.findIndex((y) => y.punti === x.punti && y.esatti === x.esatti) + 1, mio: x.user_id === userId,
            nome: T('profiles').find((q) => q.id === x.user_id)?.display_name || 'Giocatore' })), error: null };
        }
        // 049: classifica del mese e serie, con gli stessi conti del database
        if (name === 'classifica_gioco') {
          const mese = String(args.p_mese || new Date().toISOString()).slice(0, 7);
          const lega = args.p_lega || null;
          const membri = lega ? T('league_members').filter((m) => m.league_id === lega) : null;
          if (lega && !membri.some((m) => m.user_id === userId)) return { data: [], error: null };
          const per = new Map();
          for (const r of T('gioco_partite').filter((x) => x.giorno.slice(0, 7) === mese && (!membri || membri.some((m) => m.user_id === x.user_id)))) {
            const x = per.get(r.user_id) || per.set(r.user_id, { user_id: r.user_id, punti: 0, vinte: 0, giocate: 0 }).get(r.user_id);
            x.giocate++; if (r.vinto) { x.vinte++; x.punti += 7 - r.tentativi; }
          }
          const righe = [...per.values()].sort((a, b) => b.punti - a.punti || b.vinte - a.vinte);
          return { data: righe.map((x, i) => ({ posizione: i + 1, punti: x.punti, vinte: x.vinte, giocate: x.giocate, io: x.user_id === userId,
            nome: (membri && membri.find((m) => m.user_id === x.user_id)?.team_name) || T('profiles').find((p) => p.id === x.user_id)?.display_name || 'Giocatore' })), error: null };
        }
        if (name === 'mio_gioco') {
          const v = T('gioco_partite').filter((x) => x.user_id === userId && x.vinto).map((x) => x.giorno).sort();
          let max = 0, n = 0, prima = null;
          for (const g of v) { n = prima && (Date.parse(g) - Date.parse(prima)) / 864e5 === 1 ? n + 1 : 1; max = Math.max(max, n); prima = g; }
          return { data: [{ serie: n, serie_max: max, vinte: v.length, giocate: T('gioco_partite').filter((x) => x.user_id === userId).length }], error: null };
        }
        // 051: chi apre l'app, un giorno per persona; l'admin legge i conteggi
        if (name === 'segna_accesso') {
          const g = new Date().toISOString().slice(0, 10);
          if (!T('accessi').some((x) => x.user_id === userId && x.giorno === g)) T('accessi').push({ user_id: userId, giorno: g });
          persisti(); return { data: null, error: null };
        }
        if (name === 'admin_accessi') {
          if (!amministro()) throw new Error('solo admin');
          const n = Math.max(1, Math.min(Number(args.p_giorni) || 14, 90));
          const giorno = (k) => new Date(Date.now() - k * 864e5).toISOString().slice(0, 10);
          const persone = (da, a) => new Set(T('accessi').filter((x) => x.giorno >= giorno(da) && x.giorno <= giorno(a)).map((x) => x.user_id));
          const sette = persone(6, 0); const prima = persone(13, 7);
          return { data: { oggi: persone(0, 0).size, sette: sette.size, trenta: persone(29, 0).size, prima: prima.size,
            tornati: [...prima].filter((u) => sette.has(u)).length, dal: T('accessi').map((x) => x.giorno).sort()[0] || null,
            giorni: Array.from({ length: n }, (_, k) => ({ giorno: giorno(k), persone: persone(k, k).size })) }, error: null };
        }
        // 076: le sezioni aperte (totali senza chi) e cosa fanno le persone, solo il proprietario
        if (name === 'segna_sezioni') {
          const g = new Date().toISOString().slice(0, 10);
          for (const sez of new Set(args.p_sezioni || [])) {
            const r = T('uso_sezioni').find((x) => x.giorno === g && x.sezione === sez);
            if (r) r.volte++; else T('uso_sezioni').push({ giorno: g, sezione: sez, volte: 1 });
          }
          persisti(); return { data: null, error: null };
        }
        // 077: da dove si usa il gioco; i totali solo al proprietario
        if (name === 'segna_provenienza') {
          const k = { 'app-ios': 'app_ios_at', 'app-android': 'app_android_at', 'sito-home': 'sito_home_at', sito: 'sito_at' }[args.p_dove];
          if (!userId || !k) return { data: null, error: null };
          let r = T('provenienza').find((x) => x.user_id === userId);
          if (!r) { r = { user_id: userId, prima: args.p_dove, prima_at: new Date().toISOString() }; T('provenienza').push(r); }
          r[k] = r[k] || new Date().toISOString();
          persisti(); return { data: null, error: null };
        }
        if (name === 'admin_provenienza') {
          if (!T('profiles').find((x) => x.id === userId)?.is_owner) throw new Error('solo il proprietario');
          const v = T('provenienza'); const n = (k) => v.filter((x) => x[k]).length;
          return { data: { dal: v.map((x) => x.prima_at).sort()[0] || null, iscritti: T('profiles').length, visti: v.length,
            usano: { 'app-ios': n('app_ios_at'), 'app-android': n('app_android_at'), 'sito-home': n('sito_home_at'), sito: n('sito_at') },
            solo_sito: v.filter((x) => !x.app_ios_at && !x.app_android_at).length,
            iscritti_da: { sette: { sito: v.length }, trenta: { sito: v.length }, tutti: { sito: v.length } } }, error: null };
        }
        // 095: i totali degli arrivi solo al proprietario
        if (name === 'admin_arrivi') {
          if (!T('profiles').find((x) => x.id === userId)?.is_owner) throw new Error('solo il proprietario');
          const v = T('arrivi'); const per = new Map();
          for (const x of v) { const k = `${x.fonte}|${x.pagina}`; const r = per.get(k) || { fonte: x.fonte, pagina: x.pagina, oggi: 0, sette: 0, trenta: 0, tutti: 0 }; r.oggi += x.volte; r.sette += x.volte; r.trenta += x.volte; r.tutti += x.volte; per.set(k, r); }
          return { data: { dal: v.map((x) => x.giorno).sort()[0] || null, righe: [...per.values()].sort((a, b) => b.tutti - a.tutti) }, error: null };
        }
        if (name === 'admin_natale_coppie') {
          if (!T('profiles').find((x) => x.id === userId)?.is_owner) return { data: null, error: { message: 'solo il proprietario' } };
          const nomeDi = (u) => T('profiles').find((q) => q.id === u)?.display_name || 'Giocatore';
          const pk = (u) => T('natale_pacchi').find((x) => x.user_id === u && x.sfida === args.p_sfida && x.reparto === 'A');
          const K = T('natale_coppie').filter((k) => k.sfida === args.p_sfida);
          const coppie = K.map((k) => ({ codice: k.codice, creata_at: k.creata_at, unita_at: k.unita_at, invita: nomeDi(k.a), invitato: k.b ? nomeDi(k.b) : null,
            scelta_a: pk(k.a)?.scelta ?? null, scelto_a_at: pk(k.a)?.scelto_at ?? null, scelta_b: k.b ? pk(k.b)?.scelta ?? null : null, scelto_b_at: k.b ? pk(k.b)?.scelto_at ?? null : null }));
          const dentro = new Set(K.flatMap((k) => [k.a, k.b]).filter(Boolean));
          return { data: { complete: coppie.filter((c) => c.invitato).length, in_attesa: coppie.filter((c) => !c.invitato).length,
            pronte: coppie.filter((c) => c.invitato && c.scelta_a && c.scelta_b).length,
            senza_coppia: T('natale_pacchi').filter((x) => x.sfida === args.p_sfida && !dentro.has(x.user_id)).length, coppie,
            soli: T('natale_pacchi').filter((x) => x.sfida === args.p_sfida && !dentro.has(x.user_id)).map((x) => ({ nome: nomeDi(x.user_id), scelta: x.scelta ?? null, aperto_at: x.aperto_at || new Date().toISOString() })) }, error: null };
        }
        if (name === 'admin_natale') {
          if (!T('profiles').find((x) => x.id === userId)?.is_owner) throw new Error('solo il proprietario');
          const oggi = new Date().toISOString().slice(0, 10);
          return { data: { iscritti: T('profiles').length, persone: 4, oggi: 3,
            sfide: [{ sfida: 1, nome: 'Scarta i Regali', apre_at: '2026-12-03T11:00:00Z', chiude_at: '2099-12-07T19:05:00Z', persone: 4, oggi: 3, pacchi: 11, scelte: 8 },
              { sfida: 4, nome: 'Palleggi con Tito', apre_at: '2099-12-20T23:00:00Z', chiude_at: '2099-12-24T20:00:00Z', persone: 0, oggi: 0, pacchi: 0, scelte: 0, partite: 0, record: null }],
            giorni: [{ giorno: oggi, persone: 3 }] }, error: null };
        }
        // Titan Deck per l'admin (repository fantatitano-gioco, 014): solo il proprietario; i numeri da window.__TITAN__ se ci sono
        if (name === 'tretorri_admin') {
          if (!T('profiles').find((x) => x.id === userId)?.is_owner) return { data: null, error: null };
          return { data: (typeof window !== 'undefined' && window.__TITAN__) || { giocatori: { beta: 0 }, partite: {}, squadre: {}, totali: [], prove: 0, acquisti: [], per_giocatore: [] }, error: null };
        }
        if (name === 'admin_attivita') {
          if (!T('profiles').find((x) => x.id === userId)?.is_owner) throw new Error('solo il proprietario');
          const n = Math.max(7, Math.min(Number(args.p_giorni) || 14, 60));
          const giorno = (k) => new Date(Date.now() - k * 864e5).toISOString().slice(0, 10);
          const sez = new Map();
          for (const r of T('uso_sezioni').filter((x) => x.giorno > giorno(7))) {
            const x = sez.get(r.sezione) || sez.set(r.sezione, { sezione: r.sezione, oggi: 0, sette: 0 }).get(r.sezione);
            x.sette += r.volte; if (r.giorno === giorno(0)) x.oggi += r.volte;
          }
          return { data: {
            dal: giorno(n - 1), aperto_7: new Set(T('accessi').map((x) => x.user_id)).size, fatto_7: 0,
            giorni: Array.from({ length: n }, (_, k) => ({ giorno: giorno(k), aperture: T('accessi').filter((x) => x.giorno === giorno(k)).length,
              duello: new Set(T('duello_partite').filter((x) => x.giorno === giorno(k)).map((x) => x.user_id)).size })),
            sezioni_dal: T('uso_sezioni').map((x) => x.giorno).sort()[0] || null,
            sezioni: [...sez.values()].sort((a, b) => b.sette - a.sette),
            percorso: { iscritti: T('profiles').length, in_lega: new Set(T('league_members').map((x) => x.user_id)).size, rosa: 0, formazione: 0, notifiche: 0, futsal: 0, futsal_formazione: 0,
              duello: new Set(T('duello_partite').map((x) => x.user_id)).size },
            duello: { persone: new Set(T('duello_partite').map((x) => x.user_id)).size, sette: 0, oggi: 0 },
            coppa: { turni: [] },
            futsal: { iscritti: 0, oggi: 0, leghe: 0, leghe_private: 0, in_lega: 0, giornate: [] },
            ore: Array(24).fill(0),
          }, error: null };
        }
        if (name === 'admin_duello_giorni') {
          if (!amministro()) throw new Error('solo admin');
          const primo = new Map(), per = new Map();
          for (const r of T('duello_partite')) if (!primo.has(r.user_id) || r.giorno < primo.get(r.user_id)) primo.set(r.user_id, r.giorno);
          for (const r of T('duello_partite')) {
            const g = per.get(r.giorno) || per.set(r.giorno, new Map()).get(r.giorno);
            const x = g.get(r.user_id) || g.set(r.user_id, { fila: 0, tentativi: 0 }).get(r.user_id);
            x.fila = Math.max(x.fila, r.fila || 0); x.tentativi = Math.max(x.tentativi, r.tentativo || 1);
          }
          return { data: [...per.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)).map(([giorno, g]) => {
            const v = [...g.entries()];
            return { giorno, giocatori: v.length, media_fila: Math.round((v.reduce((a, [, x]) => a + x.fila, 0) / v.length) * 10) / 10,
              migliore: Math.max(...v.map(([, x]) => x.fila)), riprovano: v.filter(([, x]) => x.tentativi > 1).length,
              nuovi: v.filter(([u]) => primo.get(u) === giorno).length };
          }), error: null };
        }
        // 056: lo shop. Stessi conti della funzione vera: il prezzo lo decide
        // il server, la spedizione si paga una volta, l'admin cambia lo stato.
        if (name === 'shop_ordina') {
          const prezzi = { 'top-fantatitano': 1800 };
          const prezzo = prezzi[args.p_articolo]; const q = Number(args.p_quantita) || 1;
          if (!userId) throw new Error("Per ordinare devi aver fatto l'accesso.");
          if (!prezzo) throw new Error('Articolo non disponibile.');
          if (!['S', 'M', 'L', 'XL'].includes(args.p_taglia) || !(q >= 1 && q <= 5) || !['spedizione', 'ritiro'].includes(args.p_consegna)) throw new Error('Ordine non valido.');
          if (String(args.p_nome || '').trim().length < 2 || String(args.p_contatto || '').trim().length < 3) throw new Error('Mancano il nome o il recapito.');
          if (args.p_consegna === 'spedizione' && String(args.p_indirizzo || '').trim().length < 8) throw new Error("Per la spedizione serve l'indirizzo.");
          const sped = args.p_consegna === 'spedizione' ? 200 : 0;
          const id = T('shop_ordini').length + 1;
          T('shop_ordini').push({ id, creato_at: now(), user_id: userId, articolo: args.p_articolo, taglia: args.p_taglia, quantita: q, consegna: args.p_consegna,
            nome: args.p_nome, contatto: args.p_contatto, indirizzo: args.p_consegna === 'spedizione' ? args.p_indirizzo : null, note: args.p_note || null,
            totale_cent: prezzo * q + sped, stato: 'nuovo' });
          persisti(); return { data: id, error: null };
        }
        if (name === 'shop_miei_ordini') {
          return { data: T('shop_ordini').filter((o) => o.user_id === userId).sort((a, b) => b.id - a.id)
            .map(({ id, creato_at, articolo, taglia, quantita, consegna, totale_cent, stato }) => ({ id, creato_at, articolo, taglia, quantita, consegna, totale_cent, stato })), error: null };
        }
        if (name === 'admin_shop_ordini') {
          if (!amministro()) throw new Error('solo admin');
          return { data: T('shop_ordini').filter((o) => args.p_tutti || !['consegnato', 'annullato'].includes(o.stato)).sort((a, b) => b.id - a.id).map((o) => ({ ...o, email: null })), error: null };
        }
        if (name === 'admin_shop_stato') {
          if (!amministro()) throw new Error('solo admin');
          const o = T('shop_ordini').find((x) => x.id === Number(args.p_id)); if (o) o.stato = args.p_stato;
          persisti(); return { data: null, error: null };
        }
        if (name === 'admin_risolvi_errore') {
          if (!amministro()) throw new Error("Serve essere amministratore dell'app");
          const r = T('errori_app').find((e) => String(e.id) === String(args.p_id));
          if (!r) return { data: 0, error: null };
          const prima = T('errori_app').length;
          const resto = T('errori_app').filter((e) => e.messaggio !== r.messaggio);
          T('errori_app').length = 0; T('errori_app').push(...resto); persisti();
          return { data: prima - resto.length, error: null };
        }
        if (name === 'admin_conferma_email') {
          if (!amministro()) throw new Error("Serve essere amministratore dell'app");
          const u = T('da_confermare').find((x) => x.id === args.p_user);
          if (!u) throw new Error('Account non trovato');
          const gia = !!u.confermata; u.confermata = now(); persisti();
          return { data: { email: u.email, gia, avvisato: !gia }, error: null };
        }
        if (name === 'admin_squadre') {
          if (!amministro()) throw new Error("Serve essere amministratore dell'app");
          const q = (args.p_cerca || '').trim().toLowerCase();
          const dentro = (v) => (v || '').toLowerCase().includes(q);
          return { data: T('league_members')
            .filter((m) => { const l = T('leagues').find((x) => x.id === m.league_id) || {};
              const p2 = T('profiles').find((x) => x.id === m.user_id) || {};
              return !q || dentro(m.team_name) || dentro(m.owner_name) || dentro(p2.display_name) || dentro(l.name); })
            .map((m) => { const l = T('leagues').find((x) => x.id === m.league_id) || {};
              const p2 = T('profiles').find((x) => x.id === m.user_id) || {};
              return { member_id: m.id, squadra: m.team_name, fantallenatore: m.owner_name || p2.display_name || null,
                iniziali: m.initials, lega: l.name, league_id: m.league_id, user_id: m.user_id,
                sospeso: !!p2.sospeso, creata: m.created_at }; }), error: null };
        }
        // 046: le formazioni di una giornata squadra per squadra, e la conferma da amministratore
        if (name === 'admin_formazioni') {
          if (!amministro()) throw new Error("Serve essere amministratore dell'app");
          const n = args.p_matchday; const lk = T('matchday_locks').find((k) => k.matchday === n);
          const squadre = T('league_members').filter((m) => T('rosters').some((r) => r.member_id === m.id && !r.released_at)).map((m) => {
            const l = T('leagues').find((x) => x.id === m.league_id) || {}; const p2 = T('profiles').find((x) => x.id === m.user_id) || {};
            const li = T('lineups').find((x) => x.member_id === m.id && x.matchday === n); const b = T('formazioni_bozze').find((x) => x.member_id === m.id && x.matchday === n);
            const prima = T('lineups').filter((x) => x.member_id === m.id && x.matchday < n).map((x) => x.matchday);
            return { lega_id: m.league_id, lega: l.name, pubblica: !!l.pubblica, squadra_id: m.id, squadra: m.team_name, allenatore: m.owner_name || p2.display_name,
              consegnata_at: li?.submitted_at || null, bozza_at: b?.updated_at || null, ultima: prima.length ? Math.max(...prima) : null };
          });
          return { data: { giornata: n, chiusura: lk?.lock_at || null, squadre }, error: null };
        }
        if (name === 'admin_conferma_formazione') {
          if (!amministro()) throw new Error("Serve essere amministratore dell'app");
          const n = args.p_matchday; const lk = T('matchday_locks').find((k) => k.matchday === n);
          if (lk && new Date(lk.lock_at) <= new Date()) return { data: null, error: { message: `La ${n}ª giornata è già chiusa` } };
          let f = null; let da = null;
          if (args.p_da === 'bozza') f = T('formazioni_bozze').find((x) => x.member_id === args.p_member && x.matchday === n)?.lineup;
          else { const u = T('lineups').filter((x) => x.member_id === args.p_member && x.matchday < n).sort((x, y) => y.matchday - x.matchday)[0]; f = u?.lineup; da = u?.matchday ?? null; }
          if (!f) return { data: null, error: { message: 'Non c\'è una formazione da confermare' } };
          const L2 = T('lineups'); const i = L2.findIndex((x) => x.member_id === args.p_member && x.matchday === n);
          const riga = { league_id: args.p_league, member_id: args.p_member, matchday: n, lineup: f, submitted_at: now() };
          if (i >= 0) L2[i] = riga; else L2.push(riga);
          persisti();
          return { data: { da: args.p_da, dalla_giornata: da }, error: null };
        }
        if (name === 'admin_rinomina') {
          if (!amministro()) throw new Error("Serve essere amministratore dell'app");
          const nome = (args.p_squadra || '').trim();
          if (!nome) throw new Error('La squadra ha bisogno di un nome');
          const m = T('league_members').find((x) => x.id === args.p_member);
          if (!m) throw new Error('Squadra non trovata');
          m.team_name = nome;
          m.initials = (nome.replace(/[^A-Za-zÀ-ÿ0-9 ]/g, '').split(/\s+/).filter(Boolean)
            .map((w) => w[0]).join('').slice(0, 3).toUpperCase()) || 'FC';
          if ((args.p_fantallenatore || '').trim()) m.owner_name = args.p_fantallenatore.trim();
          persisti(); return { data: true, error: null };
        }
        if (name === 'admin_sospendi') {
          if (!amministro()) throw new Error("Serve essere amministratore dell'app");
          const u = T('profiles').find((x) => x.id === args.p_user);
          if (!u) throw new Error('Utente non trovato');
          if (args.p_user === userId && args.p_on) throw new Error('Non puoi sospendere te stesso');
          if (args.p_on && u.is_admin) throw new Error("E' un amministratore: prima togligli l'amministrazione, poi sospendilo");
          u.sospeso = !!args.p_on; persisti(); return { data: true, error: null };
        }
        if (name === 'admin_utenti') {
          if (!amministro()) throw new Error("Serve essere amministratore dell'app");
          const q = (args.p_cerca || '').trim().toLowerCase();
          return { data: T('profiles')
            .filter((p2) => !q || (p2.display_name || '').toLowerCase().includes(q) || (p2.email || '').toLowerCase().includes(q))
            .map((p2) => ({ id: p2.id, nome: p2.display_name, email: p2.email || `${p2.id}@example.org`,
              is_judge: !!p2.is_judge, is_admin: !!p2.is_admin, iscritto: p2.created_at || now(),
              ultimo_accesso: p2.created_at || now(), email_confermata: p2.created_at || now(),
              leghe: T('league_members').filter((m) => m.user_id === p2.id).length,
              squadre: T('league_members').filter((m) => m.user_id === p2.id).length })), error: null };
        }
        if (name === 'admin_leghe') {
          if (!amministro()) throw new Error("Serve essere amministratore dell'app");
          return { data: T('leagues').map((l) => ({ id: l.id, nome: l.name, pubblica: !!l.pubblica,
            membri: T('league_members').filter((m) => m.league_id === l.id).length,
            max_membri: l.max_membri || 12, budget: l.rules?.budget ?? 500, premi: l.premi || [],
            started: !!l.started, creata: l.created_at,
            creatore: T('profiles').find((x) => x.id === l.created_by)?.display_name || null })), error: null };
        }
        if (name === 'admin_futsal_leghe') {
          if (!amministro()) throw new Error("Serve essere amministratore dell'app");
          return { data: T('futsal_leghe').slice().sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || ''))).map((l) => ({
            id: l.id, nome: l.nome, tipo: l.tipo || 'somma', pubblica: !!l.pubblica,
            membri: T('futsal_membri').filter((m) => m.lega_id === l.id).length,
            max_membri: l.max_membri || 50, premi: l.premi || [], avvio_giornata: l.avvio_giornata ?? null,
            dalla_giornata: l.dalla_giornata ?? null, creata: l.created_at || now(),
            creatore: T('profiles').find((x) => x.id === l.creata_da)?.display_name || null,
            creatore_squadra: T('futsal_iscritti').find((x) => x.user_id === l.creata_da)?.squadra || null })), error: null };
        }
        // 033: il proprietario, come nel vero database
        if (name === 'proprietario_app') {
          if (!amministro()) throw new Error("Serve essere amministratore dell'app");
          return { data: T('profiles').find((x) => x.is_owner)?.id || null, error: null };
        }
        if (name === 'admin_imposta_ruolo') {
          if (!amministro()) throw new Error("Serve essere amministratore dell'app");
          if (!['is_judge', 'is_admin'].includes(args.p_ruolo)) throw new Error(`Ruolo sconosciuto: ${args.p_ruolo}`);
          const u = T('profiles').find((x) => x.id === args.p_user);
          if (!u) throw new Error('Utente non trovato');
          if (u.is_owner) throw new Error("È il proprietario dell'app: i suoi poteri non si toccano");
          if (args.p_ruolo === 'is_admin' && !T('profiles').find((x) => x.id === userId)?.is_owner) {
            throw new Error("Solo il proprietario dell'app nomina o toglie gli amministratori");
          }
          if (args.p_user === userId && args.p_ruolo === 'is_admin' && !args.p_on) {
            throw new Error('Non puoi togliere a te stesso l\'amministrazione: fallo fare a un altro amministratore');
          }
          u[args.p_ruolo] = !!args.p_on; persisti(); return { data: true, error: null };
        }

        // --- lega pubblica (013)
        if (name === 'crea_lega_pubblica') {
          if (!T('profiles').find((x) => x.id === userId)?.is_admin) {
            throw new Error("Le leghe pubbliche le apre chi amministra l'app");
          }
          const l = { id: uid(), name: args.p_name, short_name: args.p_short, invite_code: Math.random().toString(36).slice(2, 8).toUpperCase(),
            rules: { budget: args.p_budget }, season_id: 's2026', started: false, created_by: userId, created_at: now(),
            pubblica: true, classifica: 'punti', premi: args.p_premi || [], max_membri: args.p_max };
          T('leagues').push(l);
          T('league_members').push({ id: uid(), league_id: l.id, user_id: userId, role: 'admin', team_name: args.p_team,
            owner_name: prof.display_name, color: args.p_color, initials: args.p_initials, credits: args.p_budget, created_at: now() });
          persisti(); return { data: l.id, error: null };
        }
        if (name === 'entra_lega_pubblica') {
          const l = T('leagues').find((x) => x.id === args.p_league);
          if (!l) throw new Error('Lega non trovata');
          if (!l.pubblica) throw new Error("Questa lega non e' pubblica: serve il codice invito");
          const dentro = T('league_members').filter((m) => m.league_id === l.id);
          if (!dentro.some((m) => m.user_id === userId)) {
            if (dentro.length >= l.max_membri) throw new Error(`Lega al completo (${dentro.length} su ${l.max_membri})`);
            T('league_members').push({ id: uid(), league_id: l.id, user_id: userId, team_name: args.p_team, role: 'fantallenatore',
              owner_name: prof.display_name, color: args.p_color, initials: args.p_initials,
              credits: l.rules?.budget ?? 500, created_at: now() });
          }
          contaReclutato(userId); persisti(); return { data: l.id, error: null };
        }
        if (name === 'leghe_pubbliche') {
          return { data: T('leagues').filter((l) => l.pubblica).map((l) => ({
            id: l.id, name: l.name, short_name: l.short_name, premi: l.premi || [],
            membri: T('league_members').filter((m) => m.league_id === l.id).length,
            max_membri: l.max_membri, budget: l.rules?.budget ?? 500, creata: l.created_at,
            dentro: T('league_members').some((m) => m.league_id === l.id && m.user_id === userId),
          })), error: null };
        }
        if (name === 'imposta_premi') {
          const l = T('leagues').find((x) => x.id === args.p_league);
          if (!l) throw new Error('Lega non trovata');
          const mio = T('league_members').find((m) => m.league_id === l.id && m.user_id === userId);
          if (!mio || mio.role !== 'admin') throw new Error('Solo chi amministra la lega puo cambiare i premi');
          const pr = (args.p_premi || []).map((x, i) => {
            const posto = parseInt(x.posto, 10);
            if (!(posto >= 1 && posto <= 99)) throw new Error(`Premio ${i + 1}: il posto e un numero da 1 a 99`);
            if (!String(x.premio || '').trim()) throw new Error(`Premio ${i + 1}: manca la descrizione`);
            return { posto, premio: String(x.premio).trim() };
          });
          l.premi = pr; persisti(); return { data: pr, error: null };
        }
        // 026: il proprio profilo intero (gli altri ne leggono solo nome e amici)
        // mio_profilo e' solo per chi e' entrato: da anonimo la rifiuta (026)
        // __MOCK_RETE_GIU__ = n: le prossime n letture del profilo muoiono per
        // strada, come la prima richiesta di un iPhone appena risvegliato
        if (name === 'mio_profilo' && globalThis.__MOCK_RETE_GIU__ > 0) { globalThis.__MOCK_RETE_GIU__ -= 1; return { data: null, error: { message: 'TypeError: Load failed' } }; }
        if (name === 'mio_profilo' && globalThis.__MOCK_SESSIONE_PERSA__) return { data: null, error: { code: '42501', message: 'permission denied for function mio_profilo' } };
        // __MOCK_PROFILO_ASSENTE__: il primo accesso, quando l'utente c'e' ma
        // il profilo no — lo crea il client (001). Finche' non lo scrive,
        // mio_profilo non trova niente, senza errore.
        if (name === 'mio_profilo' && globalThis.__MOCK_PROFILO_ASSENTE__ && !globalThis.__mockProfiloScritto) return { data: null, error: null };
        // __MOCK_SCADE_DOPO_PROFILO__: il profilo arriva, poi la sessione cade
        if (name === 'mio_profilo' && globalThis.__MOCK_SCADE_DOPO_PROFILO__) { globalThis.__MOCK_SCADE_DOPO_PROFILO__ = false; globalThis.__MOCK_SESSIONE_PERSA__ = true; globalThis.__mockLettureSessione = 1; return { data: T('profiles').find((x) => x.id === userId) || null, error: null }; }
        if (name === 'mio_profilo') { return { data: T('profiles').find((x) => x.id === userId) || null, error: null }; }
        if (name === 'join_league') { const l = T('leagues').find((x) => x.invite_code === args.p_code.toUpperCase()); if (!l) throw new Error('Codice invito non valido'); if (!T('league_members').some((m) => m.league_id === l.id && m.user_id === userId)) T('league_members').push({ id: uid(), league_id: l.id, user_id: userId, role: 'fantallenatore', team_name: args.p_team, owner_name: prof.display_name, color: args.p_color, initials: args.p_initials, credits: 500, created_at: now() }); contaReclutato(userId); persisti(); return { data: l.id, error: null }; }
        if (name === 'sync_matchday_locks') {
          // Interruttore per provare il caso in cui la sincronizzazione fallisce
          // e deve essere riprovata al giro dopo. Solo nel mock.
          if (typeof window !== 'undefined' && window.__rompiSync) throw new Error('rete giu (finto)');
          // Come sul server: solo il Giudice Dati, e riscrive solo cio' che cambia.
          if (!prof?.is_judge) throw new Error('solo il Giudice Dati puo aggiornare il calendario dei lock');
          const t = T('matchday_locks'); let n = 0;
          for (const e of args.p || []) {
            const riga = t.find((x) => x.matchday === e.matchday);
            if (!riga) { t.push({ matchday: e.matchday, lock_at: e.lock_at, updated_at: now(), updated_by: userId }); n++; }
            else if (riga.lock_at !== e.lock_at) { riga.lock_at = e.lock_at; riga.updated_at = now(); n++; }
          }
          persisti(); return { data: n, error: null };
        }
        // --- scambi: le stesse regole del server (006-scambi.sql), perche' una
        // prova che passa su regole piu' larghe di quelle vere non prova niente
        const mioMembro = (lega) => T('league_members').find((m) => m.league_id === lega && m.user_id === userId);
        const inRosa = (lega, membro, pid) => T('rosters').some((r) => r.league_id === lega && r.member_id === membro && r.player_id === pid && !r.released_at);
        const verifica = (lega, da, a, offre, chiede, crediti) => {
          if (!offre.length && !chiede.length && !crediti) throw new Error('Uno scambio vuoto non si puo proporre');
          if (offre.length !== chiede.length) throw new Error(`Lo scambio deve muovere lo stesso numero di giocatori per parte: ${offre.length}, contro ${chiede.length}`);
          if (new Set(offre).size !== offre.length || new Set(chiede).size !== chiede.length) throw new Error('Lo stesso giocatore compare due volte nella proposta');
          if (offre.some((x) => chiede.includes(x))) throw new Error('Un giocatore non puo stare da entrambe le parti');
          for (const pid of offre) if (!inRosa(lega, da, pid)) throw new Error(`Il giocatore ${pid} non e (piu) nella tua rosa`);
          for (const pid of chiede) if (!inRosa(lega, a, pid)) throw new Error(`Il giocatore ${pid} non e (piu) nella rosa dell'altra squadra`);
          const mDa = T('league_members').find((m) => m.id === da), mA = T('league_members').find((m) => m.id === a);
          if (mDa.credits - crediti < 0) throw new Error(`Non hai abbastanza crediti: ne hai ${mDa.credits}, ne servono ${crediti}`);
          if (mA.credits + crediti < 0) throw new Error(`L'altra squadra non ha abbastanza crediti: ne ha ${mA.credits}, ne servono ${-crediti}`);
        };
        if (name === 'proponi_scambio') {
          const lega = args.p_league; const mio = mioMembro(lega);
          if (!mio) throw new Error('Non fai parte di questa lega');
          if (mio.id === args.p_a_member) throw new Error('Non puoi scambiare con te stesso');
          if (!T('league_members').some((m) => m.id === args.p_a_member && m.league_id === lega)) throw new Error('La squadra scelta non e di questa lega');
          if (T('trades').some((t) => t.league_id === lega && t.stato === 'proposta' && t.da_member === mio.id && t.a_member === args.p_a_member)) {
            throw new Error('Hai gia una proposta aperta verso questa squadra');
          }
          const offre = args.p_offre || [], chiede = args.p_chiede || [], crediti = args.p_crediti || 0;
          verifica(lega, mio.id, args.p_a_member, offre, chiede, crediti);
          const t = { id: uid(), league_id: lega, da_member: mio.id, a_member: args.p_a_member, offre, chiede, crediti, stato: 'proposta', nota: args.p_nota || null, creato_at: now() };
          T('trades').push(t); persisti(); return { data: t.id, error: null };
        }
        if (name === 'accetta_scambio' || name === 'rifiuta_scambio' || name === 'annulla_scambio') {
          const t = T('trades').find((x) => x.id === args.p_id);
          if (!t) throw new Error('Proposta non trovata');
          if (t.stato !== 'proposta') throw new Error(`Questa proposta e gia stata ${t.stato}`);
          const mio = mioMembro(t.league_id);
          if (name === 'annulla_scambio') {
            if (!mio || mio.id !== t.da_member) throw new Error('Solo chi ha proposto puo ritirare');
            t.stato = 'annullata';
          } else {
            if (!mio || mio.id !== t.a_member) throw new Error(`Solo la squadra a cui e rivolta puo ${name === 'accetta_scambio' ? 'accettare' : 'rifiutare'}`);
            if (name === 'rifiuta_scambio') t.stato = 'rifiutata';
            else {
              verifica(t.league_id, t.da_member, t.a_member, t.offre, t.chiede, t.crediti);
              for (const r of T('rosters')) {
                if (r.league_id !== t.league_id || r.released_at) continue;
                if (r.member_id === t.da_member && t.offre.includes(r.player_id)) r.member_id = t.a_member;
                else if (r.member_id === t.a_member && t.chiede.includes(r.player_id)) r.member_id = t.da_member;
              }
              const mDa = T('league_members').find((m) => m.id === t.da_member), mA = T('league_members').find((m) => m.id === t.a_member);
              mDa.credits -= t.crediti; mA.credits += t.crediti;
              t.stato = 'accettata';
              const toccati = new Set([...t.offre, ...t.chiede]);
              for (const altro of T('trades')) {
                if (altro.id === t.id || altro.stato !== 'proposta' || altro.league_id !== t.league_id) continue;
                if ([...altro.offre, ...altro.chiede].some((x) => toccati.has(x))) altro.stato = 'annullata';
              }
            }
          }
          t.deciso_at = now(); t.deciso_da = userId; persisti(); return { data: null, error: null };
        }
        // --- mercato svincolati: stesse regole di 007-mercato-svincolati.sql
        const svincolato = (lega, pid) => !T('rosters').some((r) => r.league_id === lega && r.player_id === pid && !r.released_at);
        if (name === 'e_svincolato') return { data: svincolato(args.p_league, args.p_player), error: null };
        if (name === 'offri') {
          const lega = args.p_league; const mio = mioMembro(lega);
          if (!mio) throw new Error('Non fai parte di questa lega');
          if (args.p_crediti < 1) throw new Error("L'offerta e almeno 1 credito");
          if (!svincolato(lega, args.p_player)) throw new Error('Questo giocatore e gia in una rosa');
          const impegni = T('offerte').filter((o) => o.league_id === lega && o.member_id === mio.id && o.stato === 'aperta' && o.player_id !== args.p_player)
            .reduce((s, o) => s + o.crediti, 0);
          if (mio.credits < args.p_crediti + impegni) throw new Error(`Non ti bastano i crediti: ne hai ${mio.credits}, contando le offerte gia aperte`);
          if (T('rosters').filter((r) => r.league_id === lega && r.member_id === mio.id && !r.released_at).length >= 25) throw new Error('La tua rosa e gia di 25 giocatori');
          const su = T('offerte').filter((o) => o.league_id === lega && o.player_id === args.p_player && o.stato === 'aperta');
          const migliore = su.length ? Math.max(...su.map((o) => o.crediti)) : null;
          if (migliore !== null && args.p_crediti <= migliore) throw new Error(`Devi superare l'offerta piu alta, che e di ${migliore} crediti`);
          for (const o of su) if (o.member_id === mio.id) { o.stato = 'ritirata'; o.chiusa_at = now(); }
          // la finestra la apre la prima offerta e non si allunga coi rilanci
          const scade = su.length ? su.map((o) => o.scade_at).sort()[0] : new Date(Date.now() + 24 * 3600e3).toISOString();
          const o = { id: uid(), league_id: lega, member_id: mio.id, player_id: args.p_player, crediti: args.p_crediti, stato: 'aperta', creata_at: now(), scade_at: scade };
          T('offerte').push(o); persisti(); return { data: o.id, error: null };
        }
        if (name === 'ritira_offerta') {
          const o = T('offerte').find((x) => x.id === args.p_id);
          if (!o) throw new Error('Offerta non trovata');
          if (o.stato !== 'aperta') throw new Error(`Questa offerta e gia ${o.stato}`);
          const mio = mioMembro(o.league_id);
          if (!mio || mio.id !== o.member_id) throw new Error('Non e la tua offerta');
          o.stato = 'ritirata'; o.chiusa_at = now(); persisti(); return { data: null, error: null };
        }
        if (name === 'risolvi_offerte') {
          const lega = args.p_league;
          if (!mioMembro(lega)) throw new Error('Non fai parte di questa lega');
          let n = 0;
          const scadute = [...new Set(T('offerte').filter((o) => o.league_id === lega && o.stato === 'aperta' && new Date(o.scade_at) <= new Date()).map((o) => o.player_id))];
          for (const pid of scadute) {
            const chiudi = (stato) => { for (const o of T('offerte')) if (o.league_id === lega && o.player_id === pid && o.stato === 'aperta') { o.stato = stato; o.chiusa_at = now(); } };
            if (!svincolato(lega, pid)) { chiudi('persa'); continue; }
            let assegnato = false;
            for (;;) {
              const aperte = T('offerte').filter((o) => o.league_id === lega && o.player_id === pid && o.stato === 'aperta')
                .sort((a, b) => b.crediti - a.crediti || new Date(a.creata_at) - new Date(b.creata_at));
              if (!aperte.length) break;
              const v = aperte[0];
              const m = T('league_members').find((x) => x.id === v.member_id);
              const rosa = T('rosters').filter((r) => r.league_id === lega && r.member_id === v.member_id && !r.released_at).length;
              if (m.credits < v.crediti || rosa >= 25) { v.stato = 'persa'; v.chiusa_at = now(); continue; }
              T('rosters').push({ id: uid(), league_id: lega, member_id: v.member_id, player_id: pid, price_paid: v.crediti, released_at: null });
              m.credits -= v.crediti; v.stato = 'vinta'; v.chiusa_at = now();
              chiudi('persa'); assegnato = true; n++; break;
            }
            if (!assegnato) chiudi('persa');
          }
          persisti(); return { data: n, error: null };
        }
        // Il FantaFutsal (supabase/migrations/futsal-01): le leghe di amici.
        if (name.startsWith('futsal_') && window.__MOCK_SENZA_FUTSAL__) return { data: null, error: { code: 'PGRST202', message: 'Could not find the function in the schema cache' } };
        // la prima giornata con le formazioni ancora aperte (futsal_prossima_giornata in futsal-06)
        const prossimaFs = async () => { if (args?.__giornata) return args.__giornata; const F = await import('/src/futsal.js'); for (let n = 1; n <= F.GIORNATE; n++) { const c = F.chiusura(n); if (c && c.getTime() > Date.now()) return n; } return null; };
        const iscrittoFs = () => { if (!T('futsal_iscritti').some((x) => x.user_id === userId)) throw new Error('Prima iscriviti al FantaFutsal'); };
        const codiceFs = () => 'F' + Math.random().toString(16).slice(2, 7).toUpperCase();
        if (name === 'futsal_crea_lega') {
          iscrittoFs();
          const l = { id: uid(), nome: args.p_nome, tipo: args.p_tipo || 'somma', codice: codiceFs(), creata_da: userId, avvio_giornata: null, membri_avvio: null, pubblica: false, max_membri: 50, premi: [], dalla_giornata: await prossimaFs(), created_at: now() };
          T('futsal_leghe').push(l); T('futsal_membri').push({ lega_id: l.id, user_id: userId, entrato_at: now() }); persisti();
          return { data: l, error: null };
        }
        if (name === 'futsal_entra_lega') {
          iscrittoFs();
          const l = T('futsal_leghe').find((x) => x.codice === String(args.p_codice).trim().toUpperCase());
          if (!l) throw new Error('Codice non trovato');
          if (T('futsal_membri').some((m) => m.lega_id === l.id && m.user_id === userId)) return { data: l.id, error: null };
          if (l.avvio_giornata) throw new Error('La lega è già partita: il calendario degli scontri è fissato');
          if (T('futsal_membri').filter((m) => m.lega_id === l.id).length >= (l.max_membri || 50)) throw new Error('Lega al completo');
          T('futsal_membri').push({ lega_id: l.id, user_id: userId, entrato_at: now() });
          persisti(); return { data: l.id, error: null };
        }
        if (name === 'futsal_esci_lega') {
          tables.futsal_membri = T('futsal_membri').filter((m) => !(m.lega_id === args.p_lega && m.user_id === userId));
          if (!T('futsal_membri').some((m) => m.lega_id === args.p_lega)) tables.futsal_leghe = T('futsal_leghe').filter((l) => l.id !== args.p_lega);
          persisti(); return { data: null, error: null };
        }
        if (name === 'futsal_avvia_lega') {
          const l = T('futsal_leghe').find((x) => x.id === args.p_lega);
          if (!l || l.creata_da !== userId) throw new Error('Solo chi ha creato la lega la può avviare');
          if (!l.avvio_giornata) {
            if (T('futsal_membri').filter((m) => m.lega_id === l.id).length < 2) throw new Error('Servono almeno due squadre');
            const g = await prossimaFs(); if (!g) throw new Error('Non ci sono più giornate da giocare');
            l.avvio_giornata = g;
            l.membri_avvio = T('futsal_membri').filter((m) => m.lega_id === l.id).map((m) => m.user_id);
          }
          persisti(); return { data: l.avvio_giornata, error: null };
        }
        if (name === 'futsal_crea_lega_pubblica') {
          if (!T('profiles').find((x) => x.id === userId)?.is_admin) throw new Error("Le leghe pubbliche le apre chi amministra l'app");
          iscrittoFs();
          if (String(args.p_nome || '').trim().length < 2) throw new Error('Serve un nome per la lega');
          const m = args.p_max ?? 200; if (m < 2 || m > 1000) throw new Error('I partecipanti vanno da 2 a 1000');
          const l = { id: uid(), nome: args.p_nome.trim(), tipo: 'somma', codice: codiceFs(), creata_da: userId, avvio_giornata: null, membri_avvio: null, pubblica: true, max_membri: m, premi: args.p_premi || [], dalla_giornata: await prossimaFs(), created_at: now() };
          T('futsal_leghe').push(l); T('futsal_membri').push({ lega_id: l.id, user_id: userId, entrato_at: now() }); persisti();
          return { data: l, error: null };
        }
        if (name === 'futsal_entra_lega_pubblica') {
          iscrittoFs();
          const l = T('futsal_leghe').find((x) => x.id === args.p_lega);
          if (!l) throw new Error('Lega non trovata');
          if (!l.pubblica) throw new Error('Questa lega non è pubblica: serve il codice');
          if (T('futsal_membri').some((m) => m.lega_id === l.id && m.user_id === userId)) return { data: l.id, error: null };
          const n = T('futsal_membri').filter((m) => m.lega_id === l.id).length;
          if (n >= l.max_membri) throw new Error(`Lega al completo (${n} su ${l.max_membri})`);
          T('futsal_membri').push({ lega_id: l.id, user_id: userId, entrato_at: now() }); persisti();
          return { data: l.id, error: null };
        }
        if (name === 'futsal_leghe_pubbliche') {
          return { data: T('futsal_leghe').filter((l) => l.pubblica).map((l) => ({ id: l.id, nome: l.nome, premi: l.premi || [], membri: T('futsal_membri').filter((m) => m.lega_id === l.id).length, max_membri: l.max_membri, dalla_giornata: l.dalla_giornata, creata: l.created_at, dentro: T('futsal_membri').some((m) => m.lega_id === l.id && m.user_id === userId) })).reverse(), error: null };
        }
        // Duello (093): come il server, le scelte si allungano e una partita chiusa non si riapre
        if (name === 'salva_duello') {
          const g = String(args.p_giorno || ''); const sc = String(args.p_scelte || ''); const f = Number(args.p_fila);
          const k = Number(args.p_tentativo ?? 1);
          if (!userId || !g || !/^[ab]{1,60}$/.test(sc) || !(f >= 0 && f <= sc.length) || !(k >= 1 && k <= 3)) return { data: null, error: null };
          // 094: il tentativo 2 solo dopo il 1 chiuso, il 3 dopo il 2, e solo dal 7/12
          if (k > 1 && (g < '2026-12-07' || !T('duello_partite').some((x) => x.user_id === userId && x.giorno === g && (x.tentativo || 1) === k - 1 && x.chiusa))) return { data: null, error: null };
          const r = T('duello_partite').find((x) => x.user_id === userId && x.giorno === g && (x.tentativo || 1) === k);
          if (!r) T('duello_partite').push({ user_id: userId, giorno: g, tentativo: k, scelte: sc, fila: f, chiusa: !!args.p_chiusa, aggiornato_at: now() });
          else if (!r.chiusa && sc.startsWith(r.scelte) && f >= r.fila) Object.assign(r, { scelte: sc, fila: f, chiusa: !!args.p_chiusa, aggiornato_at: now() });
          persisti(); return { data: null, error: null };
        }
        if (name === 'mio_duello') {
          const righe = T('duello_partite').filter((x) => x.user_id === userId && x.giorno === args.p_giorno).sort((x, y) => (x.tentativo || 1) - (y.tentativo || 1));
          return { data: righe.map((r) => ({ scelte: r.scelte, fila: r.fila, chiusa: r.chiusa, tentativo: r.tentativo || 1 })), error: null };
        }
        if (name === 'duello_classifica') {
          const mese = String(args.p_mese || now()).slice(0, 7); const somme = new Map();
          // 094: di ogni giorno il tentativo migliore
          const migliori = new Map();
          for (const r of T('duello_partite').filter((x) => x.giorno.startsWith(mese))) {
            const k = `${r.user_id}|${r.giorno}`; if (!migliori.has(k) || migliori.get(k).fila < r.fila) migliori.set(k, r);
          }
          for (const r of migliori.values()) {
            if (args.p_lega && !T('league_members').some((m) => m.league_id === args.p_lega && m.user_id === r.user_id)) continue;
            const s0 = somme.get(r.user_id) || { totale: 0, migliore: 0, giorni: 0 };
            somme.set(r.user_id, { totale: s0.totale + r.fila, migliore: Math.max(s0.migliore, r.fila), giorni: s0.giorni + 1 });
          }
          const righe = [...somme].filter(([, v]) => v.totale > 0).sort((x, y) => y[1].totale - x[1].totale || y[1].migliore - x[1].migliore)
            .map(([u, v], i) => ({ pos: i + 1, nome: T('profiles').find((p) => p.id === u)?.display_name || 'Giocatore', ...v, mio: u === userId }));
          return { data: righe, error: null };
        }
        throw new Error('rpc sconosciuta ' + name);
      } catch (e) { return { data: null, error: { message: e.message } }; }
    },
    channel() { const c = { on() { return c; }, subscribe() { return c; } }; return c; },
    removeChannel() {},
    // la funzione Edge «palleggi» (087): rifà la partita col motore dell'app
    functions: {
      async invoke(nome, { body } = {}) {
        if (nome !== 'palleggi') return { data: null, error: { message: `funzione sconosciuta ${nome}` } };
        const P = await import('/src/palleggi.js');
        const r = T('natale_palleggi').find((x) => x.id === body.id && x.user_id === userId);
        if (!r) return { data: { errore: 'Partita sconosciuta' }, error: null };
        if (r.stato !== 'in corso') return { data: { errore: 'Partita già chiusa: ne hai cominciata un\'altra?' }, error: null };
        const v = P.rifai(r.seme, body.tocchi);
        const passati = Date.now() - Date.parse(r.via_at);
        Object.assign(r, { fine_at: now(), tocchi: body.tocchi, durata_ms: v.durata });
        if (!v.ok) Object.assign(r, { stato: 'scartata', motivo: v.motivo });
        else if (passati + 1000 < v.durata) Object.assign(r, { stato: 'scartata', motivo: 'più veloce dell\'orologio' });
        else Object.assign(r, { stato: 'valida', palleggi: v.punti, motivo: null });   // i punti, come il server
        persisti();
        return { data: { stato: r.stato, palleggi: r.stato === 'valida' ? r.palleggi : null, motivo: r.motivo }, error: null };
      },
    },
  };
}
