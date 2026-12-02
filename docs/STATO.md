# Stato – Fantatitano

Aggiornato: 2026-12-02 sera · temi: tutela dopo le mail FSGC (nomi, ASC, Nardoni), personaggi Montalti e Moretti, fonti dati alternative, coda Instagram futsal, Natale dal 3/12

## Dove siamo
- Versione su main 4.2.464 (o più, gli import la alzano). Migrazioni fino alla 086 (Natale: Scarta i Regali apre il 3/12 alle 12, applicata).
- FSGC: nell'app e nei social niente nomi della federazione (PR #251): «Coppa FantaFutsal», «campionato del Titano», «referti ufficiali», titoli dei video senza il nome della competizione (`senzaCompetizione` in `src/video.js`).
- Mail con PDF di presentazione spedita all'Associazione Sammarinese Calciatori (3 destinatari); risposta a Nardoni preparata come bozza Gmail, la spedisce Alex.
- Personaggi attivi: 14 (ultimi Montalti `cailungo_7` e Moretti `trefiori_11`, PR #253, file nel bucket). Nel carosello primo l'ultimo aggiunto, poi Lisi e Prandelli.
- Fonti dati: nessun fornitore ha i dati ufficiali FSGC su licenza; API-Football copre il campionato ma Alex l'ha scartato («non va bene, lasciamola stare»). Sofascore non dà dati a terzi, Flashscore vieta l'uso commerciale, futsal solo FSGC.
- Pronostici in pausa (`PRONOSTICI = false` in `src/config.js`). Buffer futsal: coda 10/10 fino al 7/12 (`docs/futsal/STATO.md`).

## Aperto / in corso
- Risposte di ASC e Nardoni: se arrivano, leggerle con Alex prima di cambiare altro.
- Personaggi del FUTSAL promessi «la prossima settimana» (dal 7/12): il modulo ha già le squadre «… Futsal»; mancano i personaggi nelle pagine del futsal (`avatar()` con gli id `f…`) e la verifica in console (oggi rimandata con una nota). Primo: Nicolas Rossini (`f88`, FT-VUN2, legato a mano).
- Natale, sfida 4 «Palleggi con Tito» (21-24/12, chiude il 24 alle 21, classifica dal vivo, partite illimitate; Alex 02/12): PR #255 (ramo `claude/natale-palleggi`), Tito in 5 pose nuove (Figma, `media/tito/palleggi/`); 087 applicata e funzione Edge `palleggi` pubblicata il 02/12 (prova nel database vero ok, in transazione annullata); unita (PR #255). La prima partita vera dall'app si può fare solo dal 21/12 (o con un'apertura di prova per Alex). Fino al 21/12 resta «Sfida a sorpresa».
- Promemoria 4/12 20:00Z (trig_01L2XP6uoV24cxBTga6njKji): duello dell'8/12, Abbruciati (Folgore n. 15) contro il miglior Fiorentino; un solo createPost.
- Controllo 7/12 19:20Z (trig_01KyUazyr54VS6KZJZAFFT84): le leghe testa a testa sono partite?
- Consenso di Mattia Zanni (San Giovanni, FT-MTPW) «Da verificare»: solo con lo screenshot del codice dal suo profilo.
- Profilo: «Togli il mio personaggio» (non fatto). Instagram: bio e vecchie didascalie col nome FSGC (Alex decide se con Claude in Chrome).
- Chiave API-Football ancora salvata nell'ambiente «Default» (Network secrets): Alex può toglierla.

## Prossimo passo consigliato
- 3/12 dopo le 12: controllare che il riquadro di Natale compaia e che i pacchi si aprano.
- 4/12 sera: il duello dell'8/12, con anteprima ad Alex.

## Decisioni recenti di Alex ancora valide
- Nomi: «campionato del Titano», «Coppa FantaFutsal», «referti ufficiali»; squadre col solo nome del paese, nessun marchio FSGC. Nessuna provocazione verso la FSGC.
- Personaggi solo con consenso scritto verificato; colori «un po' più vivi come gli altri»; primo l'ultimo aggiunto, poi Lisi e Prandelli.
- Social: duelli giocatore contro giocatore sì, dati curiosi no; foto SEMPRE del giocatore nominato, in alta qualità.
- Merge solo dopo «ok merge»; database solo dopo «ok database»; caricamenti nel bucket dopo «ok carica».

## Attenzione
- Le prove di GitHub su una PR a volte partono con 15-60 minuti di ritardo; da qui `workflow_dispatch` dà 403. Aspettare con un ciclo in background.
- Main si muove spesso (altre chat): prima del merge unire main e rialzare la versione se coincide.
- Catalogo foto futsal: 3 foto attribuite al giocatore sbagliato e il n. 15 verde di Folgore–Pennarossa incerto.
