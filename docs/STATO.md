# Stato – Fantatitano

Aggiornato: 2026-12-16 sera · ultima chat: personaggi del futsal (tanti caricati) e personaggi più grandi nel futsal. Prima: sponsor Time Off e cornice a turno (#397), Coppia di Natale. Malta → `docs/malta/STATO.md`. Futsal → `docs/futsal/STATO.md`.

## Dove siamo
- **Personaggi futsal LIVE del 16/12** (bucket + riga in `PERSONAGGI_ATTIVI`, PR #413, #420, #421, #423, #425 unite): Bizzocchi f343, Forcellini f474, Rossini f88, Celli f272, Toccaceli Andrea f258, Chiaruzzi f159, Matteo Guidi f90001, Giardi f1210, Mattia Guidi f991.
- **Matteo Guidi** (La Fiorita, n. 14, mai in distinta) è aggiunto a mano con l'id `f90001` (`A_MANO` in `scripts/importa-futsal.py`, PR #419). Quando un referto lo porta con l'id FSGC vero, lo script usa quello: va spostato anche il personaggio (file + riga). Ruolo «Universale» da confermare. Database già applicato (giocatore e quotazioni 3,0).
- **La Porta veste il personaggio del suo portiere** (#415): se ce l'hanno in due, quello con più presenze. Oggi Domagnano (Agostini), La Fiorita (Bizzocchi), Virtus (Forcellini) e Juvenes (Chiaruzzi). La scheda della Porta lo dice (#424). Non si sceglie a mano.
- **Personaggi più grandi** (#424, 4.2.674): in statistiche e liste il disegno è 44×56 e la riga si alza (Alex: mai oltre la sua riga). In panchina cresce ×1,55 verso l'alto, in campo ×1,35.
- Consensi: Giardi (FT-8ASJ) e Mattia Guidi (FT-VWHU) risultano «attesa» in `adesioni_giocatori`, ma Alex li ha verificati a voce. Matteo Guidi non ha nessuna riga: il consenso l'ha dato ad Alex in DM.

## Aperto / in corso
- Coppia di Natale (sfida 3): chiude sab 19/12 alle 13:50. I 6 «senza coppia»: promemoria proposto, Alex non ha deciso.
- Tre Torri in `/gioco/`, solo per il proprietario (vedi `src/views/futsal.js`, database 107-108).
- Personaggio di Nicola Molinari (academy_26, #10): manca il consenso e «ok carica».
- Link di Time Off (`instagram.com/_timeoff`) non confermato.
- Prova browser `futsal-server` rossa anche su main (distinte 19 contro 20): dati del futsal, non blocca il deploy.
- Ancora aperti dalle chat precedenti: PR #198 (marcatore delle storie dei gol); personaggi futsal in attesa (Busignani f220, G. Michelotti f1208); «Domagnano Futsal» 44.

## Prossimo passo consigliato
- Dopo i referti della 14ª: classifica della Coppia e storia per la coppia vincitrice (2 magliette).
- Sfida 4 Palleggi con Tito: apre il 20/12 alle 23 UTC.
- Sponsor: primo resoconto al Matterello e a Time Off a metà gennaio.

## Decisioni recenti di Alex ancora valide
- Nomi: «campionato del Titano», «futsal di San Marino», «Coppa FantaFutsal», «referti ufficiali».
- Personaggi: anteprima prima, caricamento solo dopo «ok carica»; «verificato» detto da Alex basta anche se la riga è in «attesa».
- Merge solo dopo «ok merge»; database dopo «ok database»; bucket dopo «ok carica»; mail: prima la bozza, l'invio quando dice «inviala».
- Premi di Natale tutti insieme alla fine; i dati del vincitore mai nei post.

## Attenzione
- Futsal, nomi uguali: Matteo Guidi f90001 (La Fiorita), Mattia Guidi f991 (Faetano), Matteo Giardi f1238 (Tre Fiori, 14) e Jacopo Giardi f1210 (Fiorentino). Tre Toccaceli: Samuel f80, Andrea f258, Simone f186. Controlla squadra e colori della maglia del disegno.
- Il bucket si sostituisce con `x-upsert: true` più policy temporanee insert + update + select sul nome esatto. Dopo, il conteggio delle policy `tmp_%` deve tornare a 0.
- `scripts/vercel-controlla.sh`: una prova rossa nel build di Vercel CANCELLA il deploy. Dopo un merge controlla che il deploy sia READY.
- Dai server cloud fantatitano.site dà 403 (Security Checkpoint): usa il connettore Vercel.
