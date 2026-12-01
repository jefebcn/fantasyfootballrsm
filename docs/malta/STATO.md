# Stato – FantaTitano Malta

Aggiornato: 2026-12-01 · tema: dati del campionato maltese, import e prova grafica

## Decisioni di Alex (1/12)
- Nome: **FantaTitano | FantasyFootball Of Malta League** (stesso marchio).
- **Stesso repository** di Fantatitano, a patto di non toccare San Marino (regole sotto).
- Futsal maltese: **dopo**. Il campionato adulto (Enemed Futsal League) non è nel Match Centre.
- Prima l'app in prova privata (visibile solo al proprietario), poi la mail a federazione (MFA) e Malta Premier League. Pubblica solo col loro sì.
- **Indirizzo: malta.fantatitano.site** (stesso deploy; l'app capisce dall'indirizzo che è Malta). Il sottodominio si aggiunge su Vercel/DNS solo al momento della prova privata (`DNS.md`).
- **Marchio approvato** (bozza in `docs/malta/prova-grafica/tema.css`): croce di Malta a otto punte (non la George Cross della bandiera) + «FANTA» bianco e «TITANO» rosso, sotto «Fantasy Football of Malta League». Rosso #CF142B e bianco al posto di blu/viola. Il logo sammarinese non si tocca.
- App in **inglese** (a Malta lingue ufficiali maltese e inglese; il calcio parla inglese).
- Rosso che scende nel bianco **sfumato**, senza stacco (Alex). Coppa: **FantaMalta Cup** (nessun gioco con questo nome trovato in rete). Classifica generale come a San Marino.
- App sugli store: Apple chiede di non fare app separate per luoghi o squadre diverse (regola 4.3, rischio rifiuto). Proposta: la stessa app Fantatitano con scelta del campionato e scheda in inglese «FantaTitano Malta»; il dominio nuovo non cambierebbe nulla. Decisione di Alex da prendere.
- Errori di battitura: il DNS non ha `*.fantatitano.site`, quindi un sottodominio sbagliato dà «sito non trovato», non apre Fantatitano.
- Immagine della home: `media/malta/sfondo-valletta.jpg` (La Valletta dal mare, stesso stile del Titano, 1200×509). Manca la versione notte.

## Regole per non toccare San Marino
- File solo nuovi: `scripts/importa-mfa.py`, `data/malta/`, `docs/malta/`; nell'app `src/malta-*.js`; tabelle `malta_*` con migrazioni `malta-NN-*.sql` (come il futsal). Le tabelle e le funzioni del calcio sammarinese non si modificano.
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

## Prova grafica (1/12): `docs/malta/prova-grafica/`
L'app vera con dati maltesi, tema, logo e inglese serviti al volo, senza toccare il codice: `genera.py` converte `data/malta/` nei file generati dell'app (listone, calendario, referti) e `gira.cjs` fa le schermate. Ruoli (dal numero di maglia) e quotazioni sono **stimati**, solo per vedere. `en.json`: ~280 frasi inglesi delle schermate principali (base del dizionario vero).
Da riscrivere per l'app vera: dizionario inglese completo (lo spagnolo è ~4 volte); testi fuori da `t()` («Voto Titano», «Calcio», giorni «ven», «FM» sul campo, ruoli P/D/C/A → GK/DEF/MID/FWD); FSGC → MFA nei testi e nelle pagine legali; blocco 10' prima della prima partita (si gioca ven–lun, la chiusura del martedì alle 18 è stretta); **classifica per fasi** (l'app somma tutte le giornate: Valletta 28 non è la classifica ufficiale); spegnere futsal, Coppa Fantatitano, notizie FSGC/Pianello, shop col ritiro allo stadio; «Titano della giornata» → «Player of the Round»; stemmi MFA solo col permesso.

## Campionato 2026/27
12 squadre. Opening Round: girone unico di 11 giornate, poi Top 6 / Bottom 6 (5 giornate, fino a metà dicembre). Closing Round: si riparte da zero punti, stesso schema (data d'inizio da trovare). Poi spareggi. Si gioca venerdì–lunedì, a volte a metà settimana. **Lancio consigliato: inizio del Closing Round.**

## Prossimo passo
1. Alex, dal suo PC: Transfermarkt mostra le rose maltesi 2026/27 con i ruoli? (pagina del campionato e una rosa).
2. Ruoli D/C/A in `data/malta/ruoli.json` (da Transfermarkt o a mano).
3. Quotazioni dalle prestazioni (minuti, gol) delle 84 partite.
4. Ramo dell'app: modalità Malta da indirizzo (`src/malta-*.js`), tema, dizionario inglese (`src/lingue/`, partendo da `en.json`), regolamento e classifica per fasi.
5. Prova privata su malta.fantatitano.site, poi mail a MFA e Malta Premier League.
