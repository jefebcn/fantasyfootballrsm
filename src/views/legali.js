/**
 * Dati, privacy, termini, archiviazione locale e licenze.
 *
 * Non sono documenti scritti da un legale: sono il resoconto onesto di cosa
 * l'app salva davvero, dove, chi lo vede e come si cancella, messo nell'ordine
 * che l'informativa richiede. Dove manca un dato — il titolare del trattamento
 * su tutti — il testo lo dichiara invece di inventarselo: un buco dichiarato e'
 * meglio di un nome falso in una pagina che la gente legge per fidarsi.
 */
import { esc, icon } from '../ui.js';
import { TITOLARE, CONTATTO, LEGALI_AGGIORNATE, ETA_MINIMA } from '../config.js';

const blocco = (titolo, righe) => `<section class="group"><h3>${titolo}</h3>
  <div class="a-card testo">${righe.filter(Boolean).map((r) => (Array.isArray(r) ? `<p><b>${r[0]}</b> ${r[1]}</p>` : `<p>${r}</p>`)).join('')}</div></section>`;

const dataIt = (iso) => { const d = new Date(iso); return Number.isFinite(+d)
  ? d.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' }) : iso; };

/** Il titolare e' compilato solo se c'e' almeno un nome e un recapito. */
const titolareCompilato = () => !!(TITOLARE.nome && (TITOLARE.email || CONTATTO));
const rigaTitolare = () => {
  // Il rappresentante sta attaccato al nome e non come voce separata: fra due
  // punti mediani sembrerebbe un dato accanto agli altri, e invece dice CHI
  // rappresenta quella societa'.
  const chi = TITOLARE.nome + (TITOLARE.rappresentante ? `, rappresentata da ${TITOLARE.rappresentante}` : '');
  const r = [chi, TITOLARE.sede, TITOLARE.paese,
    TITOLARE.registrazioneFiscale, TITOLARE.licenza,
    TITOLARE.email || CONTATTO, TITOLARE.telefono, TITOLARE.pec].filter(Boolean).map(esc);
  return r.join(' · ');
};

/**
 * Dove stanno i dati, e quando c'e' un trasferimento da dichiarare.
 *
 * I dati stanno su server nell'Unione: quello lo sa l'app. Se c'e' un
 * trasferimento fuori dallo Spazio economico europeo dipende da dove sta chi
 * li amministra, e quello lo dice la configurazione — non si deduce dal Paese,
 * perche' vorrebbe dire tenere un elenco di Stati dentro un file di testi.
 *
 * Col titolare a Dubai era fuori, e questa pagina lo diceva con un avviso in
 * cima: mancava il meccanismo che regge quel trasferimento, e l'app non se lo
 * inventa. Col titolare a Malta il trasferimento non esiste, e torna la frase
 * che c'era all'inizio — vera di nuovo, non rimessa per comodita'.
 */
// Alex, 13/10: niente nome del fornitore ne' indirizzo del server in pagina.
// Al GDPR basta la categoria (banca dati in cloud) e il luogo (Unione).
const rigaDove = () => 'I dati vivono in una banca dati in cloud, '
  + 'su server nell\'Unione Europea.'
  + (TITOLARE.dentroSEE
    ? ' Non sono previsti trasferimenti fuori dallo Spazio economico europeo;'
      + ' se un domani servissero, questa pagina lo direbbe prima.'
    // "ha sede in ${paese}" non si puo' scrivere: in italiano la preposizione
    // cambia col Paese — in Italia, a Malta, NEGLI Emirati — e un modello non
    // la indovina. Col trattino l'articolo non serve.
    : (TITOLARE.paese ? ` Chi risponde di quei dati ha sede fuori dallo Spazio economico europeo — ${esc(TITOLARE.paese)} —`
      + ' quindi li amministra da fuori.' : '')
      + (TITOLARE.trasferimenti ? ` ${esc(TITOLARE.trasferimenti)}` : '')
      + (TITOLARE.rappresentanteUE ? ` Rappresentante nello Spazio economico europeo: ${esc(TITOLARE.rappresentanteUE)}.` : ''));

const avvisoTitolare = `<div class="warn block">${icon('warn', 'ic sm')}<span><b>Manca il titolare del trattamento.</b>
  Finché i dati di chi gestisce l'app non sono compilati (<code>TITOLARE</code> in <code>src/config.js</code>)
  questa informativa non è completa: va riempita prima di aprire le iscrizioni oltre il giro di amici.</span></div>`;

const avvisoTrasferimenti = `<div class="warn block">${icon('warn', 'ic sm')}<span><b>Manca la base del trasferimento fuori dallo SEE.</b>
  Chi risponde dei dati ha sede fuori dallo Spazio economico europeo, quindi li amministra da fuori: serve dire
  con quale meccanismo (<code>TITOLARE.trasferimenti</code> in <code>src/config.js</code>) e, se è stato nominato,
  chi è il rappresentante nello SEE. Finché non c'è, questa informativa non è completa.</span></div>`;

const piede = () => `<p class="small muted" style="text-align:center;margin-top:4px">
  Ultimo aggiornamento: ${esc(dataIt(LEGALI_AGGIORNATE))}.<br>FANTATITANO™ · marchio depositato</p>`;

const disclaimer = blocco('Onestà su questa pagina', [
  'Questo testo descrive come funziona l\'app oggi ed è scritto per farsi capire, non nel linguaggio di un contratto. Se qualcosa non è chiaro o ti sembra sbagliato, scrivici: lo correggiamo.',
]);

export const privacy = {
  title: 'Privacy', appbar: 'back', sub: () => 'Che dati tiene l\'app',
  render() {
    return `<main class="a-body">
      ${titolareCompilato() ? '' : avvisoTitolare}
      ${!TITOLARE.dentroSEE && !TITOLARE.trasferimenti ? avvisoTrasferimenti : ''}
      ${blocco('Chi risponde dei tuoi dati', [
    titolareCompilato()
      ? `Titolare del trattamento: ${rigaTitolare()}. Per qualsiasi richiesta sui dati scrivi a quell'indirizzo.`
      : 'Non è ancora indicato chi è il titolare del trattamento. Nel frattempo il riferimento è chi amministra la tua lega, che trovi in Partecipanti.',
    'Non c\'è un responsabile della protezione dei dati (DPO): l\'app non fa trattamenti su larga scala né monitoraggio sistematico, quindi non è obbligatorio.',
  ])}
      ${blocco('Cosa viene salvato e perché', [
    ['Il tuo account:', 'indirizzo e-mail e nome che scegli, per farti entrare e riconoscerti. La password non la vede nessuno, nemmeno chi amministra: la custodisce cifrata il servizio che gestisce gli accessi.'],
    ['Se entri con Apple:', 'Apple ci passa un codice che ti identifica, l\'indirizzo e-mail (quello vero, oppure uno inventato da Apple se scegli «Nascondi la mia e-mail»: in quel caso le e-mail che ti mandiamo passano da Apple) e, solo al primo accesso, il nome che ti fa condividere. Nessuna password e nient\'altro: il resto lo tiene Apple. Puoi togliere l\'accesso a Fantatitano dalle impostazioni del tuo ID Apple.'],
    ['La tua squadra:', 'nome, stemma, maglia, rosa, formazioni e punteggi di ogni giornata. Senza questi il gioco non esiste.'],
    ['Quello che fai nella lega:', 'contestazioni aperte e, per il Giudice Dati, il registro delle modifiche ai voti. Servono a poter ricostruire come è venuto fuori un punteggio.'],
    ['Gli errori dell\'app:', 'se l\'app va in errore sul tuo telefono, manda un rapporto tecnico: il messaggio d\'errore, la versione dell\'app, la schermata (senza quale giocatore o partita stavi guardando) e il tipo di telefono, per esempio «Android · Chrome». <b>Niente che dica chi sei</b>: nessun account, nessun identificativo del telefono, e un indirizzo e-mail finito per caso dentro un messaggio viene cancellato prima di salvarlo. Sta sugli stessi server del resto, lo legge solo chi gestisce l\'app per correggere i difetti, e si cancella da solo dopo 30 giorni.'],
    ['Quando apri l\'app:', 'si segna il <b>giorno</b> in cui l\'hai aperta, una volta sola anche se la apri dieci volte. Niente ora, niente schermate, niente telefono né indirizzo IP. Serve solo a contare quante persone usano l\'app e se tornano, lo vede solo chi la gestisce, si cancella da solo dopo 400 giorni e se ne va subito se cancelli l\'account.'],
    ['Le sezioni che apri:', 'per ogni sezione dell\'app (per esempio Formazione, Classifica o Futsal) si conta <b>solo il totale del giorno</b>: un telefono conta una volta al giorno per sezione. Non si salva chi l\'ha aperta, né l\'ora, né il telefono: non c\'è niente che porti a te. Serve a capire quali parti dell\'app si usano e cosa migliorare, e si cancella da solo dopo 400 giorni.'],
    ['Gli ordini dello shop:', 'se compri qualcosa nello shop: nome e cognome, un recapito (telefono, e-mail o profilo Instagram), l\'indirizzo se chiedi la spedizione, taglia, quantità e note. Servono solo a consegnarti l\'ordine e a contattarti per il pagamento, che non passa dall\'app. Li vede solo chi gestisce l\'app.'],
    ['Il gioco in prova:', 'se giochi al nuovo gioco di Fantatitano (per ora solo in prova, su invito) si salvano sul tuo account i <b>progressi del gioco</b> — coppe, livelli e oggetti di gioco — per ritrovarli su un altro telefono. Se sei nella prova chiusa (beta), si segnano anche alcuni <b>momenti del gioco</b>: quando inizi o finisci una partita, come è finita e quanto è durata, se si è interrotta la connessione o c\'è stato un errore, con il tipo di telefono (iPhone, app per iPhone o Android). Niente nome, posizione né indirizzo IP: li vede solo chi gestisce l\'app per capire cosa migliorare, e si cancellano da soli dopo 90 giorni. Se usi «Segnala un problema», parte il testo che scrivi insieme a telefono, sistema, misura dello schermo, versione del gioco e sezione: lo legge solo chi gestisce l\'app. Per la <b>classifica generale</b> del gioco le coppe le tiene il server: ogni partita che conta ha un numero, con le scelte di gioco e com\'è finita, così il server può controllarla. Tutto questo se ne va se cancelli l\'account.'],
    ['Se compri qualcosa nel gioco:', 'paghi ad Apple (App Store) o a Google (Google Play), non a noi: <b>carta e dati di pagamento non li vediamo e non li salviamo</b>. Sul tuo account si salvano il prodotto comprato, cosa conteneva, il numero della transazione dato dallo store, prezzo, valuta, paese, data e ora, e se poi è stato rimborsato. Servono a consegnarti quello che hai pagato una volta sola, ad aiutarti se qualcosa non arriva, a gestire i rimborsi e a tenere i conti.'],
    ['Chi ti ha invitato:', 'se ti iscrivi dal link di un altro giocatore, il tuo profilo si segna chi te l\'ha mandato. Serve solo a contare gli amici che ha portato (il badge «Reclutatore»): <b>agli altri si vede il numero, mai chi sono gli amici</b>. Vale solo per un account nuovo e non si cambia.'],
    'Non ci sono profilazione, tracciatori di terze parti né cookie di marketing. Nessun dato viene venduto o ceduto.',
    ['Lo spazio sponsor:', 'in home può comparire uno spazio comprato, dichiarato con la targhetta «Sponsor». <b>Non viene scelto in base a chi sei</b>: dipende solo dalla lega in cui stai guardando — è quello di tutta l\'app, uguale per tutti, oppure quello che un\'azienda ha comprato per quella lega, uguale per tutti quelli che ci giocano. Di quello spazio si contano due numeri al giorno — quante volte è comparso e quante è stato toccato — e basta: nessun identificativo, nessun indirizzo IP, nessuna riga che ti riguardi. Non si può risalire a te perché non c\'è niente da cui risalire.'],
  ])}
      ${blocco('Su quale base', [
    ['Contratto:', 'account, squadra, rose, formazioni e punteggi. Sono quello che ti serve per giocare: senza, l\'app non può darti il servizio che hai chiesto iscrivendoti.'],
    ['Contratto, anche:', 'gli ordini dello shop: senza nome, recapito e indirizzo non si può consegnare quello che hai comprato.'],
    ['Contratto, e obblighi di legge:', 'gli acquisti nel gioco: servono a consegnarli e, dove la legge lo chiede, a tenere i conti delle vendite.'],
    ['Legittimo interesse:', 'il registro delle modifiche del Giudice Dati, i log tecnici del server e i rapporti d\'errore dell\'app, per tenere in piedi il servizio, correggerne i difetti e poter dimostrare come è stato calcolato un voto contestato. E chi ti ha invitato, per riconoscere a chi porta amici il badge «Reclutatore». E il giorno in cui apri l\'app, con il totale di quante volte si apre ogni sezione, per capire se il servizio funziona e migliorarlo.'],
    ['Consenso:', 'solo per quello che scegli tu, come caricare una foto come stemma. Lo puoi togliere quando vuoi rimuovendo la foto.'],
  ])}
      ${blocco('Chi lo vede', [
    'Gli altri partecipanti della tua lega vedono nome squadra, nome fantallenatore, stemma, maglia, rosa e formazioni una volta chiuse le giornate. È il gioco.',
    'La tua e-mail non è visibile agli altri partecipanti.',
    ['Classifica generale del gioco in prova:', 'chi ci gioca vede, nella classifica di tutti i giocatori, il nome che usi nell\'app, le tue coppe e il tuo posto. Nient\'altro: né squadra, né lega, né e-mail.'],
    ['Reclutatori:', 'accanto alla tua squadra gli altri vedono il badge «Reclutatore» e quanti amici hai portato. Ogni settimana chi ne ha portati di più può comparire nelle storie di Fantatitano su Instagram <b>col nome della squadra</b>, mai col tuo nome o la tua e-mail.'],
    ['Fornitori:', 'il fornitore della banca dati e degli accessi, con server nell\'Unione Europea, tratta i dati per conto di chi gestisce l\'app, come responsabile del trattamento, e non li usa per sé.'],
    ['Apple e Google, se compri nel gioco:', 'il pagamento lo gestiscono loro, con le loro regole sulla privacy. Il nostro server chiede allo store solo se quella transazione è pagata o rimborsata, col numero che lo store le ha dato: non gli manda né il tuo nome né la tua e-mail.'],
    ['YouTube:', 'gli highlights stanno sul canale della FSGC. Nessuna richiesta parte verso Google finché non tocchi play su un video; da quel momento Google vede il tuo indirizzo IP e cosa stai guardando, secondo le sue regole, non le nostre. Il dettaglio è in <a href="#/archiviazione">Cookie e memoria locale</a>.'],
  ])}
      ${blocco('Dove sta e per quanto', [
    rigaDove(),
    ['Per quanto:', 'finché la tua squadra esiste in una lega. Eliminata la lega o il tuo profilo, i dati vanno via con loro. Il registro delle modifiche ai voti resta finché resta la lega, in forma anonima rispetto a chi non ne fa più parte.'],
    ['Gli ordini dello shop:', 'restano finché servono a consegnarli e per quanto chiede la legge sulle vendite; se cancelli l\'account se ne vanno con lui.'],
    ['Il gioco in prova:', 'i progressi del gioco restano finché c\'è il tuo account; i momenti segnati durante la prova si cancellano da soli dopo 90 giorni; le segnalazioni restano finché servono a correggere il gioco; le coppe della classifica generale restano finché c\'è il tuo account, le partite che contano si cancellano da sole dopo 30 giorni. Se cancelli l\'account se ne va tutto, tranne quello che trovi qui sotto sugli acquisti.'],
    ['Gli acquisti nel gioco:', 'restano finché c\'è il tuo account. Se lo cancelli resta solo la riga della vendita, <b>senza più il collegamento col tuo account</b>: prodotto, contenuto, numero della transazione, prezzo, paese e data. Serve ai conti e a non consegnare due volte lo stesso acquisto.'],
    'Il listone, il calendario e i tabellini del campionato non sono dati personali tuoi: sono dati statistici ricavati dai referti pubblici della FSGC.',
    '<b>Se giochi nel campionato:</b> nome e prestazioni dei calciatori compaiono per descrivere le partite. Dalla pagina <a href="#/giocatori">Per i calciatori</a> (fantatitano.site/#/giocatori) puoi dirci che sei d\'accordo, anche per iniziative con sponsor (una scelta a parte, facoltativa), oppure chiedere di non comparire: diventi «Giocatore», con ruolo e squadra. Per quel «sì» la base è il tuo consenso, che puoi ritirare quando vuoi; sotto i 18 anni serve anche un genitore. Vale solo dopo che abbiamo verificato che sei tu, con un codice che ci mandi dal tuo Instagram o che ci conferma la tua società.',
    '<b>Cosa teniamo di quella richiesta:</b> la scelta, nome, squadra, il profilo Instagram se lo dai, se sei maggiorenne (e il nome del genitore), un contatto se lo lasci, data e ora, l\'indirizzo IP e il tipo di dispositivo da cui hai inviato, la versione del testo che hai letto, come l\'abbiamo verificata e lo screenshot del messaggio di verifica. Ogni passaggio (invio, verifica, ritiro) resta in un registro che non si modifica. Serve a dimostrare, se qualcuno lo chiede, che il consenso c\'è ed è tuo. Lo legge solo chi gestisce l\'app. Lo teniamo finché il consenso vale e per 2 anni dopo un ritiro.',
    '<b>Il tuo personaggio nei contenuti a pagamento:</b> se nel modulo <a href="#/personaggio">Il tuo personaggio</a> spunti anche la casella facoltativa, il tuo personaggio (disegno e nome) può comparire in contenuti digitali a pagamento dentro l\'app di Fantatitano, come pacchetti di gioco acquistabili. La base è il tuo consenso, separato da quello per il personaggio: se non lo dai, il personaggio compare solo nelle parti gratuite. Lo puoi ritirare quando vuoi, anche da solo: entro 7 giorni il personaggio non compare più nei contenuti a pagamento. Foto, video e voce restano fuori.',
  ])}
      ${blocco('I tuoi diritti', [
    'Puoi chiedere di <b>vedere</b> i dati che ti riguardano, di <b>correggerli</b>, di <b>cancellarli</b>, di <b>limitarne</b> l\'uso, di <b>riceverli</b> in un formato leggibile da una macchina e di <b>opporti</b> a un trattamento fondato sul legittimo interesse.',
    `Molte cose le fai già da solo: nome squadra, stemma e maglia si cambiano in <a href="#/squadra">La mia squadra</a>, e chi ha creato una lega la elimina da <a href="#/lega">Partecipanti</a> con tutto quello che conteneva, per tutti.`,
    'Se non hai l\'app sottomano, la strada per cancellare l\'account è scritta per intero su <b>fantatitano.site/cancella-account.html</b>: si legge senza installare niente e senza fare l\'accesso.',
    `<b>Portarli via</b> e <b>cancellare il profilo</b> sono due bottoni in <a href="#/impostazioni">Profilo</a>: il primo ti scarica un file con account, squadra, rosa e formazioni — si costruisce sul tuo telefono e non passa da nessun server; il secondo toglie account, squadre, rose, formazioni, contestazioni e i dati del gioco in prova, e le leghe in cui sei rimasto solo se ne vanno con te. Se sei amministratore di una lega dove gioca anche qualcun altro si ferma e te lo dice: prima la passi a un altro o la elimini.`,
    titolareCompilato()
      ? `Per il resto scrivi a ${esc(TITOLARE.email || CONTATTO)}: la risposta arriva entro un mese.`
      : 'Per il resto, finché non c\'è un indirizzo indicato, la richiesta va fatta a chi amministra la tua lega.',
    'Se ritieni che i tuoi dati siano trattati male puoi rivolgerti all\'autorità di controllo del tuo Paese: in Italia il Garante per la protezione dei dati personali, a San Marino l\'Autorità Garante per la protezione dei dati personali.',
  ])}
      ${blocco('Minori', [
    `L'app non è pensata per chi ha meno di ${ETA_MINIMA} anni e non chiede né usa dati di bambini. Se ti accorgi che un profilo appartiene a un minore di quell'età, segnalalo a chi amministra la lega: viene rimosso.`,
  ])}
      ${blocco('Se questa pagina cambia', [
    'Le modifiche importanti vengono scritte qui con la data in fondo. Se cambiasse qualcosa di sostanziale — un fornitore nuovo, un trattamento nuovo — lo trovi segnalato nell\'app, non solo in questa pagina.',
  ])}
      ${blocco('Gli stemmi delle squadre', [
    'Gli stemmi delle squadre del campionato che vedi nell\'app sono disegni di fantasia fatti da Fantatitano: non sono gli stemmi ufficiali delle società.',
  ])}
      ${disclaimer}
      ${piede()}
    </main>`;
  },
};

export const termini = {
  title: 'Termini', appbar: 'back', sub: () => 'Come si sta in questa app',
  render() {
    return `<main class="a-body">
      ${blocco('Cos\'è', [
    'Fantatitano è un gioco fra amici sul campionato di San Marino. È gratuito: non ci sono abbonamenti né premi in denaro. Si paga solo quello che scegli di comprare: i prodotti dello shop e, dove sono disponibili, i contenuti digitali facoltativi del gioco.',
    'Per il momento non è affiliato alla FSGC né alle società del campionato, e non ne rappresenta le posizioni.',
  ])}
      ${blocco('Di chi è l\'app', [
    // Alex, 24/11: la domanda e' a nome suo. Dal 02/12 e' anche lui il titolare
    // (TITOLARE). Alla registrazione: «marchio registrato» e ® al posto di ™.
    'FANTATITANO™ è un marchio depositato a San Marino (domanda n. SM-M-202600154 del 6 novembre 2026).',
    'Il codice, la grafica, le illustrazioni e i testi dell\'app appartengono a chi gestisce l\'app: tutti i diritti sono riservati. Non si possono copiare, ripubblicare o riusare, in tutto o in parte, senza un permesso scritto.',
    // Alex, 1/12: niente estrazione automatica dei dati; i dati civetta (scripts/civette.mjs) servono a dimostrarla.
    'Non è consentito estrarre in modo automatico i dati dell\'app (voti, quotazioni, statistiche, calendari, rose), con programmi, bot o leggendo il codice, né ricostruire l\'app o i suoi archivi per riusarli altrove. I dati dell\'app contengono segni di riconoscimento che permettono di dimostrarne la copia.',
    'I nomi dei giocatori e delle società e i risultati delle partite restano di chi ne ha i diritti: l\'app li usa solo per far funzionare il gioco.',
    'Gli stemmi delle squadre che compaiono nell\'app e sui profili social di Fantatitano sono disegni di fantasia: non sono gli stemmi ufficiali delle società e non indicano un legame con loro.',
  ])}
      ${blocco('Chi può iscriversi', [
    `Serve aver compiuto ${ETA_MINIMA} anni e un account a testa. Un profilo per più persone, o più profili per la stessa persona nella stessa lega, falsano il gioco per tutti.`,
    'Le credenziali sono tue: se ti accorgi che qualcun altro entra nel tuo profilo, cambia la password e avvisa chi amministra la lega.',
  ])}
      ${blocco('Come si calcolano i voti', [
    'I voti non li dà un giornalista: escono dagli eventi oggettivi dei referti di gara (il "Voto Titano"). Le regole complete stanno nel <a href="#/regolamento">Regolamento</a>, che vale come riferimento in caso di disaccordo.',
    'Il Giudice Dati inserisce gli eventi e congela le giornate. Fino al congelamento puoi aprire una contestazione; dopo, la giornata non si tocca più.',
    'Chi amministra può cambiare alcune opzioni di regolamento a lega in corso: quando succede, le giornate non ancora congelate vengono ricalcolate. L\'app lo dice a chi sta per farlo.',
  ])}
      ${blocco('Acquisti nel gioco', [
    'Nel gioco possono esserci <b>contenuti digitali a pagamento</b>, come casse con dentro carte, monete e diamanti di gioco. Sono facoltativi: si può giocare anche senza comprare niente. Chi compra può far crescere le sue carte più in fretta.',
    '<b>Il contenuto di una cassa è casuale.</b> Le probabilità si possono leggere prima di comprare, accanto a ogni cassa.',
    'Il prezzo è quello che mostra l\'App Store o Google Play prima della conferma. Il pagamento lo gestisce lo store, con le sue condizioni. La cassa si apre appena lo store conferma il pagamento.',
    'Quello che trovi nelle casse si usa solo nel gioco, sul tuo account: non si può vendere, scambiare con denaro o passare ad altri.',
    `<b>Se hai meno di 18 anni</b>, compra solo col permesso di un genitore o di chi ne fa le veci. App Store e Google Play permettono ai genitori di approvare ogni acquisto.`,
    '<b>Rimborsi:</b> si chiedono allo store dove hai pagato, che decide secondo le sue regole e la legge. Se un acquisto viene rimborsato, togliamo dal tuo account quello che conteneva; se l\'avevi già usato per far salire di livello una carta, la carta scende.',
    `Hai pagato e non è arrivato niente? Riapri il gioco: di solito la cassa arriva da sola. Se no scrivi a ${esc(CONTATTO)} col numero dell'ordine che trovi nella ricevuta dello store.`,
    'Per migliorare l\'equilibrio del gioco le carte e le probabilità possono cambiare nel tempo: valgono quelle mostrate quando compri.',
  ])}
      ${blocco('Cosa ci si aspetta da te', [
    'Le squadre e i nomi che scegli li vedono gli altri: niente insulti, niente nomi che prendano di mira qualcuno, niente riferimenti che una persona della lega non gradirebbe vedere associati a sé.',
    'Le foto che carichi come stemma devono essere tue o libere da usare. Caricandole confermi di averne il diritto e permetti agli altri della lega di vederle, nient\'altro.',
    'Chi amministra la lega può rimuovere contenuti inadatti e, nei casi seri, togliere dalla lega chi li ha messi. Contro una decisione del genere puoi dire la tua a chi amministra: non c\'è un giudice sopra di lui.',
  ])}
      ${blocco('Garanzie e responsabilità', [
    'L\'app è offerta così com\'è, senza garanzia di continuità: è un progetto amatoriale, può fermarsi, sbagliare un conto o perdere dei dati. Non tenerci dentro qualcosa a cui tieni e che non hai altrove.',
    'Chi gestisce l\'app risponde di quello di cui deve rispondere per legge — e questa riga non serve a scansarlo — ma non di un campionato saltato, di un referto sbagliato alla fonte o di un premio simbolico perso per un punteggio poi corretto.',
  ])}
      ${blocco('Chiudere', [
    'Puoi uscire da una lega quando vuoi da Partecipanti. Chi ha creato la lega può eliminarla, e sparisce per tutti.',
    'Per cancellare l\'account c\'è un bottone in Profilo: se ne vanno account, squadre, rose, formazioni, contestazioni e i dati del gioco in prova. Resta il registro delle modifiche ai voti, senza più il tuo nome attaccato — è la prova di come è venuto fuori un punteggio e serve agli altri della lega.',
    'Cancellando l\'account perdi anche i progressi del gioco e quello che avevi comprato: non si possono recuperare. Resta solo la riga delle vendite, senza più il collegamento col tuo account.',
  ])}
      ${blocco('Legge e modifiche', [
    TITOLARE.paese
      ? `Legge applicabile: ${esc(TITOLARE.paese)}. Se sei un consumatore, restano ferme le tutele del Paese in cui vivi, che nessuna riga qui può toglierti.`
      : 'La legge applicabile sarà indicata insieme ai dati di chi gestisce l\'app. Se sei un consumatore, restano comunque ferme le tutele del Paese in cui vivi.',
    'Se questi termini cambiano lo trovi scritto qui con la data in fondo. Continuare a usare l\'app dopo una modifica vuol dire accettarla; se non ti va, puoi uscire dalla lega.',
  ])}
      ${blocco('Onestà su questa pagina', [
    'Anche questo testo descrive le intenzioni del progetto ed è scritto per farsi capire: non è un contratto redatto da un legale.',
  ])}
      ${piede()}
    </main>`;
  },
};

/**
 * Cancellare l'account, spiegato a chi NON ha l'app aperta.
 *
 * Non e' una pagina di cortesia: Google Play pretende, per ogni app che fa
 * creare un account, due strade per cancellarlo — una dentro l'app e una
 * raggiungibile dal web, senza installare niente e senza fare l'accesso. Deve
 * dire di quale app si parla, chi la pubblica, e come si chiede. Senza, la
 * pubblicazione torna indietro.
 *
 * Il testo dice quello che il database fa davvero (migrazione 010), compreso
 * il caso in cui la cancellazione si RIFIUTA: chi amministra una lega dove
 * gioca anche qualcun altro non puo' sparire e basta.
 */
export const cancella = {
  title: "Cancellare l'account", appbar: 'back', sub: () => 'Due strade, e cosa succede ai dati',
  render() {
    return `<main class="a-body">
      ${blocco('Di quale app si parla', [
    `Questa pagina riguarda <b>Fantatitano</b> — il fantacalcio sul campionato del Titano, all'indirizzo <b>fantatitano.site</b>${titolareCompilato() ? `, pubblicata da ${esc(TITOLARE.nome)}` : ''}.`,
    'Vale per l\'account con cui entri nell\'app: e-mail e nome che hai scelto.',
  ])}
      ${blocco('Dall\'app, e basta un minuto', [
    'Apri <b>Profilo</b> dalla barra in basso, scendi fino a <b>Elimina account</b> e conferma. Non passa da nessuno: la cancellazione è immediata.',
    'Prima di cancellare puoi <b>scaricare i tuoi dati</b> dalla stessa schermata, in un file che resta a te.',
  ])}
      ${blocco('Senza aprire l\'app', [
    `Scrivi a <b>${esc(CONTATTO)}</b> dall'indirizzo con cui ti sei iscritto, chiedendo la cancellazione dell'account Fantatitano. Serve solo a riconoscerti: un altro indirizzo potrebbe essere chiunque.`,
    'La richiesta viene eseguita <b>entro 30 giorni</b>, e in genere molto prima. Se non arriva risposta, riscrivi: non c\'è un modulo da compilare.',
  ])}
      ${blocco('Cosa viene cancellato', [
    'Il <b>profilo</b>: indirizzo e-mail e nome.',
    'Le tue <b>squadre in ogni lega</b>, con rose, formazioni consegnate e contestazioni aperte.',
    'Gli <b>indirizzi per le notifiche</b> dei tuoi dispositivi.',
    'I tuoi <b>ordini dello shop</b>, con i dati di consegna.',
    'Le <b>leghe dove eri rimasto solo</b>: senza di te sarebbero vuote, e una lega vuota non la riapre nessuno.',
  ])}
      ${blocco('Cosa resta, e perché non è una dimenticanza', [
    'Il <b>registro delle modifiche ai voti</b> e chi ha congelato una giornata restano, <b>senza più il tuo nome attaccato</b>: sono la prova di come è venuto fuori un punteggio, e servono agli altri della lega, non a te.',
    'Se hai <b>comprato qualcosa nel gioco</b>, resta la riga della vendita (prodotto, numero della transazione, prezzo e data), <b>senza più il collegamento col tuo account</b>: serve ai conti e a non consegnare due volte lo stesso acquisto. I progressi del gioco e quello che avevi comprato invece si cancellano.',
    'I <b>risultati delle giornate già chiuse</b> restano nella storia della lega, per la stessa ragione: una classifica a cui si tolgono le partite giocate non è più una classifica.',
  ])}
      ${blocco('Un caso in cui la cancellazione si ferma', [
    'Se <b>amministri una lega dove gioca anche qualcun altro</b>, l\'app non ti cancella e te lo dice: spariresti lasciando una lega senza nessuno che la governa. Passa la lega a un\'altra persona, o eliminala, e poi cancella l\'account.',
  ])}
      ${blocco('Cancellare solo una parte, senza chiudere l\'account', [
    '<b>Uscire da una lega</b> (Le mie leghe → l\'icona di uscita accanto alla lega) porta via la tua squadra di quella lega: rosa, formazioni consegnate e contestazioni se ne vanno con lei. L\'account e le altre leghe restano come sono.',
    `Per qualsiasi altra richiesta — cancellare un dato preciso senza chiudere l'account — scrivi a <b>${esc(CONTATTO)}</b> dall'indirizzo con cui ti sei iscritto. Viene eseguita <b>entro 30 giorni</b>.`,
    'Se sei l\'unico amministratore di una lega dove gioca anche qualcun altro, prima passa il ruolo a un\'altra persona: se no la lega resterebbe senza nessuno che la governa.',
  ])}
      ${blocco('I dati, prima di cancellarli', [
    `Cosa tiene l'app e perché sta scritto nell'informativa privacy, su ${esc('fantatitano.site/privacy.html')}.`,
  ])}
    </main>`;
  },
};

export const archiviazione = {
  title: 'Cookie e memoria locale', appbar: 'back', sub: () => 'Cosa resta su questo telefono',
  render() {
    const chiavi = [
      ['fcs:prefs', 'tema, lingua, promemoria, lega aperta l\'ultima volta'],
      ['fcs:auth', 'da quale sistema sei entrato'],
      // fcs:supabase non e' in elenco: nasce solo se il server si imposta a
      // mano, cosa che sull'app pubblicata non succede (il server e' in config.js)
      ['fcs:email', 'l\'e-mail ricordata nella schermata di accesso, se l\'hai chiesto'],
      ['sb-…-auth-token', 'la sessione di accesso, per non farti rifare l\'accesso a ogni apertura. Se ne va quando esci dall\'account'],
      ['fcs:invito, fcs:da', 'se sei arrivato da un link d\'invito: il codice della lega e chi te l\'ha mandato, finché non entri (al massimo due settimane)'],
      ['fcs:sponsor-visto', 'quale spazio sponsor è già stato contato oggi su questo telefono, così non viene contato due volte. È un nome e una data, niente di tuo'],
    ];
    return `<main class="a-body">
      ${blocco('Nessun banner, e il motivo', [
    'Questa app <b>non usa cookie</b>. Non ce n\'è uno, né di profilazione né di statistica: non c\'è nessun sistema di analisi del traffico e nessuno strumento di terzi che ti segua.',
    'L\'unica cosa che viene contata è lo <b>spazio sponsor</b>: quante volte è comparso e quante è stato toccato, due numeri al giorno per quello spazio. Non per persona, e senza sapere chi sei. Su questo telefono resta solo un promemoria (<code>fcs:sponsor-visto</code>) che serve a non contare la stessa giornata due volte.',
    'Quello che usa è la memoria locale del browser, e solo per cose tecniche che servono a far funzionare l\'app come l\'hai lasciata. Per questo non compare una finestra a chiederti il consenso: per l\'archiviazione strettamente necessaria non va chiesto, e chiedertelo lo stesso sarebbe solo un fastidio inutile.',
    'Anche i caratteri sono serviti da qui. Prima arrivavano da Google Fonts, il che mandava il tuo indirizzo IP a Google a ogni apertura senza che nessuno l\'avesse chiesto: adesso i file stanno nell\'app.',
    'Stessa storia per la libreria che parla col server: arrivava da una rete di distribuzione esterna, che a ogni avvio vedeva il tuo indirizzo IP. Adesso sta anche lei dentro l\'app. <b>All\'apertura non parte nessuna richiesta fuori da questo sito</b> tranne quella al nostro server, che serve a farti entrare.',
  ])}
      ${blocco('L\'unica eccezione: i video', [
    'Gli highlights delle partite stanno su YouTube, che è di Google. <b>Finché non tocchi play non parte nessuna richiesta verso di loro:</b> la copertina con squadre e risultato la disegna l\'app con i dati che ha già, non è un\'immagine scaricata da YouTube.',
    'Quando tocchi play il video viene caricato da <code>youtube-nocookie.com</code>, il dominio che YouTube usa apposta per non installare i suoi cookie pubblicitari. A quel punto Google vede comunque il tuo indirizzo IP e che stai guardando quel video: è inevitabile per far partire un filmato che sta da loro, e succede perché l\'hai chiesto tu toccando play.',
    'Se preferisci non caricarlo dentro l\'app, ogni video ha un collegamento "Apri su YouTube" che ti porta di là: quello che succede dopo vale fra te e Google, e sono le loro regole.',
  ])}
      ${blocco('Cosa c\'è dentro, voce per voce', chiavi.map(([k, d]) => [`<code>${k}</code>`, d]))}
      ${blocco('Dove non arriva', [
    'Questa roba resta su questo dispositivo, in questo browser. Non parte verso nessun server, né il nostro né altri, e non è leggibile da altri siti.',
    'Un video avviato può lasciare qualcosa nella memoria del riquadro di YouTube, che è di Google e non nostra: la cancelli svuotando i dati del sito dal browser, come tutto il resto.',
    'Non c\'è nient\'altro: niente banche dati nel browser e nessuna chiave oltre quelle elencate qui sopra. Nel sessionStorage — che si svuota da solo chiudendo la scheda — finisce una cosa sola: quale lega pubblica hai toccato, per aprirti il modulo giusto.',
  ])}
      ${blocco('Come si cancella', [
    'Da <a href="#/impostazioni">Profilo</a> puoi uscire dall\'account: la sessione se ne va.',
    'Per togliere tutto il resto basta cancellare i dati del sito dalle impostazioni del browser, o disinstallare l\'app se l\'hai aggiunta alla schermata principale. Non resta niente altrove.',
    'La cache del service worker (le pagine salvate per farla funzionare senza rete) contiene solo file dell\'app: nessun dato tuo.',
  ])}
      ${piede()}
    </main>`;
  },
};

export const licenze = {
  title: 'Licenze e crediti', appbar: 'back', sub: () => 'Di chi è quello che vedi',
  render() {
    return `<main class="a-body">
      ${blocco('I dati del campionato', [
    'Calendario, risultati, tabellini e anagrafiche degli atleti sono usati come <b>dati statistici</b>: fatti pubblici delle partite (chi ha giocato, chi ha segnato, i cartellini) ricavati dai referti pubblicati dalla <b>FSGC</b>, la Federazione Sammarinese Giuoco Calcio, e qui solo riorganizzati e contati.',
    'Nomi delle società e degli atleti compaiono solo a scopo descrittivo e informativo, per dire chi ha giocato e come, come fanno giornali e siti di statistiche. Fantatitano per il momento non è affiliato alla FSGC né alle società del campionato, non ne usa loghi o stemmi e non ne rappresenta le posizioni.',
    'Se la FSGC, una società o un atleta ha osservazioni su come questi dati compaiono nell\'app, può scriverci: ne terremo conto.',
  ])}
      ${blocco('Software di terze parti', [
    ['Libreria della banca dati', 'per i dati e gli accessi, open source con licenza MIT; la sua nota di copyright sta nel file dentro l\'app. È a versione fissa: non viene chiesta a nessuna rete esterna.'],
    ['Lato, IBM Plex Mono e Anton', 'i caratteri, licenza SIL Open Font License 1.1, che permette di ridistribuirli: infatti i file stanno nell\'app invece di essere chiesti a Google a ogni apertura.'],
    'Il resto dell\'app è scritto senza framework né librerie: niente altro codice di terzi gira su questa pagina.',
  ])}
      ${blocco('I video', [
    'Gli highlights sono del canale YouTube della <b>FSGC</b> e restano suoi: l\'app non li copia né li ricarica altrove, si limita a mostrarli da dove stanno e a dire a quale partita appartengono.',
  ])}
      ${blocco('Immagini e personaggi', [
    'Le caricature dei calciatori fra cui scegliere l\'avatar sono originali, create per questo progetto: ognuna è diversa dalle altre e non raffigura persone reali.',
    'Le fotografie di sfondo vengono da una raccolta di immagini gratuite, con licenza che ne permette l\'uso.',
    '<b>TITO</b>, il draghetto viola, è la mascotte di Fantatitano, disegnato per questo progetto.',
    'Stemmi e maglie caricati dai partecipanti restano di chi li ha caricati: l\'app li mostra solo agli altri della sua lega.',
    'Il logo, il campo di gioco e il Titano in copertina sono disegnati per questo progetto.',
    'Le icone (menu, eventi di partita, barra in basso) sono state disegnate per Fantatitano nell\'ottobre 2026, nei suoi colori, e hanno preso il posto di quelle dei primi prototipi.',
  ])}
      ${piede()}
    </main>`;
  },
};
