# Piano dei lavori (dal 26/11/2026)

Deciso con Alex il 26/11. Un lavoro alla volta, nell'ordine. Valgono le regole
di `CLAUDE.md`. Quello che è fatto esce da qui ed è in git.

## Adesso

| # | Lavoro | Stato |
|---|---|---|
| 1 | Lancio del futsal il 1/12 (`docs/futsal/STATO.md`) | col via di Alex |
| 2 | Android in produzione (`PLAY.md`) | lavoro di Alex, in arrivo |
| 3 | Voto spiegato nella scheda giocatore: ultima giornata aperta, voce per voce | fatto (26/11) |
| 4 | Schermata «Perché Fantatitano» nell'onboarding: gratis, con gli amici, Coppa | fatto (26/11) |
| 5 | Pronostici della giornata (`src/views/pronostici.js`, migrazione 071): 1 X 2 e risultato esatto facoltativo, chiusi col blocco della giornata, classifica generale e per lega, anche senza rosa; una rimandata conta quando arriva il recupero; nessun premio finché il legale non dice | fatto (26/11), 071 applicata |
| 6 | Premi «offerti da» nell'app e nel riquadro del traguardo (`docs/CRESCITA.md`) | aspetta il legale |
| 7 | Dati: copia dell'archivio dei tabellini fuori da GitHub e referto a mano dalla console, se un giorno la pagina FSGC non si legge più | da fare |

| 8 | Dall'analisi del 29/11: squadra della settimana e MVP di ogni partita (`src/views/settimana.js`, personaggio dorato fino alla giornata dopo), chat WhatsApp della lega (074), serie col fuocherello e classifica live nei pronostici (075), listone a colonne, premi in app in classifica (`src/premi.js`) | fatto (29/11), 074 e 075 da applicare |
| 9 | Premi in app ai vincitori a fine stagione: tabella dei campioni scritta dal Giudice e trigger `premi_reclutatore` (023) che sblocca TITO d'oro e cornice anche a loro | prima della fine del campionato |

## Dopo

- Eventi automatici nella bacheca della lega (la bacheca c'è, 064): acquisti, scambi, migliore della giornata, chi non ha consegnato, risultati.
- Rosa lampo nella lega pubblica: Tito propone una rosa nei crediti dal negozio (`src/views/negozio.js`), si cambia prima di confermare.
- Classifica delle leghe tra amici (media del mese, `docs/CRESCITA.md` §2).
- Kit per vendere leghe di club e di locali (021 c'è già): materiale, non codice.
- Asta online in diretta per le leghe private: il lavoro più grosso, solo se i gruppi lo chiedono.

## Cosa non fare

- Nessun confronto con altri giochi, né nell'app né sui social; il gioco si presenta da solo.
- Nessuna iscrizione a pagamento abbinata a premi, nessun sorteggio.
