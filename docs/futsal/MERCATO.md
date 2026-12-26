# Mercato e spostamenti futsal (Alex, 26/12)

Alex: «Bisogna controllare fino alla ripresa della giornata mercato e spostamenti dei giocatori».
Controllo ogni mattina alle 10:50 fino a lunedì 11/01/2027 (15ª giornata). Il calcio a 11 lo segue un'altra attività.

## Date
- **Tesseramento FSGC: dall'8 al 31 gennaio** (art. 31, CU 78 del 29/05/2026, `fsgc.sm/assets/documents/1394.pdf`). Prima dell'8/01 un arrivo può essere annunciato, non tesserato.
- **15ª giornata: 11-14 gennaio**, formazione e mercato dell'app fino a lunedì 11/01 alle 20:05. Chi si tessera dall'8/01 può quindi giocarla: i giorni caldi sono 8-11/01.
- Calcio a 5 italiano (LND): i dilettanti decaduti si ritesserano fino al 1° febbraio 2027 (CU FIGC 237/A), quindi le partenze possono arrivare anche dopo la ripresa.

## Fonti
Fonti e modo di leggerle: `docs/futsal/INDISPONIBILI.md`. In più `altarimini.it/tag/sport` e `altarimini.it/zona/repubblica-san-marino`. I canali Instagram dei club non si leggono in automatico: servono i post girati da Alex.

## Stati
Ufficiale, dato per fatto, voce. Mai inventare. Le notizie dei messaggi privati non si scrivono qui (il repository è pubblico).

## Registro
| Giocatore | Da → a | Stato | Fonte e data | Nell'app |
|---|---|---|---|---|
| Andrea Bernacchia (f1227) | San Giovanni → Fiorentino | comunicato da Alex, tesseramento da gennaio | Alex, 21/12 | già al Fiorentino (`CLUB_A_MANO`), numero solo quando gioca |

Primo giro, 26/12: nessun altro movimento nei comunicati fino al CU 34 del 17/12, sul sito FSGC, San Marino RTV, libertas.sm, altarimini e nelle ricerche web.

## Come si aggiorna l'app (solo con l'ok di Alex)
- **Cambia squadra dentro il campionato:** riga in `CLUB_A_MANO` (`scripts/importa-futsal.py`); voti e prezzo di prima restano della vecchia squadra (`clubAl` in `src/futsal.js`). La riga si toglie quando compare in distinta con la squadra nuova.
- **Arriva da fuori:** entra nel listone da solo alla prima distinta; prima, solo se Alex lo chiede, con `A_MANO`.
- **Lascia il campionato:** nel futsal non c'è ancora un segno «PARTITO» come nel calcio (`src/partiti.js`): da fare al primo caso vero.
