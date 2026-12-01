/**
 * Configurazione Supabase. Valori pubblici (anon key): la sicurezza sta nelle policy RLS.
 * Lascia vuoto per la modalità locale (demo). In alternativa si possono inserire dall'app
 * (Impostazioni → Connetti Supabase), salvati in localStorage su quel dispositivo.
 */
export const SUPABASE_URL = 'https://nskgzpbcssnpfuxmbepa.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_3ji0uoP5OW9LBzGhQ9QDSg_JoSJigHa';
// La libreria sta dentro l'app (vendor/supabase-js.js, si rigenera con
// `npm run vendor`). Prima arrivava da jsDelivr: a ogni apertura partiva una
// richiesta verso un terzo che vedeva l'indirizzo IP di chi apriva — la stessa
// cosa che avevamo tolto per i caratteri — e senza quella rete l'app non si
// accendeva proprio.
export const SUPABASE_JS = '/vendor/supabase-js.js';
// Se la libreria non si carica entro questo tempo, l'app mostra l'errore.
// 15 secondi (Alex, 1/12): con 4G debole 8 non bastavano a rinnovare la sessione.
export const SUPABASE_TIMEOUT_MS = 15000;

/**
 * Clerk: fornitore d'identità. Se la chiave è presente, l'accesso passa da Clerk
 * (password, Google, Apple, link via e-mail) e Supabase riceve il token di sessione
 * come identità esterna. Se è vuota, si usa l'autenticazione di Supabase.
 * La publishable key è pubblica; la secret key non va MAI nel frontend.
 */
export const CLERK_PUBLISHABLE_KEY = ''; // Clerk disattivato: l'accesso passa da Supabase, senza uscire dall'app
// Vuoto = token di sessione predefinito (integrazione Supabase nativa di Clerk).
// Valorizzare solo se sul progetto Clerk esiste un JWT template dedicato.
export const CLERK_JWT_TEMPLATE = '';

/**
 * Indirizzo a cui arriva "Contattaci". Vuoto = la voce spiega come impostarlo.
 *
 * Il dominio e' fantatitano.site: e' quello comprato davvero. Prima qui c'era
 * .com, che non e' di nessuno di noi — e un indirizzo scritto nell'app, nelle
 * pagine legali e nella schermata di chi viene sospeso deve ricevere per
 * davvero: e' l'unica strada che quelle persone hanno per rispondere.
 */
export const CONTATTO = 'support@fantatitano.site';

/**
 * Chi risponde dei dati, cioe' il titolare del trattamento.
 * Finche' i campi restano vuoti l'informativa NON inventa un nome: dice a chiare
 * lettere che manca e che va compilato prima di aprire le iscrizioni fuori dal
 * giro di amici. Meglio un buco dichiarato che un dato falso in un documento
 * che la gente legge per fidarsi.
 */
export const TITOLARE = {
  nome: 'Mediterranean Digital Solutions Ltd',
  /**
   * Chi rappresenta la societa'. NON e' il titolare del trattamento: quello
   * resta la societa', ed e' una distinzione giuridica, non una formalita'.
   * Qui va la persona che la rappresenta, e in pagina esce attaccata al nome:
   * "<societa'>, rappresentata da <nome>".
   */
  rappresentante: '',   // Alex, 13/10: il suo nome non va in pagina; per il GDPR basta la societa'
  sede: 'Level 3, Tower Business Centre, Tower Road, Sliema SLM 1603',
  paese: 'Malta',
  // Due identificativi diversi, ed etichettarli conta: prima il campo era uno
  // solo e si chiamava "codiceOperatore", che in pagina usciva come "cod.
  // operatore <numero>" — un'etichetta sbagliata su un documento che la gente
  // legge per fidarsi.
  registrazioneFiscale: 'VAT MT28491034',        // partita IVA maltese
  licenza: 'MBR C 98450',                        // numero nel registro delle imprese
  email: 'info@mediterraneandigital.mt',         // per le richieste sui dati
  telefono: '',         // Alex, 13/10: niente telefono in pagina, per i contatti basta l'e-mail
  // Vuota e resta vuota: la PEC e' un'istituzione italiana, una societa'
  // maltese non ce l'ha. Il campo non si tocca — e' rimasto perche' se un
  // giorno il titolare fosse italiano tornerebbe utile. Vuoto, la riga del
  // titolare lo salta e non lascia separatori appesi.
  pec: '',
  /**
   * Il titolare sta dentro lo Spazio economico europeo?
   *
   * Non e' un dettaglio formale: decide se esiste un trasferimento da
   * dichiarare. I dati stanno su server nell'Unione; se chi li amministra sta
   * dentro, non escono e non c'e' niente da giustificare. Se sta fuori, li
   * guarda da fuori, e quello e' un trasferimento che vuole un meccanismo.
   *
   * Con la societa' di Dubai era false, e l'informativa lo diceva con un
   * avviso in cima: il Paese non aveva una decisione di adeguatezza europea,
   * quindi serviva un meccanismo — clausole contrattuali tipo o altro — e
   * l'app non puo' inventarselo. Con Malta e' true e il problema non esiste.
   */
  dentroSEE: true,
  /** Se dentroSEE e' false: con quale meccanismo i dati escono dallo SEE.
   *  La scrive chi risponde legalmente, non l'app. */
  trasferimenti: '',
  /** Rappresentante nello SEE (art. 27 GDPR). Serve a chi NON e' stabilito
   *  nell'Unione: con un titolare maltese non si applica. */
  rappresentanteUE: '',
};
/** Data dell'ultima revisione dei testi legali, in ISO. */
export const LEGALI_AGGIORNATE = '2026-12-01';
/**
 * «Accedi con Apple» SUL SITO (nell'app iPhone va da solo, col foglio nativo).
 * Il giro web di Supabase vuole il «Secret Key (for OAuth)» del provider
 * Apple: un JWT firmato con la chiave .p8 (scripts/apple-secret.mjs) che
 * SCADE OGNI 6 MESI. Si accende quando il secret c'e', e se scade si rifa'.
 */
export const APPLE_WEB = false;
/** Lo slug della funzione che spedisce le notifiche (supabase/functions/promemoria):
 *  Supabase l'ha fissato alla creazione col trattino in fondo, e non si cambia. */
export const FUNZIONE_AVVISI = 'promemoria-';
/** Eta' minima per iscriversi. */
export const ETA_MINIMA = 14;
/**
 * Il banner «Giochi nel campionato sammarinese?» in Home, che chiede ai
 * calciatori se va bene comparire (044). Spento per ora (Alex, 04/11:
 * «elimina per il momento la richiesta dei calciatori»): la pagina
 * #/giocatori resta, il banner torna mettendo true.
 */
export const INVITO_CALCIATORI = false;

/**
 * «Vuoi il tuo personaggio?» (Alex, 01/12): il banner in Home sotto la
 * copertina e la pagina #/personaggio. Gli esempi stanno nel bucket pubblico
 * «personaggi» di Supabase (082), cartella esempi/: NON nel repository, che e'
 * pubblico. Il nome sotto l'esempio solo per chi ha detto di si'.
 */
export const INVITO_PERSONAGGIO = true;
export const PERSONAGGI_URL = `${SUPABASE_URL}/storage/v1/object/public/personaggi/`;
export const PERSONAGGI_ESEMPI = [
  { file: 'esempi/ambrosini.webp', nome: 'Ambrosini', numero: 11 },
  { id: 'domagnano_9', file: 'esempi/nanni.webp', nome: 'Nanni', numero: 31 },
  { id: 'domagnano_23', file: 'esempi/babboni.webp', nome: 'Babboni', numero: 9 },
  { id: 'academy_5', file: 'giocatori/academy_5.webp', nome: 'Ciacci', numero: 26 },
  { file: 'esempi/4.webp' }, { file: 'esempi/5.webp' }, { file: 'esempi/6.webp' }, { file: 'esempi/7.webp' },
];
/**
 * I personaggi LIVE: al posto dell'avatar in formazioni, rose, listone e
 * pagina del giocatore. Solo chi ha detto si' (Alex, 01/12: Nanni e Babboni;
 * gli altri disegni restano esempi). Il file sta nel bucket «personaggi»,
 * cartella giocatori/, scontornato; se manca torna l'avatar di sempre.
 * Ritiro: togliere la riga qui e il file dal bucket.
 */
export const PERSONAGGI_ATTIVI = {
  domagnano_9: 'giocatori/domagnano_9.webp', // Simone Nanni
  domagnano_23: 'giocatori/domagnano_23.webp', // Daniele Babboni
  academy_5: 'giocatori/academy_5.webp', // Mattia Ciacci (FT-KVXK, 01/12)
};
/**
 * Gli esempi da far vedere (banner in Home e pagina #/personaggio): ogni
 * personaggio LIVE ci entra da solo (Alex, 02/12: «quando viene aggiunto un
 * personaggio aggiungilo anche nella lista»), dopo quelli col nome e prima
 * dei disegni senza nome. Meglio scriverlo anche in PERSONAGGI_ESEMPI con id,
 * nome e numero di maglia: se manca, esce col cognome del listone.
 */
export function esempiPersonaggi(cognome = () => '') {
  const gia = new Set(PERSONAGGI_ESEMPI.map((e) => e.id).filter(Boolean));
  const nuovi = Object.entries(PERSONAGGI_ATTIVI).filter(([id]) => !gia.has(id))
    .map(([id, file]) => ({ id, file, nome: cognome(id) || undefined }));
  const conNome = PERSONAGGI_ESEMPI.filter((e) => e.nome);
  return [...conNome, ...nuovi, ...PERSONAGGI_ESEMPI.filter((e) => !e.nome)];
}

/**
 * Chiave PUBBLICA VAPID per le notifiche a telefono chiuso. E' pubblica per
 * costruzione: sta nel frontend come la chiave anon di Supabase.
 *
 * La chiave PRIVATA non va MAI qui: sta nei secret di Supabase e la usa solo
 * la funzione che spedisce. Si generano in coppia — vedi
 * supabase/functions/promemoria/README.md.
 *
 * Finche' resta vuota le push sono spente e l'app lo dice, invece di chiedere
 * un permesso che non userebbe.
 */
export const VAPID_PUBBLICA = 'BLrGGXQUEc9KX2oOtPO5ygNu5Z1tcDKmCLMMBX7Dq9IcR4qFwfw65uPoFRXUWHl8_wrxKgYpy4JqYw5k19QEklo';

/** Lingue dell'interfaccia. Per ora l'app parla solo italiano: quando ne
 *  arriverà un'altra basta aggiungerla qui. */
export const LINGUE = [['it', 'Italiano'], ['es', 'Español']];
