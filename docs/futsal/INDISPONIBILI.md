# Controllo indisponibili futsal (Alex 12/12)

Prima di ogni chiusura delle formazioni si controllano infortunati, dubbi, squalificati, diffidati e rientri. Poi si incrociano con la coda Buffer di @fantatitano.futsal, così nessun contenuto consiglia o mette in copertina un giocatore fuori.

Stato: le tre attività sono accese dal 12/12 (ok di Alex). Si spengono con update_trigger enabled=false.

## Quando
Attività pianificate fisse, con orari di Roma. La chiusura di solito è il lunedì alle 20:05, e l'ora vera si calcola ogni volta con `chiusura(n)` di `src/futsal.js`.

| Controllo | Orario | Trigger |
|---|---|---|
| a 48 ore | sabato 20:05 | trig_01Ub4KpQ1QFtC4RQRfwPRdVi |
| a 24 ore | domenica 20:05 | trig_016DAEqvFcyCsfaxCqe5xB5X |
| finale a 6 ore | lunedì 14:05 | trig_01Teddg93byd87owW1StXesv |

- Se la chiusura vera non cade tra 2 e 60 ore dopo il controllo (chiusura spostata, sosta), il controllo non fa niente e non scrive.
- Controllo straordinario: Alex scrive «controllo indisponibili» in chat. In più, il giro giornaliero della coda (9:47) segnala un nome se legge una notizia su un giocatore in coda.

## Fonti, in ordine di affidabilità
1. **Comunicati ufficiali** (`https://www.fsgc.sm/it/comunicati-ufficiali`, PDF in `/assets/documents/<n>.pdf`).
   - Contengono le decisioni del Giudice Sportivo: ammoniti, «ammoniti con diffida», squalificati con il numero di giornate.
   - La tabella si carica con JavaScript: l'elenco si legge con Playwright, il PDF con `pdftotext -layout`.
   - Esce di solito 1-2 giorni dopo la giornata.
2. **Messaggi diretti** a @fantatitano.futsal da giocatori o staff della squadra (Alex li gira in chat): valgono come notizia, ma si cita la fonte e non si pubblicano dettagli privati senza l'ok di Alex.
3. **Referti** (`src/futsal-dati.js`, REFERTI): espulsioni (`red`) e doppie ammonizioni della giornata prima, quando il comunicato non è ancora uscito.
4. **Schede giocatore** (`fsgc.sm/it/giocatore/<cognome-nome>/<id>`).
5. **Media locali**, con ricerca web: Insider.sm, libertas.sm, San Marino RTV. GiornaleSM risponde 403 dal cloud.
6. **Canali dei club** (Instagram, Facebook): non si leggono in automatico, solo se Alex gira un post.
7. **Database del gioco**: `futsal_formazioni` dice quanti hanno schierato un giocatore. L'app non ha un campo «indisponibile».

## Regole
- **Stati:** confermato fuori, in dubbio, rientro possibile, nessuna notizia affidabile. Niente probabilità e niente infortuni inventati: senza una fonte certa si scrive «in dubbio» e si spiega perché.
- **Squalifiche:**
  - si contano le giornate giocate dalla squadra dopo la decisione (il turno di riposo non conta);
  - un diffidato resta tale finché un'altra ammonizione non lo fa squalificare «per somma di ammonizioni»;
  - senza il comunicato della giornata la lista non è certificabile al 100%, e il report lo dice.
- **Assist:** nel futsal non contano e non si citano come dato.
- **Ogni segnalazione indica:** giocatore, squadra, stato, fonte, data della notizia, scadenza.
- **Coda Buffer:**
  - una lettura per controllo (posts scheduled sul canale 6afc2100ece6dfde5ff5006f), fino alla chiusura dopo;
  - si controllano caption, copertine e slide (dall'elenco «Già uscito» in STATO.md e dalle immagini) e le storie;
  - si segnalano: giocatore fuori consigliato o protagonista, dubbio importante senza avviso, doppioni, orari incoerenti, contenuti superati.
- **Su Buffer non si modifica, elimina o riprogramma nulla senza l'ok esplicito di Alex.** Si prepara una proposta: correzione, sostituzione o storia di avviso con preview.
- **Storia di avviso:**
  - stile futsal attuale (Teko/Lato, #F2F0E9, arancio #FF4B2B), mai la cornice v2 del calcio;
  - spazio libero 1390-1600 px per lo sticker sondaggio o quiz, niente inviti a commentare;
  - foto mai usata, con il giocatore protagonista e verificato da numero o cognome, credito «© FSGC / Fotografo», niente menzione o hashtag FSGC;
  - se manca una foto certa, lo si dice ad Alex.
- **Report:**
  - formato: scadenza, confermati fuori, in dubbio, squalificati e diffidati rilevanti, rientri, contenuti in coda da correggere, proposta, fonti;
  - se non c'è niente di nuovo basta una riga con scadenza e orario del controllo;
  - non si ripete un avviso già dato se non è cambiato niente.

## Registro
Si aggiorna a ogni controllo: si aggiungono righe, si cambia lo stato, le righe chiuse si tolgono dopo la giornata.

| Giocatore | Squadra | Stato | Fonte e data | Scadenza | Segnalato |
|---|---|---|---|---|---|
| Matteo Chezzi (f100) | La Fiorita | confermato fuori per la 14ª e «per un po'» (durata non nota); prima era in dubbio per la caviglia destra (uscito il 9/12 in Nazionale) | messaggio diretto a @fantatitano.futsal da un giocatore della La Fiorita, 13/12 23:21 (prima Insider.sm 10/12) | 14ª, lun 14/12 20:05 | 12/12, 13/12 |
| Michele Casadei (f16) | Tre Fiori | squalificato 1 giornata (doppia ammonizione) | CU 30 del 9/12 | 14ª | 12/12 |
| Andrea Tamagnini (f91) | Tre Fiori | squalificato 1 giornata (somma di ammonizioni) | CU 30 del 9/12 | 14ª | 12/12 |
| Manuel Molari (f152) | Folgore | squalificato 1 giornata (somma di ammonizioni) | CU 30 del 9/12 | 14ª | 12/12 |
| Alessandro Gualtieri (f184) | Cosmos | squalificato 2 giornate dalla 12ª: ha scontato la 13ª, salta la 14ª | CU 29 del 4/12 | 14ª | 12/12 |
| Riccardo Michelotti (f1220) | Libertas | rientro: 3 giornate dalla 10ª, scontate 11ª-12ª-13ª | CU del 20/11 circa | 14ª | 12/12 |
| Andrea Manzaroli (f977), portiere | San Giovanni | squalificato 1 giornata (doppia ammonizione) | CU 32 del 16/12 | 15ª, lun 11/01 20:05 | 26/12 |

**Diffidati (al CU 30 del 9/12):**
- Moretti (Libertas), Cola (Tre Penne), S. Celli (Pennarossa);
- Hidri, Villa e Santarini (Domagnano);
- Benedettini e G. Michelotti (Fiorentino);
- Paoloni (Tre Fiori), Para (Murata), Bologna e Gualtieri (Cosmos);
- Bernacchia (San Giovanni), Mularoni (Folgore), Mazza (Juvenes Dogana).
