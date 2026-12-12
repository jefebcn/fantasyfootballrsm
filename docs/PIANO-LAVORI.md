# Piano dei lavori (aggiornato l'11/12/2026)

Deciso con Alex il 26/11. Un lavoro alla volta, nell'ordine. Valgono le regole
di `CLAUDE.md`. Quello che è fatto esce da qui ed è in git.

## Adesso: i prossimi 30 giorni (Alex, 11/12)

La regola che le tiene insieme: non solo contenuti per chi è già dentro, ma un
sistema che fa entrare persone nuove, fa invitare gli amici e dà un motivo per
tornare ogni settimana.

| # | Lavoro | Stato |
|---|---|---|
| 1 | **Avvisi personalizzati**: «hai un giocatore squalificato in formazione» (solo squalifica confermata), infortunati solo se l'indisponibilità è confermata, «non hai scelto il capitano»; ognuno apre la formazione o il giocatore, uno per giornata, con tempo per correggere (migrazione 103, `supabase/functions/promemoria/rosa.js`, `scripts/avvisi-rosa.mjs`) | scritti l'11/12; si accendono con migrazione 103 + deploy della funzione |
| 2 | **Tasto unico «Sfida un amico»**: un link da mandare su WhatsApp che porta dritto a giocare contro di te; invito in lega in un passaggio | da fare |
| 3 | **Pagina pubblica, /app e logo**: `/app?to=<schermata>` collegamento intelligente (app se c'è, App Store, Google Play, scelta sul computer; `src/collegamento.js`, `app.html`), pagina 404 Fantatitano, logo uguale ovunque (fine anticipata della corona bicolore del lancio futsal) | /app, 404 e logo fatti (11/12); pagina pubblica da fare |
| 4 | **Tre rubriche fisse** sui social: disponibilità, dubbi/capitano, com'è andata dopo la giornata | da fare |
| 5 | **Ogni post una scelta**: ogni rubrica si chiude con sondaggio, quiz o scelta nelle storie; mai «scrivetelo nei commenti» (`CLAUDE.md`) | da fare, con il 4 |

Restano aperti da prima: Android in produzione (fatto il 09/12, `PLAY.md`);
premi «offerti da» nell'app (aspetta il legale); copia dell'archivio dei
tabellini fuori da GitHub; premi ai vincitori a fine stagione (023).

## Dopo

- Eventi automatici nella bacheca della lega (la bacheca c'è, 064): acquisti, scambi, migliore della giornata, chi non ha consegnato, risultati.
- Rosa lampo nella lega pubblica: Tito propone una rosa nei crediti dal negozio (`src/views/negozio.js`), si cambia prima di confermare.
- Classifica delle leghe tra amici (media del mese, `docs/CRESCITA.md` §2).
- Kit per vendere leghe di club e di locali (021 c'è già): materiale, non codice.
- Asta online in diretta per le leghe private: il lavoro più grosso, solo se i gruppi lo chiedono.

## Cosa non fare

- Nessun confronto con altri giochi, né nell'app né sui social; il gioco si presenta da solo.
- Nessuna iscrizione a pagamento abbinata a premi, nessun sorteggio.
