# TikTok — «La Squadra di TikTok»

Il profilo TikTok di Fantatitano è una **storia a puntate**: una squadra di
fantacalcio che la comunità di TikTok costruisce e comanda, in un **campionato
inventato solo per TikTok** (non la lega vera dell'app: Alex 11/12, così si sale e
si scende ogni settimana senza aspettare una stagione). Chi segue entra nella storia: i follower sono la curva, i like la cassa,
i commenti i voti. Ogni puntata fa avanzare una mappa con un obiettivo grande.
Finta è la gara, non i numeri: i punti dei giocatori scelti dalla curva sono
quelli veri dei referti ufficiali (regola «non inventare dati del campionato»).

Decisioni di Alex (11/12): ecosistema su like, commenti e follower, con mappe
dell'obiettivo, tutto spiegato; **voti nei commenti sì, solo su TikTok** (resta il
divieto su Instagram e altrove); profilo personale, non business (suoni liberi);
voce narrante da decidere (forse ElevenLabs). Mai nominare i profili a cui ci
ispiriamo (CLAUDE.md).

## 1. Il patto con chi guarda (si spiega nella puntata 1 e nella bio)

| Su TikTok | Nella storia | Cosa fa |
|---|---|---|
| **Follower** | **Tifosi** = posti occupati nel nostro stadio | la capienza è il numero di follower: lo stadio si riempie davvero (§2b); a soglie fisse sbloccano cose (§3b) |
| **Like** (di sempre) | **Mattoni** | costruiscono lo stadio pezzo per pezzo e non si perdono (§2b) |
| **Like** (della settimana) | **Crediti** della cassa | bonus curva nella partita (+1 ogni 500, max +3) e poteri per le decisioni (§4) |
| **Commento** | **Proposta** e **voto** | nella fondazione si propongono idee (nome, stadio, coro); poi si vota fra le 3 proposte con più like; dopo si votano formazione e capitano |
| Chi propone l'idea che vince | **Socio fondatore** | il nickname entra nell'«Albo dei fondatori» (puntata e copertina fissata sul profilo) |
| Il commento con più like della settimana | **Capo curva** | il nome (solo il nickname TikTok) esce nella puntata dopo; niente premi in denaro, niente sorteggi |
| Giocare nell'app | **Sfidante** | chi gioca a Fantatitano confronta i suoi punti con quelli della Squadra di TikTok nella puntata del lunedì |

Regole fisse, ripetute spesso: un voto = un commento con la parola esatta; la
scadenza è scritta a schermo; il conteggio lo fa Alex (o lo strumento in §8) e il
numero esatto esce nella puntata dopo. Nessuna promessa di premi fisici finché il
legale non ha visto il regolamento (`docs/CRESCITA.md` §1).

## 2. Il pannello fisso (in ogni puntata, sempre uguale)

Una barra in alto, dentro la zona sicura (y 290-400 su 1080x1920), come il
pannello di un videogioco:

```
[corona] SQUADRA DI TIKTOK · GIORNATA 13        TIFOSI 1.240   CREDITI 3.870
         Castello: Fiorentino (3/9)              Serie: V V S
```

- I numeri sono **veri** al momento del montaggio (follower e like del profilo,
  castello raggiunto, ultime 3 partite: V vinta, S sconfitta). Mai arrotondati per eccesso, mai inventati.
- Quando un numero sale durante la puntata, il contatore gira (conteggio animato).
- Colori: inchiostro #0D1530 al 85 %, scritte bianche, numeri lime #D9F51F.

## 2b. Fase 1 — Fondiamo il club (le prime 4 settimane)

Prima di giocare, la curva **inventa il club**. Niente è deciso da noi: ogni
elemento nasce dai commenti in due tempi.
1. **Proposte** (puntata del lunedì): «scrivete il nome che vorreste».
2. **Ballottaggio** (puntata del mercoledì): le **3 proposte con più like** ai
   commenti (contati da Alex, scartate le offensive e quelle con marchi o nomi di
   altri club) diventano le opzioni; si vota con la parola esatta.
3. **Svelato** (puntata del venerdì): l'elemento vincente prende forma nel video,
   con il nickname di chi l'ha proposto («proposto da @…») e entra nell'Albo dei
   fondatori.

| Settimana | Lunedì: proposte | Mercoledì: ballottaggio | Venerdì: svelato |
|---|---|---|---|
| 1 | il **nome** del club | nome | nome + i **colori** (ballottaggio fra 3 coppie della tavolozza) |
| 2 | il **simbolo dello stemma** (un animale, un oggetto del Titano) | simbolo e forma | lo **stemma** disegnato (immagine generata e ripassata a mano, confrontata col voto) |
| 3 | il **nome dello stadio** | nome dello stadio | la **maglia** di casa (colori + stemma) e la prima pietra dello stadio |
| 4 | i **versi del coro** (una riga a testa) | i 4 versi migliori | il **coro** cantato (Suno, con i versi vincenti) e la presentazione del club completo |

Alla fine della settimana 4 il club ha: nome, colori, stemma, stadio, maglia,
coro, l'Albo dei fondatori. Dalla settimana 5 parte la **Fase 2: la scalata dei
castelli** (§3), con la rosa scelta nelle prime puntate della fase 2.

**Il nostro stadio cresce con la curva.** Ogni follower è un posto occupato: il
pannello mostra «CAPIENZA 1.240» e nei video gli spalti si riempiono davvero.
I like di sempre sono **mattoni** e costruiscono lo stadio a livelli, che restano:

| Mattoni (like totali) | Pezzo dello stadio |
|---|---|
| 0 | il prato e le porte |
| 1.000 | le panchine e la linea bianca |
| 5.000 | la tribuna |
| 15.000 | la curva con il nostro stemma |
| 40.000 | le luci della sera |
| 100.000 | il maxischermo con il coro |

Lo stadio è un disegno nostro (immagini generate nello stile delle foto di
`social/gol/sfondi`, sempre lo stesso stadio da vicino e da lontano), non un
impianto vero. È la «casa» delle puntate: si torna lì all'inizio di ognuna.

**Le cose che i tifosi possono tenere:** la **tessera del socio** (immagine
1080x1920 con nome del club, stemma e «Socio dal giorno N», da salvare come sfondo),
il **coro** come suono del profilo (chi lo usa nei suoi video porta il club in giro),
la **maglia** come sfondo. Tutto gratis, niente premi fisici senza il legale.

Regole delle proposte: niente nomi di persone vere, di altri club o di marchi;
niente parolacce; se una proposta vincente non si può usare, passa la seconda e
lo si dice nel video. I nickname si mostrano solo se il commento è pubblico,
mai foto dei profili.

## 3. La mappa dell'obiettivo: la scalata dei 9 castelli

San Marino ha 9 castelli: sono i gradini della scalata. In ogni castello c'è un
**guardiano**, una squadra avversaria inventata (con un suo personaggio disegnato,
mai un giocatore vero) e un **punteggio da battere**.

| Gradino | Castello | Punteggio del guardiano |
|---|---|---|
| 1 | Acquaviva | 60 |
| 2 | Chiesanuova | 63 |
| 3 | Fiorentino | 65 |
| 4 | Montegiardino | 67 |
| 5 | Faetano | 69 |
| 6 | Domagnano | 71 |
| 7 | Borgo Maggiore | 73 |
| 8 | Serravalle | 76 |
| 9 | Città di San Marino | 80 — «Re del Titano» |

**La partita del weekend:** punteggio della Squadra di TikTok = fantapunti veri
della formazione votata (motore dell'app, `src/engine.js`, dai referti) + bonus
curva (like della settimana: +1 ogni 500, al massimo +3).
- Batte il guardiano: **sale** al castello dopo (scena «castello conquistato»).
- Perde: **scende** di un castello (ad Acquaviva non si scende oltre).
- Pareggio: resta dov'è.
- Arrivata in Città: il weekend dopo difende il titolo; se perde, scende.

Soglie da tarare con i punteggi veri delle ultime giornate (deve essere
possibile vincere, non facile). Si fissano prima della puntata 1 e poi restano.
Nelle settimane senza partite (soste) la scalata si ferma: si fanno solo rubriche.

## 3b. I tifosi (follower): sblocchi che non si perdono

| Tifosi | Si sblocca |
|---|---|
| 100 | la squadra ha un nome (voto) |
| 250 | la maglia: i colori li votate voi |
| 500 | arriva il vice-allenatore: un personaggio nuovo accanto a Tito |
| 1.000 | «Indovina chi è» a richiesta: proponete voi i giocatori |
| 2.500 | la puntata dagli spogliatoi |
| 5.000 | la Squadra di TikTok sfida una squadra di tifosi scelta nei commenti |
| 10.000 | il personaggio di Tito esclusivo per tutta la curva (in app, gratis) |

## 4. La cassa (like = crediti)

I like della settimana (da lunedì a domenica, su tutte le puntate) riempiono la
cassa. Tre soglie, sempre le stesse, mostrate come una barra:

- Ogni **500 crediti**: +1 punto nella partita del weekend (al massimo +3).
- **500 crediti**: alla decisione del mercoledì le opzioni sono 3 invece di 2.
- **2.000 crediti**: la curva sceglie anche il vice-capitano.
- **5.000 crediti**: «colpo di mercato»: Tito propone un giocatore fra i più cari del listone.

La cassa si azzera ogni lunedì (si vede nella puntata dei risultati). Le soglie
crescono di stagione in stagione, non durante.

## 5. La settimana (le partite si giocano sabato e domenica)

| Giorno | Puntata | Contenuto | Decisione nei commenti |
|---|---|---|---|
| **Lunedì** | Risultato | fantapunti veri dai referti + bonus curva contro il guardiano: si sale o si scende; il migliore e il peggiore, cassa azzerata, capo curva | — |
| **Martedì** | Indovina chi è | i candidati del mercato di domani in sagoma (serie già pronta: `videos/tiktok-indovina`) | — |
| **Mercoledì** | Mercato | un cambio nella rosa: 2-3 giocatori (personaggi veri) con i numeri veri, «chi entra?» | parola = cognome, scadenza giovedì 20:00 |
| **Venerdì** | Formazione | il risultato del voto, la formazione, il guardiano del castello e il suo punteggio, «sabato si gioca» | parola = cognome del capitano, scadenza sabato 12:00 |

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

## 7. La squadra (fuori dalla lega vera)

- Nessun account nell'app e nessuna lega: la squadra vive solo nei video e in un
  file del progetto (rosa, formazioni, castello, risultati), da cui lo script
  rifà il pannello.
- **Rosa di 15 personaggi** (solo `PERSONAGGI_ATTIVI`, per avere il disegno):
  si costruisce con il voto nelle prime 3 puntate (portiere, capitano, attacco;
  il resto lo propone Tito), poi **un cambio a settimana** (mercoledì).
- **Formazione 4-4-2 o 4-3-3** fra i 15, capitano votato il venerdì; il capitano
  raddoppia bonus e malus come nell'app.
- I **fantapunti** di ogni giocatore si calcolano con il motore dell'app dai
  referti della giornata (gli stessi numeri che vede chi gioca); un giocatore che
  non gioca prende 0 e non c'è panchina (si soffre anche questo, è storia).

## 8. Strumenti e dati

- Video: HyperFrames, un progetto per tipo di puntata con modelli e uno script
  che riempie i numeri (come `videos/tiktok-indovina/genera.py`).
- Numeri di TikTok (follower, like): il connettore Windsor.ai ha TikTok organico
  (`tiktok_organic`): se Alex collega il profilo, il pannello si riempie da solo.
  Senza, Alex li scrive prima del montaggio.
- Squadra: un file `squadra.json` nel progetto video (rosa, formazioni, castello,
  storico) e uno script che calcola i fantapunti col motore e riempie il pannello.
- Voti: conteggio dei commenti a mano all'inizio; più avanti uno strumento.
- Pubblicazione: a mano dall'app TikTok (suoni di tendenza). Metricool o Buffer
  solo per puntate con la musica già dentro (Buffer: una chiamata per
  pubblicazione, mai controlli continui).

## 9. Da fare per partire

1. Alex apre il profilo TikTok (personale).
2. Tarare i punteggi dei guardiani (§3) con le giornate già giocate e confermare
   gli sblocchi dei tifosi (§3b) e la cassa (§4).
3. Puntata 1 «Giorno 1: fondiamo il club»: il patto (§1), lo stadio vuoto con
   «CAPIENZA 0», la mappa dei castelli in lontananza (la Fase 2), le prime
   proposte: «Come si chiama il nostro club? Scrivetelo qui sotto.», finale
   «Mercoledì si vota.».
4. Scegliere la voce (o partire senza).
5. Bio del profilo: «La squadra di fantacalcio comandata da TikTok · Campionato
   del Titano · Gioca gratis ↓».
