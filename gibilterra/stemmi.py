# Stemmi PROVVISORI di FantaTitano Gibraltar: scudo col colore della squadra e la sigla.
# Gli stemmi veri dei club si mettono solo dopo il permesso (docs/gibilterra/STATO.md).
#   python3 gibilterra/stemmi.py   -> gibilterra/media/stemmi/<id>.webp e <id>-mini.webp
import json, os, re
from PIL import Image, ImageDraw, ImageFont
QUI = os.path.dirname(os.path.abspath(__file__))
sq = json.load(open(os.path.join(QUI, '..', 'data', 'gibilterra', 'squadre.json')))['squadre']
club = json.load(open(os.path.join(QUI, 'club.json')))
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
OUT = os.path.join(QUI, 'media', 'stemmi'); os.makedirs(OUT, exist_ok=True)
def scudo(w, h, k):
    return [(k, k), (w - k, k), (w - k, h * .55), (w / 2, h - k), (k, h * .55)]
def chiaro(c):
    r, g, b = (int(c[i:i + 2], 16) for i in (1, 3, 5)); return 0.299 * r + 0.587 * g + 0.114 * b > 150
for s in sq:
    c = club[s['nome']]; S = 4; W, H = 101 * S, 128 * S
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.polygon(scudo(W, H, 2 * S), fill='#FFFFFF')
    d.polygon(scudo(W, H, 7 * S), fill=c['colore'])
    ink = '#111111' if chiaro(c['colore']) else '#FFFFFF'
    f = ImageFont.truetype(FONT, 30 * S)
    d.text((W / 2, H * .43), c['sigla'], font=f, fill=ink, anchor='mm')
    for nome, lato in ((c['id'], (101, 128)), (c['id'] + '-mini', (101, 128))):
        im.resize(lato, Image.LANCZOS).save(os.path.join(OUT, nome + '.webp'), 'WEBP', quality=90)
print('stemmi', len(sq))
