# TikTok — «La Squadra di TikTok»

Il profilo TikTok di Fantatitano è una **storia a puntate**: una squadra vera del
fantacalcio, nella lega pubblica dell'app, che la comunità di TikTok costruisce e
comanda. Chi segue entra nella storia: i follower sono la curva, i like la cassa,
i commenti i voti. Ogni puntata fa avanzare una mappa con un obiettivo grande.
La storia la scrive il campionato vero: i punti vengono dai referti ufficiali.

Decisioni di Alex (11/12): ecosistema su like, commenti e follower, con mappe
dell'obiettivo, tutto spiegato; **voti nei commenti sì, solo su TikTok** (resta il
divieto su Instagram e altrove); profilo personale, non business (suoni liberi);
voce narrante da decidere (forse ElevenLabs). Mai nominare i profili a cui ci
ispiriamo (CLAUDE.md).

## 1. Il patto con chi guarda (si spiega nella puntata 1 e nella bio)

| Su TikTok | Nella storia | Cosa fa |
|---|---|---|
| **Follower** | **Tifosi** della curva | fanno avanzare la mappa dei castelli (§3) |
| **Like** | **Crediti** della cassa | si sommano nella settimana; a certe soglie sbloccano un potere per la decisione dopo (§4) |
| **Commento** con la parola indicata | **Voto** | decide il mercato, il capitano, il nome; vince la parola più scritta entro la scadenza |
| Il commento con più like della settimana | **Capo curva** | il nome (solo il nickname TikTok) esce nella puntata dopo; niente premi in denaro, niente sorteggi |
| Entrare nella lega pubblica dell'app | **Sfidante** | chi gioca vede la Squadra di TikTok in classifica e prova a batterla |

Regole fisse, ripetute spesso: un voto = un commento con la parola esatta; la
scadenza è scritta a schermo; il conteggio lo fa Alex (o lo strumento in §8) e il
numero esatto esce nella puntata dopo. Nessuna promessa di premi fisici finché il
legale non ha visto il regolamento (`docs/CRESCITA.md` §1).

## 2. Il pannello fisso (in ogni puntata, sempre uguale)

Una barra in alto, dentro la zona sicura (y 290-400 su 1080x1920), come il
pannello di un videogioco:

```
[corona] SQUADRA DI TIKTOK · GIORNATA 13        TIFOSI 1.240   CREDITI 3.870
         Castello: Fiorentino (3/9)              Classifica lega: 12º
```

- I numeri sono **veri** al momento del montaggio (follower e like del profilo,
  posizione nella lega pubblica). Mai arrotondati per eccesso, mai inventati.
- Quando un numero sale durante la puntata, il contatore gira (conteggio animato).
- Colori: inchiostro #0D1530 al 85 %, scritte bianche, numeri lime #D9F51F.

## 3. La mappa dell'obiettivo: i 9 castelli

San Marino ha 9 castelli: la mappa li usa come livelli. Ogni soglia di **tifosi**
conquista un castello e sblocca qualcosa **dentro il gioco** (gratis). Il castello
finale è la Città: «Re del Titano».

| Livello | Castello | Tifosi | Si sblocca |
|---|---|---|---|
| 1 | Acquaviva | 0 | nasce la squadra (puntata 1) |
| 2 | Chiesanuova | 100 | la squadra ha un nome (voto) |
| 3 | Fiorentino | 250 | la maglia: i colori li votate voi |
| 4 | Montegiardino | 500 | arriva il vice-allenatore: un personaggio nuovo accanto a Tito |
| 5 | Faetano | 1.000 | «Indovina chi è» diventa settimanale anche a richiesta: proponete voi i giocatori |
| 6 | Domagnano | 2.500 | la puntata speciale dagli spogliatoi (dietro le quinte) |
| 7 | Borgo Maggiore | 5.000 | la Squadra di TikTok sfida in diretta una lega di tifosi |
| 8 | Serravalle | 10.000 | il personaggio di Tito esclusivo per tutta la curva (in app, gratis) |
| 9 | Città di San Marino | 25.000 | Re del Titano: finale di stagione |

La mappa si vede intera nella puntata 1 e poi ogni volta che si conquista un
castello (scena «castello conquistato», con la bandiera che sale). Nelle altre
puntate compare per 1-2 secondi con il segnaposto «SEI QUI». Soglie e premi si
possono cambiare prima della puntata 1, dopo restano quelle (fiducia).

Obiettivo sportivo in parallelo: finire la stagione nella metà alta della lega
pubblica; se succede, la curva sceglie la rosa della stagione dopo da zero.

## 4. La cassa (like = crediti)

I like della settimana (da lunedì a domenica, su tutte le puntate) riempiono la
cassa. Tre soglie, sempre le stesse, mostrate come una barra:

- **500 crediti**: alla decisione del mercoledì le opzioni sono 3 invece di 2.
- **2.000 crediti**: la curva sceglie anche il vice-capitano.
- **5.000 crediti**: «colpo di mercato»: Tito propone un giocatore fra i più cari del listone.

La cassa si azzera ogni lunedì (si vede nella puntata dei risultati). Le soglie
crescono di stagione in stagione, non durante.

## 5. La settimana (le partite si giocano sabato e domenica)

| Giorno | Puntata | Contenuto | Decisione nei commenti |
|---|---|---|---|
| **Lunedì** | Risultati | fantapunti veri della Squadra di TikTok dai referti, il migliore e il peggiore, posto in classifica, cassa azzerata, capo curva della settimana | — |
| **Martedì** | Indovina chi è | i candidati del mercato di domani in sagoma (serie già pronta: `videos/tiktok-indovina`) | — |
| **Mercoledì** | Mercato | 2-3 giocatori (personaggi veri) con i numeri veri: «chi compriamo?» | parola = cognome, scadenza giovedì 20:00 |
| **Venerdì** | Formazione | il risultato del voto, la formazione, «sabato si gioca» | parola = cognome del capitano, scadenza sabato 12:00 |

Ogni puntata 25-40 s, verticale 1080x1920. Si chiude sempre con un finale in
sospeso («Sabato si gioca.», «Domani l'asta.»), mai con un saluto.

## 6. Com'è fatta ogni puntata

1. **0-2 s, gancio:** il numero o la domanda più forte («74,5 punti.», «1 contro 15.»).
   Il primo fotogramma è la copertina: mai nero, mai solo il logo.
2. **Pannello** fisso in alto (§2) e **mappa** per 1-2 s quando serve.
3. **Corpo:** una cosa sola per puntata (risultati, o mercato, o formazione).
4. **Decisione:** la domanda con le opzioni ben visibili e la parola da scrivere.
5. **Finale in sospeso** e ultima riga a schermo per almeno 2 s.

Stile: il nostro mondo (Tito, i personaggi disegnati dei giocatori, le foto
generate di stadi e Titano in `social/gol/sfondi`), camera sempre in movimento,
qualcosa di nuovo ogni 0,5-1 s, testi Anton/Montserrat, sottotitoli parola per
parola con le parole chiave in lime (si guarda anche senza audio). Tito sempre
intero, mai schiacciato. Personaggi solo con consenso (`PERSONAGGI_ATTIVI`);
giocatori senza personaggio: nome e foto di squadra, mai un altro giocatore.

Voce narrante: Tito o un narratore. Da decidere (ElevenLabs o altro); finché non
c'è, sottotitoli grandi e suono scelto su TikTok. Montaggio a 120 BPM.

## 7. La squadra vera nell'app

- Un account «Squadra di TikTok» gestito da Alex, iscritto alla **lega pubblica**
  (migrazioni 013, 029): così chiunque può sfidarla con dati veri.
- Si parte dalla giornata in corso (a metà stagione): la rosa si fa con
  un'**asta lampo** a puntate. La curva vota i ruoli chiave (portiere, capitano,
  attaccante principale); il resto della rosa lo completa Tito nei 500 crediti
  secondo il listone, e lo si mostra.
- Formazione e capitano li conferma Alex nell'app prima del blocco della giornata,
  come deciso dal voto.
- I fantapunti del lunedì si leggono dall'app (o dal database), mai a mano.

## 8. Strumenti e dati

- Video: HyperFrames, un progetto per tipo di puntata con modelli e uno script
  che riempie i numeri (come `videos/tiktok-indovina/genera.py`).
- Numeri di TikTok (follower, like): il connettore Windsor.ai ha TikTok organico
  (`tiktok_organic`): se Alex collega il profilo, il pannello si riempie da solo.
  Senza, Alex li scrive prima del montaggio.
- Voti: conteggio dei commenti a mano all'inizio; più avanti uno strumento.
- Pubblicazione: a mano dall'app TikTok (suoni di tendenza). Metricool o Buffer
  solo per puntate con la musica già dentro (Buffer: una chiamata per
  pubblicazione, mai controlli continui).

## 9. Da fare per partire

1. Alex apre il profilo TikTok (personale) e crea l'account «Squadra di TikTok»
   nell'app, iscritto alla lega pubblica.
2. Confermare soglie e sblocchi della mappa (§3) e della cassa (§4).
3. Puntata 1 «Giorno 1: nasce la squadra»: il patto (§1), la mappa intera, il
   pannello a zero, la prima decisione (il nome della squadra fra 2 proposte),
   finale «Domani il primo acquisto.».
4. Scegliere la voce (o partire senza).
5. Bio del profilo: «La squadra di fantacalcio comandata da TikTok · Campionato
   del Titano · Gioca gratis ↓».
