#!/usr/bin/env python3
"""sito/dati.json + foto/ -> offline/archivio-foto-futsal.html: un solo file, tutto dentro
(miniature in WebP base64), si apre senza rete. Funziona anche senza JavaScript
(navigazione con le ancore #); con JavaScript in piu' c'e' la ricerca."""
import base64, html, io, json, os, pathlib, sys
from PIL import Image

D = pathlib.Path(os.environ.get('LAVORO', '/tmp/foto-futsal'))
OUT = D / 'offline'
OUT.mkdir(exist_ok=True)
TW, TH, COL, PER = int(sys.argv[1]) if len(sys.argv) > 1 else 240, 0, 10, 100
TH = TW * 2 // 3
Q = int(sys.argv[2]) if len(sys.argv) > 2 else 58
CW, CH, CCOL = 180, 120, 15  # copertine dei giocatori (un foglio a parte, leggero)

d = json.loads((D / 'sito' / 'dati.json').read_text())
NOMI = {'virtus': 'Virtus', 'trepenne': 'Tre Penne', 'juvenes': 'Juvenes Dogana', 'folgore': 'Folgore',
        'libertas': 'Libertas', 'faetano': 'Faetano', 'cosmos': 'Cosmos', 'domagnano': 'Domagnano',
        'sangiovanni': 'San Giovanni', 'trefiori': 'Tre Fiori', 'lafiorita': 'La Fiorita',
        'pennarossa': 'Pennarossa', 'murata': 'Murata', 'cailungo': 'Cailungo', 'fiorentino': 'Fiorentino'}
TIPI = {'azione': 'Azione', 'esultanza': 'Esultanza', 'squadra': 'Squadra', 'ritratto': 'Ritratto', 'altro': 'Altro'}
e = html.escape
foto, rose, gioc, squadre, partite = d['foto'], d['rose'], d['giocatori'], d['squadre'], d['partite']


def ritaglio(fid, w, h):
    im = Image.open(D / 'foto' / f'{fid}.jpg').convert('RGB')
    s = max(w / im.width, h / im.height)
    im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    l, t = (im.width - w) // 2, max(0, (im.height - h) // 3)
    return im.crop((l, t, l + w, t + h))


def webp(img):
    b = io.BytesIO()
    img.save(b, 'WEBP', quality=Q, method=6)
    return base64.b64encode(b.getvalue()).decode()


def pos(i, col, righe):
    c, r = i % col, i // col
    return f"{c / (col - 1) * 100:.3f}% {(r / (righe - 1) * 100) if righe > 1 else 0:.3f}%"


# fogli delle foto, in ordine di giornata e partita (la galleria di un giocatore tocca pochi fogli)
ordine = sorted(foto, key=lambda k: (foto[k]['g'], foto[k]['p'], k))
css, sp, peso = [], {}, 0
for n in range(0, len(ordine), PER):
    gruppo = ordine[n:n + PER]
    righe = (len(gruppo) + COL - 1) // COL
    img = Image.new('RGB', (TW * COL, TH * righe), (20, 20, 20))
    for i, fid in enumerate(gruppo):
        img.paste(ritaglio(fid, TW, TH), ((i % COL) * TW, (i // COL) * TH))
        sp[fid] = (n // PER, pos(i, COL, righe))
    b = webp(img)
    peso += len(b)
    css.append(f".s{n // PER}{{background-image:url(data:image/webp;base64,{b});background-size:{COL * 100}% {righe * 100}%}}")
    print('foglio', n // PER, len(b) // 1024, 'KB', flush=True)

# copertine
con = [i for i in rose if gioc.get(i, {}).get('foto')]
righe_c = (len(con) + CCOL - 1) // CCOL
img = Image.new('RGB', (CW * CCOL, CH * righe_c), (20, 20, 20))
cop = {}
for i, gid in enumerate(con):
    img.paste(ritaglio(gioc[gid]['foto'][0], CW, CH), ((i % CCOL) * CW, (i // CCOL) * CH))
    cop[gid] = pos(i, CCOL, righe_c)
b = webp(img)
peso += len(b)
css.append(f".cop{{background-image:url(data:image/webp;base64,{b});background-size:{CCOL * 100}% {righe_c * 100}%}}")


def partita(f):
    p = partite.get(f['p'])
    return f"{NOMI[p['casa']]} – {NOMI[p['ospite']]}" if p else f['p']


def scheda(fid, chi):
    f = foto[fid]
    s, xy = sp[fid]
    altri = [rose[x]['nome'] for x in f['gi'] if x != chi and x in rose]
    tag = ('<span class="tag">Protagonista</span>' if chi and f['pr'] == chi else '') + \
          ('<span class="tag m">Numero poco leggibile</span>' if chi in f['me'] else '')
    return (f'<a class="foto" data-t="{f["t"]}" href="https://www.flickr.com/photos/153298317@N08/{fid}" target="_blank" rel="noopener">'
            f'<i class="mini s{s}" style="background-position:{xy}"></i><span class="cap">{f"<span>{tag}</span>" if tag else ""}'
            f'<b>{e(partita(f))}</b><span>{f["g"]}ª giornata · {TIPI.get(f["t"], f["t"])} · © FSGC / {e(f["cr"])}</span>'
            + (f'<span>Con {e(", ".join(altri))}</span>' if altri else '') + '</span></a>')


def filtri(lista):
    tipi = sorted({foto[f]['t'] for f in lista}, key=list(TIPI).index)
    if len(tipi) < 2:
        return ''
    return '<div class="filtri" hidden>' + f'<button class="chip" data-f="tutte" aria-pressed="true">Tutte ({len(lista)})</button>' + ''.join(
        f'<button class="chip" data-f="{t}" aria-pressed="false">{TIPI[t]} ({sum(foto[f]["t"] == t for f in lista)})</button>' for t in tipi) + '</div>'


viste, home = [], []
club_ord = sorted({g['club'] for g in rose.values()}, key=lambda c: NOMI[c])
home.append('<nav class="chips">' + ''.join(f'<a class="chip" href="#c-{c}">{NOMI[c]}</a>' for c in club_ord) + '</nav>')
for c in club_ord:
    l = sorted([(i, g) for i, g in rose.items() if g['club'] == c], key=lambda x: x[1]['numero'])
    tot = sum(len(gioc.get(i, {}).get('foto', [])) for i, _ in l)
    trovati = sum(1 for i, _ in l if gioc.get(i, {}).get('foto'))
    sq = squadre.get(c, [])
    home.append(f'<div class="squadra" id="c-{c}"><h2>{NOMI[c]}</h2><span>{trovati}/{len(l)} giocatori · {tot} foto'
                + (f' · <a href="#s-{c}">{len(sq)} foto di squadra</a>' if sq else '') + '</span></div><div class="rosa">')
    for i, g in l:
        n = len(gioc.get(i, {}).get('foto', []))
        cerca = e(f"{g['nome']} {g['numero']} {NOMI[c]}".lower())
        if n:
            home.append(f'<a class="card" href="#g-{i}" data-q="{cerca}"><i class="mini cop" style="background-position:{cop[i]}"></i>'
                        f'<span class="dati"><span class="num">{g["numero"]}</span><span class="nome">{e(g["nome"])}</span>'
                        f'<span class="sotto">{e(g["ruolo"])} · {n} foto</span></span></a>')
            lista = gioc[i]['foto']
            np = len({foto[f]['p'] for f in lista})
            viste.append(f'<section class="vista" id="g-{i}"><a class="indietro" href="#c-{c}">← {NOMI[c]}</a>'
                         f'<div class="testa"><span class="num">{g["numero"]}</span><div><h2>{e(g["nome"])}</h2>'
                         f'<p>{NOMI[c]} · {e(g["ruolo"])} · {n} foto in {np} partite</p></div></div>{filtri(lista)}'
                         f'<div class="griglia">{"".join(scheda(f, i) for f in lista)}</div></section>')
        else:
            home.append(f'<div class="card vuota" data-q="{cerca}"><i class="mini">Nessuna foto</i><span class="dati"><span class="num">{g["numero"]}</span>'
                        f'<span class="nome">{e(g["nome"])}</span><span class="sotto">{e(g["ruolo"])}</span></span></div>')
    home.append('</div>')
    if sq:
        viste.append(f'<section class="vista" id="s-{c}"><a class="indietro" href="#c-{c}">← {NOMI[c]}</a>'
                     f'<div class="testa"><div><h2>{NOMI[c]}</h2><p>{len(sq)} foto di squadra</p></div></div>'
                     f'<div class="griglia">{"".join(scheda(f, None) for f in sq)}</div></section>')

gg = sorted({p['g'] for p in partite.values()})
dopo = [str(g) for g in gg if g > 12]
giornate = f"1–{max(g for g in gg if g <= 12)}" + (f", più le partite della {'ª e '.join(dopo)}ª giocate in anticipo" if dopo else '')
conti = [(f"{len(foto):,}".replace(',', '.'), 'foto con giocatori'), (f"{len(gioc)}<small>/{len(rose)}</small>", 'giocatori trovati'),
         (len(partite), 'partite'), (sum(len(v) for v in squadre.values()), 'foto di squadra')]

pagina = f"""<!doctype html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Archivio foto FantaFutsal</title>
<style>
:root{{--carta:#F2F0E9;--carta2:#E7E3D8;--inchiostro:#111;--tenue:#5d5a52;--linea:#d4cfc2;--arancio:#FF4B2B;--arancio-testo:#C7301A;--scheda:#FBFAF6;
--titolo:Impact,'Arial Narrow Bold','Arial Narrow',sans-serif;--testo:-apple-system,system-ui,'Segoe UI',Roboto,sans-serif;color-scheme:light}}
@media (prefers-color-scheme:dark){{:root{{--carta:#141311;--carta2:#1d1b18;--inchiostro:#F2F0E9;--tenue:#a8a396;--linea:#34312b;--arancio:#FF5A3C;--arancio-testo:#FF7A5F;--scheda:#1a1916;color-scheme:dark}}}}
*{{box-sizing:border-box}}html{{scroll-behavior:auto}}
body{{margin:0;background:var(--carta);color:var(--inchiostro);font-family:var(--testo);font-size:15px;line-height:1.45}}
a{{color:inherit}}
.giro{{max-width:1240px;margin:0 auto;padding:20px max(16px,env(safe-area-inset-right)) 48px max(16px,env(safe-area-inset-left))}}
header{{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:12px 24px;border-bottom:3px solid var(--inchiostro);padding-bottom:12px}}
h1{{font-family:var(--titolo);font-weight:400;font-size:clamp(34px,7vw,64px);line-height:.95;margin:0;text-transform:uppercase}}h1 b{{color:var(--arancio);font-weight:400}}
.conti{{display:flex;gap:20px;flex-wrap:wrap}}.conto{{display:flex;flex-direction:column}}
.conto strong{{font-family:var(--titolo);font-weight:400;font-size:30px;line-height:1}}.conto small{{font-size:18px}}
.conto span{{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:var(--tenue);font-weight:700}}
.nota{{color:var(--tenue);font-size:13px;margin:8px 0 0;max-width:70ch}}
.cerca{{display:none;font:inherit;width:100%;padding:9px 12px;border:1.5px solid var(--linea);background:var(--scheda);color:var(--inchiostro);border-radius:6px;margin:16px 0 0}}
.js .cerca{{display:block}}
.chips,.filtri{{display:flex;gap:6px;flex-wrap:wrap;margin:14px 0}}
.chip{{font:700 12px var(--testo);text-transform:uppercase;letter-spacing:.06em;padding:6px 10px;border-radius:999px;border:1.5px solid var(--linea);background:transparent;color:var(--inchiostro);text-decoration:none;cursor:pointer}}
.chip[aria-pressed="true"]{{background:var(--inchiostro);color:var(--carta);border-color:var(--inchiostro)}}
.squadra{{margin:22px 0 8px;display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 10px;border-bottom:1px solid var(--linea);padding-bottom:4px;scroll-margin-top:8px}}
.squadra h2{{font-family:var(--titolo);font-weight:400;font-size:28px;margin:0;line-height:1;text-transform:uppercase}}
.squadra span{{color:var(--tenue);font-size:13px}}.squadra a{{color:var(--arancio-testo);font-weight:700}}
.rosa{{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px}}
.card{{display:flex;flex-direction:column;background:var(--scheda);border:1px solid var(--linea);border-radius:8px;overflow:hidden;text-decoration:none}}
.card .dati{{display:grid;grid-template-columns:auto 1fr;gap:0 10px;padding:8px 10px 10px;align-items:center}}
.num{{font-family:var(--titolo);color:var(--arancio-testo);font-variant-numeric:tabular-nums}}
.card .num{{font-size:32px;line-height:.95;grid-row:span 2;min-width:1.3ch}}
.card .nome{{font-weight:800;font-size:14px;line-height:1.15}}.card .sotto{{font-size:12px;color:var(--tenue)}}
.card.vuota{{opacity:.55}}.card.vuota .mini{{display:grid;place-items:center;color:var(--tenue);font-size:12px;font-style:normal}}
.mini{{display:block;width:100%;aspect-ratio:3/2;background-color:var(--carta2);background-repeat:no-repeat}}
.vista{{display:none}}.vista:target{{display:block}}body:has(.vista:target) #home{{display:none}}
.indietro{{display:inline-block;font:700 13px var(--testo);color:var(--arancio-testo);padding:14px 0 6px;text-transform:uppercase;letter-spacing:.06em;text-decoration:none}}
.testa{{display:flex;flex-wrap:wrap;align-items:flex-end;gap:8px 18px;margin:4px 0 14px;border-bottom:3px solid var(--inchiostro);padding-bottom:10px}}
.testa .num{{font-size:76px;line-height:.85;color:var(--arancio)}}
.testa h2{{font-family:var(--titolo);font-weight:400;font-size:44px;line-height:.95;margin:0;text-transform:uppercase}}.testa p{{margin:2px 0 0;color:var(--tenue)}}
.js .filtri[hidden]{{display:flex}}
.griglia{{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px}}
.foto{{display:block;text-decoration:none;background:var(--scheda);border:1px solid var(--linea);border-radius:6px;overflow:hidden}}
.foto[hidden]{{display:none}}
.cap{{padding:6px 8px 8px;font-size:12px;display:flex;flex-direction:column;gap:2px}}.cap b{{font-size:12.5px}}.cap span{{color:var(--tenue)}}
.tag{{display:inline-block;font:800 10px var(--testo);text-transform:uppercase;letter-spacing:.06em;padding:2px 6px;border-radius:4px;background:var(--arancio);color:#111!important;margin-right:4px}}
.tag.m{{background:var(--carta2);color:var(--tenue)!important}}
footer{{margin-top:28px;color:var(--tenue);font-size:12px}}
@media (max-width:480px){{.rosa,.griglia{{grid-template-columns:repeat(2,minmax(0,1fr))}}.card .num{{font-size:26px}}.testa .num{{font-size:58px}}.testa h2{{font-size:34px}}}}
{''.join(css)}
</style></head>
<body><div class="giro">
<header><div><h1>Archivio foto <b>FantaFutsal</b></h1>
<p class="nota">{d['viste']:,} foto Flickr FSGC guardate una per una, giornate {giornate}. Copia da tenere sul telefono o sul computer: si apre anche senza rete.</p></div>
<div class="conti">{''.join(f'<div class="conto"><strong>{n}</strong><span>{t}</span></div>' for n, t in conti)}</div></header>
<div id="home"><input class="cerca" id="cerca" type="search" placeholder="Cerca un giocatore, un numero o una squadra" autocomplete="off" aria-label="Cerca">
{''.join(home)}</div>
{''.join(viste)}
<footer>Foto © FSGC e dei fotografi indicati, dall'archivio Flickr ufficiale FSGC. Un giocatore è segnato solo se numero o cognome sulla maglia combaciano con la distinta FSGC della partita. Le miniature sono dentro il file; toccando una foto si apre la versione grande su Flickr (serve la rete).</footer>
</div>
<script>
document.documentElement.classList.add('js');
document.getElementById('cerca').addEventListener('input',function(){{
  var q=this.value.trim().toLowerCase();
  document.querySelectorAll('#home [data-q]').forEach(function(c){{c.hidden=!!q&&c.dataset.q.indexOf(q)<0;c.style.display=c.hidden?'none':''}});
  document.querySelectorAll('#home .squadra').forEach(function(s){{var r=s.nextElementSibling;var vis=[].some.call(r.children,function(c){{return !c.hidden}});s.style.display=r.style.display=vis?'':'none'}});
}});
document.addEventListener('click',function(ev){{
  var b=ev.target.closest('[data-f]');if(!b)return;
  var v=b.closest('.vista'),f=b.dataset.f;
  v.querySelectorAll('[data-f]').forEach(function(x){{x.setAttribute('aria-pressed',x===b)}});
  v.querySelectorAll('.foto').forEach(function(x){{x.hidden=f!=='tutte'&&x.dataset.t!==f}});
}});
</script>
</body></html>
""".replace(f"{d['viste']:,}", f"{d['viste']:,}".replace(',', '.'))
p = OUT / 'archivio-foto-futsal.html'
p.write_text(pagina, encoding='utf-8')
print(f"{p} {p.stat().st_size / 1e6:.1f} MB (immagini {peso / 1e6:.1f} MB), giocatori {len(con)}, viste {len(viste)}")
