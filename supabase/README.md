# Supabase — account e leghe multiple

> **Prima di scrivere tabelle, regole RLS o richieste nuove** leggi
> [`docs/DATABASE-VELOCE.md`](../docs/DATABASE-VELOCE.md): il database è
> uno solo per calcio, futsal e i giochi futuri, e una regola scritta male
> rallenta tutti (timeout del 22/11, migrazioni 068, 069, futsal-13).

## Migrazione 007 — mercato degli svincolati

`migrations/007-mercato-svincolati.sql` aggiunge la tabella `offerte` e le
funzioni `offri`, `ritira_offerta`, `risolvi_offerte`, `e_svincolato`.

La prima offerta su un giocatore apre una finestra di **24 ore**. Dentro la
finestra si rilancia, e la finestra **non si allunga**: alla scadenza vince
l'offerta più alta, a parità la prima arrivata.

**Chi chiude le finestre.** Nessuno, ed è voluto: le chiude `risolvi_offerte`,
che l'app chiama a ogni caricamento quando vede qualcosa di scaduto. Non serve
nessun processo che gira di notte, la funzione è ripetibile, e due partecipanti
che aprono l'app nello stesso istante non assegnano due volte (le righe si
bloccano con `for update`).

**Cosa controlla il database e cosa no.** Qui stanno le regole che riguardano
gli altri: che due persone non vincano lo stesso giocatore, che i crediti
bastino (contando anche le offerte già aperte), che la rosa non passi i 25. I
limiti di reparto (3-8-8-6) restano nell'app, dov'erano già per l'asta: il
database non conosce i ruoli, che stanno nel listone, e sforare il proprio
reparto danneggia solo sé stessi ed è visibile subito.

Se i crediti non bastano più al momento della chiusura, quell'offerta si
chiude persa e si passa alla successiva, invece di mandare una rosa in
negativo.

## Migrazione 006 — scambi fra squadre

`migrations/006-scambi.sql` aggiunge la tabella `trades` e quattro funzioni:
`proponi_scambio`, `accetta_scambio`, `rifiuta_scambio`, `annulla_scambio`.

Uno scambio muove lo stesso numero di giocatori per parte più eventuali
crediti, e diventa effettivo solo quando l'altra squadra accetta. La
fattibilità si controlla **due volte**, alla proposta e all'accettazione: fra
i due momenti può essere passato un altro scambio, e una proposta nata valida
può non esserlo più. Accettando, le proposte aperte che toccano gli stessi
giocatori si chiudono da sole.

Nessuna policy di scrittura sulla tabella: si passa solo dalle funzioni, che
controllano le regole. Finché la migrazione non è applicata l'app se ne
accorge e nasconde la scheda Scambi, invece di andare in errore.

## Ordine di installazione (provato per davvero)

Su un progetto nuovo, nell'SQL Editor, in quest'ordine:

1. `schema.sql` — una volta sola, è il punto di partenza. Non va rieseguito dopo
   le migrazioni: definisce le policy su `auth.uid()`, che la 001 sostituisce.
2. `migrations/001-identita-esterna.sql`
3. `migrations/002-squadra-e-lega.sql`
4. `migrations/003-abbandona-lega.sql`
5. `migrations/004-lock-dal-calendario.sql`
6. `migrations/005-notifiche-push.sql`
7. `migrations/006-scambi.sql`
8. `migrations/007-mercato-svincolati.sql`
9. `migrations/008-chiudi-giornata.sql`
10. `migrations/009-promemoria-una-volta-sola.sql`
11. `migrations/010-elimina-profilo.sql`
12. `migrations/011-permessi-per-ruolo.sql` — **questa non è opzionale**: fino
    alla 010 compresa, ogni funzione del database resta eseguibile dal ruolo
    anonimo, cioè da chiunque abbia la chiave pubblicabile che sta nel
    frontend. Una fa danno davvero: `da_avvisare()` restituisce `endpoint`,
    `p256dh` e `auth` di ogni iscrizione al push, che è quanto basta per
    spedire una notifica al telefono di qualcuno.
13. `migrations/012-calendario-lock.sql` — le 30 date di chiusura delle
    formazioni, **generate** dal calendario dell'app con
    `node scripts/genera-lock.mjs`. Prima arrivavano al server solo quando un
    Giudice Dati apriva l'app: senza giudice la tabella restava vuota e le
    formazioni degli avversari non si vedevano mai. Non si modifica a mano;
    se il calendario cambia, l'import la rigenera e avvisa di ricaricarla.

14. `migrations/013-lega-pubblica.sql` — la lega aperta a tutti: rose non
    esclusive, classifica a punti, premi in palio.

15. `migrations/014-console-admin.sql` — il ruolo di chi amministra l'app e le
    funzioni della console. **Contiene anche una correzione di sicurezza**:
    vedi sotto.

16. `migrations/015-moderazione.sql` — gli strumenti per moderare quello che
    si vede: rinominare una squadra altrui, e sospendere chi scrive nomi che
    non vanno. Serve prima di aprire l'app al pubblico: nome squadra e nome
    fantallenatore li scrive chi gioca e li leggono gli altri, e fino alla 014
    l'unico rimedio a un nome offensivo era chiedere per favore. **Contiene
    anche la solita correzione di sicurezza**: la policy `profiles_update_own`
    ora pinta anche la colonna nuova, se no uno si togliva la sospensione da
    solo — è la stessa lezione della 014, e vale ogni volta che si aggiunge
    una colonna a `profiles`.

17. `migrations/016-eventi-senza-doppioni.sql` — un evento due volte non deve
    poterci stare. I tabellini della FSGC entrano in lega da soli
    all'apertura del Giudice Dati, e l'app carica solo le giornate che in lega
    sono **vuote**; quel controllo però sta nel browser, e due Giudici che
    aprono l'app nello stesso momento vedrebbero tutti e due la giornata
    vuota. L'indice unico scrive la regola dove vale davvero: il secondo giro
    viene rifiutato invece di far valere ogni gol il doppio. Se l'indice non
    si crea, vuol dire che i doppioni ci sono già: la query per trovarli è
    dentro il file.

18. `migrations/017-sponsor.sql` — lo spazio dello sponsor, amministrabile
    dalla console senza rilasci. Una tabella e non una costante perché uno
    sponsor cambia a stagione e chi lo vende non è chi sa rilasciare. Due
    regole stanno nel database e non nella schermata, perché dietro c'è un
    contratto: **la finestra delle date** (chi gioca vede solo quello in
    corso; chi amministra vede anche i programmati e gli scaduti, se no non
    potrebbe caricarne uno per il mese prossimo) e **chi può scrivere** (solo
    `is_admin`: uno sponsor che si mette da solo non è uno sponsor).

19. `migrations/018-sponsor-conteggi.sql` — il rendiconto: quante viste e
    quanti tocchi. È il pezzo che rende **rinnovabile** uno sponsor, perché
    senza un numero l'anno dopo si ricomincia a trattare da zero. Una riga per
    sponsor per giorno, due numeri: **nessun identificativo di chi guarda,
    nessun indirizzo IP, nessuna riga per persona** — un registro di
    comportamento non serve a vendere uno spazio e sarebbe un dato personale
    da dichiarare, conservare e cancellare. La tabella non ha nessuna policy
    di scrittura: la sola porta è `conta_sponsor(uuid, text)`, che accetta
    due soli tipi e scrive solo per uno sponsor **dentro la sua finestra**.
    È eseguibile anche dal ruolo anonimo, di proposito — la fascia la vede
    chiunque apra l'app — e per questo è dichiarata in
    `prove/permessi.sh`, che controlla anche che non restituisca niente e che
    l'anonimo non abbia permessi sulla tabella. In lettura: solo `is_admin`.

20. `migrations/019-negozio-lega-aperta.sql` — **il negozio della lega
    aperta**: chi entra si fa la rosa da solo, subito, senza asta. Nelle leghe
    pubbliche lo stesso giocatore può stare in dieci squadre (è la 013), e
    allora un'asta sarebbe una fila per comprare aria. Due funzioni,
    `compra_giocatore` e `vendi_giocatore`, scrivono nella rosa di chi le
    chiama portandosi dentro i controlli: iscritto alla lega, lega pubblica,
    quote per ruolo, crediti, e **mercato aperto** solo fino alla chiusura
    delle formazioni della prima giornata utile dopo il tuo ingresso.
    La policy `rosters_write` non si tocca: chi scrive è la funzione.

    **Il prezzo lo legge il database**, dalla tabella `quotazioni`, non da
    quello che manda il telefono: in una lega con un montepremi un prezzo che
    arriva dal client è una cassa lasciata aperta. Quindi **dopo la
    migrazione va caricato il listino**:

    ```sh
    node scripts/genera-quotazioni.mjs     # scrive supabase/seed-quotazioni.sql
    ```

    e quel file si incolla nel SQL Editor (422 giocatori, ~23 kB). Si
    rigenera ogni volta che cambia il listone: prezzi e identificativi
    vengono dalla stessa sorgente dell'app, non da una copia scritta a mano.
    Senza listino il negozio non vende e lo dice.

    **Il budget, e perché resta com'è.** Con i prezzi di questa stagione (da 5
    a 40) una rosa coi 25 più cari costa 720 crediti e una coi 25 più
    economici 138. Quindi il budget decide quanto pesa la scelta: con 300
    crediti puoi mettere il migliore del ruolo in 9 posti su 25, con 500 in
    17, e da 800 in su non vincola più niente. Misurato, non stimato. Alex ha
    deciso di **lasciare i budget come sono per questa stagione** (22
    settembre): cambiarli vale solo per chi entra dopo, perché i crediti si
    assegnano all'ingresso, e ritoccarli a stagione iniziata sarebbe cambiare
    le regole in corsa a chi ha già comprato.

21. `migrations/020-consegne-per-giornata.sql` — **quante formazioni si
    consegnano ogni giornata**, non il totale. La console mostrava solo
    «Formazioni consegnate», un numero che sale e basta: dopo dieci giornate
    dice 900 sia che stiano giocando in novanta ogni domenica, sia che fossero
    trecento alla prima e trenta all'ultima. I due casi sono l'opposto l'uno
    dell'altro, ed è quella differenza che uno sponsor compra
    (`MONETIZZAZIONE.md` §7). `admin_consegne(quante)` restituisce la serie
    delle **ultime giornate già chiuse** — quelle col lock passato: finché la
    finestra è aperta il numero cresce ancora e confrontarlo direbbe un calo
    che non c'è — con, per ognuna, quante formazioni e **quante squadre
    esistevano al momento di quella chiusura**. Il denominatore è di allora e
    non di oggi di proposito: se no chi si iscrive a dicembre fa sembrare
    deserte le giornate di settembre e la curva racconta la crescita al
    contrario. Due numeri per giornata, nessun nome: dice se l'app è viva,
    non chi gioca. Solo `is_admin`, come tutto il resto della console.

22. `migrations/021-sponsor-di-lega.sql` — **lo sponsor di UNA lega**, non
    per forza di tutta l'app (`MONETIZZAZIONE.md` §3b: la lega brandizzata).
    Una colonna, `lega_id`: vuota vuol dire «tutta l'app» ed è il
    comportamento di prima, quindi le righe che ci sono già restano quello
    che erano. Piena vuol dire «solo dentro quella lega», e la policy di
    lettura aggiunge una condizione sola: lo vede chi è in quella lega. Non è
    una cortesia a chi paga, è quello che ha comprato — se comparisse anche
    altrove non sarebbe un posto, sarebbe un banner; e chi non è iscritto a
    niente continua a vedere solo quelli di tutta l'app.
    **Anche il contatore**: `conta_sponsor()` è la sola porta di scrittura dei
    numeri e gira come il proprietario del database, quindi senza lo stesso
    controllo chiunque conoscesse l'identificativo potrebbe gonfiare le viste
    da fuori. Il rendiconto che si porta a chi paga deve reggere il suo
    controllo: la finestra non basta più, serve anche essere dentro la lega.

23. `migrations/022-errori-app.sql` — **gli errori dei telefoni arrivano in
    console** (Numeri → Errori sui telefoni). Prima restavano sul telefono dove
    succedevano, per scelta; Alex ha deciso di cambiare il 28 settembre, alle
    tre condizioni che erano i motivi del no: **nessun fornitore nuovo** (è lo
    stesso Supabase già dichiarato), **base giuridica già scritta** (legittimo
    interesse, log tecnici — ora detta per esteso nell'informativa), **niente
    di chi** (messaggio, versione, schermata senza identificativi, tipo di
    telefono; le e-mail si cancellano sul telefono e di nuovo qui). Lo stesso
    errore nello stesso giorno è una riga col suo contatore; al massimo 500
    righe al giorno, perché la porta `segnala_errore()` è aperta anche a chi
    non ha fatto l'accesso — ed è dichiarata in `prove/permessi.sh`. Si
    cancella da solo dopo 30 giorni. **Va aggiornata anche la Sicurezza dei
    dati su Play Console**: vedi `store/scheda-play.md`.

24. `migrations/023-reclutatori.sql` — **i Reclutatori**: chi porta un amico
    si vede. Il link che l'app condivide porta `?da=<chi lo manda>`; al primo
    accesso dell'amico l'app chiama `registra_invito()`, e quando l'amico
    entra in una lega chi l'ha invitato guadagna un amico (una volta sola).
    Badge accanto alla squadra: 1 amico Reclutatore, 3 d'argento, 5 d'oro.
    **Premi solo da mostrare** (Alex: niente soldi, niente oggetti, niente
    vantaggi in classifica): maglia biancazzurra a chi arriva da un invito,
    maglia d'oro con 1 amico, TITO d'oro con 3, cornice d'oro allo stemma con
    5. Il trigger `premi_reclutatore` toglie quelli non sbloccati se un
    client se li scrive a mano.
    Vale solo per account nati da meno di 7 giorni e non per il proprio
    link; il contatore lo scrive solo il database (un trigger tiene fermi i
    tre campi se a scrivere è un client). `reclutatori_settimana()` è aperta
    anche senza account e dà **solo nome della squadra e numero**: serve alla
    storia settimanale su Instagram. Finché non è applicata l'app non mostra
    né badge né riquadro, e il link funziona come prima.

24b. `migrations/024-cancellazione-senza-intoppi.sql` — **cancellare
    l'account funziona per tutti**. Prima bastava aver deciso uno scambio (o
    creato una lega, messo uno sponsor, scritto voti da Giudice) perché
    «Cancella il mio account» rispondesse con un errore: otto colonne
    puntavano al profilo senza dire cosa fare quando sparisce. Ora il dato
    resta e il nome si toglie. I voti di una giornata congelata restano
    intoccabili: l'unica modifica lasciata passare è togliere la firma di chi
    non c'è più. Si esegue così com'è, si può rieseguire.

24c. `migrations/025-ruoli-non-si-autoassegnano.sql` — **urgente, da
    eseguire subito**. Chiunque si iscrivesse poteva creare il proprio
    profilo già amministratore dell'app e Giudice Dati con una richiesta
    all'API: la policy d'inserimento guardava solo che il profilo fosse il
    suo. Ora la policy lo rifiuta e un trigger rimette i ruoli a falso
    quando a scrivere è un client; li danno solo le funzioni della console.
    Dopo, controllare chi ha un ruolo (query in testa al file).

24c-bis. `migrations/027-crediti-non-si-scrivono.sql` — **urgente**. Un
    fantallenatore qualunque poteva scriversi i crediti che voleva sulla
    propria squadra con una richiesta all'API (la policy proteggeva solo il
    ruolo). Ora un trigger tiene fermi crediti, ruolo e vice per chi non
    amministra la lega, e lega e proprietario per tutti.

24c-ter. `migrations/028-formazioni-valide.sql` — **urgente**. Il controllo
    della formazione stava solo nell'app: dall'API passava qualunque undici,
    anche con giocatori mai comprati, e i punteggi si calcolano dalla
    formazione salvata. Ora il database rifiuta titolari che non sono 11,
    doppioni, giocatori non in rosa, capitano in panchina, moduli e ruoli
    che non tornano.

24c-quater. `migrations/029-invito-lega-pubblica.sql` — **subito**. Il link
    d'invito della lega pubblica portava il suo codice in «Entra con codice»,
    che applicava le regole delle leghe fra amici (massimo 12 squadre): con
    venti squadre dentro, chi arrivava da un link trovava «Lega al
    completo». Ora un codice di lega pubblica entra con le regole della
    pubblica (il suo tetto, i suoi crediti). Vale anche per i link già
    mandati.

24c-quinquies. `migrations/030-conferma-a-mano.sql` — **subito**. Chi non
    riceve la mail di conferma restava fuori senza rimedio: non avendo ancora
    un profilo, nella Console non compariva. Ora in Console → Persone c'è
    «Da confermare» con il tasto «Conferma io», che attiva l'account e gli
    manda una mail «il tuo account è attivo, entra con la tua e-mail e la tua
    password, non crearne un altro» (usa la chiave Resend già salvata da
    `avviso-nuovi-iscritti.sql`).

24d. `migrations/026-profili-riservati.sql` — **dopo qualche giorno dalla
    versione 4.2.149 dell'app**. Dei profili altrui si leggono solo nome e
    amici portati: chi ha invitato chi, la sospensione, i ruoli e la data
    d'iscrizione non escono più dall'API. Il proprio profilo intero arriva
    da `mio_profilo()`. Una versione vecchia dell'app rimasta in cache non
    leggerebbe più il proprio profilo: per questo si aspetta.

25. `promemoria-pianificato.sql` — **facoltativo ma consigliato**, e non è una
    migrazione: si riempie **una riga** (il token del promemoria) e si lancia
    a mano. Sposta l'orologio dell'avviso
    della formazione da GitHub — che accoda e salta le corse pianificate, fino
    a cinque ore e mezza misurate — a `pg_cron`, dentro il database. Vedi
    `functions/promemoria/README.md`, passo 3b.

26. `dati-fsgc-pianificato.sql` — **attivo dal 24/11/2026** (lanciato da Alex
    nel SQL Editor). Non è una migrazione: come il promemoria, si riempie **una riga** (un token di
    GitHub) e si lancia a mano. Fa partire l'import dei dati FSGC
    dall'orologio del database invece che da quello di GitHub, che salta le
    corse: il 24/11 nessuna corsa pianificata per quasi 8 ore, e i referti
    dell'11ª giornata del futsal sono entrati in app con quel ritardo.
    Ogni 30 minuti da venerdì a lunedì (`fsgc-weekend`), ogni ora gli altri
    giorni (`fsgc-settimana`). Il token è **fine-grained**
    (`fantatitano-orologio-fsgc`, senza scadenza), limitato a questo
    repository e al solo permesso *Actions: read and write*: i token classic
    vengono rifiutati, e come farlo è scritto in cima al file.
    Com'è andata: `select * from interno.fsgc_ultime;` (204 = partito;
    401 = token revocato o sbagliato: se ne fa uno nuovo e si rilancia il file).
    Provato da `prove/fsgc-pianificato.sh`. La corsa pianificata di GitHub e
    il giro lungo di `scripts/importa-in-giro.sh` (ricontrolla ogni 20 minuti
    nelle ore dei dati) restano: se l'orologio si ferma si torna a prima.

Le migrazioni dalla 001 in poi si possono rieseguire quante volte si vuole.

### Moderare: rinominare prima, sospendere poi

Sono due strumenti diversi e l'ordine conta. **Rinominare** (console → Squadre
→ Rinomina) toglie subito il nome da tutte le schermate — classifica, scontro,
scheda condivisibile — e chi l'ha scritto continua a giocare: risolve il danno.
**Sospendere** (console → Persone o Squadre → Sospendi) risolve la persona: chi
è sospeso non schiera, non apre contestazioni e non entra in altre leghe, e lo
impedisce il database, non l'app. Le squadre e i punti restano, e la
sospensione si toglie.

Un sospeso trova una schermata che glielo dice, con l'indirizzo a cui
rispondere, e **le impostazioni restano aperte**: da lì scarica i propri dati e
cancella l'account. Sono diritti, non premi, e non si sospendono insieme al
resto.

Quello che la console non fa, e non per dimenticanza: cancellare un account o
cambiarne la password. Servirebbe la chiave di servizio nel frontend — vedi
sotto.

### Tre ruoli, e non vanno confusi

| Chi | Dove | Cosa può |
|---|---|---|
| **Amministratore dell'app** (`profiles.is_admin`) | tutto il servizio | apre le leghe pubbliche, nomina gli altri, legge la console (persone, leghe, numeri) |
| **Giudice Dati** (`profiles.is_judge`) | il dato del campionato | inserisce referti, calcola le giornate, allinea i lock |
| **Admin di lega** (`league_members.role`) | una lega sola | gestisce quella lega e nient'altro |

Il **primo amministratore si nomina a mano**, come il Giudice Dati:

```sql
update public.profiles set is_admin = true
 where id = (select id::text from auth.users where lower(email) = lower('tua@email'));
```

Dall'app non si può, e non è una mancanza: se si potesse, il primo che passa
si darebbe i poteri da solo.

### Una colonna nuova non è protetta da sola

La policy che impedisce di promuoversi (`profiles_update_own`) confrontava
solo `is_judge` col valore già presente. Aggiungendo `is_admin` la policy non
lo sapeva, quindi chiunque — con la chiave pubblicabile che sta nel frontend —
poteva scrivere `update profiles set is_admin = true` su di sé e prendersi
l'app: aprire leghe pubbliche, leggere le e-mail di tutti, nominare altri
amministratori.

La 014 riscrive la policy pretendendo che **entrambi** i campi restino quelli
che sono: si cambiano solo dalle funzioni, che controllano chi chiama. La
prova sta in `prove/funzioni.sql` e gira col ruolo `authenticated`, non come
`postgres`: da superutente la RLS non si applica e la prima stesura passava
l'aggiornamento dicendo che il buco c'era.

### Cosa la console non può fare

Leggere o cambiare la password di qualcuno. Servirebbe la chiave di servizio
di Supabase nel frontend, cioè le chiavi del database su ogni telefono. Si
manda alla persona il link per reimpostarla da sé — che è anche l'unico modo
in cui la password resta sua.

### Lega pubblica: cosa cambia nel database

Una lega privata e una pubblica sono due giochi diversi, e la differenza sta
in tre colonne di `leagues`: `pubblica`, `classifica` (`scontri` o `punti`) e
`premi`. Un vincolo tiene insieme le prime due, perché una lega pubblica con
il calendario a scontri diretti fra duecento squadre non vuol dire niente.

Il pezzo delicato è **l'esclusività dei giocatori**. Nelle leghe private un
giocatore sta in una rosa sola, e lo garantiva un indice unico su
`(league_id, player_id)`. Un indice non può guardare un'altra tabella per
sapere se quella lega è pubblica, e un trigger non è un vincolo: due
inserimenti nello stesso istante lo passano entrambi. Quindi `rosters` ha una
colonna `lega_esclusiva` che porta il `league_id` solo per le leghe private e
`null` per le pubbliche, con l'indice unico su quella: nelle private
garantisce davvero, anche sotto corsa, e nelle pubbliche non vincola niente,
perché più `null` non sono un duplicato.

### Un permesso che non si revocava

Le migrazioni fino alla 010 scrivono `revoke all on function ... from public`,
e non revocavano niente. Il progetto Supabase nasce con

```sql
alter default privileges in schema public grant all on functions
  to postgres, anon, authenticated, service_role;
```

quindi ogni funzione creata dopo **nasce eseguibile da `anon`**, per un
permesso dato al ruolo. `PUBLIC` e `anon` sono due cose diverse: revocare al
primo lascia intatto il secondo.

Le prove non potevano accorgersene, ed è la parte che conta: il Postgres di
`prova.sh` creava i ruoli ma non i permessi predefiniti, quindi era più severo
del sistema vero — là un `revoke` da `PUBLIC` bastava per davvero. Ora
`prove/ambiente.sql` li riproduce, e `prove/permessi.sh` tiene il conto di chi
può chiamare cosa: gira in CI a ogni push e diventa rosso se una migrazione
nuova si dimentica di chiudere una funzione.

Perciò ogni funzione nuova va revocata **a `public` e ad `anon`** e concessa a
`authenticated` a mano. La forma globale
`alter default privileges revoke execute on functions from public` funzionerebbe
(provata), ma vale per ogni schema e per ogni funzione creata dal ruolo
`postgres`, comprese quelle di un'estensione installata dal pannello: si
romperebbero mesi dopo, in un posto che non c'entra.

`./supabase/prove/prova.sh` fa tutto questo su un Postgres vuoto, due volte di
fila, e poi chiama le funzioni una per una. Prima non passava: la 001 converte
le colonne dell'identità da `uuid` a `text`, e le migrazioni successive erano
rimaste a `uuid`. Metà fallivano subito; l'altra metà stava dentro corpi
`plpgsql`, che Postgres non controlla finché non li esegui, e sarebbe scoppiata
in faccia al primo che provava a uscire da una lega.

Per sapere cosa c'è già su un progetto, `verifica.sql` lo dice riga per riga.


## Cosa manca a questo progetto? Chiedilo al database

Invece di ricordare quali file sono stati eseguiti, incolla
[`verifica.sql`](verifica.sql) nell'SQL Editor: non scrive niente, elenca cosa
c'è e cosa manca, riga per riga. Le migrazioni sono tutte ripetibili (`if not
exists`, `create or replace`, `drop policy if exists`), quindi rieseguirne una
già fatta non rompe nulla.

## Migrazione 004 — il lock delle formazioni dal calendario vero

**Da eseguire: `migrations/004-lock-dal-calendario.sql` nell'SQL Editor.**

Il lock era calcolato in due posti con due calendari diversi: il server con una
formula fissa (`'2026-09-05 15:00 Europe/Rome' + (n-1) × 7 giorni`), l'app col
calendario vero della FSGC. **Otto giorni di scarto su tutte e 30 le giornate**
(giornata 1: 28 agosto contro 5 settembre; giornata 30: 19 marzo contro 27 marzo),
e le policy applicavano quella del server. Quindi:

1. la formazione restava scrivibile per otto giorni **dopo** che la partita era
   finita. L'app la bloccava, ma la protezione che conta è quella del database:
   chi sa usare le API poteva rifare la formazione sapendo i risultati;
3. `lineups_read` non lasciava leggere le formazioni degli avversari fino a otto
   giorni dopo la partita, quindi nella sfida l'avversario compariva con l'undici
   d'ufficio invece del suo.

La migrazione aggiunge `matchday_locks` (una riga per giornata), fa leggere
`matchday_lock_at()` da lì e aggiunge `sync_matchday_locks()`, che il Giudice Dati
usa per scriverci il calendario che l'app ha già in mano. Finché la tabella è vuota
le policy sbagliano nella direzione prudente: scrittura aperta (nessuno resta chiuso
fuori dalla propria formazione), lettura chiusa (nessuno sbircia le altrui).

Dopo averla eseguita non serve fare altro: **l'app allinea la tabella da sola** al
primo accesso del Giudice Dati, e la schermata «Congela giornata» mostra se è
allineata, con un tasto per rifarlo a mano.

## Migrazione 003 — uscire da una lega

Esegui `migrations/003-abbandona-lega.sql` nell'SQL Editor. Aggiunge la funzione
`abbandona_lega`: la policy `members_delete` permette solo all'admin di togliere
GLI ALTRI, quindi chi era entrato con un codice non poteva piu' uscire da solo.
L'ultimo admin deve prima passare il ruolo, oppure eliminare la lega.

Chi ha creato una lega la elimina dal tasto col cestino in "Le mie leghe".

## Migrazione 002 — eliminare la lega, stemma, maglia, allenatore in seconda

Dopo `schema.sql` e `migrations/001-identita-esterna.sql`, esegui
`migrations/002-squadra-e-lega.sql` nell'SQL Editor. Aggiunge:

- **eliminazione della lega** riservata a chi l'ha creata (policy `leagues_delete`);
- **stemma** (`crest_url`) e **maglia** (`kit`) sulla riga del partecipante;
- **allenatore in seconda** (`vice_user_id`, `vice_code`) con le funzioni
  `rigenera_codice_vice`, `entra_come_vice` e `togli_vice`.

Il file si puo' rieseguire senza danni.

Lo stemma viene salvato come data URL: l'app riduce la foto a 192px e la
ricomprime finche' non sta sotto i 60 KB, quindi in tabella finiscono ~15 KB a
squadra e non serve configurare lo Storage.

## Progetto collegato

`https://nskgzpbcssnpfuxmbepa.supabase.co` — URL e publishable key sono in `src/config.js`
(valori pubblici: la sicurezza sta nelle policy RLS). Schema applicato; verificato che le
scritture anonime siano rifiutate (`42501`), che `create_league` richieda l'autenticazione e
che `matchday_lock_at(3)` restituisca sabato 19/09/2026 15:00 Europe/Rome, allineato a
`SEASON_START` in `src/data.js`.


## Stato attuale (misurato il 14/09/2026)

Letto da `/auth/v1/settings` e dalle API REST del progetto:

| Voce | Stato | Serve fare |
|---|---|---|
| Tabelle dello schema | 11 su 11 presenti | niente |
| Accesso con e-mail | attivo | niente |
| Nuove registrazioni | aperte | niente |
| Conferma e-mail | **spenta** dal 02/12/2026 (`mailer_autoconfirm: true`): troppe conferme a mano dalla console, 60 da ottobre | niente; all'iscrizione l'app chiede «Intendevi …?» sugli indirizzi scritti male (`src/email-refusi.js`) |
| **Google** | **spento** | configurarlo, vedi §3 |
| **Apple** | **spento** | configurarlo, vedi §3 — voluto, serve l'Apple Developer Program (99 $/anno) |
| Indirizzi di ritorno | non leggibili via API | verificarli a mano, vedi §2 |
| Giudice Dati | nessuno nominato | [`nomina-giudice.sql`](nomina-giudice.sql) dopo la registrazione |

App in produzione: <https://fantasyfootballrsm.vercel.app>

Questi interruttori stanno nel pannello Supabase e **non si cambiano dal codice**: la
publishable key serve solo a leggere e scrivere i dati entro le policy RLS, non a
riconfigurare il progetto. Per cambiarli servono il pannello oppure un token della
Management API.

Dentro l'app, **Impostazioni → Diagnostica accessi** rilegge questa stessa tabella dal
progetto vero e dice cosa manca ancora: dopo ogni modifica nel pannello, è lì che si
controlla se ha preso.

## Autenticazione — configurazione in uso

L'app offre quattro strade: **Google**, **Apple**, **password** e **link via e-mail**.
I pulsanti social compaiono solo se il provider è attivo sul progetto.

### 1. Password — consigliata per il pilota
**Authentication → Sign In / Providers → Email**
- *Enable Email provider*: acceso
- **"Confirm email": SPENTO** (fatto il 02/12/2026; nel pannello nuovo sta nel riquadro «User Signups» in cima alla pagina dei provider, non dentro «Email»)

Con la conferma spenta, chi crea l'account entra subito, senza ricevere nessuna e-mail.
È la strada che evita ogni problema di recapito. Per una lega chiusa va bene: per entrare
serve comunque il codice invito.

### 2. Link o codice via e-mail
**Authentication → URL Configuration**
- *Site URL*: `https://fantasyfootballrsm.vercel.app`
- *Redirect URLs*: `https://fantasyfootballrsm.vercel.app/**` (e `https://*.vercel.app/**` per le preview)

Senza questo, il link ricevuto via e-mail non riporta dentro l'app.

Il modello di e-mail predefinito contiene **solo il link**, nessun codice. Per avere anche il
codice a 6 cifre — utile quando l'e-mail si apre in un browser diverso da quello dell'app —
in **Authentication → Emails → Magic Link** aggiungi una riga con `{{ .Token }}`:

```html
<h2>Entra in Fantatitano</h2>
<p><a href="{{ .ConfirmationURL }}">Tocca qui per entrare</a></p>
<p>Oppure inserisci questo codice nell'app: <strong>{{ .Token }}</strong></p>
```

Lo stesso vale per il modello *Confirm signup* se tieni la conferma e-mail accesa.


### 3. Google e Apple

I pulsanti compaiono nell'app **solo se il provider è attivo** sul progetto: l'app legge
`/auth/v1/settings` all'avvio. Attivane uno e il pulsante appare da solo, senza rilasci.

Per entrambi l'indirizzo di ritorno da registrare presso il provider è quello di **Supabase**,
non quello dell'app:

```
https://nskgzpbcssnpfuxmbepa.supabase.co/auth/v1/callback
```

#### Google — gratuito, 10 minuti

1. [Google Cloud Console](https://console.cloud.google.com) → nuovo progetto.
2. *APIs & Services → OAuth consent screen*: tipo **External**, nome dell'app, e-mail di
   supporto e dello sviluppatore. Gli ambiti predefiniti (`email`, `profile`, `openid`) bastano.
   Finché l'app è in *Testing* possono entrare solo gli account elencati come test user:
   pubblicala (*Publish app*) quando la lega parte.
3. *Credentials → Create credentials → OAuth client ID → Web application*:
   - *Authorized JavaScript origins*: `https://fantasyfootballrsm.vercel.app`
   - *Authorized redirect URIs*: l'indirizzo di callback qui sopra
4. Copia **Client ID** e **Client secret** in Supabase → *Authentication → Sign In / Providers
   → Google* → attiva e salva.

#### Apple — richiede l'Apple Developer Program (99 $/anno)

Senza iscrizione a pagamento non è possibile: è una condizione di Apple, non dell'app.

1. [developer.apple.com](https://developer.apple.com/account) → *Certificates, Identifiers & Profiles*.
2. *Identifiers* → nuovo **App ID** con la capability **Sign In with Apple** attiva.
3. *Identifiers* → nuovo **Services ID** (es. `com.fantacampionato.web`): è il *client ID*.
   Quell'identificatore tiene il nome vecchio apposta: se è già stato creato su Apple
   non si rinomina, e cambiarlo qui vorrebbe dire scrivere una cosa che là non esiste.
   Chi parte adesso può usare `com.fantatitano.web`.
   Attiva *Sign In with Apple* → *Configure*:
   - *Primary App ID*: quello del punto 2
   - *Domains and Subdomains*: `nskgzpbcssnpfuxmbepa.supabase.co`
   - *Return URLs*: l'indirizzo di callback qui sopra
4. *Keys* → nuova chiave con *Sign In with Apple* → scarica il file **.p8** (si scarica una
   volta sola) e annota il **Key ID**.
5. Annota il **Team ID** (in alto a destra nel portale).
6. Supabase → *Authentication → Sign In / Providers → Apple*: inserisci Services ID, Team ID,
   Key ID e il contenuto del file .p8. Supabase genera da sé il segreto e lo rinnova.

##### Le tre cose che fanno perdere tempo

**Il client ID è il Services ID, non l'App ID.** Sono due oggetti diversi nella stessa
schermata *Identifiers* e si somigliano. In Supabase va il **Services ID**.

**Il file .p8 si scarica una volta sola.** Se lo perdi non si recupera: si revoca la chiave
e se ne crea un'altra. Mettilo al sicuro subito, e **non** in questo repository.

**Il dominio da registrare è quello di Supabase, non quello dell'app.** Il ritorno passa da
`nskgzpbcssnpfuxmbepa.supabase.co`, quindi è quello che Apple deve conoscere — anche se agli
utenti l'app si presenta su `fantasyfootballrsm.vercel.app`.
Se Apple chiede di **verificare il dominio** offrendoti un file
`apple-developer-domain-association.txt`: quel file andrebbe servito da
`nskgzpbcssnpfuxmbepa.supabase.co/.well-known/`, che oggi risponde 404 e non è nostro da
riempire. Nel flusso OAuth con redirect (quello che usiamo) la verifica normalmente non viene
imposta: è richiesta per *Sign in with Apple JS* e per l'inoltro delle e-mail. Se ti si
presenta lo sbarramento, dimmelo: il file lo si pubblica sul dominio dell'app in due minuti,
oppure si passa da un dominio personalizzato su Supabase.

##### Nome ed e-mail nascosti — già gestiti dall'app

Chi entra con Apple può **nascondere l'e-mail**: arriva un indirizzo
`@privaterelay.appleid.com`, che funziona normalmente (Apple inoltra).

Il **nome però Apple lo passa solo alla primissima autorizzazione**, e chi nasconde l'e-mail
spesso non lo passa affatto. Prima, in quel caso, l'app ripiegava sulla parte iniziale
dell'indirizzo: in classifica sarebbe comparso `abc123xyz`. Ora `nomeDaCompletare()`
riconosce un nome ricavato dall'indirizzo e la schermata della lega — passaggio obbligato per
chiunque — chiede «Come ti chiami» prima di far creare o entrare in una lega. Chi arriva con
un nome vero non vede quel campo.

## Modello

- **Generato dal client** (`src/data.js`): società, listone, calendario. Stabili per stagione.
- **Globale** (una volta per tutte le leghe, scrive solo il Giudice Dati): `match_overrides`,
  `match_events`, `match_appearances`, `matchday_status`, `matchday_locks`, `change_log`
  (automatico via trigger).
- **Per lega**: `leagues`, `league_members` (ruolo `admin` / `fantallenatore`), `rosters`,
  `lineups` (scrivibili solo dal proprietario e solo prima del lock, art. 8.3), `contestazioni`.
- **Il lock delle formazioni** (art. 8.3) viene da `matchday_locks`, una riga per giornata,
  scritta dal Giudice Dati con `sync_matchday_locks()` a partire dal calendario vero della
  FSGC — lo stesso che usa l'app. Prima era una formula (`5 settembre + (n-1) × 7 giorni`)
  e sbagliava di otto giorni su tutte e 30 le giornate: la formazione restava scrivibile per
  otto giorni dopo la partita e le formazioni altrui non si potevano leggere fino a otto
  giorni dopo. L'app allinea la tabella da sola quando entra il Giudice Dati, e la schermata
  «Congela giornata» dice se è allineata. Con la tabella vuota le policy sbagliano nella
  direzione prudente: scrittura aperta (nessuno chiuso fuori), lettura chiusa (nessuno sbircia).
- **Congelamento** (art. 9.2): un trigger rifiuta qualunque scrittura sul dato di una giornata
  con `matchday_status = 'frozen'`, anche per il Giudice Dati.
- **Referti che si aggiornano da soli** (073, applicata il 29/11 come 074 e 075): quando entra il Giudice Dati, le partite di
  giornate aperte diverse dal referto FSGC si riscrivono da sole, tranne quelle in
  `referti_a_mano` (le segna l'app a ogni correzione dalla schermata Giudice) e quelle con un
  referto che non regge (gol diversi dal risultato, meno di 22 titolari, meno righe di quelle
  in lega). Quelle restano col tasto «Aggiorna i referti cambiati». Senza la tabella non si
  aggiorna niente da solo.
- **Chat del gruppo** (074): `leagues.chat_link`, solo link d'invito WhatsApp o Telegram
  (vincolo `leagues_chat_link_valido`). Lo scrive l'admin della lega con `leagues_update`;
  senza la colonna il tasto nella pagina della lega non compare.
- **Serie dei pronostici** (075): `pronostici_classifica` restituisce anche `serie` e
  `record` (giornate di fila con almeno metà dei segni giusti) e prende `p_in_corso`, la
  giornata che sta giocando: dà i punti ma per la serie conta a fine giornata. Le app non
  aggiornate chiamano con tre argomenti e trovano la stessa funzione.
- **Cosa fanno le persone** (076, applicata il 30/11): `uso_sezioni` (giorno, sezione, volte),
  solo totali senza chi; l'app chiama `segna_sezioni(text[])` a gruppi, una volta al giorno
  per sezione e telefono. `admin_attivita(giorni)` risponde SOLO al proprietario
  (`is_owner`): giorno per giorno, sezioni, percorso da iscritto a giocatore, futsal, ore.
  Senza la 076 la scheda «Attività» della console dice «Serve la SQL 076».
- **Da dove arrivano** (077, da applicare): l'app dice `app-ios`, `app-android`,
  `sito-home` o `sito` (`src/origine.js`, da `window.Capacitor`: niente aggiornamento sugli
  store). All'iscrizione la parola va in `raw_user_meta_data.iscritto_da`, e l'avviso del
  nuovo iscritto la scrive nell'oggetto e nel testo («Arriva da»); accesso con Apple = app
  iPhone finché `APPLE_WEB` è spento. `provenienza` segna la prima volta in ciascun posto,
  anche per chi era iscritto da prima; `admin_provenienza()` dà solo totali e SOLO al
  proprietario. La funzione dell'avviso è la stessa in `avviso-nuovi-iscritti.sql`.
- **Partite in diretta** (083, da applicare): `partite_live`, una riga per partita del
  campionato in corso (punteggio, titolari, eventi, cambi) scritta solo dal turno dei gol
  (`scripts/gol-in-diretta.py --live`, chiave di servizio); la leggono tutti. L'app ne fa i
  fantapunti provvisori «se finisse adesso» (`src/live.js`), solo da vedere: conta il referto.
- **Personaggio nel profilo** (084, da applicare): `adesioni_giocatori.utente`, scritto dal
  database (`current_user_id`) per chi manda il modulo con l'accesso; chi l'ha mandato senza
  lo collega dal Profilo col codice (`collega_personaggio`, 10 codici sbagliati al giorno);
  `miei_personaggi()` e `ritira_personaggio(id)` per il tasto «Ritira». Il ritiro finisce nel
  registro (044) con l'account; togliere il disegno da `PERSONAGGI_ATTIVI` resta a mano (la
  console lo segnala).
- **Le 4 sfide di Natale** (085, applicata il 02/12): `natale_sfide` (date), `natale_gruppo`
  (le carte di ogni reparto), `natale_pacchi` (ognuno legge solo i suoi). Si scrive solo con
  `natale_apri(sfida, reparto)`, che estrae 3 carte a caso una volta sola, e
  `natale_scegli(sfida, reparto, carta)`, una volta e prima di `chiude_at`.
  `natale_classifica(sfida)` dà nomi e carte degli altri solo a sfida chiusa; i punti li fa
  l'app (`src/views/natale.js`) col motore del futsal. Per ora c'è la sfida 1, Scarta i Regali.
- Senza un progetto collegato l'app non entra: non esiste più nessuna modalità demo.


## Appendice — Clerk come fornitore d'identità (SPENTO)

> Questa sezione vale **solo** se si riaccende Clerk valorizzando `CLERK_PUBLISHABLE_KEY`
> in `src/config.js`. Oggi quella costante è vuota e l'accesso passa da Supabase Auth,
> descritto qui sopra. Il codice per entrambe le strade resta nel repository.

Con Clerk acceso, l'app userebbe **Clerk** per l'accesso (password, Google, Apple, link o codice via e-mail) e
Supabase solo per i dati. Il token di sessione Clerk viaggia come identità esterna: le
policy RLS leggono l'utente dal claim `sub`, quindi lo schema e le regole restano quelli.

Fu scartato perché l'accesso apriva una finestra separata invece di restare dentro l'app.

### Cosa servirebbe, in ordine

1. **Migrazione obbligatoria.** Nell'SQL Editor esegui
   [`migrations/001-identita-esterna.sql`](migrations/001-identita-esterna.sql): converte gli
   identificativi utente da `uuid` a `text` (gli id Clerk sono `user_2abc…`) e riscrive
   funzioni e policy su `current_user_id()`. Conserva i dati esistenti.
   Senza questo passo il primo accesso fallisce con «Il database non è pronto per Clerk».
2. **Supabase → Authentication → Third-Party Auth → Add provider → Clerk**: inserisci il
   dominio dell'istanza, `decent-raven-4327.clerk.accounts.dev`. Supabase verificherà le
   firme tramite le sue chiavi pubbliche (`/.well-known/jwks.json`).
3. **Clerk → Configure → Integrations → Supabase**: attiva l'integrazione. Aggiunge al token
   di sessione il claim `role: "authenticated"`, che è ciò che le policy `to authenticated`
   richiedono. Senza, ogni lettura torna vuota e ogni scrittura viene rifiutata.
4. **Clerk → Domains**: aggiungi l'indirizzo dell'app (`fantasyfootballrsm.vercel.app`).

### Istanza di sviluppo e istanza di produzione

La chiave in uso è una `pk_test_`, cioè un'**istanza di sviluppo**: Google e Apple funzionano
subito perché Clerk presta le proprie credenziali OAuth, e per provare va benissimo.

Quando la lega parte davvero serve un'**istanza di produzione**, e lì Clerk chiede le *tue*
credenziali Google (progetto su Google Cloud) e la *tua* configurazione Apple (Services ID,
chiave .p8, Apple Developer Program a 99 $/anno). È lo stesso lavoro che servirebbe con
Supabase Auth: cambia il momento in cui lo fai, non se lo fai.

### La chiave segreta

`CLERK_SECRET_KEY` non compare da nessuna parte in questo repository e non deve comparirci:
è la chiave delle API backend di Clerk e chi la possiede può creare o cancellare utenti.
L'app è interamente frontend e non ne ha bisogno.

