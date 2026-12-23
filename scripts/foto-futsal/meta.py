#!/usr/bin/env python3
"""Elenco completo delle foto di un album Flickr FSGC -> meta/gNN.json, letto dalle pagine del sito
(il servizio API, usato da gallery-dl, a volte risponde 502 a tutto: 22/12).
/albums/<id>/pageN mostra solo 25 foto su 100; /albums/<id>/with/<prima foto> le mostra tutte.
Uso: LAVORO=<cartella> meta.py 13=72177720337225550 14=72177720337569889"""
import concurrent.futures as cf, html, json, os, pathlib, re, sys, time, urllib.request

D = pathlib.Path(os.environ.get('LAVORO', '/tmp/foto-futsal'))
(D / 'meta').mkdir(parents=True, exist_ok=True)
ALB = {int(a): b for a, b in (x.split('=') for x in sys.argv[1:])}
UA = {'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36',
      'Referer': 'https://www.flickr.com/'}


def prendi(url):
    for pausa in (4, 8, 12, 16, None):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=45).read().decode()
        except OSError:
            if pausa is None:
                raise
            time.sleep(pausa)


def leggi(pagina):
    foto = []
    for p in pagina.split('"_flickrModelRegistry":"photo-models"')[1:]:
        def testo(nome):
            m = re.search(r'"%s":"((?:[^"\\]|\\.)*)"' % nome, p)
            return html.unescape(json.loads('"%s"' % m.group(1))) if m else ''
        u = re.search(r'"l":\{"data":\{"displayUrl":"([^"]+)","width":(\d+),"height":(\d+)', p)
        s = re.search(r'\.com/(\d+)/\d+_(\w+)_b\.jpg', u.group(1).replace('\\/', '/'))
        foto.append({'id': re.search(r'"id":"(\d{8,})"', p).group(1), 'title': testo('title'), 'description': testo('description'),
                     'server': s.group(1), 'secret': s.group(2), 'width': int(u.group(2)), 'height': int(u.group(3))})
    return foto


def album(g):
    base, tutte, totale, n = 'https://www.flickr.com/photos/153298317@N08/albums/' + ALB[g], {}, 0, 1
    while True:
        pagina = prendi(base + (f'/page{n}' if n > 1 else ''))
        totale = max([totale] + [int(x) for x in re.findall(r'"totalItems":(\d+)', pagina)])
        prime = leggi(pagina)
        if not prime or prime[0]['id'] in tutte:
            break
        for x in prime + leggi(prendi(f"{base}/with/{prime[0]['id']}")):
            tutte.setdefault(x['id'], x)
        if len(tutte) >= totale:
            break
        n += 1
    (D / 'meta' / f'g{g:02d}.json').write_text(json.dumps([[3, '', x] for x in tutte.values()], ensure_ascii=False))
    return f'giornata {g}: {len(tutte)} foto su {totale}'


with cf.ThreadPoolExecutor(3) as ex:
    for riga in ex.map(album, ALB):
        print(riga)
