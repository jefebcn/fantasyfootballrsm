#!/usr/bin/env python3
"""Le immagini leggere della pagina sponsor (media/pagina-sponsor/).

  python3 scripts/immagini-sponsor.py <cartella delle schermate>

Le schermate le fa scripts/schermate-sponsor.cjs; Tito arriva da
media/tito-sorgenti/ (che non va online), la corona da media/logo.png,
solo rimpicciolita. carte-*.webp vengono dal gioco di carte, gia' pronte.
"""
import sys
from pathlib import Path
from PIL import Image

RADICE = Path(__file__).resolve().parent.parent
DA, A = Path(sys.argv[1]), RADICE / 'media/pagina-sponsor'
A.mkdir(parents=True, exist_ok=True)


def salva(im, nome, largo, q=80):
    im = im.resize((largo, round(im.height * largo / im.width)), Image.LANCZOS)
    f = A / f'{nome}.webp'
    im.save(f, 'WEBP', quality=q, method=6)
    print(f.name, im.size, f.stat().st_size // 1024, 'kB')


campo = Image.open(DA / 'formazione.png').convert('RGB')
# fra la barra e le schede spunta una riga di pulsanti tagliati: si copre col fondo accanto
campo.paste(campo.crop((4, 134, 5, 158)).resize((campo.width, 24)), (0, 132))
salva(campo, 'campo', 640)
casa = Image.open(DA / 'home.png').convert('RGB')
# le testate delle schede «Il gioco»
salva(casa.crop((118, 264, 660, 604)), 'scheda-calcio', 760)
salva(Image.open(DA / 'futsal-squadra.png').convert('RGB').crop((0, 424, 780, 914)), 'scheda-futsal', 760)
salva(campo.crop((92, 940, 696, 1319)), 'scheda-personaggi', 760)
# gli spazi in home: lo stesso pezzo di schermo, con in luce solo lo spazio di cui si parla
def in_luce(nome, y0, da, a):
    pezzo = casa.crop((0, y0, 780, y0 + 490))
    velo = Image.blend(pezzo, Image.new('RGB', pezzo.size, (10, 10, 12)), 0.72)
    velo.paste(pezzo.crop((0, da - y0, 780, a - y0)), (0, da - y0))
    salva(velo, nome, 760)


in_luce('scheda-fascia', 1010, 1112, 1284)
in_luce('scheda-fila', 1190, 1306, 1450)
salva(campo.crop((0, 300, 780, 790)), 'scheda-cornice', 760)
for nome in ('indica', 'saluta'):
    im = Image.open(RADICE / f'media/tito-sorgenti/{nome}.webp').convert('RGBA')
    salva(im.crop(im.getbbox()), f'tito-{nome}', 620)
salva(Image.open(RADICE / 'media/logo.png').convert('RGBA'), 'corona', 160, 90)
