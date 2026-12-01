# Stato – FantaTitano Malta

Aggiornato: 2026-12-01 · tema: anteprima online su malta.fantatitano.site, ruoli Transfermarkt

## Decisioni di Alex (1/12)
- Nome: **FantaTitano | FantasyFootball Of Malta League** (stesso marchio).
- **Stesso repository** di Fantatitano, a patto di non toccare San Marino (regole sotto).
- Futsal maltese: **dopo**. Il campionato adulto (Enemed Futsal League) non è nel Match Centre.
- Prima l'app in prova privata (visibile solo al proprietario), poi la mail a federazione (MFA) e Malta Premier League. Pubblica solo col loro sì.
- **Indirizzo: malta.fantatitano.site**: progetto Vercel **a parte** (stesso repo, Root Directory `malta`, vedi `malta/README.md`). Così il sito di San Marino non cambia di un byte. DNS: CNAME `malta` su GoDaddy (`DNS.md`).
- Anteprima pubblica ma `noindex`, con backend finto nel browser (niente Supabase). Numeri veri soltanto nella presentazione per MFA (Alex voleva gonfiarli: no).
- Instagram **@fantatitano.malta** (lo prende Alex). Data del Closing Round: ancora da non dire.
- **Marchio approvato** (`malta/tema.css`, `malta/avvio.js`): croce di Malta a otto punte (non la George Cross della bandiera) + «FANTA» bianco e «TITANO» rosso, sotto «Fantasy Football of Malta League». Rosso #CF142B e bianco al posto di blu/viola. Il logo sammarinese non si tocca.
- App in **inglese** (a Malta lingue ufficiali maltese e inglese; il calcio parla inglese).
- Rosso che scende nel bianco **sfumato**, senza stacco (Alex). Coppa: **FantaMalta Cup** (nessun gioco con questo nome trovato in rete). Classifica generale come a San Marino.
- App sugli store: Apple chiede di non fare app separate per luoghi o squadre diverse (regola 4.3, rischio rifiuto). Proposta: la stessa app Fantatitano con scelta del campionato e scheda in inglese «FantaTitano Malta»; il dominio nuovo non cambierebbe nulla. Decisione di Alex da prendere.
- Errori di battitura: il DNS non ha `*.fantatitano.site`, quindi un sottodominio sbagliato dà «sito non trovato», non apre Fantatitano.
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
- Ruoli e valori: rose Transfermarkt copiate da Alex (`data/malta/transfermarkt.json`, 294) → `scripts/malta-ruoli.py` → `ruoli.json`: 274 agganciati ai referti, 20 solo nelle rose (entrano nel listone), **23 nei referti senza ruolo** (fuori dal listone finché Alex non li mette in `a_mano`). Ali = A, trequartisti = C.
- Quotazioni sulla scala di San Marino (5-40, mediana 16): valore di mercato + minuti + gol.
- Stemmi **provvisori** (sigle, `malta/stemmi.py`): quelli veri solo col permesso MFA.
- Ingresso diverso da San Marino (Alex): sfondo del login `malta/media/sfondo-accesso.jpg` e video della presentazione `malta/media/intro.mp4` (generati, 0,07 $ + 0,24 $). Presentazione in inglese senza futsal (date del lancio futsal spente nel build) e senza link all'App Store.
Ancora da fare per l'app vera: dizionario completo (lo spagnolo è ~4 volte); testi fuori da `t()` (ora ritoccati da `avvio.js`); FSGC → MFA nei testi e nelle pagine legali (inglese); blocco 10' prima della prima partita; **classifica per fasi**; spegnere futsal, Coppa Fantatitano, notizie, shop; «Titano della giornata» → «Player of the Round»; Yuri (Birzebbuga nei referti, Gzira nelle rose) e i trasferimenti.

## Campionato 2026/27
12 squadre. Opening Round: girone unico di 11 giornate, poi Top 6 / Bottom 6 (5 giornate, fino a metà dicembre). Closing Round: si riparte da zero punti, stesso schema (data d'inizio da trovare). Poi spareggi. Si gioca venerdì–lunedì, a volte a metà settimana. **Lancio consigliato: inizio del Closing Round.**

## Prossimo passo
1. Alex: «ok merge» della PR #207, poi su Vercel nuovo progetto dallo stesso repo con Root Directory `malta` e dominio malta.fantatitano.site; su GoDaddy il CNAME `malta`.
2. Alex: ruoli dei 23 senza ruolo (elenco in `data/malta/ruoli.json`, `senza_ruolo`).
3. Presentazione di una pagina in inglese (solo numeri veri) e regole, termini, privacy in inglese.
4. Mail a MFA e Malta Premier League: permesso per dati e stemmi; se chiedono soldi, lo dicono loro.
