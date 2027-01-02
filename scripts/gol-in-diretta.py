#!/usr/bin/env python3
"""
I gol in diretta: guarda le partite in corso sul sito della FSGC e, a ogni gol
nuovo, fa la sua storia (scripts/storie-gol.mjs).

La FSGC aggiorna la pagina della partita mentre si gioca: punteggio, marcatore
e minuto ci sono gia' durante la gara (verificato il 24/10 su Murata-Domagnano
e Fiorentino-Cailungo); i cambi arrivano dopo il fischio. Qui si legge la pagina
ogni minuto con gli stessi strumenti dell'import (scripts/importa-fsgc.py).

Con --pubblica ogni storia passa a scripts/pubblica-storia.mjs, che la mette
su Instagram solo se la variabile STORIE_GOL e' «on» (altrimenti e' una prova).
Con --dati-db i dati del database (aderenti, possesso) si rileggono ogni mezz'ora.

    python3 scripts/gol-in-diretta.py --dati db.json --uscita /tmp/gol
    python3 scripts/gol-in-diretta.py --dati-db --pubblica --per 19000    (su GitHub)

Gli autogol non diventano storie (Alex, 13/12).
Con --avvisa ogni gol nuovo (non gli autogol) diventa anche una notifica per
chi ha il marcatore fra i titolari (052, Alex 04/11).

Con --live quello che si legge (punteggio, titolari, eventi, cambi) va anche
nella tabella partite_live (083, Alex 01/12): l'app ne fa i risultati e i
fantapunti provvisori in diretta. Si scrive solo quando qualcosa cambia, e
solo per le partite del campionato (fsgc.calendario() legge quello).

OGNI GOL DELLA GIORNATA HA LA SUA STORIA (Alex, 20/11: «le storie dei gol
valgono come eccezione, bisogna pubblicare ogni storia relativa a ogni gol»):
sono fuori dal limite di una storia al giorno. Se Instagram rifiuta una
pubblicazione (ERRORE), la storia non si perde: resta in stato['da_pubblicare']
e si ritenta a ogni giro, fino a RITENTA volte; storie_pubblicate impedisce i
doppioni.

Righe che scrive: STORIA, AVVISO, PUBBLICATA/PROVA/GIA' FATTA/TETTO (dalla
pubblicazione), RITENTA, ANNULLATO (un gol sparito dalla pagina), ATTESA (punteggio
cambiato ma marcatore non ancora scritto), DUBBIO MARCATORE (chi risulta autore
anche dell'assist, o un gol con l'icona sbagliata: niente storia), CORRETTO (la
FSGC ha cambiato il marcatore di una storia gia' uscita: se ne fa una giusta),
ERRORE, FINE. In pagine/ l'HTML di ogni partita a ogni cambio dei gol.
"""
import argparse, importlib.util, json, pathlib, shutil, subprocess, sys, time
from datetime import datetime

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from trasferiti import club_di  # noqa: E402

RADICE = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('fsgc', RADICE / 'scripts' / 'importa-fsgc.py')
fsgc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fsgc)

# Dieci minuti prima del calcio d'inizio, fino a tre ore e mezza dopo. Tre e
# mezza e non due e mezza: l'orario della FSGC porta il fuso scritto a mano
# (+02:00 anche dopo il ritorno all'ora solare, 25/10), e un'ora di scarto
# lascerebbe scoperto il secondo tempo.
PRIMA = 10 * 60
DOPO = 210 * 60
DUBBIO = 10 * 60      # dopo tanto un gol che il risultato FSGC non comprende esce lo stesso
RITENTA = 15          # tentativi di pubblicazione per storia, uno per giro
# MARCATORE FERMO (29/11, 10ª): in diretta la FSGC scrive a volte il nome
# sbagliato e lo corregge dopo uno o due minuti (Bonetti → Babboni, Contadini
# → Nanni, Pastorelli → Pieri; il 22/11 di nuovo Pastorelli → Pieri). Un giro
# solo, 15 secondi, non bastava: ora il gol esce quando marcatore e minuto
# sono rimasti uguali per STABILE secondi.
STABILE = 3 * 60
CORREZIONI = 2        # storie corrette al massimo per gol, se la FSGC cambia ancora il marcatore


def brucia(stato, v):
    """Il nome di una storia gia' usato (gol tolto o marcatore corretto): il
    gol vero che poi lo riprende esce con un suffisso, -r1, -r2. Prima si
    crea il dizionario e poi si legge: nell'ordine inverso, il primo gol
    tolto della stagione faceva cadere il turno (29/11, KeyError 'bruciati')."""
    bruciati = stato.setdefault('bruciati', {})
    bruciati[v] = bruciati.get(v, 0) + 1
    return bruciati[v]


def fermi(stato, chiave, gol, ora, attesa=STABILE):
    """
    Quali gol della partita hanno marcatore e minuto fermi da almeno
    `attesa` secondi. gol: chiave stabile (squadra-n) → impronta
    (partita-minuto-giocatore). Un'impronta che cambia riparte da zero.
    """
    impronte = stato.setdefault('impronte', {})
    for v in [v for v in impronte if v.startswith(chiave + '-') and v not in gol]:
        impronte.pop(v)
    pronti = set()
    for x, impronta in gol.items():
        vecchia = impronte.get(x)
        if not vecchia or vecchia[0] != impronta:
            impronte[x] = [impronta, ora]
        elif ora - vecchia[1] >= attesa:
            pronti.add(x)
    return pronti


def controllo_marcatore(t, pid, minuto, tipo):
    """
    L'ultimo controllo prima della storia: il giocatore deve essere autore di
    un evento «goal» (o «own_goal») a quel minuto, e non dell'assist dello
    stesso gol. Torna None se va bene, altrimenti il motivo.
    """
    if not any(e == [pid, minuto, tipo] for e in t['eventi']):
        return f'{pid} non ha un evento {tipo} al {minuto}\''
    if tipo == 'goal' and any(e == [pid, minuto, 'assist'] for e in t['eventi']):
        return f'{pid} risulta anche autore dell\'assist al {minuto}\''
    for s in t.get('sospetti', []):
        if s[0] == pid and s[1] == minuto:
            return f'{pid} al {minuto}\': {s[2]} con {s[3]}'
    return None


def corretti(stato, chiave, dettagli, visti):
    """
    I gol gia' usciti con un marcatore che ora la pagina cambia. Il gol torna
    da fare con il nome bruciato: esce una storia nuova, giusta (al massimo
    CORREZIONI volte per gol). Torna le righe CORRETTO per il log.
    """
    usciti = stato.setdefault('usciti', {})
    righe = []
    for x in list(visti):
        if x not in dettagli or x not in usciti:
            continue
        prima, ora_pid = usciti[x], dettagli[x][0]
        if prima == ora_pid:
            continue
        n = stato.get('bruciati', {}).get(x, 0)
        if n >= CORREZIONI:
            if usciti.get(x + '!') != ora_pid:
                righe.append(f'CORRETTO {x}: {prima} → {ora_pid}, troppe correzioni, niente storia nuova')
                usciti[x + '!'] = ora_pid
            continue
        brucia(stato, x)
        visti.remove(x)
        usciti.pop(x)
        righe.append(f'CORRETTO {x}: storia uscita con {prima}, la FSGC ora scrive {ora_pid}: rifaccio la storia')
    return righe


def pubblica(jpg, id_storia, ia=False):
    """Una storia su Instagram (scripts/pubblica-storia.mjs). Torna la riga
    della pubblicazione e se va ritentata: si' solo per un errore, non per
    PUBBLICATA, PROVA, GIA' FATTA o TETTO."""
    p = subprocess.run(['node', str(RADICE / 'scripts' / 'pubblica-storia.mjs'), str(jpg), id_storia] + (['--ia'] if ia else []),
                       capture_output=True, text=True)
    riga = p.stdout.strip() or p.stderr.strip()[-300:] or 'ERRORE pubblicazione senza risposta'
    fatta = riga.startswith(('PUBBLICATA', 'PROVA', "GIA' FATTA", 'TETTO'))
    return riga, not fatta


def dice(*a):
    print(*a, flush=True)


def avvisa_gol(tag, giocatore, giornata, minuto):
    """La notifica «Gol di X!» a chi ha il marcatore fra i titolari della
    giornata (052). La spedisce la funzione del promemoria, che chiede al
    database chi avvisare e segna l'avviso: lo stesso gol non parte due volte
    neanche se il turno riparte. Senza URL o token non fa niente e lo dice."""
    import os, urllib.request
    url = ''.join(os.environ.get('SUPABASE_FUNCTIONS_URL', '').split()).rstrip('/')
    token = ''.join(os.environ.get('PROMEMORIA_TOKEN', '').split())
    nome = ''.join(os.environ.get('PROMEMORIA_FUNZIONE', '').split()) or 'promemoria'
    if not url or not token:
        return f'AVVISO saltato {tag}: SUPABASE_FUNCTIONS_URL o PROMEMORIA_TOKEN mancanti'
    corpo = json.dumps({'tipo': 'gol', 'tag': tag, 'giocatore': giocatore, 'giornata': giornata, 'minuto': minuto}).encode()
    req = urllib.request.Request(f'{url}/{nome}', data=corpo, method='POST',
                                 headers={'x-promemoria-token': token, 'content-type': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return f'AVVISO {tag} {r.status} {r.read().decode()[:200]}'
    except Exception as e:
        return f'AVVISO ERRORE {tag}: {e}'


def url_supabase():
    """L'indirizzo del database: lo stesso dell'app (src/config.js), o SUPABASE_URL."""
    import os, re
    u = ''.join(os.environ.get('SUPABASE_URL', '').split())
    if u:
        return u.rstrip('/')
    m = re.search(r"SUPABASE_URL\s*=\s*'([^']+)'", (RADICE / 'src' / 'config.js').read_text())
    return m.group(1).rstrip('/') if m else ''


def riga_live(c, t):
    """La riga di partite_live (083) per una partita: quello che la FSGC dice adesso."""
    return {'giornata': c['g'], 'casa': c['casa'], 'ospite': c['ospite'], 'gc': c['gc'], 'go': c['go'],
            'stato': 'finished' if t.get('stato') == 'finished' else 'live',
            'referto': {'titolari': t.get('titolari') or [[], []], 'eventi': t.get('eventi') or [],
                        'cambi': t.get('cambi') or []}}


def scrivi_live(riga):
    """La scrive (o la aggiorna) con la chiave di servizio. Torna la riga da stampare."""
    import os, urllib.request
    chiave = ''.join(os.environ.get('SUPABASE_SERVICE_KEY', '').split())
    url = url_supabase()
    tag = f"{riga['giornata']}-{riga['casa']}-{riga['ospite']}"
    if not chiave or not url:
        return f'LIVE saltata {tag}: SUPABASE_SERVICE_KEY mancante'
    corpo = json.dumps({**riga, 'aggiornato_at': datetime.now().astimezone().isoformat()}).encode()
    req = urllib.request.Request(f'{url}/rest/v1/partite_live?on_conflict=giornata,casa,ospite', data=corpo, method='POST',
                                 headers={'apikey': chiave, 'authorization': f'Bearer {chiave}', 'content-type': 'application/json',
                                          'prefer': 'resolution=merge-duplicates,return=minimal'})
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            return f"LIVE {tag} {riga['gc']}-{riga['go']} {riga['stato']} ({len(riga['referto']['eventi'])} eventi) {r.status}"
    except Exception as e:
        return f'LIVE ERRORE {tag}: {e}'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--uscita', default=str(RADICE / 'social' / 'gol' / 'diretta'))
    ap.add_argument('--dati', default=None)
    ap.add_argument('--ogni', type=int, default=60)
    ap.add_argument('--anche-vecchi', action='store_true', help='fa la storia anche dei gol gia\' segnati alla partenza')
    ap.add_argument('--dati-db', action='store_true', help='rilegge aderenti e possesso dal database (scripts/dati-storie.mjs)')
    ap.add_argument('--pubblica', action='store_true')
    ap.add_argument('--avvisa', action='store_true', help='notifica il gol a chi ha il marcatore fra i titolari (052)')
    ap.add_argument('--live', action='store_true', help='scrive punteggio e referto parziale in partite_live (083), per l\'app')
    ap.add_argument('--per', type=int, default=0, help='secondi, poi esce: su GitHub il turno dopo prende il posto')
    ap.add_argument('--foto', action='store_true', help='storie con la foto FSGC del marcatore o della squadra (scripts/foto_gol.py)')
    ap.add_argument('--stabile', type=int, default=STABILE, help='secondi di marcatore fermo prima della storia')
    a = ap.parse_args()
    avvio = time.time()
    letti_db = 0
    uscita = pathlib.Path(a.uscita)
    uscita.mkdir(parents=True, exist_ok=True)
    stato_f = uscita / 'stato.json'
    stato = json.loads(stato_f.read_text()) if stato_f.exists() else {'visti': {}, 'n': 0, 'attese': []}
    stato.setdefault('da_pubblicare', [])     # [jpg, id, tentativi, ia]: pubblicazioni fallite da ritentare
    idx = fsgc.indice_giocatori()
    # Le foto (Alex, 7/11): quelle scelte a mano in social/gol/foto-giocatori.json
    # e foto-squadre.json. Se qualcosa va storto si va avanti con la grafica di
    # prima: una storia senza foto e' meglio di nessuna storia.
    FG, giocatori, articoli = None, {}, []
    if a.foto:
        try:
            spec_f = importlib.util.spec_from_file_location('foto_gol', RADICE / 'scripts' / 'foto_gol.py')
            FG = importlib.util.module_from_spec(spec_f); spec_f.loader.exec_module(FG)
            giocatori = FG.giocatori()
        except Exception as e:
            dice('ERRORE foto:', e); FG = None
    primo = True
    while True:
        ora = time.time()
        if a.per and ora - avvio > a.per:
            dice('FINE turno finito')
            break
        if a.dati_db and ora - letti_db > 1800:
            a.dati = str(uscita / 'dati.json')
            subprocess.run(['node', str(RADICE / 'scripts' / 'dati-storie.mjs'), a.dati])
            letti_db = ora
        try:
            cal = fsgc.calendario()
        except Exception as e:
            dice('ERRORE calendario FSGC:', e)
            time.sleep(a.ogni)
            continue
        quando = lambda c: datetime.fromisoformat(c['quando']).timestamp()
        oggi = [c for c in cal if c['url'] and c['quando'] and abs(quando(c) - ora) < 12 * 3600]
        vive = [c for c in oggi if quando(c) - PRIMA <= ora <= quando(c) + DOPO]
        if not vive and all(ora > quando(c) + DOPO for c in oggi) and not stato['da_pubblicare']:
            dice('FINE nessuna partita in corso o in arrivo')
            break
        # le storie che Instagram ha rifiutato al giro prima
        resta = []
        for jpg, id_storia, n, *ia in stato['da_pubblicare']:
            ia = bool(ia and ia[0])
            if not pathlib.Path(jpg).exists():
                dice('ERRORE', id_storia, 'storia da ritentare senza file (turno nuovo): persa')
                continue
            riga, ancora = pubblica(jpg, id_storia, ia)
            dice('RITENTA', n + 1, riga)
            if ancora and n + 1 < RITENTA:
                resta.append([jpg, id_storia, n + 1, ia])
            else:
                pathlib.Path(jpg).unlink(missing_ok=True)
        stato['da_pubblicare'] = resta
        for c in vive:
            chiave = f"{c['g']}-{c['casa']}-{c['ospite']}"
            try:
                html = fsgc.prendi(c['url'])
                t = fsgc.tabellino(c['url'], idx, (c['casa'], c['ospite']), html=html)
            except Exception as e:
                dice('ERRORE', chiave, e)
                continue
            # La diretta nell'app (083): solo se e' cambiato qualcosa dall'ultima
            # scrittura, e mai prima del calcio d'inizio (la pagina dice 0-0 e
            # le probabili non sono titolari).
            if a.live and (t.get('stato') in ('live', 'finished') or ora >= quando(c)) and c['gc'] is not None:
                riga = riga_live(c, t)
                firma = json.dumps(riga, sort_keys=True)
                if stato.setdefault('live', {}).get(chiave) != firma:
                    esito = scrivi_live(riga)
                    dice(esito)
                    if not esito.startswith(('LIVE ERRORE', 'LIVE saltata')):
                        stato['live'][chiave] = firma
            ref = {'g': c['g'], 'casa': c['casa'], 'ospite': c['ospite'], 'arbitro': t.get('arbitro'),
                   'titolari': t.get('titolari'), 'eventi': t['eventi'], 'cambi': t.get('cambi', [])}
            # CHI e' un gol: l'n-esimo della sua squadra in quella partita. Non
            # il minuto ne' il marcatore: la FSGC li corregge a partita in
            # corso (24/10, Murata-Domagnano: il 2-1 scritto al 68', poi al 67')
            # e con loro nella chiave la correzione sembrava un gol nuovo, con
            # una seconda storia. Il minuto e il marcatore restano nella storia.
            gol, conta, dettagli = {}, {}, {}
            for m, pid, tipo in sorted((m, pid, tipo) for pid, m, tipo in t['eventi'] if tipo in ('goal', 'own_goal')):
                suo = club_di(pid, c['g'], t, c['casa'], c['ospite'])
                sq = suo if tipo == 'goal' else (c['ospite'] if suo == c['casa'] else c['casa'])
                conta[sq] = conta.get(sq, 0) + 1
                gol[f"{chiave}-{sq}-{conta[sq]}"] = f"{chiave}-{m}-{pid}"
                dettagli[f"{chiave}-{sq}-{conta[sq]}"] = (pid, m, tipo)
            # La pagina com'era a ogni cambio dei gol, negli artefatti del
            # lavoro: se una storia esce sbagliata si rilegge la pagina di quel
            # momento con tabellino(..., html=) invece di indovinare (29/11).
            firma_gol = sorted(gol.values())
            if stato.setdefault('firme', {}).get(chiave) != firma_gol:
                stato['firme'][chiave] = firma_gol
                pagine = uscita / 'pagine'
                pagine.mkdir(exist_ok=True)
                (pagine / f"{chiave}-{datetime.now().strftime('%H%M%S')}.html").write_text(html, encoding='utf-8')
            visti = stato['visti'].setdefault(chiave, [])
            for v in [v for v in visti if v not in gol]:
                dice('ANNULLATO', v)
                visti.remove(v)
                stato.setdefault('usciti', {}).pop(v, None)
                # 21/11: la storia del gol tolto e' gia' in storie_pubblicate col
                # suo nome (squadra-n), e il gol vero che poi prende quel nome
                # veniva scartato come «gia' fatta» (Benincasa, Virtus 0-2).
                # Il nome bruciato riparte con un suffisso.
                brucia(stato, v)
            for riga in corretti(stato, chiave, dettagli, visti):
                dice(riga)
            nuovi = [x for x in gol if x not in visti]
            if primo and not a.anche_vecchi:
                visti.extend(nuovi)
                nuovi = []
            # Alex, 21/11 («cerca di non sbagliare piu'»): la FSGC aveva scritto
            # per qualche minuto due gol della Virtus (10' e 20') col risultato
            # fermo sullo 0-1, ed e' uscita la storia di una doppietta mai
            # esistita. Ora un gol esce solo se (1) marcatore e minuto sono
            # fermi da STABILE secondi (29/11: un giro solo non bastava),
            # (2) il marcatore e' autore di un «goal» e non dell'assist
            # (controllo_marcatore) e (3) il risultato FSGC della sua squadra lo
            # comprende. Se il risultato non torna per DUBBIO secondi esce lo
            # stesso: meglio tardi che perso.
            stabili = fermi(stato, chiave, gol, ora, a.stabile)
            dubbi = stato.setdefault('dubbi', {})
            for v in [v for v in dubbi if v.startswith(chiave + '-') and v not in gol]:
                dubbi.pop(v)
            tetto = {c['casa']: c['gc'], c['ospite']: c['go']}
            pronti = []
            for x in nuovi:
                sq, n = x.split('-')[-2], int(x.split('-')[-1])
                if x not in stabili:
                    continue                  # marcatore e minuto non ancora fermi da STABILE secondi
                pid, m, tipo = dettagli[x]
                motivo = controllo_marcatore(t, pid, m, tipo)
                if motivo:
                    segnati_dubbi = stato.setdefault('marcatori_dubbi', {})
                    if segnati_dubbi.get(x) != motivo:
                        segnati_dubbi[x] = motivo
                        dice('DUBBIO MARCATORE', x, motivo, ': niente storia finche\' non torna')
                    continue
                if tetto.get(sq) is not None and n > tetto[sq]:
                    da = dubbi.setdefault(x, ora)
                    if da == ora:
                        dice('ATTESA', x, f"risultato FSGC {c['gc']}-{c['go']}: il gol non torna, aspetto")
                    if ora - da < DUBBIO:
                        continue
                dubbi.pop(x, None)
                pronti.append(x)
            nuovi = pronti
            segnati = (c['gc'] or 0) + (c['go'] or 0)
            if segnati > len(gol) and f"{chiave}-{segnati}" not in stato['attese']:
                stato['attese'].append(f"{chiave}-{segnati}")
                dice('ATTESA', chiave, f"{c['gc']}-{c['go']}", 'marcatore non ancora scritto')
            if nuovi and a.avvisa:
                for x in nuovi:
                    pid, m, tipo = dettagli[x]
                    if tipo == 'goal':      # l'autogol no: non si festeggia un malus
                        dice(avvisa_gol(x, pid, c['g'], m))
            # Alex, 13/12 («per autogoal non storia»): l'autogol non diventa una
            # storia. Si segna come visto, cosi' non torna al giro dopo; conta
            # lo stesso nel risultato e nel numero dei gol della squadra.
            for x in [x for x in nuovi if dettagli[x][2] != 'goal']:
                dice('AUTOGOL, niente storia', x)
                visti.append(x)
                nuovi.remove(x)
            if nuovi:
                f = uscita / f'{chiave}.json'
                f.write_text(json.dumps(ref, ensure_ascii=False))
                chi = {gol[x]: x for x in nuovi}      # id della storia -> chiave stabile
                cmd = ['node', str(RADICE / 'scripts' / 'storie-gol.mjs'), '--referto', str(f), '--solo', ','.join(chi),
                       '--n', str(stato['n']), '--uscita', str(uscita)] + (['--dati', a.dati] if a.dati else [])
                if FG:
                    mappa = {}
                    for x in nuovi:
                        pid, m, tipo = dettagli[x]
                        sq = x.split('-')[-2]          # la squadra che ha segnato (l'autogol vale per l'altra)
                        # Lo sfondo e' SEMPRE una foto (Alex, 20/11: «lo sfondo deve essere
                        # sempre della squadra o del ragazzo che ha fatto gol»): prima il
                        # marcatore, poi la sua squadra se quella non si scarica. La grafica
                        # senza foto resta solo se non si scarica niente.
                        scelte = []
                        usate = stato.setdefault('foto_usate', {}).setdefault(str(c['g']), [])
                        try:
                            # Prima il poster del marcatore (Alex, 20/12), poi come sempre.
                            scelte = [FG.poster_per(pid) if tipo == 'goal' else None,
                                      FG.foto_per(pid, articoli, giocatori, usate) if tipo == 'goal' else None,
                                      FG.foto_squadra(sq, articoli, giocatori)]
                        except Exception as e:
                            dice('ERRORE foto', x, e)
                        visti_f = set()
                        for sc in scelte:
                            if not sc or sc['id'] in visti_f:
                                continue
                            visti_f.add(sc['id'])
                            try:
                                mappa[gol[x]] = {'file': FG.scarica(sc, uscita), 'credito': sc['credito'],
                                                 'centro': sc.get('centro', 0.5), 'tipo': sc['tipo'],
                                                 'sfocata': sc.get('sfocata', False),
                                                 **{k: sc[k] for k in ('testo', 'accento', 'sotto', 'targa') if k in sc}}
                                if sc['tipo'] == 'giocatore':
                                    usate.append(sc['id'])
                                break
                            except Exception as e:
                                dice('ERRORE foto', x, sc.get('tipo'), e)
                    if mappa:
                        mf = uscita / f'{chiave}-foto.json'
                        mf.write_text(json.dumps(mappa, ensure_ascii=False))
                        cmd += ['--foto-map', str(mf)]
                r = subprocess.run(cmd, capture_output=True, text=True)
                senza_foto = False
                for riga in r.stdout.splitlines():
                    if not riga.startswith('STORIA'):
                        continue
                    dice(riga)
                    # Alex, 20/11: «pubblica sempre con foto». Con --foto una
                    # storia senza foto non esce: il gol resta da fare e si
                    # riprova al giro dopo (la foto magari ora si scarica).
                    if a.foto and '[foto]' not in riga and '[poster]' not in riga:
                        dice('SENZA FOTO, non pubblicata: riprovo al giro dopo')
                        senza_foto = True
                        continue
                    if a.pubblica:
                        jpg = pathlib.Path(riga.split()[1])
                        id_storia = chi.get(jpg.stem, jpg.stem)
                        if id_storia in stato.get('bruciati', {}):
                            id_storia += f"-r{stato['bruciati'][id_storia]}"
                        ia = '[foto]' not in riga and '[poster]' not in riga
                        esito, ancora = pubblica(jpg, id_storia, ia)
                        dice(esito)
                        if ancora:
                            # una copia in ritenta/, che la cache di GitHub passa al turno dopo
                            copia = uscita / 'ritenta' / jpg.name
                            copia.parent.mkdir(exist_ok=True)
                            shutil.copyfile(jpg, copia)
                            stato['da_pubblicare'].append([str(copia), id_storia, 1, ia])
                if r.returncode:
                    dice('ERRORE storia', chiave, r.stderr.strip()[-300:])
                elif senza_foto:
                    pass
                else:
                    visti.extend(nuovi)
                    stato['n'] += len(nuovi)
                    for x in nuovi:           # con che marcatore e' uscita: se la FSGC lo cambia, si rifa'
                        stato.setdefault('usciti', {})[x] = dettagli[x][0]
        stato_f.write_text(json.dumps(stato))
        primo = False
        time.sleep(a.ogni)


if __name__ == '__main__':
    main()
