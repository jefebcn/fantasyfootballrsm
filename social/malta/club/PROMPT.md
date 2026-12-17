# Prompt per le illustrazioni dello stile «club» di Malta (Gemini)

Gemini fa solo l'illustrazione, **senza scritte**. Nomi, numeri, dati e marchio li aggiunge Claude dopo (`club.css`, `spray.js`), così i dati restano esatti.
Riferimento di Fenek: `malta/media/mascotte/fenek-braccia.png` (da caricare insieme al prompt). Non caricare le immagini di giocatori veri come esempio.
Formato: post 4:5 verticale, storie 9:16. Scaricare alla massima risoluzione, nome file `luogo-posa.png`.
Si può fare anche da qui senza browser (AI Gateway di Vercel, `google/gemini-3-pro-image`, ricetta in `docs/RICETTE.md`): stesso prompt, stesso risultato.

## Blocco di stile (va in fondo a ogni prompt)

```
Style: premium football-club matchday poster artwork. Semi-realistic painterly digital concept art with visible brush strokes, cel-shaded planes, strong volume and rim light, cinematic low-angle hero shot from slightly below. Warm orange-golden sunset light on honey-coloured Maltese limestone, vivid lilac-purple sky with big soft pink-and-lilac painterly clouds. Rich, saturated, high contrast. Full-bleed illustration filling the whole canvas edge to edge, no borders, no empty bands. Keep the lower third calmer and slightly darker so a big title can be placed over it. Absolutely no text, letters, numbers, logos, badges, flags or watermarks anywhere.
```

## 1. Solo Fenek (scheda del personaggio)

```
Use the attached character as the subject: Fenek, the mascot of FantaTitano Malta, a Kelb tal-Fenek (Maltese pharaoh hound) dog. Keep EXACTLY his identity and outfit: bright red and white fur, very large upright ears (one of them folded at the tip), amber eyes, cheeky confident smile, navy blue hoodie with white drawstrings and a thin gold chain, white cargo trousers, red sneakers, red tail with white tip. Same proportions as the reference (big head, stylised cartoon mascot), just repainted with more volume and painterly lighting — do not turn him into a realistic dog.
Pose: full body, standing, arms crossed, looking down at the viewer. Plain soft lilac gradient background, nothing else.
[blocco di stile]
```

Pose da cambiare al posto di «arms crossed»: `celebrating with both fists in the air` · `holding a football under his arm` · `pointing at the viewer` · `sitting on a stone step, relaxed` · `running with the ball at his feet`.

## 2. Ambientazioni di Malta (senza Fenek, senza persone)

Inizio comune: `Scene, no people and no characters at all:` poi una di queste, poi il blocco di stile.

- **Valletta, strada** — `a narrow Valletta street of honey limestone baroque buildings with colourful Maltese wooden balconies (red, green, blue), the dome of the Carmelite church in the background, worn stone paving.`
- **Valletta, campetto** — `a small neighbourhood football pitch in Valletta with a chain-link fence, a goal, floodlight poles, surrounded by limestone buildings with Maltese balconies and the Carmelite dome behind.`
- **Marsaxlokk** — `Marsaxlokk fishing harbour with colourful luzzu boats (painted eyes on the bow), calm water reflecting the sunset, limestone houses and the parish church along the quay.`
- **Mdina** — `the Mdina main gate and fortified walls, silent city, golden limestone, palm trees.`
- **Bastioni e porto** — `the Valletta bastions seen from the Grand Harbour at dusk, Upper Barrakka arches, the Three Cities across the water.`
- **Stadio** — `a Maltese football stadium at night under floodlights, empty green pitch, stands with lilac sky above, limestone hills behind.`

## 3. Fenek dentro l'ambientazione (il post finito)

```
Use the attached character as the subject (Fenek — keep EXACTLY his identity and outfit as in the reference: red and white fur, very large upright ears, amber eyes, navy hoodie with white drawstrings and gold chain, white cargo trousers, red sneakers; stylised mascot proportions, not a realistic dog).
Pose: [posa]. He stands in the centre, full body, seen from slightly below.
Scene: [una ambientazione della sezione 2].
[blocco di stile]
```

## Cosa controllare prima di usarla

- Fenek uguale al riferimento (colori, orecchie, vestiti); se cambia stile o sembra un cane vero, rigenerare ricordando «stylised mascot proportions».
- Nessuna scritta, nessuno stemma, nessuna persona riconoscibile.
- Angolo in basso a destra: se c'è il simbolo di Gemini, lo copre la macchia di spray o il marchio.
