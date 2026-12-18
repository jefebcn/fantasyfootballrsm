# Stato – Fantatitano

Aggiornato: 2026-12-18 sera · ultima chat: lega pubblica del ritorno (#453) e prove di grafiche «epiche» dei giocatori (Cremonini). Prima: tanti personaggi del futsal (#441, #447, #452, #454, #455). Malta → `docs/malta/STATO.md`. Futsal → `docs/futsal/STATO.md`.

## Dove siamo
- **Lega «Titano Open Season Second Half»** creata il 18/12 (id `7c438f2f-77d8-4b59-bc0e-585175571dfd`): pubblica, a punti, max 300, budget 500, nessun premio. Conta dalla 16ª (`dalla_giornata`) e ha il lucchetto fino al 24/12 alle 00:00 (`iscrizioni_dal`, migrazione 114). Alex è admin con «Chirinquito Ducks». Nella scheda c'è Tito in crociera; la «Open Season 1» ha Tito sugli sci.
- **Grafiche epiche dei giocatori**: il metodo che funziona è descritto in `docs/RICETTE.md` («Poster epico di un giocatore»). Prova fatta su Cremonini, design Canva `DAHeGg_4yu4` (livelli separati, modificabile da Alex). **Alex l'ha messa in pausa il 18/12**: «ci ripenseremo più avanti».
- Personaggi futsal: dopo il 16/12 sono entrati Michelotti, Rastelli, Pasquali (nuovo disegno), Marzi, Busignani, Balducci, Tani nuovo e Cavalli. In calcio è entrato Pasolini.

## Aperto / in corso
- **Marchio, regola da decidere (in pausa per scelta di Alex)**. CLAUDE.md dice corona e scritta «alti uguali e attaccati». Nelle storie dei gol (`social/gol/storia-gol.mjs`) la corona è staccata di ~17 px. Finché Alex non decide, non toccare nessuna delle due.
- Coppia di Natale (sfida 3): chiude sab 19/12 alle 13:50.
- Tre Torri in `/gioco/`, solo per il proprietario (`src/views/futsal.js`, database 107-108). Testi pubblici sul gioco «velati» finché non esce.
- Personaggio di Nicola Molinari (academy_26): manca il consenso e manca «ok carica».
- Link di Time Off (`instagram.com/_timeoff`) non confermato.
- Prova `futsal-server` rossa anche su main (distinte 19 contro 20). È un problema di dati e non blocca il deploy.
- Ancora aperti da prima: PR #198 (marcatore delle storie dei gol), «Domagnano Futsal» 44, Matteo Guidi `f90001` aggiunto a mano.

## Prossimo passo consigliato
- 24/12: controllare che il lucchetto della «Second Half» sparisca e che ci si possa iscrivere.
- Dopo i referti della 14ª: classifica della Coppia e storia per la coppia vincitrice (2 magliette).
- Sfida 4 Palleggi con Tito: apre il 20/12 alle 23 UTC.
- Sponsor: primo resoconto al Matterello e a Time Off a metà gennaio.

## Decisioni recenti di Alex ancora valide
- Nomi: «campionato del Titano», «futsal di San Marino», «Coppa FantaFutsal», «referti ufficiali».
- Personaggi: prima l'anteprima, il caricamento solo dopo «ok carica». Se Alex dice «verificato», basta anche se la riga è in «attesa».
- Merge solo dopo «ok merge», database dopo «ok database», bucket dopo «ok carica».
- Grafiche dei giocatori: volti e stemmi solo dalle foto vere, mai rifatti dall'AI. Non gli piace il mio montaggio fatto a mano (ritagli tagliati, proporzioni sbagliate).
- Premi di Natale tutti insieme alla fine. I dati del vincitore non vanno mai nei post.

## Attenzione
- Il ramo `claude/fantacalcio-sammarinese-design-xlxzd3` ha vecchi commit mai uniti: non spingerci sopra, usa un ramo nuovo.
- Il bucket si sostituisce con `x-upsert: true` più policy temporanee. Dopo, le policy `tmp_%` devono tornare a 0.
- `scripts/vercel-controlla.sh`: una prova rossa nel build CANCELLA il deploy. Dopo un merge controlla che il deploy sia READY.
- Dai server cloud fantatitano.site dà 403: usa il connettore Vercel.
