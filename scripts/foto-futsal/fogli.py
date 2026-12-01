#!/usr/bin/env python3
"""Per ogni partita: scarica le foto a 640 px (Flickr _z) e fa i fogli 3x3
numerati (fogli/<chiave>/fNN.jpg) da far guardare agli aiutanti.
Uso: fogli.py [chiave ...]   (senza chiavi: tutte)"""
import os, json, pathlib, sys, subprocess, concurrent.futures as cf
from PIL import Image, ImageDraw, ImageFont

D = pathlib.Path(os.environ.get('LAVORO', '/tmp/foto-futsal'))  # cartella di lavoro (foto, fogli, risultati)
FOTO, FOGLI = D / 'foto', D / 'fogli'
CELLA_W, CELLA_H, COL, RIG = 384, 288, 4, 4
try:
    FONT = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 30)
except OSError:
    FONT = ImageFont.load_default()


def scarica(f):
    p = FOTO / f"{f['id']}.jpg"
    if p.exists() and p.stat().st_size > 2000:
        return True
    url = f"https://live.staticflickr.com/{f['server']}/{f['id']}_{f['secret']}_z.jpg"
    for _ in range(3):
        r = subprocess.run(['curl', '-sfL', '--max-time', '40', '-A', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0 Safari/537.36', '-o', str(p), url])
        if r.returncode == 0 and p.exists() and p.stat().st_size > 2000:
            return True
    return False


def foglio(lista, out, primo):
    img = Image.new('RGB', (CELLA_W * COL, CELLA_H * RIG), (30, 30, 30))
    d = ImageDraw.Draw(img)
    for i, f in enumerate(lista):
        x, y = (i % COL) * CELLA_W, (i // COL) * CELLA_H
        try:
            im = Image.open(FOTO / f"{f['id']}.jpg").convert('RGB')
            im.thumbnail((CELLA_W - 4, CELLA_H - 4))
            img.paste(im, (x + (CELLA_W - im.width) // 2, y + (CELLA_H - im.height) // 2))
        except Exception:
            pass
        n = str(primo + i)
        d.rectangle([x + 2, y + 2, x + 62, y + 40], fill=(255, 230, 0))
        d.text((x + 8, y + 4), n, fill=(0, 0, 0), font=FONT)
    img.save(out, quality=82)


def main():
    FOTO.mkdir(exist_ok=True)
    partite = json.loads((D / 'partite.json').read_text())
    scelte = set(sys.argv[1:])
    for p in partite:
        if scelte and p['chiave'] not in scelte:
            continue
        with cf.ThreadPoolExecutor(6) as ex:
            ok = list(ex.map(scarica, p['foto']))
        cart = FOGLI / p['chiave']
        cart.mkdir(parents=True, exist_ok=True)
        indice = []
        per = COL * RIG
        for k in range(0, len(p['foto']), per):
            gruppo = p['foto'][k:k + per]
            nome = f'f{k // per + 1:02d}.jpg'
            foglio(gruppo, cart / nome, k + 1)
            indice.append({'foglio': nome, 'foto': [(k + 1 + i, f['id']) for i, f in enumerate(gruppo)]})
        (cart / 'indice.json').write_text(json.dumps(indice))
        print(p['chiave'], len(p['foto']), 'foto,', sum(ok), 'scaricate,', len(indice), 'fogli', flush=True)


if __name__ == '__main__':
    main()
