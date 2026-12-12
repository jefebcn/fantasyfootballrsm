# Cornice dei post Instagram futsal (dal 12/12)

Stato: **in anteprima, NON ancora approvata da Alex**. Finché non approva:
- non modificare, eliminare o riprogrammare contenuti già in coda su Buffer (regola di Alex);
- i post già pubblicati non si toccano.

Dopo l'ok vale per ogni grafica futsal nuova. Il codice (Python/PIL, `copertina(rubrica, titolo, dati, foto, credito, gioco='futsal', formato='feed'|'storia')` su `brand.py`) vive nel kit social fuori dal repository e ci entra solo dopo l'ok. Il futsal lo segue questa chat; la chat FANTATITANO segue il calcio.

## Regole (Alex, 12/12, uguali per calcio e futsal)
1. Nome della rubrica in alto su ogni copertina. Rubriche: Bollettino Titano, Capitano, 5 dubbi risolti, Low cost, Formazione consigliata, Promossi e bocciati, Top 11, Giocatore della giornata / del mese.
2. Base blu notte, sfumata da rgb(10,13,46) a rgb(22,18,82). Ogni rubrica ha un colore fisso, usato per la barra di 14 px in alto, per l'etichetta e per la linea sopra i dati:

   | Rubrica | Colore (RGB) |
   |---|---|
   | Bollettino | azzurro 56,189,248 |
   | Capitano | oro 255,197,49 |
   | 5 dubbi | rosa 255,92,176 |
   | Low cost | verde acqua 45,212,167 |
   | Formazione | lilla 177,140,255 |
   | Promossi e bocciati | rosso 255,77,94 |
   | Top 11 | blu 91,123,255 |
   | Giocatore della giornata / del mese | bianco 244,246,251 |
3. Titolo: una domanda o una promessa di al massimo 7 parole. Anton maiuscolo, allineato a sinistra, con le parole chiave nel colore d'accento.
4. Poco testo: solo 2-3 dati decisivi, in una fascia in basso. Il valore va in Anton nel colore d'accento, l'etichetta in Montserrat 800.
5. Foto con viso, gesto o azione. Niente spalle, foto generiche o soggetti piccoli. Se il post nomina un giocatore, la foto è davvero di lui (`social/futsal/foto-giocatori.json`).
6. Collaborazioni (Il Pianello): stessa cornice, con l'etichetta bordata «CON IL PIANELLO» sotto il marchio.
7. Meme e contenuti ironici soprattutto nelle storie; nel feed usano la stessa cornice.
8. **Futsal**: stessa famiglia del calcio (struttura, font, gerarchia). Cambiano solo due cose:
   - l'accento è ARANCIO rgb(255,122,26) invece del lime;
   - c'è un'etichetta arancio «FUTSAL» sotto il marchio, in alto a destra.
9. Nomi: «futsal di San Marino», «Coppa FantaFutsal», «referti ufficiali» (mai «Campionato Sammarinese»).
10. Le storie in evidenza esistono già: non rifarle e non proporre di sostituirle.
11. Credito foto sempre visibile, su una riga sua sopra la fascia dei dati, allineato a destra («Foto © FSGC / Cognome»). Il titolo si stringe per non toccarlo. Mai coprirlo, mai inventare il fotografo.
12. Formati, con margini laterali di 64 px (la griglia del profilo taglia il 4:5 in 3:4, circa 34 px per lato):

   | | Feed 1080×1350 | Storia 1080×1920 |
   |---|---|---|
   | Zone senza testo | – | 0-250 e 1620-1920 |
   | Foto | alta 930, sfuma nel blu | alta 1080 |
   | Titolo fino a | y=1112 | y=1178 |
   | Credito | y=1130 | y=1196 |
   | Fascia dei dati | 1170-1288 | 1236-1360 |
   | Spazio libero | – | 1390-1600 per lo sticker sondaggio/quiz |

## Esempio futsal dell'anteprima
- **Rubrica:** Giocatore della giornata, con l'etichetta bordata «13ª» accanto.
- **Titolo:** «Tre gol. Nessuno meglio.», con l'accento arancio sulla seconda frase.
- **Fascia dei dati:** «Ercolani · Folgore | 3 · gol | 15 · fantapunti».
- **Foto:** Ercolani (7) Folgore, Flickr 55528411277, © FSGC / Novelli. In origine la testa è tagliata in alto, quindi la foto è abbassata di 120 px nel feed e di 250 nella storia, con il blu che sfuma sopra.
