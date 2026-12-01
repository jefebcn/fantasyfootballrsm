# Stato – FantaTitano Gibilterra (studio)

Aggiornato: 2026-12-01 · tema: fattibilità del fantacalcio sulla Gibraltar Football League (GFL). Solo ricerca: nessun codice, nessun contatto con GFA o club.

## Campionato 2026/27
- **11 squadre** (Manchester 62 ha chiuso a maggio per la licenza): Lincoln Red Imps, St Joseph's, FC Magpies (sul sito anche «FCB Magpies»), Glacis United, Mons Calpe, Lions Gibraltar, Europa, Europa Point, Lynx, College 1975, Hound Dogs.
- Andata e ritorno (20 partite a squadra, una squadra riposa ogni turno), poi Championship Group (prime 6, sola andata) e Challenge Group (5). Dal 21/8/2026 al 25/4/2027 (Wikipedia, rimanda all'annuncio GFA del 3/8/2026).
- Al 29/11: 58 partite giocate (11 turni). Si gioca ven–dom, a volte a metà settimana. Tutte nello stesso stadio (Europa Point, ~2.000 posti).

## Fonte dati: sito GFA (dati COMET), verificata il 1/12
- Pagine pubbliche: `https://www.gibraltarfa.com/competitions/gibraltar-football-league-26-27-3395567` (classifica, ultimi risultati, prossime partite), `/matches` (58 link ai report), `/match-report/<slug>-<idCOMET>`, `/player/<slug>-<id>`. Gli id (3395567, 3398118, …) sono quelli COMET.
- Nel report: marcatori con minuto, `(pen.)` per il rigore segnato, `(o.g.)` per l'autogol (nella colonna della squadra che ne beneficia; classe `text-white`), 11 titolari e panchina con numero, `(GK)` e `(C)`, cambi con giocatore entrato e minuto, icone pallone/autogol (`ball-red`)/giallo/rosso sul giocatore.
- **Mancano:** assist, rigore sbagliato, rigore parato, minuto dei cartellini. Doppio giallo = giallo + rosso sullo stesso giocatore (6 casi). Il ruolo D/C/A c'è nella scheda giocatore solo per 8 su 313 (i nazionali).
- API dell'app «Gibraltar Football» (`de.analyticom.cometlive.gfa`): **non verificata**. `comet.gibraltarfa.com` è il pannello COMET riservato (login). Indovinare indirizzi non documentati è stato bloccato in sessione: per provarla serve il permesso di Alex o, meglio, chiederla a GFA.

## Controllo su 58 partite (21/8–29/11)
- Righe marcatori = risultato in 112/116 lati; icone sul giocatore = risultato in 108/116.
- 10 gol con marcatore «N/A» (anche su rigore). 11 distinte con meno di 11 titolari (soprattutto agosto–settembre: 5, 9, 10 nomi).
- **Partite perfette** (gol tornano, marcatori noti, 11+11): **45/58**; agosto 3/9, settembre 10/15, ottobre 16/17, novembre 16/17. Da ottobre i referti sono quasi sempre completi.
- 484 cambi, 166 gialli, 12 rossi, 10 rigori, 6 autogol, 313 giocatori in distinta.

## Trappole
- **Minuti del secondo tempo +45**: un gol al 57' è scritto «102 min.», il recupero «135 +2 min.» (= 90+2). Nessun evento fra 46 e 90 in 58 partite: minuto reale = scritto − 45 se > 90.
- Nomi: «COGNOME Nome» nei marcatori e nei cambi, solo cognome in distinta: lavorare sull'id del link `/player/…-<id>`.
- Autogol: colonna della squadra avvantaggiata, icona sul giocatore nell'altra distinta.
- Nomi squadra diversi fra pagine (FC/FCB Magpies).

## Fonti alternative per gli assist (non trovate finora)
Gibraltar Chronicle (chronicle.gi) racconta alcune partite e a volte nomina chi ha servito il gol, ma non sistematicamente; GBC Sport non dà schede. Sportradar/Sofascore coprono il campionato ma non sono fonti da copiare. → Come Malta: **assist e rigori parati non contano** finché GFA non li dà.

## Confronto con Malta
| | Malta | Gibilterra |
|---|---|---|
| Fonte | API JSON MFA (COMET) | pagine HTML GFA (COMET); API app non verificata |
| Completezza | 84/84 | 45/58 (agosto–settembre bucati) |
| Assist / rig. parati | no / no | no / no |
| Rigore sbagliato, minuto cartellini | sì / sì | no / no |
| Ruoli | Transfermarkt + a mano | come Malta (8/313 dal sito) |
| Squadre, giornate | 12, Opening/Closing | 11, 20 turni + gruppi, fino ad aprile |
| Pubblico | ~540.000 abitanti | ~34.000 abitanti, poche centinaia allo stadio |

## Raccomandazione
**Si parte con condizioni**: tecnicamente fattibile con lo stesso motore (import da HTML, più fragile di Malta), ma pubblico molto piccolo. Ha senso solo come terzo campionato a costo quasi zero, riusando l'anteprima di Malta, e con GFA d'accordo (dati più completi o API). Lancio possibile: girone di ritorno o Championship Group (primavera 2027).

## Prossimo passo (solo su «vai avanti» di Alex)
1. `scripts/importa-gfa.py` (solo lettura, a ritmo lento) → `data/gibilterra/`, con `--controlla` come Malta.
2. Ruoli: rose Transfermarkt incollate da Alex + a mano.
3. Anteprima `gibilterra/` sul modello `malta/`, file solo nuovi; San Marino e Malta non si toccano.
4. Mail a GFA solo dopo l'anteprima e col via di Alex.
