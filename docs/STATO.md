# Stato – Fantatitano

Aggiornato: 2026-12-09 sera · questa chat: Coppa nell'import, personaggio di Ferraro, app Android su Google Play nel sito e in /link, storie dell'annuncio, mail a Sofascore e Livesport. Malta (altra chat, 9/12): database vero, Fenek, social su Metricool → `docs/malta/STATO.md`. Futsal → `docs/futsal/STATO.md`.

## Dove siamo
- **Google Play attiva** (`app.fantatitano.site`, TWA). PR #332 unita: su Android nel browser banner «Scarica l'app» in Home, tasto nella presentazione e `/link` → Google Play col referrer (`src/play.js`; mai dentro la TWA, su iPhone o su Malta/Gibilterra). In `/link` su Android «Schiera la formazione» e «Apri l'app» vanno a Play come su iPhone all'App Store; sul computer tutte e due. Riquadro futsal di /link: «È arrivato», «futsal di San Marino».
- Storie dell'annuncio Play (1080x1920, calcio e futsal) date ad Alex, le pubblica lui con l'adesivo link `…details?id=app.fantatitano.site&referrer=utm_source%3Dinstagram%26utm_medium%3Dsocial`. File solo nello scratchpad.
- Sponsor: Pepitos principale, **Il Matterello partner** dal 10/12 (migrazione 101 applicata, PR #341 unita). Accordo di almeno 6 mesi scritto in Claude Docs, da firmare (data e importo liberi); promemoria rinnovo 10/05/2027.
- Personaggi attivi: 52. Il 10/12 Mattia Zanni `sangiovanni_13` (FT-MTPW, maglia 99) e Gabriele Varrella `cosmos_6` (FT-WLCB, maglia 5), colori 1.55/1.1, file nel bucket con `max-age=3600`.
- Coppa: l'import resta acceso anche per le partite di Coppa (`finestra-partite.mjs` unisce `COPPA_CALENDARIO`, PR #325). Turno fanta 2: recupero Domagnano-Tre Fiori del 9/12 conta per il turno 1; ritorno Tre Fiori-Domagnano il 15/12 alle 20:45.
- Mail di collaborazione inviate il 9/12 (inglese): Sofascore `partnerships@sofascore.com`, Diretta.it/Livesport `info@livesport.eu`. Proposta: le nostre formazioni ed eventi dai referti (da loro mancano), promozione reciproca, widget. Si aspetta risposta.
- Supabase: 096/097/098 applicate (cache partite, cron leggeri, stemmi nel bucket). Ciclo nuovo dal 14/12.
- Buffer @fantatitano: coda piena fino a sab 12/12; domenica 13 libera (post + storia «Oggi in campo»): la riempie il controllo di venerdì 11 alle 9:23 (trig_018i6UNbSQ1ikokJFoCnnTWS).
- Logo: lockup corona + FANTATITANO (chiaro/scuro, anche 4:3) generato e mandato ad Alex (solo scratchpad).

## Aperto / in corso
- Storie dei gol, marcatore sbagliato: PR #198 (marcatore fermo 3 min, controllo goal/assist, storia rifatta se la FSGC corregge, pagine FSGC negli artefatti) aperta dal 29/11, non unita; aspetta «ok merge». Ricontrollo del 13/12: su 70 storie dall'1/12 una sbagliata (11ª Cailungo-Cosmos 85', Colagiovanni invece di Zonzini). In più 13ª San Giovanni-Folgore 78': storia di Azael, gol di Augusto Garcia Rufer, ma lì sbagliava anche il referto finale FSGC (corretto in `data/eccezioni-referti.json`, #373): nessun controllo automatico lo vede.
- Bucket `personaggi`: i disegni vecchi hanno una cache non valida («3600», «no-cache»). Ricaricarli con `max-age=3600` SOLO dopo «ok carica».
- Consenso verificato senza disegno (10): academy_13, cailungo_15, juvenes_12, murata_15, murata_17, sangiovanni_15, sangiovanni_5, trefiori_2, trefiori_20, trepenne_2.
- Gol in diretta per la Coppa: `turno-gol.mjs`/`gol-in-diretta.py` coprono solo il campionato (proposto, non approvato).
- Kit reale (fuori dal repo): la nota «Tre Fiori-Domagnano è il 15/12» va corretta: il 9/12 c'era l'andata (recupero).
- Personaggi del futsal da mar 15/12 (Alex 15/12): verifica in console col listone del futsal, totale calcio + futsal, invito nella Home del futsal. In attesa: Rossini `f88`, Michelotti `f1211`, Busignani `f220`, G. Michelotti `f1208`, una richiesta «Domagnano Futsal» maglia 44 senza giocatore. Listone: Caverzani `sangiovanni_9` / Caverzan `sangiovanni_26` forse la stessa persona (decide Alex).
- Malta lun 14/12 alle 9:37: promemoria per i post dell'Opening Round.
- Personaggi di allenatori e staff (11/12, 102 online, #347 e #351 unite): primo LIVE Manuel Amati, allenatore del Domagnano (`staff_domagnano_amati`, verificato dalla console col suo testo p1 da giocatore: Alex non ha voluto aspettare il p2). Primo personaggio col testo p2: Emanuele Gregori (`sangiovanni_16`). File nel bucket solo dopo «ok carica».

## Prossimo passo consigliato
- Sponsor: primo resoconto mensile al Matterello a metà gennaio (viste e tocchi di fila, fila futsal e pagina).
- Ven 11/12 (automatico): domenica 13 in coda Buffer. Lun 14/12: recap della 13ª e storia della Coppa del 15/12.
- Se rispondono Sofascore o Livesport: preparare con Alex cosa dare (formato dati, attribuzione), niente impegni senza di lui.

## Decisioni recenti di Alex ancora valide
- Nomi: «campionato del Titano», «futsal di San Marino», «Coppa FantaFutsal», «referti ufficiali»; anche nelle mail esterne «campionato di San Marino».
- Annunci sui social: storie (non post), con spazio per l'adesivo link; telefoni grandi, non «telefonini minuscoli».
- Personaggi solo con consenso p1 o p2 verificato (p2 = anche allenatori e staff, 11/12); «Carica l'immagine» di Alex vale come «ok carica».
- Merge solo dopo «ok merge»; database dopo «ok database»; bucket dopo «ok carica»; mail: bozza prima, invio quando dice «inviala».

## Attenzione
- Cambi lo script di `link.html`? Cambia l'impronta sha256 nella CSP di `vercel.json` (la prova `csp` stampa quella nuova).
- Moduli nuovi in `src/` vanno nel guscio di `sw.js`, se no la prova del service worker è rossa.
- Un'immagine mandata per un giocatore può essere un disegno NUOVO (Ferraro: tatuaggi sulla gamba aggiunti nell'anteprima).
- `rerun`/`cancel` dei job GitHub da qui danno 403. Chiamate dirette alle API di Sofascore bloccate dal classificatore.
