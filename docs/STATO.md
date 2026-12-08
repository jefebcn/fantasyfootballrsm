# Stato – Fantatitano

Aggiornato: 2026-12-08 · temi: personaggi Pizzolante, Pasolini e Canarezza, storia «Il tuo personaggio» in tribuna, Top e flop della 12ª (altra chat); futsal: coda Buffer, referti della 13ª, voti «FM» sul campo, riquadro di Natale in spagnolo. Malta e futsal hanno il loro STATO (`docs/malta/STATO.md`, `docs/futsal/STATO.md`).

## Dove siamo
- Personaggi attivi: 46 (`PERSONAGGI_ATTIVI`). L'8/12 (PR #315, unita): Manuel Pizzolante `sangiovanni_2` (FT-N6LS, 74) e Luca Pasolini `academy_19` (FT-5585, 4, quello sulla ruspa); Canarezza `academy_14` ha il disegno nuovo (sdraio e ombrellone), sostituito nel bucket con lo stesso nome.
- Storia «Il tuo personaggio» rifatta (tribuna di notte): 5 più nuovi sul prato coi nomi, 41 in tribuna a zig-zag; frase «46 giocatori del campionato sono già in tribuna.» + fascia lime «MANCA SOLO IL TUO.»; spazio vuoto sotto la fascia per l'adesivo link (https://fantatitano.site/#/personaggio). La pubblica Alex a mano.
- Anteprima per il giocatore (formato «Lisi»): sfondo bianco, disegno grande, marchio, riga «NOME · SQUADRA · NUMERO». Quella di Pasolini mandata ad Alex da girargli.
- Kit social: Top e flop coi personaggi in un riquadro fisso 74x60 (`render.metti_personaggio(box=)`): il post del 8/12 ha la slide 2 rifatta (Buffer 6b17426486f1594f80a7eb48). Script della storia e dello scontorno ora nel kit (`kit/personaggi/`).
- Indisponibili: la tabella `indisponibili` (091) esiste nel database.
- Futsal 8/12: referti delle 6 partite della 13ª entrati da soli alle 11:47 (~14 h dopo); manca Folgore–Fiorentino (8/12 22:00), poi riapre il mercato. Voti sul campo più grandi con «FM» e «1 partita» evidenziato in giallo in home (PR #318). Riquadro di Natale tradotto in spagnolo (PR #312). Dettagli in `docs/futsal/STATO.md`.

## Aperto / in corso
- Consenso verificato ma senza disegno (12): academy_13 (Pietro Renzi, FT-CD5U), cailungo_15, domagnano_27, juvenes_12, murata_15, murata_17, sangiovanni_13, sangiovanni_15, sangiovanni_5, trefiori_2, trefiori_20, trepenne_2. Il disegno arriva da Alex.
- Futsal: Rossini (`f88`, FT-VUN2) e Michelotti (`f1211`, FT-VVAC) in `attesa`, «tra i primi quando apriamo il futsal»; i personaggi nelle pagine del futsal non ci sono ancora.
- Listone: «Thomas Caverzani» (`sangiovanni_9`) e «Caverzan Thomas» (`sangiovanni_26`) forse la stessa persona: controllare il referto, decide Alex.
- Prova `conferma-a-mano` (gruppo browser 3) andata in timeout su GitHub l'8/12 sulla PR #315 (in locale passa, su main verde): se torna rossa, renderla più robusta (aspettare `[data-atab="persone"]` dopo il cambio di hash).
- Profilo: «Togli il mio personaggio» non fatto. Pronostici spenti (`PRONOSTICI = false`) finché Alex non dice.
- Chiave API-Football ancora nell'ambiente «Default» (Network secrets): Alex può toglierla.

## Prossimo passo consigliato
- Nuovo disegno per un verificato dell'elenco sopra: ricetta «Personaggio LIVE» in `docs/RICETTE.md`, poi riga in `PERSONAGGI_ATTIVI` e `PERSONAGGI_ESEMPI`, storia rigenerata con `kit/personaggi/storia_tribuna.py`.
- Lun 14/12: recap della 13ª (il kit usa già il riquadro fisso nel Top e flop).
- Futsal: col referto di Folgore–Fiorentino, il post del 14/12 sulla 13ª (posto libero in coda Buffer, lasciato apposta).

## Decisioni recenti di Alex ancora valide
- Nomi: «campionato del Titano», «futsal di San Marino», «Coppa FantaFutsal», «referti ufficiali»; niente nomi FSGC, nessuna provocazione.
- Personaggi solo con consenso scritto verificato (p1); colori «un po' più vivi» (Color 1.15-1.3, Contrast 1.05); primo l'ultimo aggiunto.
- Storie coi personaggi: zig-zag (ognuno nel buco fra i due davanti, mai dietro le spalle), vicini che non si toccano, proporzioni uguali (altezza del disegno vero; a occhio per chi è seduto o su un mezzo), frasi affermative e incisive, posto libero per l'adesivo link.
- Merge solo dopo «ok merge»; database dopo «ok database»; bucket dopo «ok carica».

## Attenzione
- Un'immagine mandata per un giocatore che ha già il personaggio può essere un disegno NUOVO: confrontala col file del bucket prima di dire che è uguale.
- Cache dei personaggi del kit (`kit/assets/personaggi_attivi`) non si aggiorna da sola: confrontala col bucket prima di rendere.
- Frasi nuove visibili in app (anche a tempo, come le righe del riquadro di Natale): passano da `t()` con la traduzione in `src/lingue/`, se no la prova `spagnolo` diventa rossa il giorno che compaiono e blocca il deploy.
- `rerun` dei job da qui dà 403; le prove di GitHub a volte partono in ritardo.
- fantatitano.site dal container dà 403 ai file `src/`: per i dati del kit usare `git show origin/main:src/<file>`.
