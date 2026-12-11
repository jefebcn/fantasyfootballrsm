"""Scarica dal bucket «personaggi» i 3 disegni del video e crea le sagome.
I file restano fuori dal repo (pubblico). Uso: python3 prepara-personaggi.py"""
import io, urllib.request
from PIL import Image, ImageFilter
URL = 'https://nskgzpbcssnpfuxmbepa.supabase.co/storage/v1/object/public/personaggi/giocatori/'
for k in ['domagnano_9', 'faetano_25', 'juvenes_2']:
    im = Image.open(io.BytesIO(urllib.request.urlopen(URL + k + '.webp').read())).convert('RGBA')
    im = im.crop(im.getbbox()); h = 640; im = im.resize((round(im.width * h / im.height), h), Image.LANCZOS)
    pad = 12; base = Image.new('RGBA', (im.width + 2 * pad, im.height + 2 * pad), (0, 0, 0, 0)); base.paste(im, (pad, pad), im)
    base.save(f'assets/pers/{k}.webp', quality=92)
    a = base.split()[3].point(lambda v: 255 if v > 40 else 0)
    sil = Image.new('RGBA', base.size, (0, 0, 0, 0))
    sil.paste((255, 255, 255, 255), (0, 0), a.filter(ImageFilter.MaxFilter(9)))  # contorno bianco
    sil.paste((13, 21, 48, 255), (0, 0), a)                                      # sagoma inchiostro
    sil.save(f'assets/pers/{k}-sagoma.webp', quality=92)
print('ok')
