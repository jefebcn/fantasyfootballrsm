#!/usr/bin/env python3
"""
Toglie il fondo bianco dal disegno di un personaggio (servono Pillow, numpy, scipy).

    python3 scripts/personaggi/scontorna.py disegno.webp CARTELLA NOME [n,n,...]

Scrive in CARTELLA: taglio.png (grande, per l'anteprima), NOME.webp (512 px sul
lato lungo, per il bucket) e controllo.png su fucsia, da GUARDARE. Il bianco che
tocca il bordo e' fondo; le zone bianche chiuse (tra i ricci, sotto un braccio)
le stampa con numero e posizione: quelle che sono fondo si ripassano come
ultimo argomento. Pallone, occhi e capi bianchi restano.
CARTELLA sta FUORI dal repository, che e' pubblico.
"""
import sys
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd

origine, cartella, nome = sys.argv[1:4]
togli = [int(x) for x in sys.argv[4].split(',')] if len(sys.argv) > 4 else []
im = Image.open(origine).convert('RGB')
a = np.asarray(im).astype(int)
zone, _ = nd.label((a.min(2) >= 236) & (a.max(2) - a.min(2) <= 12))
bordo = set(np.unique(np.r_[zone[0], zone[-1], zone[:, 0], zone[:, -1]])) - {0}
for k, s in enumerate(nd.find_objects(zone), 1):
    n = int((zone[s] == k).sum())
    if k not in bordo and n > 50:
        print(f'zona {k}: {n} px, x {s[1].start}-{s[1].stop}, y {s[0].start}-{s[0].stop}', '(tolta)' if k in togli else '')
fuori = np.isin(zone, [*bordo, *togli])
pezzi, m = nd.label(~fuori)
aree = nd.sum(~fuori, pezzi, range(1, m + 1))
maschera = np.isin(pezzi, [i + 1 for i, v in enumerate(aree) if v > 1000])
alfa = Image.fromarray((maschera * 255).astype('uint8')).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1))
o = im.convert('RGBA')
o.putalpha(alfa)
o = o.crop(o.getbbox())
o.save(f'{cartella}/taglio.png')
w, h = o.size
f = 512 / max(w, h)
o.resize((round(w * f), round(h * f)), Image.LANCZOS).save(f'{cartella}/{nome}.webp', quality=92, method=6)
fondo = Image.new('RGBA', (w + 80, h + 80), (255, 0, 200, 255))
fondo.alpha_composite(o, (40, 40))
fondo.convert('RGB').save(f'{cartella}/controllo.png')
