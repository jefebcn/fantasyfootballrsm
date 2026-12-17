# «The League» — EP.1 «The draft» (carosello 7 slide + 2 storie)

Serie a episodi di FantaTitano Malta: quattro allenatori inventati giocano una lega fra amici, la **The Lads League**, e Merill la racconta. Ogni episodio parte dai dati veri del campionato (MFA Match Centre, controllati da Claude Code). I calciatori veri compaiono **solo scritti**, mai disegnati.
Regole generali, blocchi [STILE], [MARCHIO] e [STORIA]: `SERIE-1.md`, da incollare in fondo a ogni prompt come lì.

## Cast (file di riferimento da caricare nella chat di Gemini)

| Personaggio | File | Squadra | Carattere |
|---|---|---|---|
| Fenek | `fenek-riferimento.png` | **FENEK FC** | sfacciato, punta tutto sui bomber |
| Il-Qattus | `cast-qattus.png` | **QATTUS ANALYTICS** | freddo, sceglie solo coi numeri |
| Pastizz | `cast-pastizz.png` | **PASTIZZ ROVERS** | pasticcione, spalla comica |
| Nannu Ġużè | `cast-nannu.png` | **LUZZU OLD BOYS** | brontolone, «ai miei tempi» |
| Merill | `cast-merill.png` | — (cronista) | annuncia le notizie |

Nella prima richiesta carica **tutti i file dei personaggi che compaiono nell'episodio** e scrivi: `The attached images are the character sheets of the cast. Keep EXACTLY each character's design, colours and outfit in every image.` Ogni personaggio va citato nel prompt col suo nome e una descrizione breve, così Gemini non li scambia.

## Dati veri usati (non cambiarli)
- Regole: 500 crediti, 25 giocatori: 3 GK, 8 DEF, 8 MID, 6 FWD.
- Franklin Sasere (Birkirkara): 40 crediti, il più caro del listino (325 giocatori); 11 gol nell'Opening Round, capocannoniere.
- Valletta: 14 gol subiti e 8 partite senza subire gol nell'Opening Round (miglior difesa). Clean sheet di un difensore: +1.5 nel Malta Rating.
- Marsaxlokk: 2° nel Top 6 dell'Opening Round con 28 punti.

---

**EP1-1 (copertina)**
```
Vertical 4:5 poster (1080×1350). Use the attached character sheets and keep each design EXACTLY.
Scene: an outdoor table of a café in a Valletta street at sunset, honey limestone buildings with colourful Maltese balconies, lilac sky. Around the table, seen slightly from below: Fenek (red and white dog, navy hoodie) leaning forward with a cheeky grin; Il-Qattus (grey and white cat with glasses and tablet) sitting upright, cold look; Pastizz (pastry with legs and red-white scarf) standing on his chair, crumbs falling; Nannu Ġużè (old fisherman with flat cap and white moustache) arms crossed, sceptical. Merill (blue rock thrush with headphones and vintage microphone) perched on the café sign above them, beak open, announcing. Scattered on the table: blank player cards and gold coins.
Text: top centre, small red label "THE LEAGUE · EP.1". Big white brush title across the lower third: "THE DRAFT". Under it, small white condensed label: "THE LADS LEAGUE".
[STILE] [MARCHIO]
```

**EP1-2 (Merill spiega)**
```
Vertical 4:5 poster (1080×1350), same art style and light. Merill (blue rock thrush, headphones, vintage microphone, beige reporter vest) close-up, half-body, on the café sign, speaking into the microphone, wings open.
Text: top, white brush title "THE RULES". Then three big lines in white condensed sans-serif with the numbers in red: "500 CREDITS" / "25 PLAYERS" / "4 MANAGERS". Bottom, a row of four outlined boxes: "3 GK", "8 DEF", "8 MID", "6 FWD".
[STILE] [MARCHIO]
```

**EP1-3 (FENEK FC)**
```
Vertical 4:5 poster (1080×1350), same art style. Fenek (red and white dog, navy hoodie with gold chain, white cargo, red sneakers) standing on the café chair, slamming a big pile of gold coins on the table, triumphant grin. One blank player card in his hand, glowing. Background: the Valletta street, blurred.
Text: small red label top-left "FENEK FC". Big white brush title "ALL IN". Middle, white condensed: "40 CREDITS ON SASERE". Under it, small red condensed: "THE MOST EXPENSIVE PLAYER · 11 GOALS IN THE OPENING ROUND".
[STILE] [MARCHIO]
```

**EP1-4 (QATTUS ANALYTICS)**
```
Vertical 4:5 poster (1080×1350), same art style. Il-Qattus (grey and white cat, glasses, black tracksuit with white stripes) sitting, pushing his glasses up, showing his tablet to the viewer: on the tablet screen only simple bar charts and a football pitch diagram, no readable text. Calm, superior smile.
Text: small red label top-left "QATTUS ANALYTICS". Big white brush title "NO STARS. ONLY NUMBERS." Middle, white condensed: "HE BUILDS ON THE VALLETTA DEFENCE". Under it two red stat lines: "14 GOALS CONCEDED" / "8 CLEAN SHEETS". Small white line: "CLEAN SHEET FOR A DEFENDER: +1.5".
[STILE] [MARCHIO]
```

**EP1-5 (PASTIZZ ROVERS)**
```
Vertical 4:5 poster (1080×1350), same art style. Pastizz (flaky pastry character with legs, red-white striped scarf, green shorts, odd socks) panicking, juggling three goalkeeper gloves in the air, crumbs flying everywhere, sweat drops, comic expression. Other managers' hands visible at the table edge.
Text: small red label top-left "PASTIZZ ROVERS". Big white brush title "OOPS". White condensed lines: "3 GOALKEEPERS BOUGHT" / "IN THE FIRST 5 MINUTES". Small red line: "THE SQUAD NEEDS 25 PLAYERS".
[STILE] [MARCHIO]
```

**EP1-6 (LUZZU OLD BOYS)**
```
Vertical 4:5 poster (1080×1350), same art style. Nannu Ġużè (old fisherman, flat cap, big white moustache, fisherman sweater, yellow boots) standing on the quay of Marsaxlokk harbour with colourful luzzu boats behind, one finger raised as if saying "in my day", an old round leather football under his other arm.
Text: small red label top-left "LUZZU OLD BOYS". Big white brush title "ONLY MARSAXLOKK". White condensed: "LIKE IN MY DAY". Small red line: "2ND IN THE OPENING ROUND TOP 6 · 28 PTS".
[STILE] [MARCHIO]
```

**EP1-7 (chiusura)**
```
Vertical 4:5 poster (1080×1350), same art style. Wide shot of the café table at dusk: the four managers (Fenek, Il-Qattus, Pastizz, Nannu Ġużè) seen from behind, looking at a big empty football pitch drawn on the wall in chalk; Merill flying above with the microphone.
Text: big white brush title in two lines "WHO WINS" / "THE DRAFT?". White condensed: "WE FIND OUT AFTER MATCHDAY 1". Lower third, red condensed: "BUILD YOUR SQUAD · MALTA.FANTATITANO.SITE".
[STILE] [MARCHIO]
```

## Storie

**EP1-S1 (il giorno dell'uscita)**
```
Merill (blue rock thrush, headphones, vintage microphone) on the Valletta bastions at sunset, beak open, wings spread, breaking news pose.
Text: white brush "NEW SERIES", under it red condensed "THE LEAGUE · EP.1 OUT NOW".
[STORIA] [STILE] [MARCHIO]
```

**EP1-S2 (il giorno dopo)**
```
Split poster, four vertical bands, one per manager, each band with the character's face close-up: Fenek (cheeky grin), Il-Qattus (glasses, cold), Pastizz (panicking, crumbs), Nannu Ġużè (finger raised).
Text: top white brush "4 MANAGERS. 1 LEAGUE." Under each face, small white condensed team name: "FENEK FC", "QATTUS ANALYTICS", "PASTIZZ ROVERS", "LUZZU OLD BOYS".
[STORIA] [STILE] [MARCHIO]
```

## Didascalia (la mette Claude Code su Metricool)
`The League · EP.1 «The draft» 🎬 Four managers, 500 credits each, one table in Valletta. Fenek goes all in on the most expensive player, Il-Qattus trusts only numbers, Pastizz panics and Nannu picks only Marsaxlokk. Who built the best squad? We find out after matchday 1. Data: MFA Match Centre. malta.fantatitano.site #MaltaFootball #Malta #FantasyFootball #FantaTitano`

## Nota
La The Lads League è inventata: la squadra di Fenek **non** entra nella lega pubblica vera (iscritti reali, montepremi).
