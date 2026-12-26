/**
 * Adattatore Supabase. Caricato solo se configurato: la modalità locale non tocca la rete.
 * Ogni funzione ritorna dati già nel formato usato da state.js.
 */
import { SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_JS, SUPABASE_TIMEOUT_MS, FUNZIONE_AVVISI } from './config.js';
import { origine } from './origine.js';

let sb = null; let cfg = null; let providers = {}; let external = false; let settings = null;
export function config() {
  if (cfg) return cfg;
  try { const raw = localStorage.getItem('fcs:supabase'); if (raw) { const c = JSON.parse(raw); if (c.url && c.key) return (cfg = c); } } catch { /* ignora */ }
  if (SUPABASE_URL && SUPABASE_ANON_KEY) return (cfg = { url: SUPABASE_URL, key: SUPABASE_ANON_KEY });
  return null;
}
export function setConfig(url, key) { if (!url || !key) localStorage.removeItem('fcs:supabase'); else localStorage.setItem('fcs:supabase', JSON.stringify({ url, key })); cfg = null; }
export const isConfigured = () => !!config();

const withTimeout = (promise, ms, what) => Promise.race([
  promise,
  new Promise((_, rej) => setTimeout(() => rej(new Error(`${what}: nessuna risposta entro ${Math.round(ms / 1000)}s`)), ms)),
]);

/**
 * SESSIONE SCADUTA MENTRE IL TELEFONO DORMIVA. Console, 13-14/10: «Token non
 * accettato» su iPhone, all'apertura. L'app resta sospesa per ore, il token
 * scade, e al risveglio le prime richieste partono col token vecchio prima
 * che il rinnovo automatico faccia in tempo: il database risponde 401 «JWT
 * expired» e l'app restava senza dati. Qui, se una richiesta ai dati torna
 * con il token scaduto, si rinnova la sessione e la si rifa' una volta.
 */
export function rinnovaSeScaduto(fetchFn, rinnova) {
  return async (input, init = {}) => {
    const r = await fetchFn(input, init);
    const url = typeof input === 'string' ? input : input?.url || '';
    if (r.status !== 401 || !url.includes('/rest/v1/')) return r;
    let corpo = '';
    try { corpo = await r.clone().text(); } catch { /* corpo illeggibile: si lascia com'e' */ }
    if (!/jwt expired|PGRST301|PGRST303/i.test(corpo)) return r;
    const token = await rinnova().catch(() => null);
    if (!token) return r;
    const headers = new Headers(init.headers || (typeof input === 'string' ? undefined : input.headers));
    headers.set('Authorization', `Bearer ${token}`);
    return fetchFn(input, { ...init, headers });
  };
}

const ATTESA_SOCIAL = 8000;

/**
 * accessToken: se presente, l'identità arriva da un fornitore esterno (Clerk) e
 * l'autenticazione di Supabase non viene usata. Altrimenti si usa Supabase Auth.
 */
export async function init({ accessToken } = {}) {
  const c = config(); if (!c) return null;
  const mod = await withTimeout(import(globalThis.__SUPABASE_JS__ || SUPABASE_JS), SUPABASE_TIMEOUT_MS, 'Libreria Supabase non raggiungibile');
  external = !!accessToken;
  sb = external
    ? mod.createClient(c.url, c.key, { accessToken })
    : mod.createClient(c.url, c.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      global: { fetch: rinnovaSeScaduto((...a) => fetch(...a), async () => (await sb.auth.refreshSession()).data?.session?.access_token || null) } });
  if (external) { providers = {}; return null; }
  const { data } = await withTimeout(sb.auth.getSession(), SUPABASE_TIMEOUT_MS, 'Supabase non raggiungibile');
  // Gli accessi social servono solo alla schermata d'ingresso: chi e' gia'
  // dentro non li aspetta, e se la risposta tarda si entra comunque.
  // (26/12: senza limite di tempo l'app restava ferma all'avvio)
  const social = loadProviders(c).then((p) => { providers = p; });
  if (!data.session?.user) await withTimeout(social, ATTESA_SOCIAL, 'Accessi social').catch(() => {});
  return data.session?.user || null;
}

/** Quali accessi social sono davvero attivi sul progetto: i pulsanti spenti non si mostrano. */
async function loadProviders(c) {
  try {
    const r = await fetch(`${c.url}/auth/v1/settings`, { headers: { apikey: c.key } });
    if (!r.ok) return {};
    settings = await r.json();
    return settings.external || {};
  } catch { return {}; }
}
export const authSettings = () => settings;

/**
 * Legge la configurazione vera del progetto e dice cosa manca ancora.
 * Serve perché gli interruttori stanno nel pannello Supabase, non nel codice:
 * senza questo l'unico modo di sapere come sono messi è provare a registrarsi.
 */
export async function checkSetup() {
  const c = config(); if (!c) return [{ id: 'server', livello: 'errore', voce: 'Server', esito: 'Nessun progetto collegato.' }];
  const out = [];
  let s = settings;
  try {
    const r = await withTimeout(fetch(`${c.url}/auth/v1/settings`, { headers: { apikey: c.key } }), SUPABASE_TIMEOUT_MS, 'timeout');
    if (r.ok) { s = await r.json(); settings = s; }
  } catch { /* sotto lo segnaliamo come irraggiungibile */ }
  if (!s) return [{ id: 'raggiungibile', livello: 'errore', voce: 'Raggiungibilità', esito: 'Il progetto non risponde.' }];

  out.push({ id: 'email', livello: s.external?.email ? 'ok' : 'errore', voce: 'Accesso con e-mail',
    esito: s.external?.email ? 'Attivo.' : 'Spento: nessuno può registrarsi.',
    dove: 'Authentication → Sign In / Providers → Email' });
  out.push({ id: 'signup', livello: s.disable_signup ? 'errore' : 'ok', voce: 'Nuove registrazioni',
    esito: s.disable_signup ? 'Bloccate: nessun account nuovo.' : 'Aperte.',
    dove: 'Authentication → Sign In / Providers → Allow new users to sign up' });
  out.push({ id: 'conferma', livello: s.mailer_autoconfirm ? 'ok' : 'attenzione', voce: 'Conferma e-mail',
    esito: s.mailer_autoconfirm
      ? 'Spenta: chi si registra entra subito.'
      : 'Accesa: dopo la registrazione bisogna aprire il link ricevuto per e-mail.',
    dove: 'Authentication → Sign In / Providers → Email → Confirm email' });
  for (const [k, nome] of [['google', 'Google'], ['apple', 'Apple']]) {
    out.push({ id: k, livello: s.external?.[k] ? 'ok' : 'attenzione', voce: `Accesso con ${nome}`,
      esito: s.external?.[k] ? 'Attivo: il pulsante compare da solo.' : 'Non configurato: il pulsante resta nascosto.',
      dove: `Authentication → Sign In / Providers → ${nome}` });
  }
  // Il ritorno dal link e dagli accessi social passa da qui: se l'indirizzo non è in elenco,
  // l'e-mail riporta alla home di Supabase invece che dentro l'app, senza nessun errore visibile.
  out.push({ id: 'redirect', livello: 'info', voce: 'Indirizzi di ritorno',
    esito: `Da avere in elenco: ${location.origin}/**`,
    dove: 'Authentication → URL Configuration → Redirect URLs' });

  try {
    const { error } = await sb.from('leagues').select('id').limit(1);
    out.push({ id: 'db', livello: error ? 'errore' : 'ok', voce: 'Database',
      esito: error ? `Non raggiungibile: ${error.message}` : 'Schema applicato e leggibile.' });
  } catch (e) { out.push({ id: 'db', livello: 'errore', voce: 'Database', esito: String(e?.message || e) }); }
  return out;
}
export const enabledProviders = () => providers;
export const usesExternalIdentity = () => external;
export async function signInOAuth(provider, redirectTo) {
  return authCall(sb.auth.signInWithOAuth({ provider, options: { redirectTo, queryParams: provider === 'google' ? { prompt: 'select_account' } : undefined } }));
}
export const client = () => sb;
export async function currentSessionUser() { const { data } = await sb.auth.getUser(); return data?.user || null; }
/** Traduce gli errori di Supabase in messaggi che dicono cosa fare. */
export function translate(error) {
  const m = (error?.message || String(error || '')).toLowerCase();
  if (m.includes('invalid login credentials')) return 'E-mail o password non corretti.';
  if (m.includes('email not confirmed')) return 'Account non ancora attivo: apri il link nell\'e-mail di conferma. Se non l\'hai più, usa «Rimanda l\'e-mail».';
  if (m.includes('user already registered') || m.includes('already been registered')) return 'Esiste già un account con questa e-mail: accedi con la password.';
  if (m.includes('password should be at least')) return 'La password deve avere almeno 6 caratteri.';
  // le regole del progetto (src/password.js): lettere e numeri
  if (m.includes('password should contain')) return 'La password deve avere almeno una lettera e un numero.';
  if (m.includes('should be different from the old password') || m.includes('same_password')) return 'La nuova password deve essere diversa da quella di prima.';
  // «For security purposes, you can only request this after 55 seconds»: il link e' appena partito
  if (m.includes('for security purposes')) return 'Il link è appena partito: controlla la posta (anche lo spam). Per chiederne un altro aspetta un minuto.';
  if (m.includes('token has expired') || m.includes('invalid token') || m.includes('otp')) return 'Codice scaduto o non valido: chiedine uno nuovo.';
  if (m.includes('email rate limit') || m.includes('over_email_send_rate_limit')) return 'Limite di e-mail raggiunto su questo progetto: il servizio incluso ne manda poche all\'ora. Aspetta un\'ora, oppure fai disattivare la conferma via e-mail.';
  if (m.includes('rate limit') || m.includes('too many')) return 'Troppi tentativi: riprova fra qualche minuto.';
  if (m.includes('redirect') || m.includes('not allowed')) return 'Indirizzo di ritorno non autorizzato: va aggiunto ai Redirect URLs su Supabase.';
  if (m.includes('signups not allowed')) return 'Le registrazioni sono chiuse su questo progetto.';
  if (m.includes('more than one relationship') || m.includes('pgrst201')) return 'Il database ha più di un collegamento fra queste tabelle e la richiesta è ambigua: va indicata la chiave da usare.';
  if (m.includes('failed to fetch') || m.includes('networkerror') || m.includes('load failed') || m.includes('network request failed')) return 'Nessuna connessione al server.';
  // la formazione dopo il lock (004): il database la rifiuta con la regola di sicurezza
  if (m.includes('row-level security') && m.includes('"lineups"')) return 'La consegna per questa giornata è chiusa: la formazione non è stata salvata.';
  if (m.includes('invalid input syntax for type uuid')) return 'Il database non è pronto per Clerk: esegui la migrazione 001-identita-esterna.sql nell\'SQL Editor.';
  if (!external && (m.includes('jwt expired') || m.includes('pgrst301') || m.includes('pgrst303'))) return 'La sessione è scaduta: chiudi e riapri l\'app. Se succede ancora, esci e rientra dal Profilo.';
  if (m.includes('jwt') || m.includes('jwks') || m.includes('invalid claim')) return 'Token non accettato da Supabase: controlla l\'integrazione Clerk in Authentication → Third-Party Auth e che il claim "role" valga "authenticated".';
  return error?.message || 'Errore imprevisto.';
}
const must = ({ data, error }) => { if (error) throw new Error(translate(error)); return data; };

// ---------------------------------------------------------------- auth
const authCall = async (promise) => { const { data, error } = await promise; if (error) throw new Error(translate(error)); return data; };

/**
 * Accedi con Apple dall'app (src/apple.js): il gettone firmato da Apple.
 * Se l'e-mail che Apple manda e' gia' di un account Fantatitano confermato,
 * Supabase aggiunge Apple a QUELL'account (stesso id, stesse leghe): nessun
 * doppione. Fa eccezione chi sceglie «Nascondi la mia e-mail»: per Supabase
 * e' un indirizzo nuovo, quindi un account nuovo.
 * Il nome Apple lo manda solo al primo accesso: lo si tiene per il profilo.
 */
let nomeInArrivo = '';
export async function signInAppleToken({ token, nonce, nome }) {
  nomeInArrivo = nome || '';
  const data = await authCall(sb.auth.signInWithIdToken({ provider: 'apple', token, nonce }));
  if (nome && !data.user?.user_metadata?.full_name) sb.auth.updateUser({ data: { full_name: nome } }).catch(() => {});
  return data;
}
/**
 * Una notifica vera ai propri dispositivi (Alex, 15/11): passa dal server e da
 * Apple o dal browser, come i promemoria. -> { dispositivi, spedite, esiti }
 */
export async function notificaDiProva() {
  const { data, error } = await sb.functions.invoke(FUNZIONE_AVVISI, { headers: { 'x-prova': '1' }, body: { tipo: 'prova' } });
  if (error) {
    const dettaglio = await error.context?.json?.().catch(() => null);
    throw new Error(dettaglio?.errore || translate(error));
  }
  return data;
}
/**
 * Chiude l'accesso Apple prima di cancellare l'account (supabase/functions/
 * apple-revoca). Non lancia mai: la cancellazione deve andare avanti comunque.
 */
export async function revocaApple(codice) {
  try {
    const { data } = await sb.functions.invoke('apple-revoca', { body: { codice } });
    return data || { revocato: false };
  } catch (e) { return { revocato: false, motivo: e?.message }; }
}
export const conApple = (u) => !!(u?.app_metadata?.providers || []).includes('apple') || !!(u?.identities || []).some((i) => i.provider === 'apple');
export async function signInPassword(email, password) { return authCall(sb.auth.signInWithPassword({ email, password })); }
export async function signUpPassword(email, password, displayName, redirectTo) {
  const data = await authCall(sb.auth.signUp({ email, password, options: { data: { display_name: displayName, iscritto_da: origine() }, emailRedirectTo: redirectTo } }));
  // Con la conferma e-mail attiva la sessione non c'è: serve aprire il link ricevuto.
  // MA se l'e-mail ha GIA' un account Supabase non lo dice (per non rivelare
  // chi e' iscritto): risponde come a un'iscrizione riuscita, con l'utente
  // senza «identities», e NON manda nessuna mail. Prima l'app diceva «manca
  // solo la conferma» e lasciava la persona ad aspettare una mail che non
  // sarebbe mai arrivata (Alex, 12/10: Matteo, iscritto e confermato dal 10/10,
  // che si registrava di nuovo).
  const giaIscritto = !data.session && Array.isArray(data.user?.identities) && data.user.identities.length === 0;
  return { user: data.user, needsConfirmation: !data.session && !giaIscritto, giaIscritto };
}
export async function signInLink(email, redirectTo) { return authCall(sb.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo, shouldCreateUser: true, data: { iscritto_da: origine() } } })); }
export async function verifyOtp(email, token) { return authCall(sb.auth.verifyOtp({ email, token: token.trim(), type: 'email' })); }
export async function resendConfirmation(email, redirectTo) { return authCall(sb.auth.resend({ type: 'signup', email, options: { emailRedirectTo: redirectTo } })); }
export async function resetPassword(email, redirectTo) { return authCall(sb.auth.resetPasswordForEmail(email, { redirectTo })); }
export async function updatePassword(password) { return authCall(sb.auth.updateUser({ password })); }
export async function signOut() { await sb.auth.signOut(); }
export function onAuth(fn) { sb.auth.onAuthStateChange((_e, session) => fn(session?.user || null)); }
/**
 * Il proprio profilo intero. Dalla 026 gli altri leggono solo nome e amici
 * portati, e le colonne riservate (ruoli, sospensione, chi ti ha invitato)
 * arrivano solo da mio_profilo(), che restituisce la riga di chi chiama.
 * Su un database senza la 026 la funzione non c'e': si legge come prima.
 *
 * Solo in quel caso. Console, 17/10: «permission denied for table profiles».
 * Al primo accesso il profilo non c'e' ancora e mio_profilo non trova
 * niente; con la sessione persa la richiesta parte da anonimo e mio_profilo
 * la rifiuta. In tutti e due i casi si ripiegava su select('*'), che dalla
 * 026 il database nega: chi si iscriveva restava fuori. Ora «non trovato»
 * vuol dire null (il profilo lo crea ensureProfile) e il rifiuto vuol dire
 * sessione persa, cioe' rete.
 */
const SESSIONE_PERSA = 'Nessuna connessione al server: la sessione non si è rinnovata. Riprova.';
export async function profile(userId) {
  const { data, error } = await sb.rpc('mio_profilo');
  if (!error) return data && data.id === userId ? data : null;
  if (error.code === 'PGRST202') return must(await sb.from('profiles').select('*').eq('id', userId).maybeSingle());
  if (error.code === '42501' && !external) throw new Error(SESSIONE_PERSA);
  throw new Error(translate(error));
}
// Senza .select() dopo la scrittura: restituirebbe tutte le colonne, che
// dalla 026 non si leggono. Il profilo aggiornato si rilegge da profile().
export async function updateProfile(userId, patch) { must(await sb.from('profiles').update(patch).eq('id', userId)); return profile(userId); }
/**
 * Riallinea la copia del nome nelle proprie iscrizioni (owner_name).
 *
 * L'app mostra il nome vivo del profilo, quindi questo non serve a far
 * vedere il nome nuovo: serve a non lasciare in giro copie vecchie. Le
 * legge chi guarda una contestazione, e le leggerebbe un client non
 * aggiornato.
 *
 * Nomi diversi da lega a lega non esistono piu' — ce n'e' uno, quello
 * dell'account — quindi si riallineano tutte, senza eccezioni.
 */
export async function rinominaNelleLeghe(userId, nuovo) {
  const righe = must(await sb.from('league_members').select('id').eq('user_id', userId));
  for (const r of righe) must(await sb.from('league_members').update({ owner_name: nuovo }).eq('id', r.id));
  return righe.length;
}
/**
 * Il profilo lo crea il client al primo accesso (001).
 *
 * Un profilo «che non c'e'» puo' essere solo INVISIBILE. Console, 12/10: «new
 * row violates row-level security policy for table "profiles"» da un iPhone
 * sulla schermata offline. Con la rete che va e viene il token scade e non si
 * rinnova, le richieste partono come anonimo: il profilo non si vede, l'app
 * provava a crearlo e la RLS — giustamente — rifiutava. Chi era gia' iscritto
 * restava fuori con un errore che non diceva niente.
 * Quindi: prima di crearlo si guarda che la sessione ci sia ancora, e un
 * rifiuto della RLS qui vuol dire sessione persa, cioe' rete. Se il profilo
 * c'e' gia', non si tocca (ignoreDuplicates: niente nome sovrascritto).
 */
/**
 * Lo stesso, a meta' avvio. Console, 18/10 (4.2.204, schermata offline):
 * «permission denied for table profiles». Il profilo era arrivato, poi la
 * sessione e' caduta e i nomi della lega (league_members con i profili)
 * sono partiti da anonimo, che i profili non li legge. Un rifiuto cosi',
 * senza piu' una sessione valida, e' la rete: si dice quello.
 */
export async function seSessionePersa(e) {
  if (external || !/permission denied|row-level security/i.test(e?.message || '')) return e;
  const { data } = await sb.auth.getSession().catch(() => ({ data: null }));
  const s = data?.session;
  return s && !(s.expires_at && s.expires_at * 1000 < Date.now()) ? e : new Error(SESSIONE_PERSA);
}
export async function ensureProfile(user) {
  const p = await profile(user.id);
  if (p) return p;
  if (!external) {
    const { data } = await sb.auth.getSession();
    if (!data?.session) throw new Error(SESSIONE_PERSA);
  }
  const m = user.user_metadata || {};
  const name = m.display_name || m.full_name || m.name || nomeInArrivo
    || [m.given_name, m.family_name].filter(Boolean).join(' ')
    || (user.email || '').split('@')[0];
  const { error } = await sb.from('profiles').upsert({ id: user.id, display_name: name }, { onConflict: 'id', ignoreDuplicates: true });
  if (error) throw new Error(error.code === '42501' ? SESSIONE_PERSA : translate(error));
  return profile(user.id);
}

// ---------------------------------------------------------------- reclutatori (023)
export async function registraInvito(da) { return must(await sb.rpc('registra_invito', { p_da: da })); }
/** Quanti amici ha portato ognuno: { userId: n } */
export async function reclutatiDi(userIds) {
  if (!userIds.length) return {};
  const righe = must(await sb.from('profiles').select('id, reclutati').in('id', userIds));
  return Object.fromEntries(righe.map((r) => [r.id, r.reclutati || 0]));
}

// ---------------------------------------------------------------- leghe
export async function myLeagues(userId) {
  const rows = must(await sb.from('league_members').select('role, league:leagues!league_members_league_id_fkey(id, name, short_name, invite_code, started, rules, created_at, created_by, pubblica)').eq('user_id', userId));
  return rows.filter((r) => r.league).map((r) => ({ ...r.league, myRole: r.role }));
}
export async function createLeague(name, shortName, teamName, color, initials) { return must(await sb.rpc('create_league', { p_name: name, p_short: shortName, p_team: teamName, p_color: color, p_initials: initials })); }
export async function joinLeague(code, teamName, color, initials) { return must(await sb.rpc('join_league', { p_code: code, p_team: teamName, p_color: color, p_initials: initials })); }
// --- lega pubblica (013)
export async function creaLegaPubblica(name, shortName, teamName, color, initials, budget, max, premi) {
  return must(await sb.rpc('crea_lega_pubblica', {
    p_name: name, p_short: shortName, p_team: teamName, p_color: color, p_initials: initials,
    p_budget: budget, p_max: max, p_premi: premi,
  }));
}
export async function entraLegaPubblica(id, teamName, color, initials) {
  return must(await sb.rpc('entra_lega_pubblica', { p_league: id, p_team: teamName, p_color: color, p_initials: initials }));
}
// leghe_aperte (114) dice anche da che giornata parte e da quando ci si
// iscrive; dove non c'e' ancora (Malta, Gibilterra) basta l'elenco di prima.
export async function leghePubbliche() {
  const { data, error } = await sb.rpc('leghe_aperte');
  if (!error) return data || [];
  return must(await sb.rpc('leghe_pubbliche')) || [];
}
export async function impostaPremi(id, premi) { return must(await sb.rpc('imposta_premi', { p_league: id, p_premi: premi })); }

// --- console amministrativa (014)
export async function adminRiepilogo() { return must(await sb.rpc('admin_riepilogo')) || {}; }
// admin_persone e non admin_utenti: la 015 ha aggiunto la colonna "sospeso"
// all'elenco, e un tipo di ritorno non si cambia con create or replace —
// spiegato per esteso nella migrazione.
export async function adminPersone(cerca, limite = 50) {
  const lista = must(await sb.rpc('admin_persone', { p_cerca: cerca || null, p_limite: limite })) || [];
  // squadra e leghe del futsal di ognuno (078): senza la SQL la lista resta com'era
  if (lista.length) {
    const { data, error } = await sb.rpc('admin_persone_giochi', { p_ids: lista.map((u) => u.id) });
    if (!error && Array.isArray(data)) { const g = new Map(data.map((x) => [x.id, x])); for (const u of lista) { const x = g.get(u.id); if (x) { u.futsal_squadra = x.futsal_squadra; u.futsal_leghe = x.futsal_leghe; } } }
  }
  return lista;
}
// Quante persone giocano a calcio, a futsal, a tutti e due (078).
export async function adminGiochiConteggi() { return (must(await sb.rpc('admin_giochi_conteggi')) || [])[0] || null; }
// Chi si e' iscritto e non ha confermato l'e-mail, e la conferma a mano (030).
export async function adminDaConfermare() { return must(await sb.rpc('admin_da_confermare')) || []; }
export async function adminConfermaEmail(id) { return must(await sb.rpc('admin_conferma_email', { p_user: id })); }
export async function adminSospendi(userId, on) { return must(await sb.rpc('admin_sospendi', { p_user: userId, p_on: on })); }
export async function adminSquadre(cerca, limite = 50) { return must(await sb.rpc('admin_squadre', { p_cerca: cerca || null, p_limite: limite })) || []; }
export async function adminRinomina(memberId, squadra, fantallenatore) { return must(await sb.rpc('admin_rinomina', { p_member: memberId, p_squadra: squadra, p_fantallenatore: fantallenatore || null })); }
/**
 * Le formazioni di una giornata squadra per squadra, e la conferma a nome di
 * una squadra (046). Senza la 046 le funzioni non ci sono: lo si dice.
 */
const senza046 = (error) => new Error(/admin_formazioni|admin_conferma_formazione|schema cache|could not find/i.test(error.message) ? 'Prima va eseguita la 046 nell\'SQL Editor' : error.message);
export async function adminFormazioni(n) {
  const { data, error } = await sb.rpc('admin_formazioni', { p_matchday: n });
  if (error) throw senza046(error);
  return data || { giornata: n, squadre: [] };
}
export async function adminConfermaFormazione(leagueId, memberId, n, da) {
  const { data, error } = await sb.rpc('admin_conferma_formazione', { p_league: leagueId, p_member: memberId, p_matchday: n, p_da: da });
  if (error) throw senza046(error);
  return data;
}
/** La formazione mentre la si prepara (046): la vede solo chi amministra. Senza la 046 non fa niente. */
export async function salvaBozza(leagueId, memberId, matchday, lineup) {
  const { error } = await sb.from('formazioni_bozze').upsert({ league_id: leagueId, member_id: memberId, matchday, lineup, updated_at: new Date().toISOString() });
  return !error;
}
export async function adminLeghe(limite = 50) { return must(await sb.rpc('admin_leghe', { p_limite: limite })) || []; }
// 079: le leghe del FantaFutsal, private e pubbliche, con chi le ha create
export async function adminFutsalLeghe(limite = 200) { return must(await sb.rpc('admin_futsal_leghe', { p_limite: limite })) || []; }
// futsal-17: i premi delle classifiche del futsal (generale, Serie, Coppa); li scrive chi amministra
export async function futsalPremi() { return must(await sb.from('futsal_premi').select('classifica,posto,premio,offerto_da').order('classifica').order('posto')) || []; }
export async function salvaPremioFutsal({ classifica, posto, premio, offerto_da }) {
  must(await sb.from('futsal_premi').upsert({ classifica, posto, premio, offerto_da: offerto_da || null, aggiornato_at: new Date().toISOString() }, { onConflict: 'classifica,posto' }));
}
export async function togliPremioFutsal(classifica, posto) { must(await sb.from('futsal_premi').delete().eq('classifica', classifica).eq('posto', posto)); }
/** Chi e' il proprietario dell'app (033). Senza la 033 la funzione non c'e': nessuno. */
/** Tre Torri (il gioco sotto /gioco/): chi ha fatto l'accesso lo può aprire? Il proprietario, o un tester della beta
 *  con la beta aperta: lo dice tretorri_ammesso() del database (repository fantatitano-gioco, supabase/006). */
export async function treTorriAmmesso() { const { data, error } = await sb.rpc('tretorri_ammesso'); return !error && data === true; }
export async function proprietarioApp() { const { data, error } = await sb.rpc('proprietario_app'); return error ? null : data || null; }
export async function adminImpostaRuolo(userId, ruolo, on) { return must(await sb.rpc('admin_imposta_ruolo', { p_user: userId, p_ruolo: ruolo, p_on: on })); }

export async function updateLeague(id, patch) { return must(await sb.from('leagues').update(patch).eq('id', id).select().single()); }
// la bacheca della lega (064): gli ultimi 50 messaggi, scriverne uno, cancellarlo
// I pronostici della giornata (071): i propri, una riga per partita; la
// classifica e le percentuali arrivano solo per le giornate chiuse.
export async function mieiPronostici(userId) { return must(await sb.from('pronostici').select('matchday, casa, ospite, segno, gol_casa, gol_ospite').eq('user_id', userId)) || []; }
export async function salvaPronostico(riga) { return must(await sb.from('pronostici').upsert({ ...riga, updated_at: new Date().toISOString() }, { onConflict: 'user_id,matchday,casa,ospite' })); }
export async function togliPronostico(userId, n, casa, ospite) { return must(await sb.from('pronostici').delete().eq('user_id', userId).eq('matchday', n).eq('casa', casa).eq('ospite', ospite)); }
/**
 * La classifica dei pronostici. inCorso (075) e' la giornata chiusa che non ha
 * ancora tutti i risultati: da' i punti ma non conta per la serie. Se il
 * database non ha ancora la 075 la funzione col quarto argomento non c'e':
 * si richiede senza, e la classifica arriva senza serie.
 */
export async function pronosticiClassifica(risultati, lega = null, inCorso = null) {
  const r = await sb.rpc('pronostici_classifica', { p_risultati: risultati, p_lega: lega, p_in_corso: inCorso });
  if (r.error && /could not find|does not exist|schema cache|p_in_corso/i.test(r.error.message || '')) return must(await sb.rpc('pronostici_classifica', { p_risultati: risultati, p_lega: lega })) || [];
  return must(r) || [];
}
export async function pronosticiPercentuali(n) { return must(await sb.rpc('pronostici_percentuali', { p_giornata: n })) || []; }
/**
 * Le 4 sfide di Natale (085). I pacchi si leggono solo propri; si aprono e si
 * sceglie solo con le funzioni del database, che estraggono le carte una
 * volta sola e bloccano la scelta.
 */
export async function nataleSfida(n) { return must(await sb.from('natale_sfide').select('sfida, nome, apre_at, chiude_at').eq('sfida', n).maybeSingle()); }
export async function nataleMiei(n) { return must(await sb.from('natale_pacchi').select('reparto, carte, scelta, scelto_at').eq('sfida', n)) || []; }
export async function nataleApri(n, reparto) { return must(await sb.rpc('natale_apri', { p_sfida: n, p_reparto: reparto })) || []; }
export async function nataleScegli(n, reparto, carta) { return must(await sb.rpc('natale_scegli', { p_sfida: n, p_reparto: reparto, p_carta: carta })); }
export async function nataleClassifica(n) { return must(await sb.rpc('natale_classifica', { p_sfida: n })) || []; }
/** La Coppia di Natale (104): chi gioca con chi. Le regole stanno nel database. */
export async function nataleCoppiaMia(n) { return (must(await sb.rpc('natale_coppia_mia', { p_sfida: n })) || [])[0] || null; }
export async function nataleCoppiaCrea(n) { return must(await sb.rpc('natale_coppia_crea', { p_sfida: n })); }
export async function nataleCoppiaEntra(n, codice) { return must(await sb.rpc('natale_coppia_entra', { p_sfida: n, p_codice: codice })); }
export async function nataleCoppiaLascia(n) { return must(await sb.rpc('natale_coppia_lascia', { p_sfida: n })); }
export async function nataleCoppiaVedi(n, codice) { return (must(await sb.rpc('natale_coppia_vedi', { p_sfida: n, p_codice: codice })) || [])[0] || null; }
export async function nataleClassificaCoppie(n) { return must(await sb.rpc('natale_classifica_coppie', { p_sfida: n })) || []; }
/**
 * Palleggi con Tito (087): il via lo dà il database (seme e ora), i tocchi li
 * controlla la funzione Edge «palleggi», che rifà la partita e salva i palleggi.
 */
export async function palleggiVia() { return (must(await sb.rpc('natale_palleggi_via')) || [])[0] || null; }
export async function palleggiClassifica() { return must(await sb.rpc('natale_palleggi_classifica')) || []; }
export async function palleggiTocchi(id) { return (must(await sb.rpc('natale_palleggi_tocchi', { p_id: id })) || [])[0] || null; }
export async function palleggiFine(id, tocchi) {
  const { data, error } = await sb.functions.invoke('palleggi', { body: { id, tocchi } });
  if (error) {
    let msg = error.message;
    try { msg = (await error.context.json()).errore || msg; } catch { /* nessun corpo */ }
    throw new Error(msg);
  }
  if (data?.errore) throw new Error(data.errore);
  return data;
}
export async function messaggiLega(leagueId) { return must(await sb.from('lega_messaggi').select('id, member_id, testo, created_at').eq('league_id', leagueId).order('created_at', { ascending: false }).limit(50)); }
export async function scriviMessaggio(leagueId, memberId, testo) { return must(await sb.from('lega_messaggi').insert({ league_id: leagueId, member_id: memberId, testo })); }
export async function cancellaMessaggio(id) { return must(await sb.from('lega_messaggi').delete().eq('id', id)); }
export async function deleteLeague(id) { return must(await sb.from('leagues').delete().eq('id', id)); }
export async function abbandonaLega(id) { return must(await sb.rpc('abbandona_lega', { p_league: id })); }
export async function rigeneraCodiceVice(memberId) { return must(await sb.rpc('rigenera_codice_vice', { p_member: memberId })); }
export async function entraComeVice(code) { return must(await sb.rpc('entra_come_vice', { p_code: code })); }
export async function togliVice(memberId) { return must(await sb.rpc('togli_vice', { p_member: memberId })); }

// ---------------------------------------------------------------- scambi
export async function proponiScambio(leagueId, aMember, offre, chiede, crediti, nota) {
  return must(await sb.rpc('proponi_scambio', { p_league: leagueId, p_a_member: aMember, p_offre: offre, p_chiede: chiede, p_crediti: crediti, p_nota: nota || null }));
}
export async function accettaScambio(id) { return must(await sb.rpc('accetta_scambio', { p_id: id })); }
export async function rifiutaScambio(id) { return must(await sb.rpc('rifiuta_scambio', { p_id: id })); }
export async function annullaScambio(id) { return must(await sb.rpc('annulla_scambio', { p_id: id })); }
// ------------------------------------------------------- mercato svincolati
export async function offri(leagueId, playerId, crediti) {
  return must(await sb.rpc('offri', { p_league: leagueId, p_player: playerId, p_crediti: crediti }));
}
export async function ritiraOfferta(id) { return must(await sb.rpc('ritira_offerta', { p_id: id })); }
export async function risolviOfferte(leagueId) { return must(await sb.rpc('risolvi_offerte', { p_league: leagueId })); }
export async function loadOfferte(leagueId) {
  const righe = must(await sb.from('offerte').select('*').eq('league_id', leagueId).order('creata_at', { ascending: false }));
  return (righe || []).map((o) => ({
    id: o.id, member: o.member_id, playerId: o.player_id, crediti: o.crediti,
    stato: o.stato, creataAt: o.creata_at, scadeAt: o.scade_at, chiusaAt: o.chiusa_at,
  }));
}

export async function loadScambi(leagueId) {
  const righe = must(await sb.from('trades').select('*').eq('league_id', leagueId).order('creato_at', { ascending: false }));
  return (righe || []).map((t) => ({
    id: t.id, da: t.da_member, a: t.a_member, offre: t.offre || [], chiede: t.chiede || [],
    crediti: t.crediti, stato: t.stato, nota: t.nota, creatoAt: t.creato_at, decisoAt: t.deciso_at,
  }));
}

// Il nome di chi allena: quello del suo profilo, non la copia in
// owner_name. La copia si scrive quando uno entra nella lega e poi resta
// ferma: chi cambiava il nome dell'account continuava a vedersi chiamare col
// vecchio in tutta l'app — nel menu, sullo scontro, in classifica. I profili
// si possono leggere tutti (policy profiles_read), quindi il nome vivo c'e'
// per ognuno; la copia resta come ripiego per i profili cancellati.
const toManager = (m) => ({ id: m.id, userId: m.user_id, teamName: m.team_name, owner: m.profile?.display_name || m.owner_name || '—', color: m.color, initials: m.initials || m.team_name.slice(0, 2).toUpperCase(), credits: m.credits, role: m.role, entrato: m.created_at, crestUrl: m.crest_url || null, kit: m.kit || {}, viceUserId: m.vice_user_id || null, viceCode: m.vice_code || null, viceName: m.vice?.display_name || null });

export async function loadLeague(id) {
  // Insieme, non in fila: un `await` dentro l'elenco di Promise.all aspetta
  // ogni richiesta prima di far partire la successiva (vedi insieme()).
  const [league, members, rosters, lineups, contest] = await Promise.all([
    insieme(sb.from('leagues').select('*').eq('id', id).maybeSingle()),
    insieme(sb.from('league_members').select('*, profile:profiles!league_members_user_id_fkey(display_name), vice:profiles!league_members_vice_user_id_fkey(display_name)').eq('league_id', id).order('created_at')),
    tutte(() => sb.from('rosters').select('member_id, player_id, price_paid').eq('league_id', id).is('released_at', null).order('member_id').order('player_id')),
    tutte(() => sb.from('lineups').select('member_id, matchday, lineup, submitted_at').eq('league_id', id).order('matchday').order('member_id')),
    insieme(sb.from('contestazioni').select('*').eq('league_id', id).order('created_at', { ascending: false })),
  ]);
  // La lega puo' sparire tra l'elenco e questa lettura (eliminata da un
  // admin, 090, o due caricamenti che si accavallano al login): con .single()
  // era «Cannot coerce the result to a single JSON object» (errori_app 5/12).
  // Ora si segnala e chi chiama passa a un'altra lega.
  if (!league) throw Object.assign(new Error('Questa lega non c\'è più'), { code: 'LEGA_SPARITA' });
  const managers = members.map(toManager);
  // 061: il codice del vice sta in codici_vice e la policy fa leggere solo i propri.
  // Senza la tabella (database non ancora aggiornato) resta quello di league_members.
  const codici = await sb.from('codici_vice').select('member_id, codice');
  if (!codici.error) for (const r of codici.data || []) { const m = managers.find((x) => x.id === r.member_id); if (m) m.viceCode = r.codice; }
  const rosterMap = Object.fromEntries(managers.map((m) => [m.id, []]));
  for (const r of rosters) (rosterMap[r.member_id] ||= []).push({ playerId: r.player_id, pricePaid: r.price_paid });
  const lineupMap = {}; for (const l of lineups) lineupMap[`${l.matchday}:${l.member_id}`] = { ...l.lineup, submittedAt: l.submitted_at };
  const contestazioni = contest.map((c) => ({ id: c.id, at: c.created_at, by: c.member_id, matchId: c.match_id, playerId: c.player_id, minute: c.minute, text: c.text, status: c.status, note: c.note, resolvedAt: c.resolved_at }));
  return { league: { id: league.id, name: league.name, shortName: league.short_name || league.name, inviteCode: league.invite_code, started: league.started, createdBy: league.created_by, createdAt: league.created_at, dallaGiornata: league.dalla_giornata || null, rulesOverride: league.rules || {}, pubblica: !!league.pubblica, classifica: league.classifica || 'scontri', premi: league.premi || [], maxMembri: league.max_membri || 12, chatLink: 'chat_link' in league ? league.chat_link || '' : null }, managers, rosters: rosterMap, lineups: lineupMap, contestazioni };
}
export async function upsertLineup(leagueId, memberId, matchday, lineup) {
  // submittedAt e source non vanno nel JSON della formazione: il primo lo
  // riscrive il server qui sotto, il secondo e' roba del client.
  const { submittedAt: _sa, source: _src, ...body } = lineup;
  return must(await sb.from('lineups').upsert({ league_id: leagueId, member_id: memberId, matchday, lineup: body, submitted_at: new Date().toISOString() }));
}
/*
 * Lo stemma nel bucket «stemmi» (098, 08/12). Il nome e' l'impronta della
 * foto: cambia solo se cambia la foto, cosi' il file resta in cache un anno.
 * Ognuno scrive solo nella sua cartella. Se il bucket non c'e' o il caricamento
 * non riesce, null: lo stemma resta una data URL come prima.
 */
export async function caricaStemma(dataUrl, userId) {
  try {
    const m = /^data:(image\/(jpeg|png|webp));base64,(.+)$/.exec(String(dataUrl || ''));
    if (!m || !userId || !sb.storage) return null;
    const bytes = Uint8Array.from(atob(m[3]), (c) => c.charCodeAt(0));
    const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].slice(0, 16)
      .map((b) => b.toString(16).padStart(2, '0')).join('');
    const nome = `${userId}/${hash}.${m[2] === 'jpeg' ? 'jpg' : m[2]}`;
    const { error } = await sb.storage.from('stemmi').upload(nome, new Blob([bytes], { type: m[1] }), { contentType: m[1], cacheControl: '31536000', upsert: false });
    if (error && !/exists|duplicate|409/i.test(`${error.message} ${error.statusCode || ''}`)) return null;
    return `stemmi/${nome}`;
  } catch { return null; }
}
export async function updateMember(id, patch) { return must(await sb.from('league_members').update(patch).eq('id', id).select().single()); }
export async function removeMember(id) { return must(await sb.from('league_members').delete().eq('id', id)); }
export async function replaceRosters(leagueId, rows) {
  must(await sb.from('rosters').delete().eq('league_id', leagueId));
  if (rows.length) must(await sb.from('rosters').insert(rows.map((r) => ({ league_id: leagueId, member_id: r.memberId, player_id: r.playerId, price_paid: r.pricePaid }))));
  await updateLeague(leagueId, { started: true });
}
export async function addRosterPlayer(leagueId, memberId, playerId, price) { return must(await sb.from('rosters').insert({ league_id: leagueId, member_id: memberId, player_id: playerId, price_paid: price })); }
/** Iscrizione push di QUESTO dispositivo. La policy lascia scrivere solo le proprie. */
export async function salvaPush(userId, sub) {
  return must(await sb.from('push_subscriptions').upsert({
    endpoint: sub.endpoint, user_id: userId, p256dh: sub.keys.p256dh, auth: sub.keys.auth, failed_at: null,
  }, { onConflict: 'endpoint' }));
}
export async function togliPush(endpoint) { return must(await sb.from('push_subscriptions').delete().eq('endpoint', endpoint)); }

export async function removeRosterPlayer(leagueId, playerId) { return must(await sb.from('rosters').delete().eq('league_id', leagueId).eq('player_id', playerId)); }
export async function insertContestazione(leagueId, memberId, c) { return must(await sb.from('contestazioni').insert({ league_id: leagueId, member_id: memberId, match_id: c.matchId, player_id: c.playerId, minute: c.minute, text: c.text }).select().single()); }
export async function resolveContestazione(id, status, note) { return must(await sb.from('contestazioni').update({ status, note, resolved_at: new Date().toISOString() }).eq('id', id)); }
export async function allContestazioni() {
  const rows = must(await sb.from('contestazioni').select('*, member:league_members(team_name, owner_name), league:leagues(name)').order('created_at', { ascending: false }));
  return rows.map((c) => ({ id: c.id, at: c.created_at, by: c.member_id, byName: c.member?.owner_name || c.member?.team_name, leagueName: c.league?.name, matchId: c.match_id, playerId: c.player_id, minute: c.minute, text: c.text, status: c.status, note: c.note }));
}

// --------------------------------------------------- negozio (lega aperta)
/**
 * Compra e vendi passano da due funzioni del database (019), non da una
 * scrittura diretta: il PREZZO lo decide il listino che sta li', non questo
 * telefono. Chi compra puo' dire soltanto chi vuole.
 */
export async function compraGiocatore(leagueId, playerId) {
  const { data, error } = await sb.rpc('compra_giocatore', { p_league: leagueId, p_player: playerId });
  if (error) throw new Error(error.message);
  return data;
}
export async function vendiGiocatore(leagueId, playerId) {
  const { data, error } = await sb.rpc('vendi_giocatore', { p_league: leagueId, p_player: playerId });
  if (error) throw new Error(error.message);
  return data;
}
/** Se il mercato di questa lega e' ancora aperto per me. */
export async function mercatoAperto(leagueId) {
  const { data, error } = await sb.rpc('mercato_aperto', { p_league: leagueId });
  if (error) return false;      // la 019 non c'e' ancora: il negozio non esiste, e basta
  return !!data;
}

// ---------------------------------------------------------------- interruttori
/**
 * Gli interruttori dell'app (032): { prudente: true|false }. Senza la 032 la
 * tabella non c'e' e tornano tutti spenti: l'app funziona come prima.
 */
export async function caricaInterruttori() {
  const { data, error } = await sb.from('app_interruttori').select('chiave, acceso');
  if (error) return {};
  return Object.fromEntries((data || []).map((r) => [r.chiave, !!r.acceso]));
}
/**
 * Le finestre del mercato di riparazione (039): [{ nome, inizio, fine }].
 * Senza la 039 la tabella non c'e': nessuna finestra, l'app va come prima.
 */
export async function caricaFinestre() {
  const { data, error } = await sb.from('finestre_mercato').select('nome, inizio, fine');
  if (error) return [];
  return data || [];
}
/**
 * I giocatori che hanno chiesto di non comparire (041): [playerId]. Senza la
 * 041 la tabella non c'e': nessuno escluso, l'app va come prima.
 */
export async function caricaEsclusi() {
  const { data, error } = await sb.from('giocatori_esclusi').select('player_id');
  if (error) return [];
  return (data || []).map((r) => r.player_id);
}
export async function escludiGiocatore(playerId, nota = '') {
  return must(await sb.from('giocatori_esclusi').upsert({ player_id: playerId, nota: nota || null }));
}
export async function riammettiGiocatore(playerId) {
  return must(await sb.from('giocatori_esclusi').delete().eq('player_id', playerId));
}
/**
 * Le squalifiche scritte dal Giudice Dati (042): [{ playerId, matchday,
 * squalificato, nota }]. Senza la 042 la tabella non c'e': restano quelle
 * che l'app calcola da sola dalle espulsioni.
 */
export async function caricaSqualifiche() {
  const { data, error } = await sb.from('squalifiche').select('player_id, matchday, squalificato, nota');
  if (error) return [];
  return (data || []).map((r) => ({ playerId: r.player_id, matchday: r.matchday, squalificato: r.squalificato, nota: r.nota || '' }));
}
export async function scriviSqualifica(playerId, matchday, squalificato, nota, userId) {
  return must(await sb.from('squalifiche').upsert({ player_id: playerId, matchday, squalificato, nota: nota || null, created_by: userId }));
}
export async function togliSqualifica(playerId, matchday) {
  return must(await sb.from('squalifiche').delete().eq('player_id', playerId).eq('matchday', matchday));
}
/**
 * Gli indisponibili (091): infortunati e fuori, giornata per giornata.
 * Senza la 091 la tabella non c'e': nessun bollino, come prima.
 */
export async function caricaIndisponibili() {
  const { data, error } = await sb.from('indisponibili').select('player_id, matchday, motivo, nota, fonte');
  if (error) return [];
  return (data || []).map((r) => ({ playerId: r.player_id, matchday: r.matchday, motivo: r.motivo, nota: r.nota || '', fonte: r.fonte }));
}
export async function scriviIndisponibile(playerId, matchday, motivo, nota, userId) {
  return must(await sb.from('indisponibili').upsert({ player_id: playerId, matchday, motivo, nota: nota || null, fonte: 'admin', created_by: userId }));
}
export async function togliIndisponibile(playerId, matchday) {
  return must(await sb.from('indisponibili').delete().eq('player_id', playerId).eq('matchday', matchday));
}
/** Il calciatore si segna fuori col codice del personaggio (091), anche senza account. */
export async function segnalaAssenza(codice, dal, giornate, motivo) {
  const { data, error } = await sb.rpc('segnala_assenza', { p_codice: codice, p_dal: dal, p_giornate: giornate, p_motivo: motivo });
  if (error) throw new Error(/segnala_assenza|function|schema cache/i.test(error.message || '') ? 'La segnalazione non è ancora attiva: scrivici su Instagram' : error.message);
  return data;
}
/**
 * La pagina #/giocatori (041, 044): scrive chiunque, anche senza account.
 * Il codice di verifica lo sceglie il telefono: e' solo un'etichetta per
 * ritrovare la richiesta quando arriva il DM, non un segreto. Se per caso e'
 * gia' preso (indice unico) se ne prova un altro.
 */
const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const nuovoCodice = () => `FT-${Array.from({ length: 4 }, () => ALFABETO[Math.floor(Math.random() * ALFABETO.length)]).join('')}`;
export async function inviaAdesione({ nome, squadra, scelta, contatto, nota, sponsor, maggiorenne, genitore, instagram, versione }) {
  const riga = { nome, squadra: squadra || null, scelta, contatto: contatto || null, nota: nota || null };
  // dalla 044: senza le colonne nuove la richiesta parte come prima (041)
  const piu = { sponsor: !!sponsor, maggiorenne, genitore: genitore || null, instagram: instagram || null, versione };
  for (let prova = 0; prova < 4; prova++) {
    const codice = nuovoCodice();
    const { error } = await sb.from('adesioni_giocatori').insert({ ...riga, ...piu, codice });
    if (!error) return { codice };
    if (error.code === '23505') continue;
    if (/column|schema cache/i.test(error.message) && /sponsor|codice|maggiorenne|genitore|instagram|versione/.test(error.message)) {
      const { error: e2 } = await sb.from('adesioni_giocatori').insert(riga);
      if (e2) break;
      return { codice: null };
    }
    throw new Error(/adesioni_giocatori|relation|schema cache/i.test(error.message) ? 'Il modulo non è ancora attivo: riprova fra qualche giorno' : error.message);
  }
  throw new Error('Non è stato possibile inviare: riprova fra poco');
}
/**
 * «Vuoi il tuo personaggio?» (082). Il codice lo vede il calciatore PRIMA di
 * inviare (lo manda in DM appena si apre Instagram), quindi si scrive quello:
 * se per caso e' gia' preso (indice unico) risponde { preso: true } e la
 * pagina ne mostra un altro.
 */
export async function inviaPersonaggio({ nome, squadra, giocatore, numero, ruolo, ex = false, instagram, versione, codice, sponsor = false }) {
  // allenatori e staff (p2, 11/12): il ruolo al posto della maglia; la console li riconosce da qui.
  // Dal 13/12 il giocatore si sceglie dalla rosa: il suo id nella nota, la console lo propone gia'.
  // Ex giocatori (19/12): la nota e' EX_NOTA di src/views/personaggio.js.
  const nota = ex ? 'Personaggio · ex giocatore' : ruolo ? `Personaggio · staff · ${ruolo}`
    : giocatore ? `Personaggio · giocatore ${giocatore}${numero ? ` · maglia ${numero}` : ''}` : `Personaggio · maglia ${numero}`;
  const { error } = await sb.from('adesioni_giocatori').insert({
    nome, squadra: squadra || null, scelta: 'aderisco', nota,
    maggiorenne: true, instagram: instagram || null, versione, codice,
    // p3: la casella facoltativa dei contenuti a pagamento del gioco di carte (lo legge il gioco)
    sponsor: sponsor === true,
  });
  if (!error) return { codice };
  if (error.code === '23505') return { preso: true };
  throw new Error(/adesioni_giocatori|relation|schema cache|consensi_testi|foreign key/i.test(error.message) ? 'Il modulo non è ancora attivo: riprova fra qualche giorno' : error.message);
}
/** Le richieste arrivate, per la console. null se la 041 non c'e'. */
export async function caricaAdesioni() {
  const base = 'id, nome, squadra, scelta, contatto, nota, letta, created_at';
  let { data, error } = await sb.from('adesioni_giocatori')
    .select(`${base}, sponsor, maggiorenne, genitore, instagram, codice, versione, ip, dispositivo, stato, verificato_come, verificato_at, verificato_da, prova, player_id, ritirato_at`)
    .order('created_at', { ascending: false }).limit(200);
  // senza la 044 le colonne nuove non ci sono: si leggono quelle della 041
  if (error && /column/i.test(error.message)) ({ data, error } = await sb.from('adesioni_giocatori').select(base).order('created_at', { ascending: false }).limit(200));
  if (error) return null;
  return data || [];
}
export async function segnaAdesioneLetta(id) {
  return must(await sb.from('adesioni_giocatori').update({ letta: true }).eq('id', id));
}
/**
 * Chi amministra: «e' lui». Prima lo screenshot del messaggio (DM o societa'),
 * compresso qui e salvato in prove_consenso con la sua impronta; poi la
 * verifica che lo cita: il database rifiuta una verifica senza la prova di
 * quella richiesta. Data e autore li scrive il database.
 */
async function comprimi(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error('Lo screenshot non si apre: prova con un PNG o un JPEG')); i.src = url; });
    const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    for (const q of [0.85, 0.7, 0.55]) { const d = c.toDataURL('image/jpeg', q); if (d.length <= 2700000) return d; }
    throw new Error('Lo screenshot è troppo grande anche compresso');
  } finally { URL.revokeObjectURL(url); }
}
export async function verificaAdesione(a, come, playerId, file) {
  const dati = await comprimi(file);
  const { data: pr, error: ep } = await sb.from('prove_consenso').insert({ adesione_id: a.id, tipo: 'image/jpeg', dati }).select('id').single();
  if (ep) throw new Error(/prove_consenso|relation|schema cache/i.test(ep.message) ? 'Prima va eseguita la 044 nell\'SQL Editor' : ep.message);
  return must(await sb.from('adesioni_giocatori').update({ stato: 'verificato', verificato_come: come,
    verificato_at: new Date().toISOString(), player_id: playerId, prova: String(pr.id), letta: true }).eq('id', a.id));
}
export async function respingiAdesione(id) {
  return must(await sb.from('adesioni_giocatori').update({ stato: 'respinto', letta: true }).eq('id', id));
}
/** Il calciatore ritira il consenso (te lo scrive in DM o per e-mail). */
export async function ritiraAdesione(id) {
  return must(await sb.from('adesioni_giocatori').update({ ritirato_at: new Date().toISOString() }).eq('id', id));
}
/**
 * Il personaggio nel profilo (084). mieiPersonaggi: le richieste del proprio
 * account, null se la 084 non c'e' ancora (il profilo allora tace).
 * collegaPersonaggio: { ok, id } o { ok: false, motivo }.
 */
export async function mieiPersonaggi() {
  const { data, error } = await sb.rpc('miei_personaggi');
  if (error) return null;
  return data || [];
}
const nonAncora = (m) => (/function|schema cache|does not exist/i.test(m) ? 'Non è ancora attivo: riprova fra qualche giorno' : m);
export async function collegaPersonaggio(codice) {
  const { data, error } = await sb.rpc('collega_personaggio', { p_codice: codice });
  if (error) throw new Error(nonAncora(error.message));
  return data;
}
export async function ritiraPersonaggio(id) {
  const { data, error } = await sb.rpc('ritira_personaggio', { p_id: id });
  if (error) throw new Error(nonAncora(error.message));
  return data;
}
/** Il registro dei passaggi, con le impronte (044). Solo chi amministra. */
export async function caricaRegistro() {
  const { data, error } = await sb.from('consensi_registro').select('id, adesione_id, evento, chi, quando, impronta_prec, impronta, dati').order('id', { ascending: true }).limit(5000);
  if (error) return null;
  return data || [];
}
/** { righe, integro, prima_rotta }: la catena ricalcolata dal database. */
export async function verificaRegistro() {
  const { data, error } = await sb.rpc('verifica_registro');
  if (error) return null;
  return Array.isArray(data) ? data[0] : data;
}
export async function testoConsenso(versione) {
  const { data, error } = await sb.from('consensi_testi').select('versione, testo, impronta, dal').eq('versione', versione).maybeSingle();
  return error ? null : data;
}
/** Lo screenshot della verifica, con la sua impronta (solo chi amministra). */
export async function caricaProva(id) {
  const { data, error } = await sb.from('prove_consenso').select('id, tipo, dati, impronta, caricata_at').eq('id', Number(id)).maybeSingle();
  return error ? null : data;
}
/**
 * I conteggi anonimi del banner dei calciatori (045): solo numeri per
 * giorno. Una richiesta persa non e' un errore da mostrare.
 */
export function contaBanner(evento) {
  return sb.rpc('conta_banner', { p_evento: evento }).then(({ error }) => !error, () => false);
}
export async function caricaConteggiBanner() {
  const { data, error } = await sb.from('banner_conteggi').select('giorno, evento, n');
  if (error) return null;
  return data || [];
}
/**
 * Le partite del campionato in diretta (083): le righe dell'ultimo giorno e
 * mezzo. null se la tabella non c'e' ancora o la rete non risponde: l'app va
 * avanti con la diretta che aveva (all'apertura, nessuna).
 */
export async function caricaLive() {
  if (!sb) return null;
  const dal = new Date(Date.now() - 36 * 3600 * 1000).toISOString();
  const { data, error } = await sb.from('partite_live').select('giornata, casa, ospite, gc, go, stato, referto, aggiornato_at').gte('aggiornato_at', dal);
  return error || !Array.isArray(data) ? null : data;
}
/** I giocatori col bollino «Ha aderito» (044). Senza la 044: nessuno. */
export async function caricaAderenti() {
  const { data, error } = await sb.rpc('giocatori_aderenti');
  if (error) return [];
  return (data || []).map((r) => (typeof r === 'string' ? r : r.giocatori_aderenti)).filter(Boolean);
}
export async function impostaInterruttore(chiave, acceso, userId) {
  return must(await sb.from('app_interruttori').upsert({ chiave, acceso, cambiato_da: userId, cambiato_at: new Date().toISOString() }));
}

// ---------------------------------------------------------------- sponsor
const daRiga = (r) => ({ id: r.id, nome: r.nome, claim: r.claim || '', logo: r.logo_url || '', link: r.link || '', dal: r.dal, al: r.al, attivo: r.attivo !== false, lega: r.lega_id || '',
  // principale o partner (101); senza la colonna e' principale, come prima
  livello: r.livello === 'partner' ? 'partner' : 'principale', haLivello: 'livello' in r,
  // la cornice intorno al campo della formazione (081)
  cornice: r.cornice === true, colore: r.colore || '', scritta: r.scritta_url || '', simbolo: r.simbolo_url || '', simboloSx: r.simbolo_sx_url || '',
  // solo nel FantaFutsal (106): la console non lo manda, quindi salvando resta com'e'
  soloFutsal: r.solo_futsal === true,
  // il ciclo della cornice (106): quanti giorni e in che ordine; 0 = fuori dal giro
  corniceGiorni: Number(r.cornice_giorni) || 0, corniceOrdine: Number(r.cornice_ordine) || 99 });
/**
 * Gli sponsor che il database lascia vedere.
 *
 * La finestra (attivo, dal, al) la applica la policy, non questa funzione: a
 * chi amministra tornano anche quelli programmati e quelli scaduti, a tutti
 * gli altri solo quello in corso. Cosi' la schermata non deve sapere le
 * regole, e una regola sola vale per tutti i modi di chiedere il dato.
 */
export async function caricaSponsor() { return must(await sb.from('sponsor').select('*').order('dal', { ascending: false })).map(daRiga); }
export async function salvaSponsor(s, userId) {
  const riga = { nome: s.nome, claim: s.claim || null, logo_url: s.logo || null, link: s.link || null,
    dal: s.dal, al: s.al || null, attivo: s.attivo !== false, creato_da: userId,
    // vuoto = tutta l'app: e' il comportamento di prima della 021
    lega_id: s.lega || null };
  // Le colonne della 081 si mandano solo se servono: finche' la migrazione non
  // e' applicata, uno sponsor senza cornice si salva come prima.
  // Il livello (101) come la cornice: si manda se e' partner, o se la riga lo
  // ha gia' (si sta tornando a principale). Prima della migrazione uno
  // sponsor principale si salva come sempre.
  if (s.livello === 'partner' || s.haLivello) riga.livello = s.livello === 'partner' ? 'partner' : 'principale';
  if (s.cornice || s.colore || s.scritta || s.simbolo || s.simboloSx) {
    Object.assign(riga, { cornice: !!s.cornice, colore: s.colore || null, scritta_url: s.scritta || null,
      simbolo_url: s.simbolo || null, simbolo_sx_url: s.simboloSx || null });
  }
  if (s.id) return daRiga(must(await sb.from('sponsor').update(riga).eq('id', s.id).select().single()));
  return daRiga(must(await sb.from('sponsor').insert(riga).select().single()));
}
export async function eliminaSponsor(id) { return must(await sb.from('sponsor').delete().eq('id', id)); }
/**
 * Il contatore delle viste e dei tocchi (018).
 *
 * Non aspetta e non alza mai un errore: un contatore che rompe la dashboard
 * e' molto peggio di un contatore che non conta. Se la 018 non e' ancora
 * applicata, o la rete non c'e', la schermata non se ne accorge.
 *
 * La tabella non e' scrivibile da nessuno: si passa solo da questa funzione,
 * che dentro il database controlla il tipo e la finestra dello sponsor.
 */
export function segnaSponsor(id, tipo, posto = 'home') {
  // La Home passa dalla firma a due argomenti, che c'e' da prima della 081:
  // cosi' conta anche se la migrazione non e' ancora applicata.
  const args = posto === 'home' ? { p_sponsor: id, p_tipo: tipo } : { p_sponsor: id, p_tipo: tipo, p_posto: posto };
  return sb.rpc('conta_sponsor', args).then(() => true).catch(() => false);
}
/** Il rendiconto, per la console: una riga per sponsor per giorno. */
export async function caricaConteggiSponsor() {
  return must(await sb.from('sponsor_conteggi').select('*').order('giorno', { ascending: false }))
    .map((r) => ({ sponsorId: r.sponsor_id, giorno: r.giorno, posto: r.posto || 'home', viste: r.viste || 0, tocchi: r.tocchi || 0 }));
}

// ---------------------------------------------------------------- errori (022)
/**
 * Il rapporto di un errore del telefono. Come il contatore degli sponsor, la
 * tabella non la scrive nessuno direttamente: si passa da segnala_errore(),
 * che taglia i testi, cancella le e-mail e ha un tetto al giorno. Se il
 * server non c'e' ancora (sb nullo) non si prova nemmeno: un rapporto non
 * deve mai diventare un errore a sua volta.
 */
export async function segnalaErrore(r) {
  if (!sb) return false;
  const { error } = await sb.rpc('segnala_errore', { p_messaggio: r.messaggio, p_versione: r.versione || '',
    p_schermata: r.schermata || '', p_dettaglio: r.dettaglio || '', p_dispositivo: r.dispositivo || '' });
  return !error;
}
/** «Chi è?»: com'e' andata la partita di oggi, per i conteggi in admin (048). */
export async function salvaPartitaGioco(giorno, tentativi, vinto) {
  if (!sb) return false;
  const { error } = await sb.rpc('salva_partita_gioco', { p_giorno: giorno, p_tentativi: tentativi, p_vinto: vinto });
  return !error;
}
/** Duello (093): la partita di oggi, per la classifica del mese. */
export async function salvaDuello(giorno, scelte, fila, chiusa, tentativo = 1) {
  if (!sb) return false;
  const { error } = await sb.rpc('salva_duello', { p_giorno: giorno, p_scelte: scelte, p_fila: fila, p_chiusa: chiusa, p_tentativo: tentativo });
  return !error;
}
/** I miei tentativi di un giorno salvati sul server, in ordine (094); null se non si legge. */
export async function mioDuello(giorno) {
  if (!sb) return null;
  const { data, error } = await sb.rpc('mio_duello', { p_giorno: giorno });
  return error ? null : data || [];
}
/** La classifica del mese: tutti, o solo la lega. null se la 093 non c'e'. */
export async function duelloClassifica(mese, lega) {
  if (!sb) return null;
  const { data, error } = await sb.rpc('duello_classifica', { p_mese: mese, p_lega: lega || null });
  return error ? null : data || [];
}
/**
 * Il traguardo inviti (070): amici portati e quanti sono attivi (hanno
 * confermato la formazione in 2 giornate diverse). null senza server o senza
 * la 070: il riquadro allora non lo mostra.
 */
export async function traguardoInviti() {
  if (!sb) return null;
  const { data, error } = await sb.rpc('traguardo_inviti');
  return error ? null : data;
}
/** Per la console (070): chi ha portato amici attivi, dal piu' avanti. */
// futsal-15: chi ha portato amici al FantaFutsal (solo amministratori)
export async function adminFutsalTraguardo() { return must(await sb.rpc('futsal_traguardo_elenco')) || []; }
export async function adminTraguardoInviti() {
  if (!sb) return null;
  const { data, error } = await sb.rpc('traguardo_inviti_elenco');
  return error ? null : data || [];
}
/**
 * Quanti giocano a Duello, giorno per giorno. Con la 100 anche nuovi e chi
 * riprova (admin_duello_giorni); senza, i conti della 093. null se mancano tutte e due.
 */
export async function adminDuelloConteggi(giorni = 14) {
  let { data, error } = await sb.rpc('admin_duello_giorni', { p_giorni: giorni });
  if (error) ({ data, error } = await sb.rpc('admin_duello_conteggi', { p_giorni: giorni }));
  if (error) return null;
  return data || [];
}
/** Lo shop (056): l'ordine di chi e' dentro. Il totale lo calcola il database. */
export async function shopOrdina(o) {
  return must(await sb.rpc('shop_ordina', { p_articolo: o.articolo, p_taglia: o.taglia, p_quantita: o.quantita, p_consegna: o.consegna,
    p_nome: o.nome, p_contatto: o.contatto, p_indirizzo: o.indirizzo || null, p_note: o.note || null }));
}
/** I propri ordini (056). null se la 056 non c'e'. */
export async function shopMieiOrdini() {
  const { data, error } = await sb.rpc('shop_miei_ordini');
  if (error) return null;
  return data || [];
}
/** Tutti gli ordini, per l'admin (056): quelli aperti, o tutti. */
export async function adminShopOrdini(tutti = false) { return must(await sb.rpc('admin_shop_ordini', { p_tutti: tutti })) || []; }
export async function adminShopStato(id, stato) { return must(await sb.rpc('admin_shop_stato', { p_id: id, p_stato: stato })); }
/**
 * Chi apre l'app (051): segna oggi per chi e' dentro. Una richiesta persa non
 * e' un errore da mostrare: true solo se il server l'ha segnato.
 */
export function segnaAccesso() {
  if (!sb) return Promise.resolve(false);
  return sb.rpc('segna_accesso').then(({ error }) => !error, () => false);
}
/** Le sezioni aperte (076): solo il nome, il server conta +1 per giorno. */
export function segnaSezioni(sezioni) {
  if (!sb) return Promise.resolve(false);
  return sb.rpc('segna_sezioni', { p_sezioni: sezioni }).then(({ error }) => !error, () => false);
}
/** Da dove si usa il gioco (077): app-ios, app-android, sito-home o sito. */
export function segnaProvenienza(dove) {
  if (!sb) return Promise.resolve(false);
  return sb.rpc('segna_provenienza', { p_dove: dove }).then(({ error }) => !error, () => false);
}
/** Arrivo da un link di un sito amico (095): +1 al totale del giorno, anche senza accesso. */
export function segnaArrivo(fonte, pagina) {
  if (!sb) return Promise.resolve(false);
  return sb.rpc('segna_arrivo', { p_fonte: fonte, p_pagina: pagina || '' }).then(({ error }) => !error, () => false);
}
/** Arrivi dai link dei siti amici, solo per il proprietario (095). null se manca. */
export async function adminArrivi() {
  const { data, error } = await sb.rpc('admin_arrivi');
  return error ? null : data || null;
}
/** App Store, app Android o sito: solo totali, solo per il proprietario (077). null se manca. */
export async function adminProvenienza() {
  const { data, error } = await sb.rpc('admin_provenienza');
  return error ? null : data || null;
}
/** Quante persone giocano ai giochi di Natale, solo per il proprietario (089). null se manca. */
export async function adminNatale() {
  const { data, error } = await sb.rpc('admin_natale');
  return error ? null : data || null;
}
/** Chi gioca con chi nella Coppia di Natale, solo per il proprietario (104). null se manca. */
export async function adminNataleCoppie(n = 3) {
  const { data, error } = await sb.rpc('admin_natale_coppie', { p_sfida: n });
  return error ? null : data || null;
}
/** Titan Deck per l'admin, solo per il proprietario: giocatori, partite, squadre, acquisti e parte dei giocatori
 *  (tretorri_admin, repository fantatitano-gioco, supabase/014). null se manca o non sei tu. */
export async function adminTitanDeck() {
  const { data, error } = await sb.rpc('tretorri_admin');
  return error ? null : data || null;
}
/** Cosa fanno le persone, solo per il proprietario (076). null se la 076 non c'e' o non sei tu. */
export async function adminAttivita(giorni = 14) {
  const { data, error } = await sb.rpc('admin_attivita', { p_giorni: giorni });
  return error ? null : data || null;
}
/** Quanti aprono l'app, per l'admin (051). null se la 051 non c'e'. */
export async function adminAccessi(giorni = 14) {
  const { data, error } = await sb.rpc('admin_accessi', { p_giorni: giorni });
  if (error) return null;
  return data || null;
}
/** «Chi è?»: la classifica del mese, di tutti o di una lega (049). null se non c'e'. */
export async function classificaGioco(mese = null, lega = null) {
  if (!sb) return null;
  const { data, error } = await sb.rpc('classifica_gioco', { p_mese: mese, p_lega: lega });
  return error ? null : data || [];
}
/** «Chi è?»: la propria serie, la piu' lunga, vinte e giocate (049). */
export async function mioGioco() {
  if (!sb) return null;
  const { data, error } = await sb.rpc('mio_gioco');
  return error ? null : (data || [])[0] || null;
}
/** Un errore corretto si toglie dalla console, con tutte le sue righe (031). */
export async function adminRisolviErrore(id) { return must(await sb.rpc('admin_risolvi_errore', { p_id: id })); }
/** Gli errori degli ultimi giorni, per la console: i piu' frequenti prima. */
export async function caricaErrori(giorni = 7) {
  const dal = new Date(Date.now() - giorni * 86400000).toISOString().slice(0, 10);
  const { data, error } = await sb.from('errori_app').select('*').gte('giorno', dal)
    .order('quante', { ascending: false }).order('ultimo', { ascending: false }).limit(30);
  if (error) return null;           // la 022 non c'e' ancora: la console lo dice, non si rompe
  return data || [];
}

/**
 * TUTTE LE RIGHE, NON LE PRIME MILLE.
 *
 * Supabase restituisce al massimo 1000 righe per richiesta (max_rows del
 * progetto), e oltre quelle le altre SPARISCONO SENZA ERRORE. L'11 ottobre i
 * tabellini delle prime cinque giornate erano gia' 1023 presenze: un
 * giocatore la cui presenza restava fuori risultava senza voto, e la squadra
 * che lo schierava perdeva punti senza che niente lo dicesse. Con le rose
 * succede a 40 squadre complete, con le formazioni a meta' stagione.
 *
 * Quindi a pagine da mille, finche' una pagina non torna incompleta. Serve un
 * ordine fisso, altrimenti due pagine possono ripetere o saltare righe.
 * `richiesta` e' una funzione perche' ogni pagina vuole una query nuova.
 */
/**
 * Una richiesta che parte SUBITO e restituisce la sua promessa.
 *
 * `Promise.all([must(await a), must(await b)])` sembra parallelo ma non lo e':
 * l'elenco si costruisce da sinistra a destra e ogni `await` ferma tutto
 * finche' la sua richiesta non torna. All'avvio erano una quindicina di
 * richieste in fila: su un telefono in 4G, due o tre secondi di attesa.
 */
export const insieme = async (richiesta) => must(await richiesta);
export const PAGINA = 1000;
export async function tutte(richiesta) {
  const out = [];
  for (let da = 0; ; da += PAGINA) {
    const pagina = must(await richiesta().range(da, da + PAGINA - 1)) || [];
    out.push(...pagina);
    if (pagina.length < PAGINA) return out;
  }
}

// ---------------------------------------------------------------- dato globale
/*
 * I DATI DELLE PARTITE IN CACHE (08/12: Supabase oltre il piano gratuito,
 * egress 110%). Eventi e presenze sono la lettura piu' pesante dell'app
 * (~550 KB a ogni apertura, piu' di mille volte al giorno) e cambiano solo
 * quando entrano i referti. Il server tiene un numero che cresce a ogni
 * modifica di eventi, presenze e correzioni (migrazione 096,
 * versione_partite): se e' uguale a quello salvato sul telefono, si usano i
 * dati salvati. Senza la funzione (o senza localStorage) si scarica tutto
 * come prima. Il Giudice scarica sempre tutto.
 * La versione si legge PRIMA dei dati: se cambia nel mezzo, la volta dopo
 * non coincide e si riscarica.
 */
const CACHE_PARTITE = 'fcs:partite';
async function versionePartite() {
  try {
    const { data, error } = await sb.rpc('versione_partite');
    return !error && typeof data === 'number' ? data : null;
  } catch { return null; }
}
async function partiteConCache(giudice) {
  const v = giudice ? null : await versionePartite();
  if (v !== null) {
    try {
      const c = JSON.parse(localStorage.getItem(CACHE_PARTITE) || 'null');
      if (c && c.v === v && c.url === (cfg && cfg.url) && Array.isArray(c.ev)) return [c.ov, c.ev, c.ap];
    } catch { /* cache rotta: si riscarica */ }
  }
  const dati = await Promise.all([
    tutte(() => sb.from('match_overrides').select('*').order('match_id')),
    // solo le colonne che servono: created_at e created_by erano il 40% del peso
    tutte(() => sb.from('match_events').select('id, match_id, player_id, club_id, minute, type').order('minute').order('id')),
    tutte(() => sb.from('match_appearances').select('*').order('match_id').order('player_id')),
  ]);
  if (v !== null) {
    try { localStorage.setItem(CACHE_PARTITE, JSON.stringify({ v, url: cfg && cfg.url, ov: dati[0], ev: dati[1], ap: dati[2] })); } catch { /* telefono pieno: niente cache */ }
  }
  return dati;
}
export async function loadGlobal(withLog) {
  // Le partite corrette a mano dal Giudice (073). Se la tabella non c'e' o non
  // si legge, null: l'app non sa cosa e' a mano e non aggiorna niente da sola.
  const aManoP = withLog ? Promise.resolve(sb.from('referti_a_mano').select('match_id'))
    .then((r) => (r.error ? null : (r.data || []).map((x) => x.match_id)), () => null) : null;
  const [[ov, ev, ap], st, lk, log, aMano] = await Promise.all([
    partiteConCache(withLog),
    insieme(sb.from('matchday_status').select('*')),
    insieme(sb.from('matchday_locks').select('*')),
    withLog ? insieme(sb.from('change_log').select('*').order('at', { ascending: false }).limit(300)) : [],
    aManoP,
  ]);
  const matchOverrides = {}; for (const o of ov) matchOverrides[o.match_id] = { status: o.status, homeGoals: o.home_goals, awayGoals: o.away_goals, ...(o.video_url ? { videoUrl: o.video_url } : {}) };
  const matchEvents = {}; for (const e of ev) (matchEvents[e.match_id] ||= []).push({ id: e.id, matchId: e.match_id, playerId: e.player_id, clubId: e.club_id, minute: e.minute, type: e.type });
  const appearanceOverrides = {}; for (const a of ap) (appearanceOverrides[a.match_id] ||= []).push({ matchId: a.match_id, playerId: a.player_id, clubId: a.club_id, started: a.started, minutesPlayed: a.minutes_played, enteredAt: a.entered_at });
  const matchdayStatus = {}; for (const s of st) matchdayStatus[s.matchday] = s.status;
  const changeLog = log.map((l) => ({ at: l.at, by: l.by_user, matchId: l.match_id, matchday: l.matchday, what: l.what, payload: l.payload }));
  // Il lock che il SERVER applica alle policy: serve per accorgersi se si e'
  // scostato dal calendario dell'app, non per usarlo al posto suo.
  const lockServer = {}; for (const r of lk) lockServer[r.matchday] = r.lock_at;
  return { matchOverrides, matchEvents, appearanceOverrides, matchdayStatus, lockServer, changeLog, aMano };
}

/** Riscrive sul server il calendario dei lock. Solo il Giudice Dati. */
export async function syncMatchdayLocks(righe) {
  return must(await sb.rpc('sync_matchday_locks', { p: righe }));
}
export async function upsertMatch(matchId, patch, userId) {
  const row = { match_id: matchId, updated_by: userId, updated_at: new Date().toISOString() };
  if ('status' in patch) row.status = patch.status; if ('homeGoals' in patch) row.home_goals = patch.homeGoals; if ('awayGoals' in patch) row.away_goals = patch.awayGoals; if ('videoUrl' in patch) row.video_url = patch.videoUrl;
  return must(await sb.from('match_overrides').upsert(row));
}
export async function replaceAppearances(matchId, list) {
  must(await sb.from('match_appearances').delete().eq('match_id', matchId));
  if (list.length) must(await sb.from('match_appearances').insert(list.map((a) => ({ match_id: matchId, player_id: a.playerId, club_id: a.clubId, started: a.started, minutes_played: a.minutesPlayed, entered_at: a.enteredAt ?? 0 }))));
}
export async function insertEvent(matchId, ev, userId) { return must(await sb.from('match_events').insert({ match_id: matchId, player_id: ev.playerId, club_id: ev.clubId, minute: ev.minute, type: ev.type, created_by: userId }).select().single()); }
export async function deleteEvent(id) { return must(await sb.from('match_events').delete().eq('id', id)); }
/** La partita e' stata corretta a mano: l'aggiornamento automatico dei referti non la tocca (073). */
export async function togliAMano(gare) { return must(await sb.from('referti_a_mano').delete().in('match_id', gare)); }
export async function segnaAMano(matchId) { return must(await sb.from('referti_a_mano').upsert({ match_id: matchId, at: new Date().toISOString() })); }
/** Chiude la giornata senza essere il Giudice Dati: il controllo sta nella
 *  funzione (008), non nei permessi della tabella, che restano come sono. */
export async function chiudiGiornata(n) { return must(await sb.rpc('chiudi_giornata', { p_matchday: n })); }
/** Cancella il proprio profilo. Si rifiuta se lasceresti una lega senza amministratore. */
export async function eliminaProfilo() { return must(await sb.rpc('elimina_profilo')); }
export async function setMatchdayStatus(n, status, userId) { if (!status) return must(await sb.from('matchday_status').delete().eq('matchday', n)); return must(await sb.from('matchday_status').upsert({ matchday: n, status, changed_by: userId, changed_at: new Date().toISOString() })); }

/**
 * Porta in lega i tabellini di alcune giornate: presenze ed eventi veri, come
 * li ha pubblicati la FSGC e come li ha scritti l'import in src/eventi-dati.js.
 *
 * I gol delle partite di campionato NON si scrivono qui: il risultato e' un
 * fatto della federazione e l'app lo legge dal calendario (conFSGC). Qui
 * servono le presenze e gli eventi, perche' e' da quelli che nascono i voti.
 *
 * Le giornate le sceglie chi chiama, e ne passa solo di vuote: gli eventi si
 * INSERISCONO, non si aggiornano, e la tabella non ha una chiave che li
 * distingua. Caricare due volte la stessa giornata vorrebbe dire contare i
 * gol due volte.
 */
export async function caricaReferti(base, userId, gare) {
  let presenze = 0, eventi = 0; const fatte = [];
  // Una PARTITA per volta, e se una si rompe a meta' si ripulisce: chi chiama
  // riconosce le partite da fare perche' in lega sono VUOTE, quindi mezza
  // partita dentro non verrebbe mai piu' completata — e i voti di quella gara
  // resterebbero sbagliati per sempre.
  for (const id of [...new Set(gare)]) {
    const apps = base.appearances.filter((a) => a.matchId === id)
      .map((a) => ({ match_id: a.matchId, player_id: a.playerId, club_id: a.clubId, started: a.started, minutes_played: a.minutesPlayed, entered_at: a.enteredAt ?? 0 }));
    const evs = base.events.filter((e) => e.matchId === id)
      .map((e) => ({ match_id: e.matchId, player_id: e.playerId, club_id: e.clubId, minute: e.minute, type: e.type, created_by: userId }));
    try {
      for (let i = 0; i < apps.length; i += 200) must(await sb.from('match_appearances').upsert(apps.slice(i, i + 200)));
      for (let i = 0; i < evs.length; i += 200) must(await sb.from('match_events').insert(evs.slice(i, i + 200)));
    } catch (e) {
      try { await sb.from('match_events').delete().eq('match_id', id); await sb.from('match_appearances').delete().eq('match_id', id); } catch { /* la pulizia e' un di piu' */ }
      throw e;
    }
    presenze += apps.length; eventi += evs.length; fatte.push(id);
  }
  const giornate = [...new Set(fatte.map((id) => +((id.match(/^md(\d+)/) || [])[1])))].filter(Boolean).sort((a, b) => a - b);
  return { gare: fatte, giornate, presenze, eventi };
}

/**
 * Come caricaReferti, ma su partite che in lega hanno gia' qualcosa: prima si
 * svuotano, poi si riempiono col referto. Se il caricamento si rompe la
 * partita resta vuota, e il giro dopo la ricarica gareDaCaricare.
 */
export async function aggiornaReferti(base, userId, gare) {
  for (const id of [...new Set(gare)]) {
    must(await sb.from('match_events').delete().eq('match_id', id));
    must(await sb.from('match_appearances').delete().eq('match_id', id));
  }
  return caricaReferti(base, userId, gare);
}

// ---------------------------------------------------------------- realtime
let channel = null; let canaleDi;
export function subscribe(leagueId, onChange) {
  // loadAll passa di qui a ogni ricarica: se la lega e' la stessa il canale
  // aperto va gia' bene, e chiuderlo e riaprirlo ogni volta costava una
  // riconnessione e qualche modifica persa nel mezzo (Alex, 03/12).
  if (channel && canaleDi === (leagueId || null)) return;
  if (channel) { sb.removeChannel(channel); channel = null; }
  canaleDi = leagueId || null;
  channel = sb.channel('fcs');
  for (const t of ['match_overrides', 'match_events', 'match_appearances', 'matchday_status']) channel.on('postgres_changes', { event: '*', schema: 'public', table: t }, () => onChange('global'));
  if (leagueId) for (const t of ['lineups', 'rosters', 'league_members', 'contestazioni']) channel.on('postgres_changes', { event: '*', schema: 'public', table: t, filter: `league_id=eq.${leagueId}` }, () => onChange('league'));
  channel.subscribe();
}
