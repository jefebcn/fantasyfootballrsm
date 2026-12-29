# Stato – Fantatitano

Aggiornato: 2026-12-28 · ultima chat: avvio dell'app (#503, #516), link della lega «Second Half» (#506, #514), fine della programmazione social. Malta → `docs/malta/STATO.md`. Futsal → `docs/futsal/STATO.md`.

## Dove siamo
- **Avvio** (#503, online): «C'è nebbia» non compare più quando la risposta del server tarda. La nuova schermata con **la corona che si riempie** è pronta nella PR #516 (controlli verdi il 28/12) ed esce il **2 gennaio**.
- **Link della lega** (online, #506 e #514): `https://fantatitano.site/secondhalf` porta dalle storie all'app, all'iscrizione di «Titano Open Season Second Half» (id `7c438f2f-77d8-4b59-bc0e-585175571dfd`, pubblica, max 300, budget 500, parte dalla 15ª, 9/1).
- **UI/UX** (#498-#500, online): negozio a carte un ruolo alla volta, formazione con panchina a carte, rosa in Home finché è incompleta.
- **Mercato d'inverno** (online, #494): partiti in `src/partiti.js`, arrivati nel listone. Mercato di riparazione della lega pubblica: 4/1 9:00 – 9/1 14:50 e 1/2 9:00 – 6/2 14:50. Controllo delle notizie attivo ogni mattina alle 8:37 fino al 31/1; il 27 e 28/12 niente di nuovo.
- **Instagram @fantatitano**: la chat del calcio non programma più niente e il controllo della coda è spento (28/12). Dal 3/1 ci pensa la chat delle grafiche.

## Aperto / in corso
- **PR #516** (`claude/avvio-corona`): NON unirla prima del 2/1. L'uscita è programmata nella chat del 28/12 per sabato 2/1 alle 8:40 (main dentro, versione, impronta CSP, prove, unione, controllo del sito). Non ancora provata su un iPhone vero.
- Da Alex: se «Apri nell'app» da Instagram apre davvero l'app sul suo iPhone; verifica in due passaggi su Vercel entro il 20/1; lista dei premi della «Second Half» (la scrive Alex); foto sua e ok dei tre sponsor sui loghi per le pagine pubbliche (`pagine/`, le segue un'altra chat).
- Mercato, senza conferma: Scott Arlotti (Rimini), Ambrosini in partenza, Vandi (Diegaro), Cangini (Cosmos), Fuchi, Lasagni. Marco Gasperoni Virtus → Academy: cambio dentro il campionato, da gestire senza toccare le giornate passate.
- UI/UX, il resto (Alex sceglie): notifiche chieste mentre si fa la rosa, guida iniziale più corta, nomi alle tre icone in alto, menu di 22 voci; all'avvio, sagome grigie al posto di «Carico…» e immagine di lancio nativa nella prossima versione per l'App Store.
- Marchio nelle storie dei gol: corona staccata di ~17 px dalla scritta, diverso dalla regola di CLAUDE.md. In pausa: non toccare.
- Tre Torri in `/gioco/`, solo per il proprietario (PR #114, non unire). Testi pubblici sul gioco «velati».
- Personaggio di Nicola Molinari (academy_26): manca il consenso e manca «ok carica». Link di Time Off non confermato.
- Prova `futsal-server` rossa anche su main (distinte 19 contro 20): dati, non blocca il deploy. PR vecchie: #352, #335, #280, #74.

## Prossimo passo consigliato
- 2/1: uscita della #516, poi Alex riapre l'app dal telefono.
- 4/1: controllare che il mercato di riparazione si apra; se la FSGC anticipa la 20ª prima di sab 6/2 15:00, accorciare la seconda finestra.
- Storia per la coppia vincitrice di Natale (2 magliette); metà gennaio, primo resoconto a Matterello e Time Off.

## Decisioni recenti di Alex ancora valide
- Merge solo dopo «ok merge», database dopo «ok database», bucket dopo «ok carica» (prima sempre l'anteprima). Se dice «verificato», basta anche se la riga è in «attesa».
- Non toccare dati dei giocatori, consensi e adesioni firmate senza chiederglielo.
- Coda Buffer: restano i post del 29/12 e 30/12 (Ben Kacem) e le storie dell'altra chat dall'1/1. Non aggiungere e non toccare niente.
- Poster epici dei giocatori in pausa (18/12); volti e stemmi solo dalle foto vere. I dati dei vincitori non vanno mai nei post.

## Attenzione
- Il ramo `claude/fantacalcio-sammarinese-design-xlxzd3` ha vecchi commit mai uniti: usa un ramo nuovo.
- Su Vercel `www.fantatitano.site` deve restare SENZA redirect: serve al link `/secondhalf`.
- `scripts/vercel-controlla.sh`: una prova rossa nel build CANCELLA il deploy. Dopo un merge controlla che sia READY.
- Bucket: si sostituisce con `x-upsert: true` più policy temporanee; dopo, le `tmp_%` tornano a 0. Dai server cloud fantatitano.site dà 403: usa il connettore Vercel.
