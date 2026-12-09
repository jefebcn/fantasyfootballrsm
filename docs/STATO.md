# Stato – Fantatitano

Aggiornato: 2026-12-09 · questa chat: Malta (database vero, foto profilo Instagram, Fenek ovunque, partenza dei social su Metricool). Dall'8/12 sera, altra chat: Supabase oltre il piano gratuito (egress e log), personaggi Pizzolante, Pasolini, Canarezza, Pancotti e Scarcella, storia «Il tuo personaggio» in tribuna, Top e flop della 12ª (altra chat); futsal: coda Buffer, referti della 13ª, voti «FM» sul campo, riquadro di Natale in spagnolo. Malta e futsal hanno il loro STATO (`docs/malta/STATO.md`, `docs/futsal/STATO.md`).

## Dove siamo
- Malta 9/12: sito sul database vero (PR #326), Fenek al posto di TITO anche in Coppa e Palleggi (#329); @fantatitano.malta parte il 9/12 alle 19:00 con 8 post (a mezzogiorno) e 5 storie fino al 16/12, programmati su Metricool gratuito (marchio 6661683); immagini e calendario in `social/malta/` (PR #330). Dettagli in `docs/malta/STATO.md`.
- Supabase (ciclo 14/11-14/12: egress 110%, log 113%): PR #322 e #324 unite, 096/097/098 applicate. Partite in cache sul telefono finché `versione_partite` non cambia (prima ~75% dell'egress); orologio-gol solo 8-22; pulizia registri cron ogni notte; prove in CI senza Supabase vero (/etc/hosts); stemmi nel bucket `stemmi` (41 su 41, nel database solo il percorso: da 863 KB a 3 KB).
- Personaggi attivi: 48 (`PERSONAGGI_ATTIVI`): l'8/12 anche Pancotti `folgore_12` (FT-U4VS, 19) e Scarcella `trepenne_4` (FT-LZHQ, 19), PR #319. Danilo Busignani (FT-YJM2) è del futsal: `player_id='f220'`, in attesa come Michelotti. L'8/12 (PR #315, unita): Manuel Pizzolante `sangiovanni_2` (FT-N6LS, 74) e Luca Pasolini `academy_19` (FT-5585, 4, quello sulla ruspa); Canarezza `academy_14` ha il disegno nuovo (sdraio e ombrellone), sostituito nel bucket con lo stesso nome.
- Storia «Il tuo personaggio» rifatta con 48 (tribuna di notte): 6 più nuovi sul prato coi nomi, 42 in tribuna a zig-zag (script `render_v4` solo nello scratchpad: `kit/personaggi/storia_tribuna.py` è ancora quello da 46); frase «48 giocatori del campionato sono già in tribuna.» + fascia lime «MANCA SOLO IL TUO.»; spazio vuoto sotto la fascia per l'adesivo link (https://fantatitano.site/#/personaggio). La pubblica Alex a mano.
- Anteprima per il giocatore (formato «Lisi»): sfondo bianco, disegno grande, marchio, riga «NOME · SQUADRA · NUMERO». Quella di Pasolini mandata ad Alex da girargli.
- Kit social: Top e flop coi personaggi in un riquadro fisso 74x60 (`render.metti_personaggio(box=)`): il post del 8/12 ha la slide 2 rifatta (Buffer 6b17426486f1594f80a7eb48). Script della storia e dello scontorno ora nel kit (`kit/personaggi/`).
- Indisponibili: la tabella `indisponibili` (091) esiste nel database.
- Futsal 8/12: referti delle 6 partite della 13ª entrati da soli alle 11:47 (~14 h dopo); manca Folgore–Fiorentino (8/12 22:00), poi riapre il mercato. Voti sul campo più grandi con «FM» e «1 partita» evidenziato in giallo in home (PR #318). Riquadro di Natale tradotto in spagnolo (PR #312). Dettagli in `docs/futsal/STATO.md`.

## Aperto / in corso
- Supabase: i disegni nel bucket `personaggi` hanno una cache non valida («3600», «no-cache»: la vecchia ricetta mandava `cache-control: 3600`). Ricaricarli con `max-age=3600` tocca i disegni dei giocatori: SOLO dopo l'ok di Alex. Controllare l'egress dopo il 14/12 (nuovo ciclo).
- Consenso verificato ma senza disegno (12): academy_13 (Pietro Renzi, FT-CD5U), cailungo_15, domagnano_27, juvenes_12, murata_15, murata_17, sangiovanni_13, sangiovanni_15, sangiovanni_5, trefiori_2, trefiori_20, trepenne_2. Il disegno arriva da Alex.
- Futsal: Rossini (`f88`, FT-VUN2) e Michelotti (`f1211`, FT-VVAC) in `attesa`, «tra i primi quando apriamo il futsal»; i personaggi nelle pagine del futsal non ci sono ancora.
- Listone: «Thomas Caverzani» (`sangiovanni_9`) e «Caverzan Thomas» (`sangiovanni_26`) forse la stessa persona: controllare il referto, decide Alex.
- Prova `conferma-a-mano` (gruppo browser 3) andata in timeout su GitHub l'8/12 sulla PR #315 (in locale passa, su main verde): se torna rossa, renderla più robusta (aspettare `[data-atab="persone"]` dopo il cambio di hash). `voti-stato` già sistemata (#319).
- Profilo: «Togli il mio personaggio» non fatto. Pronostici spenti (`PRONOSTICI = false`) finché Alex non dice.
- Chiave API-Football ancora nell'ambiente «Default» (Network secrets): Alex può toglierla.

## Prossimo passo consigliato
- Malta lun 14/12 alle 9:37: promemoria automatico per i post con la classifica finale e i capocannonieri dell'Opening Round (`social/malta/SETTIMANA-LANCIO.md`).
- Nuovo disegno per un verificato dell'elenco sopra: ricetta «Personaggio LIVE» in `docs/RICETTE.md`, poi riga in `PERSONAGGI_ATTIVI` e `PERSONAGGI_ESEMPI`, storia rigenerata con `kit/personaggi/storia_tribuna.py`.
- Lun 14/12: recap della 13ª (il kit usa già il riquadro fisso nel Top e flop).
- Futsal: col referto di Folgore–Fiorentino, il post del 14/12 sulla 13ª (posto libero in coda Buffer, lasciato apposta).

## Decisioni recenti di Alex ancora valide
- Nomi: «campionato del Titano», «futsal di San Marino», «Coppa FantaFutsal», «referti ufficiali»; niente nomi FSGC, nessuna provocazione.
- Personaggi solo con consenso scritto verificato (p1); colori «un po' più vivi» (Color 1.15-1.3, Contrast 1.05); primo l'ultimo aggiunto.
- Storie coi personaggi: zig-zag (ognuno nel buco fra i due davanti, mai dietro le spalle), vicini che non si toccano, proporzioni uguali (altezza del disegno vero; a occhio per chi è seduto o su un mezzo), frasi affermative e incisive, posto libero per l'adesivo link.
- Merge solo dopo «ok merge»; database dopo «ok database»; bucket dopo «ok carica».
- Malta social: niente foto di giocatori né stemmi finché club o lega non dicono sì (il via libera vale solo per il profilo); sfondi maltesi fatti con Gemini con etichetta IA; post a mezzogiorno, storie la sera; Metricool gratuito (Buffer ha già 3 canali).

## Attenzione
- Un'immagine mandata per un giocatore che ha già il personaggio può essere un disegno NUOVO: confrontala col file del bucket prima di dire che è uguale.
- Cache dei personaggi del kit (`kit/assets/personaggi_attivi`) non si aggiorna da sola: confrontala col bucket prima di rendere.
- Frasi nuove visibili in app (anche a tempo, come le righe del riquadro di Natale): passano da `t()` con la traduzione in `src/lingue/`, se no la prova `spagnolo` diventa rossa il giorno che compaiono e blocca il deploy.
- `rerun` e `cancel` dei job da qui danno 403; le prove di GitHub a volte partono in ritardo. Chromium appeso su apt: ora tetto di 4 min per tentativo, job a 35 min (#322).
- Migrazioni che usano pg_cron o storage: guardia `do $$` (in CI non ci sono); `create or replace function` toglie `search_path` se non lo riscrivi (065). Filtri PostgREST con valori lunghi (stemma intero) danno 400.
- fantatitano.site dal container dà 403 ai file `src/`: per i dati del kit usare `git show origin/main:src/<file>`.
