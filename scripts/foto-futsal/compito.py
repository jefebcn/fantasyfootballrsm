#!/usr/bin/env python3
"""Scrive il compito per l'aiutante di una partita: compiti/<chiave>.md"""
import os, json, pathlib, sys

D = pathlib.Path(os.environ.get('LAVORO', '/tmp/foto-futsal'))  # cartella di lavoro (foto, fogli, risultati)
partite = {p['chiave']: p for p in json.loads((D / 'partite.json').read_text())}
(D / 'compiti').mkdir(exist_ok=True)
(D / 'risultati').mkdir(exist_ok=True)

NOMI = {'virtus': 'Virtus', 'trepenne': 'Tre Penne', 'juvenes': 'Juvenes Dogana', 'folgore': 'Folgore',
        'libertas': 'Libertas', 'faetano': 'Faetano', 'cosmos': 'Cosmos', 'domagnano': 'Domagnano',
        'sangiovanni': 'San Giovanni', 'trefiori': 'Tre Fiori', 'lafiorita': 'La Fiorita',
        'pennarossa': 'Pennarossa', 'murata': 'Murata', 'cailungo': 'Cailungo', 'fiorentino': 'Fiorentino'}


def distinta(lato, club, dist):
    if dist:
        righe = [f"  - {g['id']} · n. {g['numero']} · {g['nome']} ({g['ruolo']})" for g in sorted(dist, key=lambda g: g['numero'] or 999)]
    else:
        righe = ['  (distinta non disponibile: segna solo numero e colore)']
    return f"{lato} — {NOMI[club]} ({club}):\n" + '\n'.join(righe)


for chiave in sys.argv[1:]:
    p = partite[chiave]
    cart = D / 'fogli' / chiave
    indice = json.loads((cart / 'indice.json').read_text())
    dist = p['distinte']
    if not dist:  # referto senza distinte: la rosa della stagione (numeri FSGC)
        rose = json.loads((D / 'dati.json').read_text())['GIOCATORI']
        dist = [[{'id': g[0], 'numero': g[5], 'nome': f'{g[2]} {g[3]}', 'ruolo': g[4]} for g in rose if g[1] == c] for c in (p['casa'], p['ospite'])]
    testo = f"""# Catalogo foto: {NOMI[p['casa']]} – {NOMI[p['ospite']]} (giornata {p['giornata']})

Sei un aiutante che riconosce i giocatori nelle foto di una partita di futsal (calcio a 5) del campionato di San Marino.
Guarda TUTTI i fogli qui sotto con lo strumento Read, uno alla volta, in ordine. Ogni foglio ha 16 foto (o meno) con un numero giallo in alto a sinistra: quel numero è l'indice della foto.

Fogli ({len(indice)}): {cart}/f01.jpg … {cart}/{indice[-1]['foglio']}

Distinte FSGC della partita (solo questi giocatori possono esserci):
{distinta('Casa', p['casa'], dist[0])}
{distinta('Ospiti', p['ospite'], dist[1])}

Come riconoscere:
1. Prima capisci il colore di maglia di ciascuna squadra: cerca maglie con COGNOME o NUMERO leggibile che combaciano con una sola distinta. I portieri hanno spesso un colore diverso.
2. Per ogni foto segna un giocatore SOLO se ne leggi il numero o il cognome sulla maglia (schiena, petto, pantaloncini) e combacia con la distinta della squadra di quel colore. Mai indovinare da faccia o posizione.
   certezza "alta" = numero o cognome letti chiaramente; "media" = leggibile ma un po' coperto o sfocato.
3. "principale" = l'id del giocatore su cui è la foto (il più grande e a fuoco), solo se è tra quelli riconosciuti.
4. "tipo": "azione", "esultanza", "squadra" (foto di gruppo della formazione), "ritratto" (un giocatore fermo in primo piano), "altro" (pubblico, panchina, arbitri, campo).
5. Le foto di squadra (gruppo in posa) vanno segnate anche senza numeri leggibili, con "club" = id della squadra (es. "{p['casa']}").
6. Salta le foto in cui non riconosci nessuno e che non sono foto di squadra.

Quando hai guardato tutti i fogli, scrivi con lo strumento Write il file {D}/risultati/{chiave}.json, solo JSON, in questo formato:
{{"chiave": "{chiave}", "colori": {{"{p['casa']}": "colore maglia", "{p['ospite']}": "colore maglia"}},
 "foto": [{{"n": 21, "tipo": "azione", "giocatori": [{{"id": "f123", "certezza": "alta"}}], "principale": "f123"}},
          {{"n": 40, "tipo": "squadra", "club": "{p['casa']}", "giocatori": []}}]}}

Rispondi poi con una sola riga: quante foto hai segnato e quanti giocatori diversi hai riconosciuto.
"""
    (D / 'compiti' / f'{chiave}.md').write_text(testo)
    print(D / 'compiti' / f'{chiave}.md')
