"""«Indovina chi è» — serie settimanale per TikTok.

Uso (dalla cartella videos/tiktok-indovina):
  python3 genera.py                 episodio nuovo: sceglie 3 giocatori mai usati, scrive le scene
  python3 genera.py --render        idem, poi crea i video in consegna/
  python3 genera.py --giocatori domagnano_9,faetano_25,juvenes_2   scelta a mano
  python3 genera.py --episodio 1    rifa' un episodio gia' uscito (stessi giocatori)
  python3 genera.py --prova         sceglie e scrive le scene ma non lo segna in episodi.json

Regole (CLAUDE.md e docs/STATO.md):
- solo giocatori in PERSONAGGI_ATTIVI (consenso p1/p2 verificato), mai inventati;
- ruolo e nome dal listone (src/listone-dati.js), numero da PERSONAGGI_ESEMPI, societa' da src/data.js;
- i disegni restano nel bucket «personaggi»: si scaricano in assets/pers (fuori dal repo pubblico).
"""
import argparse, datetime, io, json, os, re, subprocess, sys, urllib.request

QUI = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(QUI, '..', '..'))
URL = 'https://nskgzpbcssnpfuxmbepa.supabase.co/storage/v1/object/public/personaggi/'
RUOLO = {'P': 'PORTIERE', 'D': 'DIFENSORE', 'C': 'CENTROCAMPISTA', 'A': 'ATTACCANTE'}
CLI = 'hyperframes@0.10.33'


def leggi(p):
    with open(os.path.join(REPO, p), encoding='utf-8') as f:
        return f.read()


def dati():
    cfg = leggi('src/config.js')
    blocco = cfg.split('export const PERSONAGGI_ATTIVI')[1].split('};')[0]
    attivi = dict(re.findall(r"(\w+): '([^']+)'", blocco))
    numeri = {m[0]: int(m[1]) for m in re.findall(r"\{ id: '(\w+)', file: '[^']+', nome: '[^']+', numero: (\d+) \}", cfg)}
    listone = re.findall(r'\["(\w+)","([^"]*)","([^"]*)","([PDCA])",', leggi('src/listone-dati.js'))
    club = dict(re.findall(r"\{ id: '(\w+)', name: '([^']+)'", leggi('src/data.js')))
    gioc = {}
    for k, file in attivi.items():
        societa = k.rsplit('_', 1)[0]
        # il cognome dal commento della riga ATTIVI («// Nome Cognome (...)»)
        m = re.search(r"%s: '[^']+', // ([^(\n]+)" % re.escape(k), blocco)
        intero = m.group(1).strip() if m else ''
        righe = [r for r in listone if r[0] == societa and intero.endswith(r[2])]
        if not righe or k not in numeri or societa not in club:
            continue  # senza ruolo, numero o societa' certi non si usa
        r = righe[0]
        gioc[k] = dict(id=k, file=file, nome=r[1], cognome=r[2], ruolo=r[3], numero=numeri[k], club=club[societa])
    ordine = [k for k in attivi if k in gioc]  # ordine del consenso
    return gioc, ordine


def scegli(gioc, ordine, usati):
    """3 giocatori mai usati: ruoli diversi e societa' diverse quando si puo'."""
    liberi = [k for k in ordine if k not in usati]
    scelti = []
    for k in liberi:
        g = gioc[k]
        if any(gioc[s]['ruolo'] == g['ruolo'] or gioc[s]['club'] == g['club'] for s in scelti):
            continue
        scelti.append(k)
        if len(scelti) == 3:
            return scelti
    for k in liberi:  # se non bastano, si rilassa la regola sui ruoli
        if k not in scelti and all(gioc[s]['club'] != gioc[k]['club'] for s in scelti):
            scelti.append(k)
        if len(scelti) == 3:
            return scelti
    sys.exit('Personaggi finiti: servono altri consensi (PERSONAGGI_ATTIVI).')


def scarica(g):
    from PIL import Image, ImageFilter
    os.makedirs(os.path.join(QUI, 'assets/pers'), exist_ok=True)
    im = Image.open(io.BytesIO(urllib.request.urlopen(URL + g['file']).read())).convert('RGBA')
    im = im.crop(im.getbbox()); h = 640
    im = im.resize((round(im.width * h / im.height), h), Image.LANCZOS)
    pad = 12
    base = Image.new('RGBA', (im.width + 2 * pad, im.height + 2 * pad), (0, 0, 0, 0)); base.paste(im, (pad, pad), im)
    base.save(os.path.join(QUI, 'assets/pers/%s.webp' % g['id']), quality=92)
    a = base.split()[3].point(lambda v: 255 if v > 40 else 0)
    sil = Image.new('RGBA', base.size, (0, 0, 0, 0))
    sil.paste((255, 255, 255, 255), (0, 0), a.filter(ImageFilter.MaxFilter(9)))  # contorno bianco
    sil.paste((13, 21, 48, 255), (0, 0), a)                                      # sagoma inchiostro
    sil.save(os.path.join(QUI, 'assets/pers/%s-sagoma.webp' % g['id']), quality=92)


def scrivi_scene(scelti, gioc):
    # spinta del fondo continua fra i giri (0,01 al secondo): giri di 6,5 / 5,5 / 5,5 s
    scale = [(1.0, 1.065), (1.065, 1.12), (1.12, 1.175)]
    for i, k in enumerate(scelti):
        g = gioc[k]
        mod = 'giro-gancio.html' if i == 0 else 'giro.html'
        s = open(os.path.join(QUI, 'modelli', mod), encoding='utf-8').read()
        val = {'ID': 'giro%d' % (i + 1), 'K': k, 'N': '%d DI 3' % (i + 1),
               'I1': RUOLO[g['ruolo']], 'I2': 'MAGLIA %d' % g['numero'], 'I3': g['club'].upper(),
               'NOME': g['nome'], 'COGN': g['cognome'].upper(),
               'S0': str(scale[i][0]), 'S1': str(scale[i][1])}
        for a, b in val.items():
            s = s.replace('@@%s@@' % a, b)
        assert '@@' not in s, mod
        open(os.path.join(QUI, 'compositions', 'giro%d.html' % (i + 1)), 'w', encoding='utf-8').write(s)
    s = open(os.path.join(QUI, 'modelli', 'finale.html'), encoding='utf-8').read()
    for i, k in enumerate(scelti):
        s = s.replace('@@F%d@@' % (i + 1), k)
    open(os.path.join(QUI, 'compositions', 'finale.html'), 'w', encoding='utf-8').write(s)


def render(n):
    os.makedirs(os.path.join(QUI, 'consegna'), exist_ok=True)
    base = os.path.join(QUI, 'consegna', 'indovina-ep%d' % n)
    subprocess.run(['npx', '--yes', CLI, 'check', '--safe-zone', 'tiktok'], cwd=QUI, check=True)
    subprocess.run(['npx', '--yes', CLI, 'render', '--output', base + '-effetti.mp4'], cwd=QUI, check=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', base + '-effetti.mp4', '-c:v', 'copy', '-an', base + '-muto.mp4'], check=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', base + '-effetti.mp4', '-frames:v', '1', '-q:v', '3', base + '-copertina.jpg'], check=True)
    print('video:', base + '-muto.mp4', base + '-effetti.mp4', base + '-copertina.jpg')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--giocatori'); ap.add_argument('--episodio', type=int)
    ap.add_argument('--render', action='store_true'); ap.add_argument('--prova', action='store_true')
    a = ap.parse_args()
    reg_p = os.path.join(QUI, 'episodi.json')
    reg = json.load(open(reg_p, encoding='utf-8')) if os.path.exists(reg_p) else []
    gioc, ordine = dati()
    if a.episodio:
        ep = next(e for e in reg if e['n'] == a.episodio); scelti, n = ep['giocatori'], ep['n']
    else:
        usati = {k for e in reg for k in e['giocatori']}
        scelti = a.giocatori.split(',') if a.giocatori else scegli(gioc, ordine, usati)
        n = max([e['n'] for e in reg] or [0]) + 1
    for k in scelti:
        if k not in gioc:
            sys.exit('%s: non in PERSONAGGI_ATTIVI o senza ruolo/numero certi' % k)
    for k in scelti:
        scarica(gioc[k])
    scrivi_scene(scelti, gioc)
    for i, k in enumerate(scelti, 1):
        g = gioc[k]
        print('giro %d: %s %s (%s, %d, %s)' % (i, g['nome'], g['cognome'], RUOLO[g['ruolo']], g['numero'], g['club']))
    print('rimasti per i prossimi episodi:', len([k for k in ordine if k not in {x for e in reg for x in e['giocatori']} | set(scelti)]))
    if not a.episodio and not a.prova:
        reg.append({'n': n, 'data': datetime.date.today().isoformat(), 'giocatori': scelti})
        json.dump(reg, open(reg_p, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
        print('episodio %d segnato in episodi.json' % n)
    if a.render:
        render(n)


if __name__ == '__main__':
    main()
