# Stato – FantaTitano Malta

Aggiornato: 2026-12-08 · temi: chiamata con Malta Sport, contatto Malta Premier League, Fenek, sito sul database vero

## Decisioni di Alex (1/12)
- Nome: **FantaTitano | FantasyFootball Of Malta League** (stesso marchio).
- **Stesso repository** di Fantatitano, a patto di non toccare San Marino (regole sotto).
- Futsal maltese: **dopo**. Il campionato adulto (Enemed Futsal League) non è nel Match Centre.
- Prima l'app in prova privata (visibile solo al proprietario), poi la mail a federazione (MFA) e Malta Premier League. Pubblica solo col loro sì.
- **Indirizzo: malta.fantatitano.site**: progetto Vercel **a parte** (stesso repo, Root Directory `malta`, vedi `malta/README.md`). Così il sito di San Marino non cambia di un byte. Progetto Vercel `fantatitano-malta` creato, CNAME `malta` su GoDaddy fatto (`DNS.md`). Finché `malta/` non era su main ogni deploy di Malta falliva («Root Directory does not exist»): ora non più.
- Anteprima pubblica ma `noindex`, con backend finto nel browser (niente Supabase). Numeri veri soltanto nella presentazione per MFA (Alex voleva gonfiarli: no).
- Instagram **@fantatitano.malta** (lo prende Alex). Data del Closing Round: ancora da non dire.
- **Foto profilo Instagram (Alex, 9/12)**: croce di Malta bianca grande su rosso #CF142B + etichetta «MALTA» blu notte (come «FUTSAL»), `social/malta/profilo-instagram.png` (sorgente `.html`, Playwright 1080×1080). Scartata quella blu con la scritta: nella lista dei profili spariva sullo sfondo scuro. Ogni profilo ha il suo colore (San Marino bianco, futsal nero, Malta rosso). Il marchio su una riga resta per app e sito. Testi del profilo proposti in chat l'8/12 (nome «FantaTitano | Fantasy Football of Malta League», bio in inglese con «Not affiliated with the MFA»).
- **Marchio approvato** (`malta/tema.css`, `malta/avvio.js`): croce di Malta a otto punte (non la George Cross della bandiera) + «FANTA» bianco e «TITANO» rosso, sotto «Fantasy Football of Malta League». Rosso #CF142B e bianco al posto di blu/viola. Il logo sammarinese non si tocca.
- App in **inglese** (a Malta lingue ufficiali maltese e inglese; il calcio parla inglese).
- Rosso che scende nel bianco **sfumato**, senza stacco (Alex). Coppa: **FantaMalta Cup** (nessun gioco con questo nome trovato in rete). Classifica generale come a San Marino.
- App sugli store: Apple chiede di non fare app separate per luoghi o squadre diverse (regola 4.3, rischio rifiuto). Proposta: la stessa app Fantatitano con scelta del campionato e scheda in inglese «FantaTitano Malta»; il dominio nuovo non cambierebbe nulla. Decisione di Alex da prendere.
- Errori di battitura: il DNS non ha `*.fantatitano.site`, quindi un sottodominio sbagliato dà «sito non trovato», non apre Fantatitano.
- **Colori (3/12, proposta A)**: blu notte #0B1E3B in alto (intestazione, home, barra di stato, manifest), rosso della bandiera su tasti e dettagli; croce di «Malta Rating» rossa (#EF2B43); bordo rosso a «Set your line-up». Tutto in `malta/tema.css` e `scripts/costruisci-malta.mjs`. Scartate: rosso e oro, blu mare.
- **Campionato: restano le 12 squadre della Premier League** (Alex, 3/12). Sotto ci sono Challenge League (16), National League 1 (11) e 2 (14); Gozo ha un campionato suo (12). Nessuna funzione nuova per ora (Alex: «al momento è difficile aggiungerle»).
- Immagine della home: `malta/media/sfondo-valletta.jpg` (La Valletta dal mare, stesso stile del Titano, 1200×509). Manca la versione notte.

## Regole per non toccare San Marino
- File solo nuovi: `scripts/importa-mfa.py`, `scripts/malta-ruoli.py`, `scripts/costruisci-malta.mjs`, `malta/`, `data/malta/`, `docs/malta/`; nell'app `src/malta-*.js`; tabelle `malta_*` con migrazioni `malta-NN-*.sql` (come il futsal). Le tabelle e le funzioni del calcio sammarinese non si modificano.
- `src/engine.js` si usa così com'è; se serve una regola diversa per Malta, la si scrive nel modulo di Malta.
- Tutto dietro un interruttore spento (solo proprietario), come il futsal prima del lancio.
- Un ramo e una PR per volta, `npm test` verde, merge solo con «ok merge».

## Fonte dati: MFA Match Centre (COMET), verificata il 1/12
- Base `https://api.mfa.com.mt/api`, intestazione `Referer: https://matchcentre.mfa.com.mt/`. Competizione 58539 (VBET Malta Premier).
- `/competitions/58539/teams` · `pastMatches?pageSize=500` · `upcomingMatches` · `standings` (per fase) · `topScorers` · `/matches/<id>/lineup` · `/matches/<id>/result`.
- 84 partite (14/8–29/11): distinte in 84/84, gol + rigori + autogol = risultato in 84/84.
- Eventi: GOAL, PENALTY (rigore segnato), PENALTY_FAILED, OWN_GOAL, YELLOW, SECOND_YELLOW, RED, SUBSTITUTION, tutti con minuto. **Mancano assist e rigore parato.**
- 369 giocatori in distinta, 38 portieri segnati (`isGoalkeeper`). **Ruolo D/C/A assente**: va preso altrove (Transfermarkt da qui chiede una verifica anti-robot) o assegnato a mano.
- Assist: solo a parole negli articoli di maltafootball.com. Il loro sito statistico (stats.maltafootball.info, interfaccia SportsPress) ha la colonna assist ma è vuota in tutte le 84 partite.

## Trappole dell'import
- Gialli e rigori sbagliati sono **solo** nelle distinte; 3 doppi gialli sono solo nel risultato e senza giocatore (staff?): si uniscono per id evento, quelli senza giocatore si saltano.
- Autogol: nella distinta «team» è la squadra del giocatore, nel risultato quella che ne beneficia. Si guarda in che distinta sta il giocatore.
- Il nome cambia ordine fra distinta e risultato («Matias Nicolas GARCIA» / «GARCIA Matias Nicolas»): si lavora sull'id.
- La fonte non numera le giornate: lo script le ricava (primo turno libero per le due squadre, così un recupero torna al suo turno). 11 per l'Opening Round, poi Top 6 e Bottom 6 in parallelo dalla 12ª.
- Minuti: il recupero si scrive «90+2'» (= 92); 11 eventi hanno il minuto vuoto.

## Anteprima (1/12): `malta/`, `scripts/costruisci-malta.mjs`
Il build parte dal sito di San Marino e sovrascrive solo dati, inglese, tema, marchio, sfondo, stemmi; se un pezzo di `src/` cambiato non combacia più, il build si ferma. Prova: `node prove/malta-anteprima.cjs`.
- Ruoli e valori: rose Transfermarkt copiate da Alex (`data/malta/transfermarkt.json`, 294) → `scripts/malta-ruoli.py` → `ruoli.json`: 274 agganciati ai referti, 20 solo nelle rose (entrano nel listone), 14 ruoli presi da maltafootball.com (convocazioni U17/U19 e articoli sugli acquisti) in `a_mano`, con link e frase in `fonti_a_mano`; altri 8 (2-15 minuti a testa: Scribano, S. Vassallo, J. Scerri, J. Bartolo, K. Pace, Abo Assaf, Z. Cassar, Grioli) dalle rose di UEFA.com (Alex, 1/12), stessa forma in `fonti_a_mano`; `senza_ruolo` è vuoto. Grioli è incerto (UEFA: centrocampista ai tempi degli Hibernians; un aggregatore lo dà difensore). Ali = A, trequartisti = C (Alex, ok). Trasferiti: `abbina_a_mano` {id MFA: profilo TM} aggancia anche con squadra diversa; vale la squadra dei referti (Yuri → Birzebbuga, Alex).
- Quotazioni sulla scala di San Marino (5-40, mediana 16): valore di mercato + minuti + gol.
- **Lega pubblica** «FantaTitano Malta League» già pronta per tutti (`malta/avvio.js`): si entra dalla scheda «Public» senza codice, rosa dal negozio (prezzi = listone, scritti dal build nella tabella `quotazioni` del backend finto). Il backend finto faceva giudice il primo iscritto: ora c'è un profilo staff, chi prova è un giocatore normale, e i referti in lega li scrive il backend finto all'avvio (`costruisci-malta.mjs`, come `caricaReferti`). Per la classifica servono almeno due squadre: nell'anteprima ognuno è da solo sul suo telefono.
- **Tutto in inglese** (Alex, 1/12: «non deve rimanere nulla in italiano»), in tre modi:
  - frasi di `t()` in `malta/en.json`;
  - viste riscritte in `malta/viste/` (regolamento, regole, pagine legali adattate all'anteprima: dati solo nel browser, fonte MFA, assist e rigori parati non contano perché il referto MFA non li ha), copiate sopra `src/views/`;
  - frasi fisse nel codice in `malta/testi/<percorso>.json` (coppie italiano → inglese applicate ai sorgenti nel build; controllo `node scripts/malta-testi.mjs`). Resta qualche ritocco a schermo in `avvio.js` (`FISSE`).
- Pagine statiche (`privacy.html`, `termini.html`, `cancella-account.html`) generate dalle viste con `node scripts/genera-legali-malta.cjs` → `malta/pagine/`; `assistenza.html` a mano; `link.html` (Instagram di San Marino) tolta.
- Spente nell'anteprima le sezioni solo di San Marino: video FSGC, Coppa Titano, shop (magliette e pagamento), pagina per i calciatori, gioco «Chi è?» (`SOLO_SM` in `avvio.js`, link nascosti in `tema.css`).
- Dizionario `malta/en.json` completo (~1300 frasi, anche quelle che lo spagnolo aveva). Messaggi d'acquisto di `src/engine.js` tradotti in `malta/testi/engine.json` (solo testo, la logica non cambia). Giro largo: 0 frasi italiane (prima 492).
- Backend finto: password salvata solo come impronta SHA-256; «Delete profile» funziona (toglie profilo, sue righe e leghe create). La prova controlla anche che non resti italiano a schermo.
- **Sempre chiaro** (Alex): bianco anche col telefono in modalità scura (`applyTheme` fissato a `light` nel build, `data-theme` già in `avvio.js`, scelta del tema nascosta), barra di stato rossa, apertura dell'app bianca (manifest).
- Stemmi **provvisori** (sigle, `malta/stemmi.py`): quelli veri solo col permesso MFA.
- Ingresso diverso da San Marino (Alex): sfondo del login `malta/media/sfondo-accesso.jpg` e video della presentazione `malta/media/intro.mp4` (generati, 0,07 $ + 0,24 $). Presentazione in inglese senza futsal (date del lancio futsal spente nel build) e senza link all'App Store.
Ancora da fare per l'app vera: pagine legali per l'app con server (quelle di ora descrivono l'anteprima); blocco 10' prima della prima partita; **classifica per fasi**; spegnere davvero futsal e notizie (Coppa, shop, video ora solo nascosti); altri trasferimenti fra rose e referti (→ `abbina_a_mano`).

## Contatti con Malta (aggiornato 8/12)
- 1/12, da contiale2001@gmail.com: MFA (info@, cc marketing@) e maltafootball.com, Times of Malta, Malta Sport, Malta Sports Journalists con la presentazione A4; Newsbook e Malta FPA con la cartella stampa. Mancano Malta Independent (solo modulo web) e TVM (solo modulo).
- 2/12: 10 club (balzanfc, birkirkarafc, florianafc, gzirafc, hamrunfc, hiberniansfc, marsaxlokkfc, mostafc, sliemafc, vallettafc, tutti @mfa.com.mt) con la presentazione: permesso di usare le loro foto delle partite con credito, solo ritagliate, tolte a richiesta, e nome del fotografo. Birżebbuġa e Żabbar solo Facebook (non scritti).
- **Malta Sport risponde (3/12)**: Chris Francalanza, editor (christopher.francalanza@gmail.com, thread Gmail 1a23b0d8ad418866), scriverà un articolo e vuole una chiamata. Risposto il 3/12 con il press kit nuovo: chiamata lunedì 7 o martedì 8 dicembre, o quando dice lui (venerdì Alex non può).
- **Articolo uscito il 3/12**: https://maltasport.mt/football/malta-premier-league/fantasy-football-game-to-be-launched/ (dati giusti: lancio al Closing Round, 12 squadre, 325 giocatori, non affiliati all'MFA).
- **7/12 chiamata WhatsApp con Francalanza** (favorevole, ma non decide lui): i diritti del campionato li gestisce la **Malta Premier League**, è lei che deve approvare. Ci ha passato **Rodney Vassallo** (marchio della Malta Premier League, rv@premier-malta.com), a cui parla lui per primo; i social si possono aprire subito per tastare il terreno; più avanti un'intervista Zoom in onda su Malta Sport.
- **8/12 mail a Rodney inviata** (09:44Z da contiale2001, thread Gmail 1a25504092933529; spiega il piano, numeri veri di San Marino, aziende locali, gratis; one page nuova «Proposal for the Malta Premier League» con 4 schermate, sempre con «What we are asking»). 
- Press kit nuovo (allegato alla mail inviata, non nel repo): numeri al 3/12 (380+ iscritti, 210 squadre nella lega pubblica, 2.000+ formazioni) e riquadro «Real players, drawn as characters» con i personaggi veri di Prandelli e Babboni. A Malta niente volti dei giocatori senza la loro approvazione (Alex).
- **Social di FantaTitano Malta (Alex, 9/12)**: il via libera è SOLO per aprire il profilo, niente foto delle partite né stemmi/logo della lega. Post grafici con dati veri + Fenek + sfondi maltesi (paesaggi): foto libere (Unsplash/Pexels, Commons con licenza; Commons da qui dà 429) o fatti con Gemini (solo paesaggi, mai giocatori/tifosi/maglie finti; etichetta IA su Instagram). Foto di giocatori solo dopo il sì di un club, col credito. Prova del primo post: `social/malta/post-1-presentazione.html` (sfondo `sfondi/valletta-porto.jpg`, Gemini), da approvare; aperto: invitare già a iscriversi o «coming soon».
- Fotografo Domenic Aquilina: niente mail trovata; DM a @malta_falcon dall'Instagram di Fantatitano San Marino (lo fa Alex, testo in inglese già pronto). DM a @maltafa1900 solo come sollecito l'8-9/12 se l'MFA non risponde per mail.
- Venerdì 4/12 alle 10 un controllo pianificato (trig_01WDtm8MZE6ZUfquJYyB2zkE) legge risposte e rimbalzi (anche Francalanza) e prepara le bozze (da spedire solo col sì di Alex).
- Se Alex vede ancora italiano sul telefono, prima di cercare nel codice: versione in memoria vecchia (service worker). Si chiude e si riapre l'app, o si ricarica la pagina.

## Campionato 2026/27
12 squadre. Opening Round: girone unico di 11 giornate, poi Top 6 / Bottom 6 (5 giornate, fino a metà dicembre). Closing Round: si riparte da zero punti, stesso schema (data d'inizio da trovare). Poi spareggi. Si gioca venerdì–lunedì, a volte a metà settimana. **Lancio consigliato: inizio del Closing Round.**

## App vera (dall'8/12, Alex: «non più preview, la gente si deve iscrivere come a San Marino»)
- **Database a parte**: progetto Supabase `fantatitano-malta` (ref `apvoylnsnrdxdjwqxjtx`, eu-west-1, piano gratuito). Per farci posto Alex ha messo in pausa `ribasso` (si riattiva dal pannello). San Marino resta `nskgzpbcssnpfuxmbepa`, mai toccato.
- Struttura copiata l'8/12: `schema.sql` + le 110 migrazioni nell'ordine in cui sono entrate in git (anche futsal, tabelle vuote che l'app si aspetta), lette dal repo pubblico da una funzione temporanea (`installa-schema`, ora spenta: risponde 410). Confronto con San Marino: stesse tabelle, funzioni e policy, tranne quelle dei file non-migrazione (`avviso-nuovi-iscritti.sql`, `promemoria-pianificato.sql`, `dati-fsgc-pianificato.sql`) e la tabella `fanta`. Tolti i cron `orologio-gol` (chiamava l'URL di San Marino) e `futsal-avvio-leghe`.
- Trappola: la 031-069 è passata due volte per errore; sono idempotenti, il database era vuoto.
- **Nello stesso progetto vive anche l'app Chill Sander di Alex** (tabelle `chill_*`, lette senza accesso): non si toccano né si cancellano (Alex, 8/12).
- Migrazioni nuove di San Marino: **vanno lanciate anche su Malta** (non c'è un giro automatico). L'8/12 lanciate a mano 096, 097 (cron `pulizia-registri`), 098 (bucket `stemmi`).
- Dati di San Marino arrivati con le migrazioni tolti l'8/12 (`supabase/malta/via-dati-san-marino.sql`: presenza, Coppa, Natale, futsal). Listino e giornate di Malta: `supabase/malta/campionato.sql`, generato da `node scripts/malta-dati-db.mjs` (325 giocatori, 15 giornate), caricato l'8/12; si rigenera e si rilancia dopo ogni import MFA.
- Da fare (Alex, pannello Supabase di Malta): URL `https://malta.fantatitano.site` (Site URL e Redirect `/**`); SMTP Resend come San Marino, mittente `no-reply@fantatitano.site`, nome «FantaTitano Malta»; conferma e-mail spenta come San Marino; limite e-mail all'ora alzato (fatti da Alex l'8/12, chiave Resend non ancora provata). Poi nel SQL Editor di Malta **`supabase/malta/avviso-e-benvenuto.sql`** (NON quello di San Marino): Alex riempie le due righe sotto `declare` (chiave Resend, suo indirizzo) e lancia. Fa avviso ad Alex «Nuovo iscritto su FantaTitano Malta» + benvenuto in inglese (anteprima `supabase/malta/benvenuto.html`), mittente «FantaTitano Malta». Generato da `scripts/email-malta.mjs`, provato su un Postgres locale (rilanciabile, Apple anonimo saltato, una mail a testa). La mascotte della mail è `malta/media/email/mascotte.png` (Fenek che saluta): si cambia il PNG, il SQL no. Si vede com'è andata alla prima iscrizione: `select * from interno.avvisi_iscritti_ultimi;`.
- Mail dell'accesso in inglese con Fenek: `supabase/malta/email/` (istruzioni e oggetti in `LEGGIMI.md`), da incollare da Alex in Authentication → Emails → Templates del progetto Malta. SQL avviso+benvenuto lanciato da Alex l'8/12 (verificato: mittente, due trigger, benvenuto con Fenek).
- **Sito collegato al database vero** (8/12): `costruisci-malta.mjs` scrive in `config.js` URL e chiave pubblica di Malta (`MALTA_DB`); il backend finto solo con `--finto` (prove, `genera-legali-malta.cjs`). `malta/avvio.js` toglie dal telefono l'indirizzo finto e le prove di chi aveva l'anteprima; niente più avviso «Preview». Prova `tests/malta-database.test.js` (mai l'indirizzo di San Marino nel sito). Pagine legali riscritte per l'app con server (`malta/viste/legali.js`, inglese, titolare Alex a San Marino, server nell'Unione; `malta/pagine/` rigenerate). `noindex` resta finché Alex non apre.
- Da fare: Alex si iscrive su malta.fantatitano.site, poi proprietario + admin + giudice (`is_owner`, `is_admin`, `is_judge` su `profiles`, da SQL); da giudice, aprendo l'app carica i referti MFA e allinea le giornate da solo. Poi la lega pubblica «FantaTitano Malta League» dalla console. Referti nuovi = import MFA + build + `malta-dati-db.mjs`.

## Mascotte: Fenek (Alex, 8/12)
- Kelb tal-Fenek (cane nazionale maltese) cartoon, **stile suo, separato da Tito**: disegno piatto con contorno nero, pelo rosso con muso, petto e interno orecchie bianchi, coda con punta bianca, occhi gialli, un orecchio piegato; felpa blu notte, catenina d'oro, cargo bianchi, scarpe rosse. Alex ha scartato le versioni realistiche e quelle 3D «cugino di Tito».
- Pose in `malta/media/mascotte/fenek-{braccia,saluta,pallone,esulta}.png` (sfondo trasparente). Fatte con Gemini 3 Pro Image dall'AI Gateway di Vercel (`/v1/chat/completions`, `modalities: [text,image]`, passando l'immagine `fenek-braccia` come riferimento e chiedendo «EXACTLY the same character and style»); Higgsfield aveva 0,07 crediti. Lo sfondo bianco si toglie col riempimento dai bordi (non con una soglia su tutto: il muso è bianco).
- Fenek nell'app al posto di TITO (8/12): `malta/media/tito/` e `malta/media/avatar/{30,31}.webp` hanno gli stessi nomi e misure dei file di San Marino e il build li copia sopra (il codice non cambia). Uovo → pallone rosso e bianco, nasce → esulta, scheda → mezzo busto, duello → capsule blu e rossa, 31 → Fenek d'oro. Scritte: `malta/en.json` e `malta/testi/` (anche `personaggio.json`, `reclutatori.json`). Non rifatti: palleggi di Natale e tessera della Coppa (futsal, a Malta nascosti).
- Anche `coppa-tessera.webp` e `tito/palleggi/*` (9/12, Alex: «sostituisci anche quelle»), montate con le pose che ci sono (pallone, esulta, braccia + il pallone di `uovo.webp`); il build copia `malta/media/tito/` con le sottocartelle. La prova `tests/malta-database.test.js` si ferma se un'immagine di `media/tito/` non ha la sua copia con Fenek: un TITO nuovo a San Marino va rifatto anche qui.
- Rifare le immagini: scratchpad perso a fine sessione, la ricetta è in `docs/RICETTE.md` (riga «Mascotte di Malta»).

## Prossimo passo
1. Alex ha spiegato la chiamata (sopra). Poi strutturare i social di Malta (@fantatitano.malta): cosa si può usare, piano dei primi post, e se serve un kit separato da quello di San Marino (Buffer: un canale nuovo, una chiamata per pubblicazione).
2. Aspettare la risposta di Rodney (se tace, sollecito gentile dopo 5-7 giorni). Numeri: 434 iscritti all'8/12 (Alex diceva 500: si scrive il numero vero).
3. Sollecito MFA: aspettare la risposta della lega, poi scrivere citando il contatto con la Premier League.
