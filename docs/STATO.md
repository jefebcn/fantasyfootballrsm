# Stato – Fantatitano

Aggiornato: 2026-12-02 · temi: coda Instagram futsal (duelli, foto giuste in alta qualità), personaggi in ordine, Natale rimandato al 3/12, pronostici in pausa

## Dove siamo
- Versione su main 4.2.464. Migrazioni fino alla 086 (Natale: Scarta i Regali apre il 3/12 alle 12, applicata).
- Natale (PR #250): il riquadro delle sfide e i pacchi si aprono da soli il 3/12 alle 12 (`DAL` in `src/natale.js`, `natale_sfide.apre_at`). 6 pacchi aperti il 2/12 da 2 utenti sono rimasti.
- Pronostici in pausa (PR #252): `PRONOSTICI = false` in `src/config.js` (niente tessera in Home, niente voce nel menu, pagina «arrivano a breve»). I dati restano nel database.
- Personaggi (PR #244): nel carosello primo l'ultimo aggiunto, poi Lisi e Prandelli (`PERSONAGGI_IN_TESTA`); misure uniformi. Altre chat hanno aggiunto Montalti e Moretti.
- Buffer futsal: coda piena 10/10 fino al 7/12, ogni foto controllata (giocatore giusto, originale Flickr 3k). Dettagli e foto usate in `docs/futsal/STATO.md`.

## Aperto / in corso
- Natale, sfida 4 «Palleggi con Tito» (21-24/12, chiude il 24 alle 21, classifica dal vivo, partite illimitate; Alex 02/12): unita (PR #255), 087 e 088 applicate, funzione Edge `palleggi` pubblicata. Apertura di prova per chi amministra prima del 21/12 (PR #257, partite `prova` che non contano). Fino al 21/12 per gli altri resta «Sfida a sorpresa». Musica «Keepy-Uppy Christmas» (fatta da Alex con Suno) in `media/audio/`, parte col tasto Gioca. Dopo la prima prova di Alex («molto basic e molto easy», 02/12 sera): tocco solo col pallone che scende e sotto la linea, regali +5, vento dal livello 4, classifica in PUNTI (colonna `palleggi` = punti). PR #258: dopo il merge ripubblicare la funzione `palleggi` col motore nuovo. Da fare: una partita vera di Alex dal telefono.
- Promemoria del 4/12 alle 20:00Z (trig_01L2XP6uoV24cxBTga6njKji): duello per l'8/12, Abbruciati (Folgore n. 15, foto 55631443026) contro il miglior Fiorentino dopo il referto; un solo createPost per l'8/12 alle 13:00Z se c'è posto.
- Controllo del 7/12 alle 19:20Z (trig_01KyUazyr54VS6KZJZAFFT84): le leghe testa a testa sono partite?
- Consenso di Mattia Zanni (San Giovanni, maglia 99, codice FT-MTPW): «Da verificare», nessun DM arrivato; Alex gli scrive. Verificare solo con lo screenshot del codice dal suo profilo.
- Profilo: «Togli il mio personaggio» (non fatto).
- Pronostici: riaccendere quando Alex lo dice (`PRONOSTICI = true`).

## Prossimo passo consigliato
- 3/12 dopo le 12: controllare che il riquadro di Natale compaia e che i pacchi si aprano.
- 4/12 sera: il duello dell'8/12 (promemoria sopra), con anteprima ad Alex.

## Decisioni recenti di Alex ancora valide
- Social: duelli «giocatore contro giocatore» sì, post su dati curiosi («0 cartellini») no. Foto SEMPRE del giocatore nominato, in alta qualità, meglio con la faccia.
- Giornate importanti (es. 3/12): un post e una storia (storia 30 minuti prima del post).
- Personaggi: primo sempre l'ultimo aggiunto, poi Lisi e Prandelli; misure uguali.
- Merge solo dopo «ok merge»; database solo dopo «ok database».

## Attenzione
- Le prove di GitHub su una PR a volte partono con 15-45 minuti di ritardo o non partono: da qui `workflow_dispatch` dà 403. Un push vero (unire main + `bump-sw.py`) le fa partire.
- Main si muove spesso (altre chat): prima del merge unire main e rialzare la versione se coincide.
- Catalogo foto futsal: 3 foto attribuite al giocatore sbagliato e il n. 15 verde di Folgore–Pennarossa incerto (vedi `docs/futsal/STATO.md`).
