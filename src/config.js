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
  // Alex, 02/12: titolare e' lui, a San Marino (ha lui marchio e nome di
  // Fantatitano). Prima era Mediterranean Digital Solutions Ltd, a Malta.
  nome: 'Alex Conti',
  /**
   * Se un giorno il titolare tornasse una societa': la persona che la
   * rappresenta, attaccata al nome ("<societa'>, rappresentata da <nome>").
   * Con una persona fisica resta vuoto.
   */
  rappresentante: '',
  sede: 'Via Consiglio dei Sessanta 153, 47891 Dogana',
  paese: 'San Marino',
  // Identificativi di una societa' (partita IVA, registro delle imprese): con
  // una persona fisica restano vuoti e la riga del titolare li salta.
  registrazioneFiscale: '',
  licenza: '',
  email: 'support@fantatitano.site',   // per le richieste sui dati (Alex, 02/12)
  telefono: '',         // Alex, 13/10: niente telefono in pagina, per i contatti basta l'e-mail
  // La PEC e' un'istituzione italiana: qui resta vuota, la riga la salta.
  pec: '',
  /**
   * Il titolare sta dentro lo Spazio economico europeo?
   *
   * Non e' un dettaglio formale: decide se esiste un trasferimento da
   * dichiarare. I dati stanno su server nell'Unione; se chi li amministra sta
   * dentro, non escono e non c'e' niente da giustificare. Se sta fuori, li
   * guarda da fuori, e l'informativa deve dire su che cosa si regge.
   *
   * San Marino e' fuori dallo SEE e senza decisione di adeguatezza europea:
   * false, con la frase qui sotto (Alex, 02/12: da far rileggere a un legale).
   */
  dentroSEE: false,
  /** Se dentroSEE e' false: su che cosa si regge l'accesso da fuori dallo SEE.
   *  Esce in Privacy dopo «... quindi li amministra da fuori.» */
  trasferimenti: 'San Marino ha una legge sulla protezione dei dati allineata al GDPR (Legge 21 dicembre 2018 n. 171) e un\'autorità di controllo propria. '
    + 'I dati restano sui server nell\'Unione: da San Marino ci si accede solo per gestire l\'app (assistenza, verifiche, correzioni), con un accesso protetto e riservato al titolare, '
    + 'e non vengono copiati altrove né venduti. Per chi vive nell\'Unione valgono tutti i diritti del GDPR descritti qui sotto.',
  /** Rappresentante nello SEE (art. 27 GDPR), se nominato. */
  rappresentanteUE: '',
};
/** Data dell'ultima revisione dei testi legali, in ISO. */
export const LEGALI_AGGIORNATE = '2026-12-17';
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

/**
 * I pronostici 1 X 2 della giornata (071). In pausa (Alex, 02/12:
 * «disabilita temporaneamente la parte dei pronostici»): niente tessera in
 * Home, niente voce nel menu, la pagina #/pronostici dice che arrivano a
 * breve. I dati restano nel database: tornano mettendo true. Le prove li
 * accendono con window.__PRONOSTICI__.
 */
export const PRONOSTICI = false;
export const pronosticiAttivi = () => PRONOSTICI || (typeof window !== 'undefined' && window.__PRONOSTICI__ === true);
export const PERSONAGGI_URL = `${SUPABASE_URL}/storage/v1/object/public/personaggi/`;
export const PERSONAGGI_ESEMPI = [
  { id: 'cailungo_5', file: 'giocatori/cailungo_5.webp', nome: 'De Paoli', numero: 2 },
  { id: 'juvenes_17', file: 'giocatori/juvenes_17.webp', nome: 'Comuniello', numero: 24 },
  { file: 'esempi/ambrosini.webp', nome: 'Ambrosini', numero: 11 },
  { id: 'domagnano_9', file: 'giocatori/domagnano_9-2.webp', nome: 'Nanni', numero: 31 },
  { id: 'domagnano_23', file: 'giocatori/domagnano_23.webp', nome: 'Babboni', numero: 9 },
  { id: 'academy_5', file: 'giocatori/academy_5.webp', nome: 'Ciacci', numero: 26 },
  { id: 'cosmos_13', file: 'giocatori/cosmos_13.webp', nome: 'Lisi', numero: 7 },
  { id: 'domagnano_5', file: 'giocatori/domagnano_5.webp', nome: 'Perazzini', numero: 27 },
  { id: 'trefiori_24', file: 'giocatori/trefiori_24.webp', nome: 'Prandelli', numero: 9 },
  { id: 'domagnano_14', file: 'giocatori/domagnano_14.webp', nome: 'Fusco', numero: 21 },
  { id: 'sangiovanni_8', file: 'giocatori/sangiovanni_8.webp', nome: 'Osmani', numero: 55 },
  { id: 'juvenes_2', file: 'giocatori/juvenes_2.webp', nome: 'Colella', numero: 1 },
  { id: 'faetano_14', file: 'giocatori/faetano_14.webp', nome: 'Elia', numero: 26 },
  { id: 'lafiorita_22', file: 'giocatori/lafiorita_22.webp', nome: 'Bonetti', numero: 9 },
  { id: 'virtus_12', file: 'giocatori/virtus_12-2.webp', nome: 'Amati', numero: 21 },
  { id: 'faetano_8', file: 'giocatori/faetano_8.webp', nome: 'Di Palma', numero: 22 },
  { id: 'fiorentino_14', file: 'giocatori/fiorentino_14.webp', nome: 'Azzurro', numero: 99 },
  { id: 'sangiovanni_3', file: 'giocatori/sangiovanni_3.webp', nome: 'Ronci', numero: 1 },
  { id: 'murata_20', file: 'giocatori/murata_20.webp', nome: 'Ruocco', numero: 70 },
  { id: 'faetano_25', file: 'giocatori/faetano_25.webp', nome: 'Rivas', numero: 7 },
  { id: 'libertas_5', file: 'giocatori/libertas_5.webp', nome: 'De Biagi', numero: 28 },
  { id: 'cailungo_20', file: 'giocatori/cailungo_20.webp', nome: 'Costa', numero: 70 },
  { id: 'academy_11', file: 'giocatori/academy_11.webp', nome: 'Forcellini', numero: 2 },
  { id: 'folgore_21', file: 'giocatori/folgore_21.webp', nome: 'Pierri', numero: 10 },
  { id: 'murata_2', file: 'giocatori/murata_2.webp', nome: 'Olivieri', numero: 99 },
  { id: 'trepenne_8', file: 'giocatori/trepenne_8.webp', nome: 'Ruiz', numero: 33 },
  { id: 'sangiovanni_9', file: 'giocatori/sangiovanni_26.webp', nome: 'Caverzan', numero: 22 },
  { id: 'juvenes_10', file: 'giocatori/juvenes_10.webp', nome: 'Calp', numero: 32 },
  { id: 'domagnano_6', file: 'giocatori/domagnano_6.webp', nome: 'Guglielmi', numero: 41 },
  { id: 'sangiovanni_22', file: 'giocatori/sangiovanni_22.webp', nome: 'Klyvchuk', numero: 7 },
  { id: 'cailungo_13', file: 'giocatori/cailungo_13.webp', nome: 'Persichilli', numero: 11 },
  { id: 'cailungo_1', file: 'giocatori/cailungo_1.webp', nome: 'Tordella', numero: 71 },
  { id: 'faetano_21', file: 'giocatori/faetano_21.webp', nome: 'Ulizio', numero: 5 },
  { id: 'faetano_4', file: 'giocatori/faetano_4.webp', nome: 'Tugliani', numero: 4 },
  { id: 'fiorentino_4', file: 'giocatori/fiorentino_4b.webp', nome: 'Costantini', numero: 23 },
  { id: 'cailungo_6', file: 'giocatori/cailungo_6b.webp', nome: 'Parisi', numero: 33 },
  { id: 'fiorentino_18', file: 'giocatori/fiorentino_18.webp', nome: 'Steger', numero: 77 },
  { id: 'academy_4', file: 'giocatori/academy_4.webp', nome: 'Amici', numero: 24 },
  { id: 'fiorentino_5', file: 'giocatori/fiorentino_5.webp', nome: 'Simiri', numero: 24 },
  { id: 'fiorentino_22', file: 'giocatori/fiorentino_22.webp', nome: 'Pesciarelli', numero: 7 },
  { id: 'libertas_7', file: 'giocatori/libertas_7.webp', nome: 'Ginobi', numero: 27 },
  { id: 'trepenne_26', file: 'giocatori/trepenne_26.webp', nome: 'Carrer', numero: 17 },
  { id: 'cosmos_11', file: 'giocatori/cosmos_11.webp', nome: 'Sartini', numero: 9 },
  { id: 'academy_14', file: 'giocatori/academy_14.webp', nome: 'Canarezza', numero: 27 },
  { id: 'sangiovanni_2', file: 'giocatori/sangiovanni_2.webp', nome: 'Pizzolante', numero: 74 },
  { id: 'academy_19', file: 'giocatori/academy_19.webp', nome: 'Pasolini', numero: 4 },
  { id: 'folgore_12', file: 'giocatori/folgore_12.webp', nome: 'Pancotti', numero: 19 },
  { id: 'trepenne_4', file: 'giocatori/trepenne_4.webp', nome: 'Scarcella', numero: 19 },
  { id: 'domagnano_17', file: 'giocatori/domagnano_17.webp', nome: 'Ferraro', numero: 17 },
  { id: 'juvenes_6', file: 'giocatori/juvenes_6.webp', nome: 'Sartini', numero: 6 },
  { id: 'murata_12', file: 'giocatori/murata_12.webp', nome: 'Peri', numero: 24 },
  { id: 'domagnano_27', file: 'giocatori/domagnano_27.webp', nome: 'Fortunato', numero: 42 },
  { id: 'sangiovanni_13', file: 'giocatori/sangiovanni_13.webp', nome: 'Zanni', numero: 99 },
  { id: 'cosmos_6', file: 'giocatori/cosmos_6.webp', nome: 'Varrella', numero: 5 },
  { id: 'sangiovanni_16', file: 'giocatori/sangiovanni_16.webp', nome: 'Gregori', numero: 91 },
  { id: 'trefiori_23', file: 'giocatori/trefiori_23.webp', nome: 'Bernardi', numero: 10 },
  { id: 'cosmos_5', file: 'giocatori/cosmos_5.webp', nome: 'Rossi', numero: 3 },
  { id: 'murata_10', file: 'giocatori/murata_10.webp', nome: 'Baldazzi', numero: 4 },
  { id: 'f234', file: 'giocatori/f234.webp', nome: 'Pelliccioni', numero: 6 },
  { id: 'f990', file: 'giocatori/f990.webp', nome: 'Fortunati', numero: 2 },
  { id: 'f720', file: 'giocatori/f720.webp', nome: 'Fortunati', numero: 13 },
  { id: 'f80', file: 'giocatori/f80.webp', nome: 'Toccaceli', numero: 10 },
  { id: 'f353', file: 'giocatori/f353.webp', nome: 'Pazzaglia', numero: 4 },
  { id: 'f44', file: 'giocatori/f44.webp', nome: 'Moretti', numero: 8 },
  { id: 'f147', file: 'giocatori/f147.webp', nome: 'Ercolani', numero: 7 },
  { id: 'f145', file: 'giocatori/f145.webp', nome: 'Podeschi', numero: 7 },
  { id: 'f180', file: 'giocatori/f180.webp', nome: 'Donati', numero: 4 },
  { id: 'f261', file: 'giocatori/f261.webp', nome: 'Belloni', numero: 20 },
  { id: 'f494', file: 'giocatori/f494.webp', nome: 'Ballarini', numero: 21 },
  { id: 'f1215', file: 'giocatori/f1215.webp', nome: 'Abbruciati', numero: 15 },
  { id: 'f286', file: 'giocatori/f286.webp', nome: 'Taddei', numero: 1 },
  { id: 'f1051', file: 'giocatori/f1051.webp', nome: 'Semproli', numero: 11 },
  { id: 'f215', file: 'giocatori/f215.webp', nome: 'Agostini', numero: 1 },
  { id: 'f495', file: 'giocatori/f495.webp', nome: 'Littera', numero: 31 },
  { id: 'f35', file: 'giocatori/f35.webp', nome: 'Contato', numero: 16 },
  { id: 'f1226', file: 'giocatori/f1226-2.webp', nome: 'Tani', numero: 11 },
  { id: 'f1000', file: 'giocatori/f1000.webp', nome: 'Timpani', numero: 11 },
  { id: 'f149', file: 'giocatori/f149.webp', nome: 'Cola', numero: 9 },
  { id: 'f1211', file: 'giocatori/f1211.webp', nome: 'Michelotti', numero: 4 },
  { id: 'f210', file: 'giocatori/f210.webp', nome: 'Gatti', numero: 44 },
  { id: 'f334', file: 'giocatori/f334.webp', nome: 'Cecchini', numero: 9 },
  { id: 'f361', file: 'giocatori/f361.webp', nome: 'Ercolani', numero: 88 },
  { id: 'f267', file: 'giocatori/f267.webp', nome: 'Burgagni', numero: 13 },
  { id: 'f992', file: 'giocatori/f992.webp', nome: 'Menghi', numero: 3 },
  { id: 'f417', file: 'giocatori/f417.webp', nome: 'Schiano', numero: 8 },
  { id: 'f343', file: 'giocatori/f343.webp', nome: 'Bizzocchi', numero: 1 },
  { id: 'f474', file: 'giocatori/f474.webp', nome: 'Forcellini', numero: 1 },
  { id: 'f88', file: 'giocatori/f88.webp', nome: 'Rossini', numero: 10 },
  { id: 'f272', file: 'giocatori/f272.webp', nome: 'Celli', numero: 8 },
  { id: 'f258', file: 'giocatori/f258.webp', nome: 'Toccaceli', numero: 7 },
  { id: 'f159', file: 'giocatori/f159-2.webp', nome: 'Chiaruzzi', numero: 6 },
  { id: 'f90001', file: 'giocatori/f90001.webp', nome: 'Guidi', numero: 14 },
  { id: 'f1210', file: 'giocatori/f1210.webp', nome: 'Giardi', numero: 3 },
  { id: 'f991', file: 'giocatori/f991.webp', nome: 'Guidi', numero: 14 },
  { id: 'f174', file: 'giocatori/f174.webp', nome: 'Mularoni', numero: 3 },
  { id: 'f1208', file: 'giocatori/f1208.webp', nome: 'Michelotti', numero: 1 },
  { id: 'f986', file: 'giocatori/f986.webp', nome: 'Rastelli', numero: 12 },
  { id: 'f1213', file: 'giocatori/f1213-2.webp', nome: 'Pasquali', numero: 5 },
  { id: 'f1007', file: 'giocatori/f1007.webp', nome: 'Marzi', numero: 17 },
  { id: 'f220', file: 'giocatori/f220.webp', nome: 'Busignani', numero: 18 },
  { id: 'f1222', file: 'giocatori/f1222-2.webp', nome: 'Balducci', numero: 99 },
  { id: 'f155', file: 'giocatori/f155.webp', nome: 'Cavalli', numero: 15 },
  { id: 'f1218', file: 'giocatori/f1218.webp', nome: 'Bucci', numero: 1 },
  { id: 'f363', file: 'giocatori/f363.webp', nome: 'Beccari', numero: 11 },
  { id: 'f146', file: 'giocatori/f146.webp', nome: 'Quaranta', numero: 16 },
  { id: 'f1227', file: 'giocatori/f1227.webp', nome: 'Bernacchia', numero: null },
  { id: 'f182', file: 'giocatori/f182.webp', nome: 'Flammini', numero: 11 },
  { id: 'f699', file: 'giocatori/f699.webp', nome: 'Oddone', numero: 11 },
  { id: 'f179', file: 'giocatori/f179.webp', nome: 'Marinelli', numero: 4 },
  { id: 'f983', file: 'giocatori/f983.webp', nome: 'Cavalli', numero: 9 },
  { id: 'f262', file: 'giocatori/f262.webp', nome: 'Pasqualini', numero: 30 },
  { id: 'f83', file: 'giocatori/f83.webp', nome: 'Verri', numero: 7 },
  { id: 'academy_26', file: 'giocatori/academy_26.webp', nome: 'Molinari', numero: 10 },
  { id: 'cosmos_8', file: 'giocatori/cosmos_8.webp', nome: 'Palazzi', numero: 24 },
  { id: 'murata_14', file: 'giocatori/murata_14.webp', nome: 'Pasolini', numero: 22 },
  { id: 'faetano_15', file: 'giocatori/faetano_15.webp', nome: 'Renzi', numero: 16 },
  { id: 'murata_23', file: 'giocatori/murata_23.webp', nome: 'Brisigotti', numero: 11 },
  { id: 'murata_8', file: 'giocatori/murata_8.webp', nome: 'Martelli', numero: 3 },
  { id: 'trepenne_6', file: 'giocatori/trepenne_6.webp', nome: 'Meriano', numero: 6 },
  { id: 'juvenes_12', file: 'giocatori/juvenes_12.webp', nome: 'Lisi', numero: 88 },
  { id: 'murata_15', file: 'giocatori/murata_15.webp', nome: 'Sarti', numero: 42 },
  { id: 'cailungo_4', file: 'giocatori/cailungo_4.webp', nome: 'Santi', numero: 5 },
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
  domagnano_9: 'giocatori/domagnano_9-2.webp', // Simone Nanni (disegno nuovo 18/12)
  domagnano_23: 'giocatori/domagnano_23.webp', // Daniele Babboni
  academy_5: 'giocatori/academy_5.webp', // Mattia Ciacci (FT-KVXK, 01/12)
  cosmos_13: 'giocatori/cosmos_13.webp', // Davide Lisi (FT-X2HC, 02/12)
  domagnano_5: 'giocatori/domagnano_5.webp', // Diego Perazzini (FT-ET7M, 02/12)
  trefiori_24: 'giocatori/trefiori_24.webp', // Matteo Prandelli (FT-5ZY4, 02/12)
  domagnano_14: 'giocatori/domagnano_14.webp', // Mattia Fusco (FT-9WTE, 02/12)
  sangiovanni_8: 'giocatori/sangiovanni_8.webp', // Simone Osmani (FT-ZLCR, 02/12)
  juvenes_2: 'giocatori/juvenes_2.webp', // Rocco Colella (FT-TRKR, 02/12)
  faetano_14: 'giocatori/faetano_14.webp', // Giuseppe Elia (FT-E5R8, 02/12)
  lafiorita_22: 'giocatori/lafiorita_22.webp', // Matthias Bonetti (FT-LD52, 02/12)
  virtus_12: 'giocatori/virtus_12-2.webp', // Armando Amati (FT-TG4L, 02/12; disegno nuovo 19/12)
  cailungo_7: 'giocatori/cailungo_7.webp', // Davide Montalti (FT-DB6V, 02/12)
  trefiori_11: 'giocatori/trefiori_11.webp', // Diego Moretti (FT-Q6FK, 02/12)
  faetano_8: 'giocatori/faetano_8.webp', // Ciro Di Palma (FT-HJ8E, 02/12)
  fiorentino_14: 'giocatori/fiorentino_14.webp', // Antonio Azzurro (FT-B6BZ, 03/12)
  sangiovanni_3: 'giocatori/sangiovanni_3.webp', // Matteo Ronci (FT-2A8N, 03/12)
  murata_20: 'giocatori/murata_20.webp', // Vincenzo Ruocco (FT-876V, 03/12)
  faetano_25: 'giocatori/faetano_25.webp', // Juan David Rivas (FT-A727, 03/12)
  libertas_5: 'giocatori/libertas_5.webp', // Alex De Biagi (FT-X9SZ, 03/12)
  cailungo_20: 'giocatori/cailungo_20.webp', // Emanuele Costa (FT-RNSD, 03/12)
  academy_11: 'giocatori/academy_11.webp', // Samuele Forcellini (FT-68L9, 04/12)
  folgore_21: 'giocatori/folgore_21.webp', // Giuseppe Pierri (FT-33ZN, 04/12)
  murata_2: 'giocatori/murata_2.webp', // Alberto Olivieri (FT-T5RT, 04/12)
  trepenne_8: 'giocatori/trepenne_8.webp', // Brian Joel Ruiz (FT-AK2Z, 04/12)
  sangiovanni_9: 'giocatori/sangiovanni_26.webp', // Thomas Caverzan (FT-R3U9, 04/12; dal 20/12 sulla riga del listone, la 26 era il suo doppione)
  juvenes_10: 'giocatori/juvenes_10.webp', // Santiago Tomas Calp (FT-PUNY, 04/12)
  domagnano_6: 'giocatori/domagnano_6.webp', // Filippo Guglielmi (FT-VHNR, 04/12)
  sangiovanni_22: 'giocatori/sangiovanni_22.webp', // Denys Klyvchuk (FT-XS89, 04/12)
  cailungo_13: 'giocatori/cailungo_13.webp', // Lorenzo Persichilli (FT-PTW7, 04/12)
  cailungo_1: 'giocatori/cailungo_1.webp', // Manuel Tordella (FT-CHQ4, 04/12)
  faetano_21: 'giocatori/faetano_21.webp', // Andrea Ulizio (FT-CLY2, 04/12)
  faetano_4: 'giocatori/faetano_4.webp', // Samuele Tugliani (FT-HVXT, 04/12)
  fiorentino_4: 'giocatori/fiorentino_4b.webp', // Mattia Costantini (FT-CQSG, 05/12; disegno nuovo 06/12)
  cailungo_6: 'giocatori/cailungo_6b.webp', // Ciro Parisi (FT-X6LM, 05/12; disegno nuovo 06/12)
  fiorentino_18: 'giocatori/fiorentino_18.webp', // Luciano Steger (FT-8J86, 05/12)
  academy_4: 'giocatori/academy_4.webp', // Pietro Amici (FT-4NBE, 06/12)
  fiorentino_5: 'giocatori/fiorentino_5.webp', // Cristian Simiri (FT-6SC8, 06/12)
  fiorentino_22: 'giocatori/fiorentino_22.webp', // Manuel Pesciarelli (FT-UJCZ, 06/12)
  libertas_7: 'giocatori/libertas_7.webp', // Kristian Ginobi (FT-8BCC, 06/12)
  trepenne_26: 'giocatori/trepenne_26.webp', // Alexander Carrer (FT-NY5E, 06/12)
  cosmos_11: 'giocatori/cosmos_11.webp', // Nicola Sartini (FT-87TR, 06/12)
  academy_14: 'giocatori/academy_14.webp', // Lorenzo Canarezza (FT-SZVA, 06/12)
  sangiovanni_2: 'giocatori/sangiovanni_2.webp', // Manuel Pizzolante (FT-N6LS, 08/12)
  academy_19: 'giocatori/academy_19.webp', // Luca Pasolini (FT-5585, 08/12)
  folgore_12: 'giocatori/folgore_12.webp', // Samuel Pancotti (FT-U4VS, 08/12)
  trepenne_4: 'giocatori/trepenne_4.webp', // Domenico Scarcella (FT-LZHQ, 08/12)
  domagnano_17: 'giocatori/domagnano_17.webp', // Nicolas Ferraro (FT-C4MJ, 09/12)
  domagnano_27: 'giocatori/domagnano_27.webp', // Lorenzo Fortunato (FT-9FAB, 09/12)
  sangiovanni_13: 'giocatori/sangiovanni_13.webp', // Mattia Zanni (FT-MTPW, 10/12)
  cosmos_6: 'giocatori/cosmos_6.webp', // Gabriele Varrella (FT-WLCB, 10/12)
  sangiovanni_16: 'giocatori/sangiovanni_16.webp', // Emanuele Gregori (FT-36QV, 11/12, testo p2)
  trefiori_23: 'giocatori/trefiori_23.webp', // Tommaso Bernardi (FT-WXUA, 11/12)
  cosmos_5: 'giocatori/cosmos_5.webp', // Francesco Rossi (FT-QY9U, 12/12)
  murata_10: 'giocatori/murata_10.webp', // Alberto Baldazzi (consenso in DM ad Alex, 15/12)
  f234: 'giocatori/f234.webp', // futsal · Andrea Pelliccioni, Cosmos (16/12, codici verificati da Alex)
  f990: 'giocatori/f990.webp', // futsal · Simone Fortunati, Faetano (16/12, codici verificati da Alex)
  f720: 'giocatori/f720.webp', // futsal · Luca Fortunati, Faetano (16/12, codici verificati da Alex)
  f80: 'giocatori/f80.webp', // futsal · Samuel Toccaceli, Pennarossa (16/12, codici verificati da Alex)
  f353: 'giocatori/f353.webp', // futsal · Marco Pazzaglia, Folgore (16/12, codici verificati da Alex)
  f44: 'giocatori/f44.webp', // futsal · Matteo Moretti, Libertas (16/12, codici verificati da Alex)
  f147: 'giocatori/f147.webp', // futsal · Michele Ercolani, Folgore (16/12, codici verificati da Alex)
  f145: 'giocatori/f145.webp', // futsal · Edoardo Podeschi, Virtus (16/12, codici verificati da Alex)
  f180: 'giocatori/f180.webp', // futsal · Filippo Donati, Faetano (16/12, codici verificati da Alex)
  f261: 'giocatori/f261.webp', // futsal · Fabio Belloni, Virtus (16/12, codici verificati da Alex)
  f494: 'giocatori/f494.webp', // futsal · Thomas Ballarini, Folgore (16/12, codici verificati da Alex)
  f1215: 'giocatori/f1215.webp', // futsal · Roberto Abbruciati, Folgore (16/12, codici verificati da Alex)
  f286: 'giocatori/f286.webp', // futsal · Gabriele Taddei, Faetano (16/12, codici verificati da Alex)
  f1051: 'giocatori/f1051.webp', // futsal · Mattia Semproli, Folgore (16/12, codici verificati da Alex)
  f215: 'giocatori/f215.webp', // futsal · Davide Agostini, Domagnano (16/12, codici verificati da Alex)
  f495: 'giocatori/f495.webp', // futsal · Nicholas Romeo Littera, Tre Penne (16/12, codici verificati da Alex)
  f35: 'giocatori/f35.webp', // futsal · Andrea Contato, Fiorentino (16/12, codici verificati da Alex)
  f1226: 'giocatori/f1226-2.webp', // futsal · Mikele Tani, Murata (16/12, codici verificati da Alex; disegno nuovo 18/12)
  f1000: 'giocatori/f1000.webp', // futsal · Davide Timpani, Pennarossa (16/12, codici verificati da Alex)
  f149: 'giocatori/f149.webp', // futsal · Nicholas Cola, Tre Penne (16/12)
  f1211: 'giocatori/f1211.webp', // futsal · Yari Michelotti, Fiorentino (16/12)
  f210: 'giocatori/f210.webp', // futsal · Francesco Gatti, Domagnano (16/12)
  f334: 'giocatori/f334.webp', // futsal · Lorenzo Cecchini, Juvenes (16/12)
  f361: 'giocatori/f361.webp', // futsal · Andrea Ercolani, La Fiorita (16/12)
  f267: 'giocatori/f267.webp', // futsal · Alexandro Burgagni, Cailungo (16/12)
  f992: 'giocatori/f992.webp', // futsal · Mattia Menghi, Faetano (16/12)
  f417: 'giocatori/f417.webp', // futsal · Lorenzo Schiano, Fiorentino (16/12)
  f343: 'giocatori/f343.webp', // futsal · Lorenzo Bizzocchi, La Fiorita (16/12)
  f474: 'giocatori/f474.webp', // futsal · David Forcellini, Virtus (16/12)
  f88: 'giocatori/f88.webp', // futsal · Nicolas Rossini, Fiorentino (16/12)
  f272: 'giocatori/f272.webp', // futsal · Simone Celli, Pennarossa (16/12)
  f258: 'giocatori/f258.webp', // futsal · Andrea Toccaceli, Fiorentino (16/12)
  f159: 'giocatori/f159-2.webp', // futsal · Filippo Chiaruzzi, Juvenes Dogana (16/12; disegno nuovo 18/12, verificato da Alex)
  f90001: 'giocatori/f90001.webp', // futsal · Matteo Guidi, La Fiorita (16/12, consenso confermato ad Alex)
  f1210: 'giocatori/f1210.webp', // futsal · Jacopo Giardi, Fiorentino (16/12, verificato da Alex)
  f991: 'giocatori/f991.webp', // futsal · Mattia Guidi, Faetano (16/12, verificato da Alex)
  f174: 'giocatori/f174.webp', // futsal · Rocco Mularoni, Folgore (17/12, verificato da Alex)
  f1208: 'giocatori/f1208.webp', // futsal · Gianluca Michelotti, portiere Fiorentino (17/12, verificato da Alex)
  f986: 'giocatori/f986.webp', // futsal · Pietro Rastelli, portiere Faetano (18/12, verificato da Alex)
  f1213: 'giocatori/f1213-2.webp', // futsal · Daniel Pasquali, Fiorentino, passa al San Giovanni (18/12, verificato da Alex; disegno nuovo 18/12)
  f1007: 'giocatori/f1007.webp', // futsal · Ryan Marzi, Murata (18/12, verificato da Alex)
  f220: 'giocatori/f220.webp', // futsal · Danilo Busignani, Pennarossa (18/12, verificato da Alex)
  f1222: 'giocatori/f1222-2.webp', // futsal · Marco Balducci, portiere Murata (18/12, verificato da Alex; disegno nuovo 26/12)
  f155: 'giocatori/f155.webp', // futsal · William Cavalli, Domagnano (18/12, verificato da Alex)
  f1218: 'giocatori/f1218.webp', // futsal · Leandro Bucci, portiere Juvenes Dogana (19/12, verificato da Alex)
  f363: 'giocatori/f363.webp', // futsal · Mattia Beccari, Virtus (19/12, verificato da Alex)
  f146: 'giocatori/f146.webp', // futsal · Matteo Quaranta, Juvenes Dogana (21/12, verificato da Alex)
  f1227: 'giocatori/f1227.webp', // futsal · Andrea Bernacchia, Fiorentino da gennaio (21/12, verificato da Alex)
  f699: 'giocatori/f699.webp', // futsal · Denis Gianpaolo Oddone, Tre Fiori (22/12, verificato da Alex)
  f179: 'giocatori/f179.webp', // futsal · Fiorenzo Marinelli, Tre Fiori (22/12, verificato da Alex)
  f983: 'giocatori/f983.webp', // futsal · Mattia Cavalli, Virtus (22/12, verificato da Alex)
  f182: 'giocatori/f182.webp', // futsal · Brian Flammini, Cailungo (FT-ZDD6, 26/12)
  f262: 'giocatori/f262.webp', // Elia Pasqualini, futsal La Fiorita (FT-E8D3, 16/12)
  f83: 'giocatori/f83.webp', // Paolo Verri, futsal Pennarossa (FT-8QM6, 16/12)
  academy_26: 'giocatori/academy_26.webp', // Nicola Molinari (FT-8HHZ, 16/12)
  cosmos_8: 'giocatori/cosmos_8.webp', // Mirko Palazzi (FT-73NA, 16/12)
  cailungo_5: 'giocatori/cailungo_5.webp', // Federico De Paoli (FT-VL62, 16/12)
  juvenes_17: 'giocatori/juvenes_17.webp', // Andrea Comuniello (FT-ZXPU, 16/12)
  murata_14: 'giocatori/murata_14.webp', // Filippo Pasolini (FT-8YNA, 17/12)
  juvenes_6: 'giocatori/juvenes_6.webp', // Stefano Sartini (FT-ZTSE, 19/12)
  murata_12: 'giocatori/murata_12.webp', // Giacomo Peri (FT-6Q44, 20/12)
  faetano_15: 'giocatori/faetano_15.webp', // Alessandro Renzi (FT-TYBW, 21/12)
  murata_23: 'giocatori/murata_23.webp', // Alessandro Brisigotti (FT-JUJF, 21/12)
  murata_8: 'giocatori/murata_8.webp', // Luca Martelli (FT-HH2Z, 21/12)
  trepenne_6: 'giocatori/trepenne_6.webp', // Gino Meriano (FT-HEXC, 21/12)
  juvenes_12: 'giocatori/juvenes_12.webp', // Kevin Lisi (FT-HEJ5, 24/12)
  murata_15: 'giocatori/murata_15.webp', // Mattia Sarti (FT-F6YB, 25/12)
  cailungo_4: 'giocatori/cailungo_4.webp', // Filippo Santi (FT-QNAS, 26/12)
};
/**
 * ALLENATORI E STAFF COL PERSONAGGIO (p2, 102; Alex, 11/12). Non sono nel
 * listone: compaiono nella scheda della squadra (listone filtrato per
 * societa') e nei social. La chiave e' quella scelta in console quando si
 * verifica (staff_<club>_<cognome>), cosi' il ritiro si ritrova; `club` e'
 * l'id della societa', `ruolo` uno di RUOLI_STAFF (src/views/personaggio.js).
 * Lo staff del futsal ha `sport: 'futsal'` e `club` e' l'id di src/futsal-dati.js:
 * compare nella pagina della Porta della squadra e nelle statistiche filtrate
 * per squadra, mai nel listone del calcio (Alex, 22/12).
 * Ritiro: togliere la riga qui e il file dal bucket, entro 7 giorni.
 *   staff_domagnano_rossi: { file: 'staff/staff_domagnano_rossi.webp', nome: 'Mario Rossi', ruolo: 'Allenatore', club: 'domagnano' },
 */
export const STAFF_ATTIVI = {
  staff_domagnano_amati: { file: 'staff/staff_domagnano_amati.webp', nome: 'Manuel Amati', ruolo: 'Allenatore', club: 'domagnano' }, // FT-8S3S, 11/12 (testo p1, modulo da giocatore)
  staff_futsal_lafiorita_pietrangeli: { file: 'staff/staff_futsal_lafiorita_pietrangeli.webp', nome: 'Pierpaolo Pietrangeli', ruolo: 'Allenatore', club: 'lafiorita', sport: 'futsal' }, // 22/12, verificato da Alex (disegno mandato da lui)
};
/** Lo staff col personaggio di una societa', l'allenatore per primo (calcio, o futsal con sport 'futsal'). */
export function staffDelClub(clubId, ruoli = [], sport = 'calcio') {
  return Object.entries(STAFF_ATTIVI).filter(([, x]) => x.club === clubId && (x.sport || 'calcio') === sport).map(([id, x]) => ({ id, ...x }))
    .sort((a, b) => (ruoli.indexOf(a.ruolo) + 1 || 99) - (ruoli.indexOf(b.ruolo) + 1 || 99) || a.nome.localeCompare(b.nome));
}
/** Subito dopo l'ultimo personaggio aggiunto, sempre questi (Alex, 02/12: Lisi e Prandelli). */
export const PERSONAGGI_IN_TESTA = ['cosmos_13', 'trefiori_24'];
/**
 * Gli esempi da far vedere (banner in Home e pagina #/personaggio): ogni
 * personaggio LIVE ci entra da solo (Alex, 02/12: «quando viene aggiunto un
 * personaggio aggiungilo anche nella lista»). Ordine (Alex, 02/12): primo
 * l'ultimo aggiunto (l'ultima riga di PERSONAGGI_ATTIVI), poi quelli di
 * PERSONAGGI_IN_TESTA, poi gli altri col nome, in fondo i disegni senza nome.
 * Meglio scriverlo anche in PERSONAGGI_ESEMPI con id, nome e numero di maglia:
 * se manca, esce col cognome del listone. `stretto`: i file di giocatori/ sono
 * scontornati a filo del disegno e nel riquadro vanno staccati dai bordi.
 */
export function esempiPersonaggi(cognome = () => '') {
  const gia = new Set(PERSONAGGI_ESEMPI.map((e) => e.id).filter(Boolean));
  const nuovi = Object.entries(PERSONAGGI_ATTIVI).filter(([id]) => !gia.has(id))
    .map(([id, file]) => ({ id, file, nome: cognome(id) || undefined }));
  const conNome = [...PERSONAGGI_ESEMPI.filter((e) => e.nome), ...nuovi];
  const ultimo = Object.keys(PERSONAGGI_ATTIVI).at(-1);
  const testa = [ultimo, ...PERSONAGGI_IN_TESTA.filter((id) => id !== ultimo)]
    .map((id) => conNome.find((e) => e.id === id)).filter(Boolean);
  const resto = conNome.filter((e) => !testa.includes(e));
  return [...testa, ...resto, ...PERSONAGGI_ESEMPI.filter((e) => !e.nome)]
    .map((e) => ({ ...e, stretto: e.file.startsWith('giocatori/') }));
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
