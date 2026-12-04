# Stato – Fantatitano

Aggiornato: 2026-12-04 · temi: storia «Il tuo personaggio» a quattro file, one page sulla raccolta fondi, personaggio di Costa (#282); leghe private eliminabili da ogni admin (PR #276, migrazione 090), giochi di Natale nel pannello admin (#270, 089), personaggi Azzurro, Ronci e Ruocco (#268, #269, #272), storie automatiche del futsal tolte (#267), coda Buffer futsal del 4/12 (#283); dalla sera del 3/12 (altre chat): app più leggera (#266), X nei fogli (#271), personaggi (#275, #281), Palleggi (#262, #273)

## Dove siamo
- Versione su main 4.2.498 (o più, gli import la alzano). PR #266: il service worker riscarica solo i file cambiati (impronte SHA-256 scritte da `scripts/costruisci.mjs` in `IMPRONTE` di `sw.js`), la diretta ricarica solo le partite ogni 3 s e mai con l'app in sottofondo, luce dell'MVP senza animazione pesante. PR #271: X in alto a sinistra nei fogli della formazione (`sheet(html, { chiudi: true })`). Migrazioni fino alla 090 (089: `admin_natale`, giochi di Natale nel pannello admin; 090: nelle leghe private elimina la lega anche un admin, non solo chi l'ha creata, la pubblica resta al creatore; tutte e due applicate).
- FSGC: nell'app e nei social niente nomi della federazione (PR #251): «Coppa FantaFutsal», «campionato del Titano», «referti ufficiali», titoli dei video senza il nome della competizione (`senzaCompetizione` in `src/video.js`).
- Mail con PDF di presentazione spedita all'Associazione Sammarinese Calciatori (3 destinatari); risposta a Nardoni preparata come bozza Gmail, la spedisce Alex.
- Personaggi attivi: 27 (04/12: Samuele Forcellini `academy_11`, FT-68L9, Giuseppe Pierri `folgore_21`, FT-33ZN, Alberto Olivieri `murata_2`, FT-T5RT, Cristian Grieco `cailungo_8`, FT-3FT7, Brian Joel Ruiz `trepenne_8`, FT-AK2Z, e Thomas Caverzan `sangiovanni_26`, FT-R3U9; «Pari» nel messaggio di Alex, nel listone e nel consenso è Pierri). Elia e Di Palma ridisegnati tutti gialli (03/12: la divisa vecchia era uguale a quella di altre squadre); disegni vecchi di Babboni e Nanni tolti dal bucket. Nel carosello primo l'ultimo aggiunto, poi Lisi e Prandelli.
- Fonti dati: nessun fornitore ha i dati ufficiali FSGC su licenza; API-Football copre il campionato ma Alex l'ha scartato («non va bene, lasciamola stare»). Sofascore non dà dati a terzi, Flashscore vieta l'uso commerciale, futsal solo FSGC.
- Nuovi mercati: ricerca fatta (7 paesi; Futsal Serie A rimandata). Scelti Montenegro (1. CFL), Moldavia (Super Liga), Hong Kong (HKPL): dati delle partite letti e controllati con prototipi. Il 02/12 mail in inglese con one-pager PDF (San Marino + Malta + Gibilterra + numeri del paese) a FSCG (marketing Kotri, cc press), FMF (fmf@fmf.md), HKFA (media@hkfa.com) e a 16 club (6 Moldavia, 10 Hong Kong). One-pager e prototipi NON salvati nel repo (Alex).
- Pronostici in pausa (`PRONOSTICI = false` in `src/config.js`). Buffer futsal: coda 10/10 fino al 10/12 (`docs/futsal/STATO.md`; il post dell'8/12 alle 13:00Z resta per il duello). Pannello admin → Attività: sezione «Giochi di Natale» (persone che giocano, per sfida e giorno per giorno).

## Aperto / in corso
- FantaTitano Malta: Malta Sport (editor Francalanza) farà un articolo, chiamata proposta per il 7 o l'8/12; club e MFA in attesa; colori nuovi blu notte e rosso (PR #265). Dettagli in `docs/malta/STATO.md`.
- Risposte di ASC e Nardoni, e di federazioni/club di Montenegro, Moldavia e Hong Kong: se arrivano, leggerle con Alex prima di rispondere. Moldavia: nessun lancio pubblico senza permesso scritto FMF (i dati statistici sono riservati alla federazione).
- Personaggi del FUTSAL promessi «la prossima settimana» (dal 7/12): il modulo ha già le squadre «… Futsal»; mancano i personaggi nelle pagine del futsal (`avatar()` con gli id `f…`) e la verifica in console (oggi rimandata con una nota). In attesa, legati a mano: Nicolas Rossini (`f88`, FT-VUN2) e Yari Michelotti (`f1211`, FT-VVAC, 03/12), tutti e due Fiorentino; a entrambi detto «tra i primi quando apriamo il futsal».
- VEN 4/12: Alex pubblica a mano la storia «Il tuo personaggio» (21 personaggi in quattro file, frase «Loro ci sono già, col personaggio vero. Entra in squadra!»; ricetta in `docs/RICETTE.md`); risultati 11ª su Buffer alle 18:30. Link del modulo per i calciatori: https://fantatitano.site/#/personaggio.
- One page «Raccogliere fondi: due strade» (raccolta con ricompense, consigliata ora, obiettivo 2.500 €, pacchetti Tifoso 10–20 €, Capitano 50 €, MVP 150 €, Club 500 €+; contro raccolta con investitori, prestito o quote, che chiede società e portale autorizzato; da non copiare i tornei a pagamento, servono concessioni ADM): PDF fatto il 04/12, da caricare in Drive quando Alex libera spazio (Drive pieno). Se il PDF dello scratchpad non c'è più, rifarlo da qui. Nel documento niente nome dell'esempio a cui ci si ispira.
- Natale, sfida 4 «Palleggi con Tito» (21-24/12, chiude il 24 alle 21, classifica dal vivo, partite illimitate; Alex 02/12): unita (PR #255), 087 e 088 applicate, funzione Edge `palleggi` pubblicata. Apertura di prova per chi amministra prima del 21/12 (PR #257, partite `prova` che non contano). Fino al 21/12 per gli altri resta «Sfida a sorpresa». Classifica in PUNTI (colonna `palleggi`), motore v2 (#258), tutto schermo e scenette (#259). Mondi e carte abilità ogni 15 palleggi (8 abilità, 5 panorami HD in `media/natale/palleggi/mondi/`, carta scelta nei tocchi come [indice], rifatta dal server): #262 unita, funzione `palleggi` ripubblicata (v3). Pacco regalo in cielo cartoon da Figma (`regalo.webp`, `regalo-oro.webp` con «Regali d'oro»): #273, online in 4.2.485. Si aspetta il giudizio di Alex dopo la prova dal telefono.
- Promemoria del 4/12 alle 20:00Z (trig_01L2XP6uoV24cxBTga6njKji): duello per l'8/12, Abbruciati (Folgore n. 15, foto 55631443026) contro il miglior Fiorentino dopo il referto; un solo createPost per l'8/12 alle 13:00Z se c'è posto.
- Controllo del 7/12 alle 19:20Z (trig_01KyUazyr54VS6KZJZAFFT84): le leghe testa a testa sono partite?
- Listone: San Giovanni ha «Thomas Caverzani» (D, `sangiovanni_9`) e «Caverzan Thomas» (C, `sangiovanni_26` in `src/listone-extra.js`): forse la stessa persona due volte. Il consenso e il personaggio sono su `sangiovanni_26`; controllare il nome sul referto prima di unire (Alex decide).
- Consenso di Mattia Zanni (San Giovanni, maglia 99, codice FT-MTPW): «Da verificare», nessun DM arrivato; Alex gli scrive. Verificare solo con lo screenshot del codice dal suo profilo.
- Controllo coda Buffer (lun/mer/ven): il 04/12 il modo auto ha bloccato `python3 kit/buffer.py coda`; serve un permesso Bash, se no lunedì il controllo non legge la coda.
- Profilo: «Togli il mio personaggio» (non fatto). Instagram: bio e vecchie didascalie col nome FSGC (Alex decide se con Claude in Chrome).
- Pronostici: riaccendere quando Alex lo dice (`PRONOSTICI = true`).
- Chiave API-Football ancora salvata nell'ambiente «Default» (Network secrets): Alex può toglierla.

## Prossimo passo consigliato
- Dal prossimo aggiornamento dopo la 4.2.477: controllare che l'app si aggiorni in fretta (solo i file cambiati); se la home è ancora lenta, passo seguente: caricare le viste solo quando servono (import dinamici).
- 4/12 sera: il duello dell'8/12, con anteprima ad Alex. Lun 7/12: settimana coi referti della 12ª.
- Mercati: se nessuno risponde entro ~10 giorni, un solo sollecito; poi, se Alex vuole, salvare one-pager e import in `docs/mercati/` come per Gibilterra.

## Decisioni recenti di Alex ancora valide
- Nomi: «campionato del Titano», «Coppa FantaFutsal», «referti ufficiali»; squadre col solo nome del paese, nessun marchio FSGC. Nessuna provocazione verso la FSGC.
- Personaggi solo con consenso scritto verificato; colori «un po' più vivi come gli altri»; primo l'ultimo aggiunto, poi Lisi e Prandelli. Storie coi personaggi: file sfalsate una dietro l'altra, i vicini non si toccano, misure dei disegni come sono (niente ridimensionamento sulle teste).
- Social: duelli giocatore contro giocatore sì, dati curiosi no; foto SEMPRE del giocatore nominato, in alta qualità. Post in collab con @fantatitano.futsal: li pubblica Alex a mano (Buffer non porta il collaboratore), gli si manda la didascalia in chat.
- Deploy: nessun raggruppamento a mezzogiorno/mezzanotte per ora; se l'app resta lenta dopo la PR #266 se ne riparla (serve un ramo di produzione).
- Mercati: Futsal Serie A «più avanti»; per ora solo Montenegro, Moldavia, Hong Kong.
- Merge solo dopo «ok merge»; database solo dopo «ok database»; caricamenti nel bucket dopo «ok carica».

## Attenzione
- Vercel: «Canceled»/«Ignored» su main o sulle anteprime è il deploy saltato di proposito (il commit non tocca niente che va online, `scripts/vercel-controlla.sh`), non un errore. «Error» sulle anteprime di Malta/Gibilterra di solito è una frase italiana cambiata in `src/` e non aggiornata in `malta/` o `gibilterra/`.
- Le prove di GitHub su una PR a volte partono con 15-60 minuti di ritardo; da qui `workflow_dispatch` e `rerun-failed-jobs` danno 403. Aspettare con un ciclo in background; per rifarle dopo un timeout casuale unire main (cambio vero), mai commit vuoti.
- Main si muove spesso (altre chat): prima del merge unire main e rialzare la versione se coincide.
- Catalogo foto futsal: 3 foto attribuite al giocatore sbagliato e il n. 15 verde di Folgore–Pennarossa incerto.
