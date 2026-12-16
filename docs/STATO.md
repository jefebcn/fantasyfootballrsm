# Stato – Fantatitano

Aggiornato: 2026-12-15 sera · ultime chat: sponsor Time Off e cornice a turno (PR #397); prima, sfida di Natale 3 «Coppia di Natale», deploy fermi per bs4, vincitore del Colpo. Malta → `docs/malta/STATO.md`. Futsal → `docs/futsal/STATO.md`.

## Dove siamo
- **Sponsor** (PR #397 unita, database 106 + dati applicati il 15/12): tre sponsor. Pepitos (principale), Il Matterello e Time Off (partner, entrambi nella fila «Con il sostegno di» di calcio e futsal). La cornice di TUTTE le formazioni gira in un ciclo di 10 giorni dal 15/12 (ora di San Marino): 4 Time Off, 4 Pepitos, 2 Matterello (`src/ciclo-cornice.js`; giorni e ordine in `sponsor.cornice_giorni` / `cornice_ordine`). Lo sponsor comprato da una lega tiene la sua cornice nel calcio.
- **Coppia di Natale** (sfida 3, calcio, 14ª; dal 15/12, chiude sab 19/12 13:50). Si gioca in due: uno crea la coppia e manda il link `fantatitano.site/coppia?c=CODICE&da=…`, ognuno scarta un pacco di 3 e ne tiene uno, si sommano i fantapunti. Premio: 2 magliette, una a testa. Database 104 e 105, PR #382, #385, #387 e #390 unite.
- Il link d'invito è una pagina vera (`coppia.html`, rewrite `/coppia`) con og:image `media/natale/coppia-anteprima.jpg`, poi va a `/#/natale/coppia?c=`. Malta e Gibilterra la tolgono nel build.
- Admin › Attività › Coppia di Natale: coppie (chi ha invitato chi, scelte) e, sotto, «Senza coppia» con i nomi (105). Il 15/12 alle 13: 8 pacchi aperti, 6 da soli senza coppia.
- La pagina della Coppia ricontrolla ogni 15 s finché manca l'amico o la sua scelta (#390).
- Storia di lancio (stile illustrato, Tito sul divano) pubblicata su @fantatitano e @fantatitano.futsal via Buffer.
- Il Colpo (sfida 2): vince Matteomore8 (Hassler L. 13,5, a pari punti con mattia albani e Fabio, vince chi ha scelto prima). Gli ha scritto Alex: i premi arrivano tutti insieme a fine sfide, appena disponibili (come detto a Pasqualini).

## Aperto / in corso
- **Tre Torri dentro l'app (Alex, 16/12):** `/gioco/` serve il gioco (repository fantatitano-gioco, rewrite in `vercel.json`, fuori dal service worker) e nel selettore delle home c'è «THE GAME» in mezzo tra Calcio e Futsal, solo per il proprietario (`selettore` in `src/views/futsal.js`). Il gioco sotto `/gioco/` si apre solo al proprietario (controllo `is_owner()` nel gioco stesso). Prova `tests/tre-torri.test.js`. Sostituisce la vecchia PR #114. Database: `107-tretorri-progressi.sql` e `108-tretorri-fantasy.sql`, già applicate.
- Personaggio di Nicola Molinari (academy_26, #10): anteprima mandata, nessuna riga di consenso; serve «ok carica» e conferma del consenso.
- Link di Time Off: `instagram.com/_timeoff` non confermato da Alex (esiste anche @timeoff).
- Prova browser `futsal-server` rossa anche su main (distinte 19 righe, ne vuole 20): dati del futsal, non blocca il deploy.
- Anteprima del link su WhatsApp: non verificata da qui. fantatitano.site dai server cloud risponde «Vercel Security Checkpoint» (anti-bot). Se Alex non vede l'immagine mandando il link a sé stesso: Vercel › Firewall (Attack Challenge Mode / regole bot).
- I 6 «senza coppia»: proposto un promemoria (notifica o storia) per fargli mandare il link a un amico. Alex non ha ancora deciso.
- Dalle chat precedenti, ancora aperti: PR #198 (marcatore delle storie dei gol); bucket `personaggi` con cache vecchia (solo dopo «ok carica»); consenso verificato senza disegno (10); gol in diretta per la Coppa (proposto); personaggi del futsal in attesa (Rossini `f88`, Michelotti `f1211`, Busignani `f220`, G. Michelotti `f1208`, «Domagnano Futsal» 44).

## Prossimo passo consigliato
- Sab 19/12 13:50 chiude la Coppia: dopo i referti della 14ª, classifica coppie e storia per la coppia vincitrice (le 2 magliette).
- Dopo la sfida 3 arriva Palleggi con Tito (sfida 4, apre il 20/12 alle 23 UTC).
- Sponsor: primo resoconto al Matterello a metà gennaio (anche Time Off: admin › rendiconto, viste per posto).

## Decisioni recenti di Alex ancora valide
- Nomi: «campionato del Titano», «futsal di San Marino», «Coppa FantaFutsal», «referti ufficiali».
- Storie, non post, per gli annunci; per la Coppia di Natale lo stile illustrato (quadro dipinto) della storia di lancio.
- Premi di Natale: tutti insieme alla fine; mail e dati del vincitore solo per consegnare il premio, mai nei post; non chiedere nome e indirizzo finché i premi non sono pronti.
- Merge solo dopo «ok merge»; database dopo «ok database»; bucket dopo «ok carica»; mail: bozza prima, invio quando dice «inviala».

## Attenzione
- Sponsor: le righe di dati NON vanno nelle migrazioni (le prove SQL partono da una tabella sponsor vuota e contano gli sponsor): si scrivono in produzione e restano come commento in fondo alla migrazione. Su fondo chiaro la scritta della cornice diventa nera (`filter:brightness(0)`): un logo colorato va reso a linee su trasparente.
- `scripts/vercel-controlla.sh` gira lint e prove senza browser dentro il build di Vercel: una prova rossa lì CANCELLA ogni deploy. Il 14-15/12 erano fermi perché bs4 manca su Vercel (le prove del parser ora si saltano senza bs4, #384). Dopo un merge controlla che il deploy sia READY, non CANCELED.
- Dai server cloud fantatitano.site dà 403 (Security Checkpoint): per controllare il sito usa il connettore Vercel (`get_deployment`, `web_fetch_vercel_url` sull'URL del deploy).
- Moduli nuovi in `src/` vanno nel guscio di `sw.js`; pagine nuove in ELENCO di `costruisci.mjs`, ONLINE di `vercel-controlla.sh`, `tests/csp.test.js`, e via nel build di Malta e Gibilterra.
