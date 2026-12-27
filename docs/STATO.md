# Stato – Fantatitano

Aggiornato: 2026-12-26 · ultima chat: valutazione UI/UX, nuovo negozio e nuova formazione (#498-#500), mercato d'inverno. Malta → `docs/malta/STATO.md`. Futsal → `docs/futsal/STATO.md`.

## Dove siamo
- **UI/UX** (25/12, online): negozio a carte un ruolo alla volta con «Completa per me» (`src/rosa-auto.js`), riserva crediti sui prezzi veri (#498, #500); formazione con panchina a carte, trascinamento e «Conferma» sempre in vista (#499); in Home la rosa prima del personaggio finché è incompleta. Promemoria push: «senza formazione la giornata è persa» (funzione `promemoria-`, versione 30).
- **Mercato d'inverno** (online dal 25/12, #494): partiti De Biagi, Gregorio, Osayande (`src/partiti.js`), arrivati Gheller, Rama, Ugolini, Diego Arlotti (Libertas). Mercato di riparazione della lega pubblica: 4/1 9:00 – 9/1 14:50 e 1/2 9:00 – 6/2 14:50 (`finestre_mercato`, migrazione 117). Come si fa: `docs/RICETTE.md`.
- **Lega «Titano Open Season Second Half»** (id `7c438f2f-77d8-4b59-bc0e-585175571dfd`): pubblica, iscrizioni aperte dal 24/12, max 300, budget 500. Parte dalla **15ª** (9/1, migrazione 118). Premi: Alex li vuole, ma nel database non ci sono ancora.
- **Grafiche epiche dei giocatori**: il metodo che funziona è descritto in `docs/RICETTE.md` («Poster epico di un giocatore»). Prova fatta su Cremonini, design Canva `DAHeGg_4yu4` (livelli separati, modificabile da Alex). **Alex l'ha messa in pausa il 18/12**: «ci ripenseremo più avanti».
- Personaggi futsal: dopo il 16/12 sono entrati Michelotti, Rastelli, Pasquali (nuovo disegno), Marzi, Busignani, Balducci, Tani nuovo e Cavalli. In calcio è entrato Pasolini.

## Aperto / in corso
- **UI/UX, il resto da fare** (Alex sceglie): notifiche chieste già mentre si fa la rosa (oggi solo dopo la prima formazione), guida iniziale da 8 a 2-3 schermate con la scelta calcio/futsal, tre icone senza nome in alto, menu di 22 voci. Dato di partenza al 25/12: in «Open Season 1» 107 iscritti su 287 non giocano a niente.
- **Pagine pubbliche** `/partner`, `/campionati`, `/sponsor`, `/club`, `/san-marino` (con i punti per scaricare); sorgenti in `pagine/` (ramo `claude/pagina-sponsor`): fatta, `noindex`. Il modulo prepara un'email, niente database. Giocatori delle schermate: Alex ha confermato gli ok (27/12). Aspetta da Alex: foto sua, ok dei tre sponsor sui loghi, «ok merge» e «ok pubblica».
- **Marchio, regola da decidere (in pausa per scelta di Alex)**. CLAUDE.md dice corona e scritta «alti uguali e attaccati». Nelle storie dei gol (`social/gol/storia-gol.mjs`) la corona è staccata di ~17 px. Finché Alex non decide, non toccare nessuna delle due.
- Mercato: attesa di conferma per Scott Arlotti (Rimini) e Vandi (Diegaro); Marco Gasperoni Virtus → Academy (cambio di squadra dentro il campionato: da gestire senza toccare le giornate passate). Controllo automatico ogni mattina fino al 31/1.
- Premi della «Second Half»: aspettiamo la lista da Alex.
- Tre Torri in `/gioco/`, solo per il proprietario (`src/views/futsal.js`, database 107-108). Testi pubblici sul gioco «velati» finché non esce.
- Personaggio di Nicola Molinari (academy_26): manca il consenso e manca «ok carica».
- Link di Time Off (`instagram.com/_timeoff`) non confermato.
- Prova `futsal-server` rossa anche su main (distinte 19 contro 20). È un problema di dati e non blocca il deploy.
- Ancora aperti da prima: PR #198 (marcatore delle storie dei gol), «Domagnano Futsal» 44, Matteo Guidi `f90001` aggiunto a mano.

## Prossimo passo consigliato
- 4/1: controllare che il mercato di riparazione si apra; se la FSGC anticipa la 20ª prima di sab 6/2 15:00, accorciare la seconda finestra.
- Dopo i referti della 14ª: classifica della Coppia e storia per la coppia vincitrice (2 magliette).
- Sponsor: primo resoconto al Matterello e a Time Off a metà gennaio.

## Decisioni recenti di Alex ancora valide
- Nomi: «campionato del Titano», «futsal di San Marino», «Coppa FantaFutsal», «referti ufficiali».
- Personaggi: prima l'anteprima, il caricamento solo dopo «ok carica». Se Alex dice «verificato», basta anche se la riga è in «attesa».
- Merge solo dopo «ok merge», database dopo «ok database», bucket dopo «ok carica».
- Grafiche dei giocatori: volti e stemmi solo dalle foto vere, mai rifatti dall'AI. Non gli piace il mio montaggio fatto a mano (ritagli tagliati, proporzioni sbagliate).
- Post e storie di @fantatitano: questa chat smette dal 31/12, l'ultimo giorno che programma è il 30/12 (Alex, 26/12). Non toccare la storia in coda per il 3/1 alle 12:15.
- Premi di Natale tutti insieme alla fine. I dati del vincitore non vanno mai nei post.

## Attenzione
- Il ramo `claude/fantacalcio-sammarinese-design-xlxzd3` ha vecchi commit mai uniti: non spingerci sopra, usa un ramo nuovo.
- Il bucket si sostituisce con `x-upsert: true` più policy temporanee. Dopo, le policy `tmp_%` devono tornare a 0.
- `scripts/vercel-controlla.sh`: una prova rossa nel build CANCELLA il deploy. Dopo un merge controlla che il deploy sia READY.
- Dai server cloud fantatitano.site dà 403: usa il connettore Vercel.
