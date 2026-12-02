# Stato – FantaTitano Gibraltar

Aggiornato: 2026-12-02 (sera) · tema: Gibilterra online su gibraltar.fantatitano.site (PR #232 unita), mail spedite a GFA, GBC e Chronicle; si aspettano le risposte

## Decisioni di Alex (2/12)
- «Creiamo la sezione per Gibilterra come per Malta», con video iniziale e foto proprie, tutto in inglese, giocatori e club veri. Poi mail (solo dopo la conferma finale di Alex).
- Stessa regola di Malta: file solo nuovi, San Marino e Malta non si toccano (`src/engine.js` così com'è).
- **Anche in spagnolo** (Alex, 2/12). Spagnolo di Spagna (jornada, portero, plantilla), diverso da quello sudamericano di San Marino. Lingua iniziale dal telefono, poi Settings → Idioma/Language. Regolamento e pagine legali restano in inglese (lo dice una nota).
- **Colori della bandiera** dentro l'app (Alex, 2/12): rosso #DA000C, bianco, oro della chiave #F8D80E al posto del lime di San Marino (valori di Flags of the World; i Pantone ufficiali 485C/143C sono poco diversi).
- **Home in giallo** (Alex, 2/12): la fascia sotto la Rocca è giallo tenue (#F2DE7A → #F7E7A3, «affievoliscilo») con scritte scure; la barra in alto resta rossa.

## Proposte da confermare con Alex
- Nome **FantaTitano Gibraltar**, motto «Fantasy Football of Gibraltar League», indirizzo **gibraltar.fantatitano.site** (cartella `gibilterra/`).
- Marchio: **castello a tre torri** della bandiera (al posto della croce di Malta) + «FANTA» bianco e «TITANO» **oro** (la chiave della bandiera). Il logo sammarinese non si tocca.
- Nomi locali: «Gibraltar Rating», «FantaGibraltar Cup», «King of the Rock», «Legend of the Rock». «Rock Cup» no: è la coppa vera della GFA.
- Video (`gibilterra/media/intro.mp4`, Veo 3.1 lite, 0,24 $) e immagini (flux-3, ~0,10 $) generati: la Rocca in pixel art, il login col campo sotto la Rocca. Nel video la Rocca è poco somigliante e sui calzoncini c'è un piccolo marchio sportivo: da rifare se Alex vuole.

## Fonte dati: sito GFA (dati COMET), import `scripts/importa-gfa.py`
- Calendario ufficiale con le GW: notizia GFA del 3/8/2026 (22 GW di stagione regolare; poi Championship Group 6 squadre e Challenge Group 5, squadre ancora da decidere, fino al 25/4; spareggi a maggio).
- Referti `/competitions/gibraltar-football-league-26-27-3395567/match-report/...`, schede `/player/<slug>-<id>`, classifica dalla pagina del campionato. Cache in `.cache/gfa/` (ignorata da git).
- Al 2/12: 110 partite, 58 giocate, **51 coi gol che tornano**; 7 hanno marcatori «N/A» nella fonte (restano senza giocatore, avviso). 311 giocatori.
- **Mancano** assist, rigori sbagliati e parati, minuto dei cartellini: nel regolamento inglese «not scored».
- Ruoli: Transfermarkt (`data/gibilterra/transfermarkt.json`, kader delle 11 squadre letti il 2/12) → `scripts/gibilterra-ruoli.py` → `ruoli.json`: 269 agganciati, 8 a mano dalla ricerca giocatori di Transfermarkt (con link in `fonti_a_mano`), 17 solo nelle rose. **9 senza ruolo** (Gonzalez Perez, Ayala Sanchez, B. Lopes, A. Beltran, Romero Jerez, Donko, Nwatsock, Bolanos, Dafallah): non entrano nel listone finché non c'è una fonte.

## Trappole
- Col nome «Mozilla» nell'intestazione il sito GFA chiude la connessione; «Python-urllib» dà 403. Lo script usa `fantatitano-import/1.0`.
- Minuti del secondo tempo scritti +45 («102 min.» = 57'): lo script li corregge.
- GW1 e GW3 scambiate nel calendario ufficiale: `giornata` = ordine in cui si gioca, `gw` = numero ufficiale.
- Panchina della fonte a volte incompleta: chi entra senza essere in panchina si cerca nelle altre distinte e si aggiunge (avviso).
- Stesso giocatore con due codici (Neo Meijer Persson 23190 = 22898): `STESSO` nello script.
- Squadre con nomi diversi fra pagine (FC/FCB Magpies, Mons Calpe FC/SC, St Joseph's / St. Joseph's): mappa `SQUADRE`.
- Stadio: nei referti non c'è; Wikipedia dice Europa Sports Park, la GFA parla di Europa Point Stadium: nell'app si scrive solo «Gibraltar».
- Pagine legali: titolare e legge sono quelli di `src/config.js` (ora Alex, San Marino); autorità privacy per gli utenti di Gibilterra: GRA. Dopo un cambio a `config.js` o a `gibilterra/viste/legali.js`: `node scripts/genera-legali-gibilterra.cjs`.
- Ogni cambio fatto a Malta (`malta/`, `costruisci-malta.mjs`) va riportato qui a mano: diff di `malta/` convertito Malta→Gibraltar e `git apply`.

## Spagnolo: come funziona
- Il build fa due copie del codice: `src/` in inglese e `src-es/` in spagnolo; `src/gibilterra-carica.js` carica quella della lingua in `fcs:prefs.lingua` (e il backend finto della stessa copia, se no `lingua.js` inglese rimette `lang=en`). Le due copie condividono i dati nel browser: stessa partita in tutte e due le lingue.
- Testi: `gibilterra/es.json` (dizionario di `t()`, chiave = frase italiana) e `gibilterra/testi-es/` (frasi fisse, stesse chiavi di `gibilterra/testi/`); scritte del DOM in `avvio.js` (`ES`). Prima traduzione fatta dall'inglese con un modello via AI Gateway (circa 1 $), controllata con `node scripts/gibilterra-testi.mjs` (il codice deve compilare) e con la prova.
- Frase nuova in `en.json` o in `testi/` → la stessa in `es.json` o `testi-es/`, se no in spagnolo esce l'italiano (la prova se ne accorge).

## Anteprima: `gibilterra/`, `scripts/costruisci-gibilterra.mjs`
Copia del build di Malta con i dati di Gibilterra. Prova `node prove/gibilterra-anteprima.cjs`: 23/23 (inglese, castello, listone e calendario di Gibilterra, lega pubblica, negozio, voti, niente italiano e niente «Malta» a schermo, giro in spagnolo, nessun errore). 300 giocatori nel listone (P 37, D 90, C 93, A 80).

## Prossimo passo
1. Aspettare le risposte (contiale2001@gmail.com): GFA per prima. Se dice sì: stemmi veri al posto di quelli provvisori (`gibilterra/stemmi.py`).
2. Secondo giro di mail (club, GSLA, turismo: indirizzi in `MAIL.md`) solo col via di Alex.
3. Ruoli dei 9 mancanti (testate locali o UEFA.com, sempre con fonte).
4. Dati aggiornati: rilanciare `python3 scripts/importa-gfa.py` dopo ogni giornata (non è ancora automatico).
