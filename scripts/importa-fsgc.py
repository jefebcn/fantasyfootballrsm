#!/usr/bin/env python3
"""
Calendario, risultati, stadi, formazioni ed eventi dal sito della FSGC.

Perché qui e non da Transfermarkt: è la fonte autorevole, pubblica l'intero
calendario (26 giornate, non solo quelle giocate), riporta gli stadi veri e
la cronaca minuto per minuto con il link al giocatore — e non blocca per
indirizzo IP dopo quaranta richieste.

Due passaggi:
  1. la pagina del campionato (una richiesta) → calendario, risultati, stadi
  2. la pagina di ogni partita giocata → formazioni ed eventi

Produce src/calendario-dati.js e src/eventi-dati.js.
Da rilanciare ogni settimana. Salva a ogni partita e riprende da dove si è
interrotto, così un'interruzione non costa il lavoro già fatto.

    python3 scripts/importa-fsgc.py
"""
import json, re, subprocess, sys, time, unicodedata, pathlib
from datetime import datetime
from zoneinfo import ZoneInfo

BASE = 'https://www.fsgc.sm'
CAMPIONATO = f'{BASE}/it/campionato/campionato-sammarinese/1'
# La Coppa Titano (Coppa Fantatitano, 21/11): stessa forma di pagina, «Giornata N»
# per turno. I suoi tabellini vanno in src/coppa-dati.js, mai fra quelli del campionato.
COPPA = f'{BASE}/it/campionato/coppa-titano/2'
RADICE = pathlib.Path(__file__).resolve().parent.parent
PAUSA = 2.0
TENTATIVI = 4

# I nomi con cui la FSGC chiama le società → i nostri id
CLUB = {
    'Folgore': 'folgore', 'Murata': 'murata', 'Juvenes-Dogana': 'juvenes', 'Juvenes Dogana': 'juvenes',
    'Faetano': 'faetano', 'San Marino Academy': 'academy', 'Fiorentino': 'fiorentino',
    'Cailungo': 'cailungo', 'Domagnano': 'domagnano', 'Cosmos': 'cosmos',
    'Libertas': 'libertas', 'San Giovanni': 'sangiovanni', 'Tre Penne': 'trepenne',
    'Tre Fiori': 'trefiori', 'Pennarossa': 'pennarossa', 'Virtus': 'virtus',
    'La Fiorita': 'lafiorita',
}
RUOLI = {'Portiere': 'P', 'Difensore': 'D', 'Centrocampista': 'C', 'Attaccante': 'A'}
# Extra della FSGC che sono un giocatore del listone scritto con una lettera
# diversa, dove il confronto delle parole non basta. Slug FSGC -> id nostro.
#   Piscitella: «Giammario» per Transfermarkt, «Gianmario» per la FSGC (17/10,
#   segnalato da un utente: era in vendita due volte, i voti al doppione).
#   Ceccaroni: «Giacomo» per Transfermarkt, «Gianmarco» per la FSGC; Caverzan:
#   «Caverzani» per Transfermarkt, «Caverzan» sulla maglia e per la FSGC (Alex,
#   20/12: stesso ruolo, stessa eta', i voti andavano alla riga che non aveva
#   quasi nessuno in rosa).
STESSA_PERSONA = {'piscitella-gianmario': 'virtus_14',
                  'Gianmarco-Ceccaroni': 'murata_7',
                  'Thomas-Caverzan': 'sangiovanni_9', 'caverzan-thomas': 'sangiovanni_9'}


ROMA = ZoneInfo('Europe/Rome')


def ora_italiana(anno, mese, giorno, hhmm):
    """L'orario del calendario FSGC e' quello di San Marino: col fuso di quel
    giorno. Prima era «+02:00» fisso, giusto solo d'estate: dal 25/10, con
    l'ora solare, ogni partita risultava un'ora prima e la formazione si
    chiudeva alle 20:05 per una partita delle 21:15."""
    return datetime.strptime(f'{anno}-{mese}-{giorno} {hhmm}', '%Y-%m-%d %H:%M').replace(tzinfo=ROMA).isoformat()


def prendi(url):
    ultimo = ''
    for t in range(TENTATIVI):
        r = subprocess.run(['curl', '-sS', '--fail', '-L', '-m', '40', url], capture_output=True)
        if r.returncode == 0:
            return r.stdout.decode('utf-8', 'replace')
        ultimo = r.stderr.decode()[:120]
        if t < TENTATIVI - 1:
            time.sleep(5 * (2 ** t))
    raise RuntimeError(f'non scaricabile: {ultimo}')


def senza_accenti(s):
    return ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn')


def chiavi(nome):
    """
    Due chiavi per lo stesso nome, perché le due fonti lo scrivono diverso:
    la FSGC usa a volte «cognome-nome» e a volte il contrario, e fonde o separa
    i cognomi composti («depaoli» contro «De Paoli», «dangeli» contro «D'Angeli»).
    La prima chiave è l'insieme ordinato delle parole, la seconda tutte le
    lettere di seguito: la seconda cattura quelle differenze di scrittura.
    """
    pulito = re.sub(r'[^a-z\s]', ' ', senza_accenti(str(nome)).lower())
    parole = [w for w in pulito.split() if w]
    return tuple(sorted(w for w in parole if len(w) > 1)), ''.join(sorted(''.join(parole)))


def calendario(url=CAMPIONATO):
    from bs4 import BeautifulSoup
    s = BeautifulSoup(prendi(url), 'lxml')
    fuori = []
    for t in s.select('table'):
        intestazione = ' '.join(x.get_text(' ', strip=True) for x in t.select('tr')[:1])
        if 'Squadra in Casa' not in intestazione or 'Stadio' not in intestazione:
            continue
        prev = t.find_previous(string=re.compile(r'Giornata\s*\d+'))
        m = re.search(r'Giornata\s*(\d+)', str(prev)) if prev else None
        if not m:
            continue
        g = int(m.group(1))
        for tr in t.select('tr'):
            tds = tr.find_all('td')
            if len(tds) < 5 or tds[0].get_text(strip=True) == 'Data':
                continue
            c = [re.sub(r'\s+', ' ', x.get_text(' ', strip=True)) for x in tds]
            casa, osp = CLUB.get(c[1]), CLUB.get(c[3])
            if not (casa and osp):
                print(f'  ATTENZIONE: società sconosciuta: {c[1]} / {c[3]}', file=sys.stderr)
                continue
            ris = None if rimandata(c[0]) else re.match(r'^(\d+)\s*-\s*(\d+)$', c[2].strip())
            quando = re.match(r'(\d{2})/(\d{2})/(\d{4})\s+(\d{2}:\d{2})', c[0])
            iso = ora_italiana(quando.group(3), quando.group(2), quando.group(1), quando.group(4)) if quando else None
            a = tr.select_one('a[href*="/it/partita/"]')
            fuori.append({'g': g, 'casa': casa, 'ospite': osp, 'quando': iso,
                          'stadio': None if c[4] in ('TBD', '') else c[4],
                          'gc': int(ris.group(1)) if ris else None,
                          'go': int(ris.group(2)) if ris else None,
                          'url': a['href'] if a else None,
                          'rimandata': rimandata(c[0])})
    return fuori


def rimandata(data):
    """
    Se la FSGC segna la partita come rimandata o sospesa, sotto la data nel
    calendario («25/11/2026 20:45 Rimandato»).

    Il 25/11 Domagnano-Tre Fiori (quarti di Coppa Titano) e' stata rimandata
    sull'1-0: il calendario scriveva «Rimandato» col punteggio del momento, la
    pagina della partita «Concluso». L'import l'ha presa per finita e la Coppa
    Fantatitano contava i voti di quella partita mai finita. Una partita cosi'
    non ha risultato: si gioca (o si ricomincia) al recupero.
    """
    return bool(re.search(r'\b(rimandat|sospes|annullat)', data or '', re.I))


def stato_partita(html):
    """
    Lo stato che la FSGC scrive sopra il risultato: 'finished' (Concluso),
    'live', 'scheduled' (In programma)... None se la pagina non lo dice.

    Serve perché la pagina del campionato, durante la partita, mostra il
    punteggio di quel momento come se fosse il finale: niente lo distingue.
    """
    for classi in re.findall(r'<small\b[^>]*\bclass="([^"]*\btext-uppercase\b[^"]*)"', html):
        stato = next((c[5:] for c in classi.split() if c.startswith('text-') and c != 'text-uppercase'), None)
        if stato:
            return stato
    return None


FINE_SICURA = 3 * 3600        # stato illeggibile: dal calcio d'inizio, a partita finita di sicuro
FSGC_DIMENTICA = 24 * 3600    # «Live» ancora dopo un giorno: la FSGC non l'ha chiusa
RICONTROLLO = 48 * 3600       # una partita finita si riscarica per due giorni dal calcio d'inizio


def gol_nel_tabellino(fatto):
    """I gol scritti nel tabellino (autogol compresi): devono fare il risultato."""
    return sum(1 for e in (fatto or {}).get('eventi', []) if e[2] in ('goal', 'own_goal'))


def da_riscaricare(fatto, quando, ora, attesi=None):
    """
    Se un tabellino gia' in archivio va scaricato di nuovo.

    La FSGC il referto lo completa DOPO il fischio finale: l'11 ottobre le tre
    partite della domenica erano «Concluso» alle 16:50 con gol e titolari ma
    senza un cambio, e i cambi sono arrivati dopo. L'archivio (data/tabellini.json,
    conservato fra un lavoro e l'altro dalla cache di GitHub) non le
    riscaricava piu': chi era entrato dalla panchina restava senza voto. E un
    giocatore nuovo, aggiunto al listino al giro dopo, non entrava mai nei
    titolari gia' letti.

    Quindi: si riscarica cio' che non e' finito, e per due giorni dal calcio
    d'inizio anche cio' che lo e'. Due giorni bastano (domenica 15:00 →
    martedi' 15:00) e finiscono prima della chiusura della giornata.
    """
    if not (fatto or {}).get('finita'):
        return True
    # attesi: i gol del risultato nel calendario (casa + ospite). Se il
    # tabellino in archivio non li ha, la FSGC ha corretto il referto dopo:
    # il 25/11 La Fiorita-Cosmos (quarti di coppa) e' stata letta 0-0 e senza
    # gol, poi la FSGC ha scritto lo 0-1 di Guidotti; il calendario si e'
    # aggiornato, il tabellino no (gol e assist senza voto nella Coppa
    # Fantatitano). Si riscarica una volta per risultato: 'attesi' nel
    # tabellino dice con quale risultato e' stato letto, cosi' una partita
    # data a tavolino (risultato senza gol nel referto) non si riscarica a ogni giro.
    if attesi is not None and gol_nel_tabellino(fatto) != attesi and fatto.get('attesi') != attesi:
        return True
    if not quando:
        return False
    from datetime import datetime
    if ora - datetime.fromisoformat(quando).timestamp() < RICONTROLLO:
        return True
    # Un referto letto quando qualcuno dei suoi giocatori non era nel listone
    # quel giocatore lo ha perso: l'extra nasce nello stesso giro, ma il
    # tabellino era gia' scritto senza di lui. Il 13/10 la Folgore della 5ª
    # aveva dieci titolari, con l'undicesimo e il dodicesimo gia' fra gli
    # extra da due giorni. Si riprova finche' la giornata e' aperta.
    return bool(fatto.get('mancanti')) and ora < chiusura(quando)


def chiusura(quando):
    """Il martedi' alle 20:00 dopo la partita, all'ora di San Marino: da li' la giornata e' congelata."""
    from datetime import datetime, timedelta
    k = datetime.fromisoformat(quando)
    giorni = (1 - k.weekday()) % 7 or (7 if k.hour >= 20 else 0)
    return (k + timedelta(days=giorni)).replace(hour=20, minute=0, second=0, microsecond=0).timestamp()


def finita(quando, stato, ora):
    """
    Se il risultato di una partita si può prendere per buono.

    L'11 ottobre il giro delle 15:00 ha salvato le tre partite della domenica
    0-0, 0-0, 0-0 al calcio d'inizio, e quello delle 15:20 1-0: per l'app erano
    risultati finali, la 5ª giornata risultava giocata per intero mentre si
    giocava. Il punteggio vale solo quando la FSGC scrive «Concluso»; se la
    pagina non lo dice si aspetta che la partita sia finita di sicuro.
    """
    if stato == 'finished':
        return True
    if not quando:
        return stato != 'live'
    from datetime import datetime
    passate = ora - datetime.fromisoformat(quando).timestamp()
    return passate >= (FSGC_DIMENTICA if stato == 'live' else FINE_SICURA)


ETICHETTE_FSGC = {
    'Autogol': 'own_goal', 'Rigore Sbagliato': 'pen_missed',
    'Gol': 'goal', 'Gol (Rig.)': 'goal', 'Assist': 'assist',
    'Espulsione': 'red_direct', 'Ammonizione': 'yellow',
}


def pezzi_evento(blocco):
    """
    Le coppie (etichetta, icone, link) di un blocco evento della FSGC.

    Di solito un blocco e' un'etichetta e un giocatore («Gol» D. Babboni) e
    l'assist sta in un blocco suo, prima del gol. Ma se la FSGC li mettesse
    nello stesso blocco («Assist L. Pastorelli Gol R. Pieri»), prendere il
    primo link e la prima etichetta darebbe il gol a chi ha fatto l'assist
    (29/11, Pastorelli al posto di Pieri). Qui ogni giocatore prende
    l'etichetta e le icone scritte fra lui e il giocatore prima.
    """
    pezzi, etichetta, icone = [], '', []
    for el in blocco.find_all(['span', 'i', 'a']):
        if el.name == 'i':
            icone += el.get('class') or []
        elif el.name == 'span':
            etichetta = re.sub(r'\s+', ' ', el.get_text(' ', strip=True))
        elif '/it/giocatore/' in (el.get('href') or ''):
            pezzi.append((etichetta, icone, el))
            etichetta, icone = '', []
    return pezzi


def tabellino(url, indice, squadre, html=None):
    """Formazioni ed eventi di una partita. indice: chiave nome → nostro id giocatore.
    html: la pagina gia' scaricata (la diretta la salva; le prove la passano)."""
    from bs4 import BeautifulSoup
    html = html if html is not None else prendi(url)
    s = BeautifulSoup(html, 'lxml')
    tab = s.select('.tab-pane')
    mancanti = {}; etichette_ignote = {}

    def risolvi(a, club=None, ruolo=None):
        slug = a['href'].split('/it/giocatore/')[-1]
        nome = slug.rsplit('/', 1)[0]
        k1, k2 = chiavi(nome)
        # Prima si cerca dentro la società: fra sedici rose gli omonimi esistono,
        # dentro una sola quasi mai. Solo se lì non c'è si allarga a tutto il listone.
        for dove in ([indice['per_club'].get(club, {})] if club else []) + [indice['tutti']]:
            p = dove.get(k1) or dove.get(k2)
            if p:
                return p
        # Ultimo tentativo, solo dentro la società: le parole del referto tutte
        # contenute nel nostro nome. Copre i secondi nomi che una fonte riporta
        # e l'altra no («Brian Joel Ruiz» contro «ruiz-brian»).
        if club:
            cand = [(pk, pid) for pk, pid in indice['per_club'].get(club, {}).items()
                    if isinstance(pk, tuple) and set(k1) <= set(pk)]
            if len({pid for _, pid in cand}) == 1:
                return cand[0][1]
            # e il contrario: il nome del listone tutto dentro quello del
            # referto, che ha in piu' un secondo nome («Manuel Filippo Tordella»)
            cand = {pid for pk, pid in indice.get('listone_club', {}).get(club, {}).items()
                    if len(pk) >= 2 and set(pk) <= set(k1)}
            if len(cand) == 1:
                return next(iter(cand))
        mancanti[nome] = {'nome': nome, 'club': club, 'ruolo': ruolo}
        return None

    titolari = [[], []]
    if len(tab) > 1:
        t = tab[1].select_one('table')
        dentro_titolari = False
        for tr in (t.select('tr') if t else []):
            testo = tr.get_text(' ', strip=True)
            if 'Titolari' in testo:
                dentro_titolari = True
                continue
            if 'Panchina' in testo:
                dentro_titolari = False
                continue
            if not dentro_titolari:
                continue
            celle = [re.sub(r'\s+', ' ', x.get_text(' ', strip=True)) for x in tr.find_all('td')]
            for i, a in enumerate(tr.select('a[href*="/it/giocatore/"]')):
                lato = 0 if i == 0 else 1
                testo = celle[1] if (lato == 0 and len(celle) > 1) else (celle[2] if len(celle) > 2 else '')
                ruolo = next((v for k, v in RUOLI.items() if k in testo), None)
                p = risolvi(a, squadre[lato], ruolo)
                if p:
                    titolari[lato].append(p)

    eventi, cambi, sospetti = [], [], []
    if tab:
        t = tab[0].select_one('table')
        for tr in (t.select('tr') if t else []):
            tds = tr.find_all('td')
            if len(tds) != 3:
                continue
            mm = re.search(r"(\d+)'(?:\s*\+\s*(\d+)')?", tds[1].get_text(' ', strip=True))
            if not mm:
                continue
            minuto = int(mm.group(1)) + (int(mm.group(2)) if mm.group(2) else 0)
            for lato, td in ((0, tds[0]), (1, tds[2])):
                for blocco in td.find_all('div', recursive=False):
                    icone = ' '.join(c for i in blocco.select('i') for c in (i.get('class') or []))
                    link = blocco.select('a[href*="/it/giocatore/"]')
                    testo = re.sub(r'\s+', ' ', blocco.get_text(' ', strip=True))
                    if 'fa-arrows-to-line' in icone and len(link) >= 2:
                        dentro, fuoriP = risolvi(link[0], squadre[lato]), risolvi(link[1], squadre[lato])
                        if dentro and fuoriP:
                            cambi.append([dentro, fuoriP, minuto])
                        continue
                    if not link:
                        continue
                    for etichetta, icone_p, a in pezzi_evento(blocco):
                        p = risolvi(a, squadre[lato])
                        if not p:
                            continue
                        tipo = ETICHETTE_FSGC.get(etichetta)
                        if not tipo:
                            if etichetta:
                                etichette_ignote[etichetta] = etichette_ignote.get(etichetta, 0) + 1
                            continue
                        # Un gol scritto con l'icona dell'assist (o il contrario):
                        # l'evento resta, ma la diretta non ci fa la storia.
                        if (tipo == 'goal' and 'fa-handshake' in icone_p) or (tipo == 'assist' and 'fa-futbol' in icone_p):
                            sospetti.append([p, minuto, tipo, 'icona ' + ' '.join(c for c in icone_p if c.startswith('fa-') and c != 'fa-solid')])
                        eventi.append([p, minuto, tipo])
    arb = s.find(string=re.compile(r'^\s*Arbitro\s*$'))
    arbitro = None
    if arb:
        riga = arb.find_parent('tr')
        succ = riga.find_next_sibling('tr') if riga else None
        if succ:
            arbitro = re.sub(r'\s+', ' ', succ.get_text(' ', strip=True)) or None
    return {'stato': stato_partita(html), 'titolari': titolari, 'eventi': eventi, 'cambi': cambi,
            'arbitro': arbitro, 'mancanti': mancanti, 'ignote': etichette_ignote, 'sospetti': sospetti}


def indice_giocatori():
    """Chiavi nome → id nostro, dal listone reale; anche divise per società."""
    d = json.loads((RADICE / 'data' / 'listone.json').read_text(encoding='utf-8'))
    mappa = json.loads((RADICE / 'data' / 'mappa-giocatori.json').read_text(encoding='utf-8'))
    tutti, per_club, listone_club, alias, doppioni = {}, {}, {}, {}, {}
    for c in d['societa']:
        for g in c['giocatori']:
            nostro = mappa.get(g['tmId'])
            if not nostro:
                continue
            club = nostro.split('_')[0]
            for k in chiavi(g['nome']):
                tutti.setdefault(k, nostro)
                per_club.setdefault(club, {}).setdefault(k, nostro)
            listone_club.setdefault(club, {})[chiavi(g['nome'])[0]] = nostro
    # Gli extra della passata precedente: data.js li numera dopo i tesserati
    # Transfermarkt, società per società, nello stesso ordine. Senza indicizzarli
    # qui, i loro gol resterebbero senza marcatore a ogni riesecuzione.
    f = RADICE / 'data' / 'extra.json'
    if f.exists():
        coda, extra_visti = {}, set()
        for c in d['societa']:
            club = None
            for g in c['giocatori']:
                nostro = mappa.get(g['tmId'])
                if nostro:
                    club = nostro.split('_')[0]
                    coda[club] = max(coda.get(club, 0), int(nostro.split('_')[1]))
        for e in json.loads(f.read_text(encoding='utf-8')):
            coda[e['club']] = coda.get(e['club'], 0) + 1
            nostro = f"{e['club']}_{coda[e['club']]}"
            # UN EXTRA CHE E' UN GIOCATORE DEL LISTONE SOTTO UN ALTRO NOME. Il
            # 13/10 Tordella, il portiere del Cailungo, ha scritto ad Alex: per
            # la FSGC e' «Manuel Filippo Tordella», nel listone «Manuel
            # Tordella», e l'import ne aveva fatto un giocatore nuovo. Chi aveva
            # in rosa quello del listone non ha mai avuto il voto, per cinque
            # giornate; e come lui Bernardi, Cicarelli, Rinaldi, Parisi e altri
            # (secondi nomi, nomi girati). Se tutte le parole del nome del
            # listone stanno nel nome della FSGC, nella stessa societa', ed e'
            # uno solo, e' lui. L'extra resta in elenco (gli id sono posizioni),
            # ma il suo nome porta al giocatore del listone.
            k1 = chiavi(e['slug'])[0]
            uguali = {pid for pk, pid in listone_club.get(e['club'], {}).items()
                      if len(pk) >= 2 and set(pk) <= set(k1)}
            vero = next(iter(uguali)) if len(uguali) == 1 else None
            # Nome scritto con una lettera diversa: le parole non combaciano e
            # serve dirlo a mano (vedi STESSA_PERSONA).
            vero = vero or STESSA_PERSONA.get(e['slug'])
            # Lo stesso extra scritto due volte, una «nome cognome» e una
            # «cognome nome» (Caverzan, Montali, 17/10): le chiavi sono uguali e
            # i voti andavano gia' al primo. Il secondo e' un doppione del primo.
            gia = per_club.get(e['club'], {}).get(k1)
            vero = vero or (gia if gia in extra_visti else None)
            extra_visti.add(nostro)
            if vero:
                alias[nostro] = vero
                doppioni[e['slug']] = vero
            for k in chiavi(e['slug']):
                tutti.setdefault(k, vero or nostro)
                per_club.setdefault(e['club'], {}).setdefault(k, vero or nostro)
    return {'tutti': tutti, 'per_club': per_club, 'listone_club': listone_club, 'alias': alias, 'doppioni': doppioni}


def rimappa(fatto, alias):
    """Un tabellino gia' letto, con gli id degli extra doppioni portati al giocatore del listone."""
    if not alias:
        return fatto
    a = lambda pid: alias.get(pid, pid)
    return {**fatto,
            'titolari': [[a(x) for x in lato] for lato in fatto.get('titolari', [])],
            'eventi': [[a(e[0]), *e[1:]] for e in fatto.get('eventi', [])],
            'cambi': [[a(c[0]), a(c[1]), *c[2:]] for c in fatto.get('cambi', [])]}


def leggi_tabellini(giocate, prefisso, fatti, f, idx, tutti_mancanti):
    """Scarica i tabellini che servono (vedi da_riscaricare) e li mette in fatti, salvando f.
    prefisso: '' per il campionato, 'c' per la Coppa Titano."""
    ora = time.time()
    for i, p in enumerate(giocate, 1):
        k = f"{prefisso}{p['g']}:{p['casa']}:{p['ospite']}"
        # Si salta solo un tabellino gia' preso a partita finita (e non di
        # recente: vedi da_riscaricare). Il file resta
        # fra un giro e l'altro dello stesso lavoro (non e' nel repository, il
        # reset non lo tocca): l'11/10 il giro delle 15:00 aveva messo da parte
        # le partite appena cominciate, e quelli dopo le saltavano — risultato
        # e tabellino del calcio d'inizio fino alla fine del turno.
        if not da_riscaricare(fatti.get(k), p['quando'], ora, p['gc'] + p['go']):
            continue
        try:
            t = tabellino(p['url'], idx, (p['casa'], p['ospite']))
        except Exception as e:
            print(f"  [{i}/{len(giocate)}] {k}: ERRORE {e}", file=sys.stderr)
            if not finita(p['quando'], None, ora):
                p['gc'] = p['go'] = None
                fatti.pop(k, None)
            continue
        if not finita(p['quando'], t['stato'], ora):
            print(f"  [{i}/{len(giocate)}] {k}: in corso ({t['stato'] or 'stato ignoto'}), "
                  f"il {p['gc']}-{p['go']} aspetta il fischio finale")
            p['gc'] = p['go'] = None
            fatti.pop(k, None)
            continue
        t['finita'] = True
        t['attesi'] = p['gc'] + p['go']
        fatti[k] = t
        f.write_text(json.dumps(fatti, ensure_ascii=False), encoding='utf-8')
        for nome, info in t['mancanti'].items():
            v = tutti_mancanti.setdefault(nome, {**info, 'volte': 0})
            v['volte'] += 1
            if info.get('ruolo') and not v.get('ruolo'):
                v['ruolo'] = info['ruolo']
        gol = sum(1 for e in t['eventi'] if e[2] in ('goal', 'own_goal'))
        print(f"  [{i}/{len(giocate)}] {p['casa']}–{p['ospite']} (g{p['g']})  "
              f"{len(t['eventi'])} eventi ({gol} gol, attesi {p['gc'] + p['go']}), "
              f"titolari {len(t['titolari'][0])}+{len(t['titolari'][1])}")
        time.sleep(PAUSA)
    # le partite tolte perché in corso escono anche dal file, non solo da qui
    f.write_text(json.dumps(fatti, ensure_ascii=False), encoding='utf-8')


def togli_rimandate(cal, prefisso, fatti):
    """Il tabellino di una partita rimandata esce dall'archivio: al recupero si riscarica intero."""
    for p in cal:
        k = f"{prefisso}{p['g']}:{p['casa']}:{p['ospite']}"
        if p.get('rimandata') and fatti.pop(k, None) is not None:
            print(f'  {k}: rimandata, tolta dall\'archivio')


def main():
    idx = indice_giocatori()
    print(f"listone indicizzato: {len(idx['tutti'])} chiavi su {len(idx['per_club'])} società")
    cal = calendario()
    giocate = [x for x in cal if x['gc'] is not None and x['url']]
    print(f'calendario: {len(cal)} partite, {len({x["g"] for x in cal})} giornate, '
          f'{len(giocate)} già giocate')

    f = RADICE / 'data' / 'tabellini.json'
    fatti = json.loads(f.read_text(encoding='utf-8')) if f.exists() else {}
    # i tabellini gia' in archivio sono stati letti col vecchio indice
    fatti = {k: rimappa(t, idx['alias']) for k, t in fatti.items()}
    tutti_mancanti = {}
    togli_rimandate(cal, '', fatti)
    leggi_tabellini(giocate, '', fatti, f, idx, tutti_mancanti)
    # La Coppa Titano: stesso archivio, chiavi che cominciano per «c» (c3:domagnano:trefiori).
    try:
        coppa = calendario(COPPA)
    except Exception as e:
        print(f'coppa: ERRORE calendario {e}', file=sys.stderr)
        coppa = None
    if coppa is not None:
        print(f'coppa: {len(coppa)} partite, {sum(1 for x in coppa if x["gc"] is not None)} giocate')
        togli_rimandate(coppa, 'c', fatti)
        leggi_tabellini([x for x in coppa if x['gc'] is not None and x['url']], 'c', fatti, f, idx, tutti_mancanti)
    if tutti_mancanti:
        print(f'\ngiocatori del referto non presenti nel listone: {len(tutti_mancanti)}')
        for n, v in sorted(tutti_mancanti.items(), key=lambda x: -x[1]['volte'])[:12]:
            print(f"   {v['volte']:>3} × {n} ({v.get('club') or '?'}, {v.get('ruolo') or 'ruolo ignoto'})")

    scrivi(cal, {k: t for k, t in fatti.items() if not k.startswith('c')}, tutti_mancanti, idx['doppioni'])
    if coppa is not None:
        scrivi_coppa(coppa, {k[1:]: t for k, t in fatti.items() if k.startswith('c')})


def doppie_ammonizioni(eventi):
    """
    La FSGC scrive ogni espulsione allo stesso modo («Espulsione», red_card):
    non dice se e' un rosso diretto o il secondo giallo. Se l'espulso era gia'
    stato ammonito nella stessa partita, e' una doppia ammonizione (art. 6 del
    regolamento: -0,5 il giallo e -1 l'espulsione, -1,5 in tutto), non un rosso
    diretto (-2). Segnalato il 5/11 su De Lucia (Domagnano-Virtus, 7a giornata):
    dal video era doppio giallo e l'app gli aveva dato -2.
    Se nel referto i gialli prima dell'espulsione fossero due, se ne tiene uno:
    il secondo e' gia' l'espulsione.
    """
    out = [list(e) for e in eventi]
    for e in out:
        if e[2] != 'red_direct':
            continue
        gialli = [x for x in out if x[0] == e[0] and x[2] == 'yellow' and x[1] <= e[1]]
        if gialli:
            e[2] = 'second_yellow'
            for x in sorted(gialli, key=lambda x: x[1])[1:]:
                x[2] = None
    return [e for e in out if e[2]]


TIPI_EVENTO = {'goal', 'assist', 'yellow', 'second_yellow', 'red_direct', 'own_goal', 'pen_missed', 'pen_saved'}


def leggi_eccezioni():
    """Le correzioni a mano ai tabellini (data/eccezioni-referti.json)."""
    f = RADICE / 'data' / 'eccezioni-referti.json'
    return json.loads(f.read_text(encoding='utf-8')).get('eccezioni', []) if f.exists() else []


def applica_eccezioni(chiave, eventi, eccezioni):
    """
    Le eccezioni di questa partita ('g:casa:ospite') applicate agli eventi.
    Restituisce (eventi, voci non applicate): una voce che non trova il suo
    evento non si perde in silenzio, chi chiama la segnala.
    """
    out = [list(e) for e in eventi]
    mancate = []
    for x in eccezioni:
        if f"{x['giornata']}:{x['casa']}:{x['ospite']}" != chiave:
            continue
        az, chi, minuto, tipo = x.get('azione'), x['giocatore'], int(x['minuto']), x['evento']
        if tipo not in TIPI_EVENTO:
            mancate.append(x); continue
        if az == 'aggiungi':
            # gia' nel referto: la FSGC l'ha corretto da sola, la voce e' vecchia.
            # Aggiungerla lo conterebbe due volte (13/12: il gol del 78' di
            # Augusto Garcia Rufer in San Giovanni-Folgore, contato doppio)
            if [chi, minuto, tipo] in out:
                mancate.append(x); continue
            out.insert(0, [chi, minuto, tipo]); continue
        if az == 'cambia':
            # l'evento di quel giocatore a quel minuto: se ce n'e' piu' d'uno, un cartellino
            cand = [e for e in out if e[0] == chi and e[1] == minuto]
            cart = [e for e in cand if e[2] in ('yellow', 'second_yellow', 'red_direct')]
            bersaglio = (cart or cand or [None])[0]
            if bersaglio is None:
                mancate.append(x); continue
            bersaglio[2] = tipo; continue
        if az == 'togli':
            trovati = [e for e in out if e[0] == chi and e[1] == minuto and e[2] == tipo]
            if not trovati:
                mancate.append(x); continue
            out.remove(trovati[0]); continue
        mancate.append(x)
    return out, mancate


def scrivi_coppa(cal, fatti):
    """La Coppa Titano in src/coppa-dati.js: calendario e tabellini, separati dal
    campionato perché la Coppa Fantatitano conta solo i voti delle partite di coppa."""
    righe = ['  [%d,%s,%s,%s,%s,%s,%s]' % (
        p['g'], json.dumps(p['casa']), json.dumps(p['ospite']), json.dumps(p['quando']),
        json.dumps(p['stadio']), 'null' if p['gc'] is None else p['gc'],
        'null' if p['go'] is None else p['go']) for p in cal]
    voci = []
    for k, t in sorted(fatti.items(), key=lambda x: (int(x[0].split(':')[0]), x[0])):
        g, casa, ospite = k.split(':')
        voci.append('  {g:%s,casa:%s,ospite:%s,arbitro:%s,titolari:%s,eventi:%s,cambi:%s}' % (
            g, json.dumps(casa), json.dumps(ospite), json.dumps(t['arbitro']),
            json.dumps(t['titolari']), json.dumps(doppie_ammonizioni(t['eventi'])), json.dumps(t['cambi'])))
    (RADICE / 'src' / 'coppa-dati.js').write_text(
        '/**\n'
        ' * Coppa Titano (la coppa nazionale sammarinese): calendario e tabellini veri.\n'
        ' * La Coppa Fantatitano conta solo questi voti, mai quelli del campionato.\n'
        ' *\n'
        ' * GENERATO da scripts/importa-fsgc.py — non modificare a mano. Fonte: FSGC.\n'
        ' *\n'
        ' * COPPA_CALENDARIO: [turnoFSGC, casa, ospite, calcioInizioISO, stadio, golCasa, golOspite]\n'
        ' * COPPA_REFERTI: come REFERTI di src/eventi-dati.js, g = turno FSGC\n'
        ' */\n'
        'export const COPPA_CALENDARIO = [\n%s,\n];\n'
        'export const COPPA_REFERTI = [\n%s%s];\n' % (',\n'.join(righe), ',\n'.join(voci), ',\n' if voci else ''),
        encoding='utf-8')
    print(f'scritto src/coppa-dati.js — {len(cal)} partite, {len(fatti)} tabellini')


def scrivi(cal, fatti, mancanti=None, doppioni=None):
    righe = []
    for p in cal:
        righe.append('  [%d,%s,%s,%s,%s,%s,%s]' % (
            p['g'], json.dumps(p['casa']), json.dumps(p['ospite']), json.dumps(p['quando']),
            json.dumps(p['stadio']), 'null' if p['gc'] is None else p['gc'],
            'null' if p['go'] is None else p['go']))
    giornate = len({p['g'] for p in cal})
    (RADICE / 'src' / 'calendario-dati.js').write_text(
        '/**\n'
        ' * Calendario del Campionato Sammarinese: quello vero, per intero.\n'
        ' *\n'
        ' * GENERATO da scripts/importa-fsgc.py — non modificare a mano.\n'
        ' * Fonte: FSGC, la federazione. Rilanciare ogni settimana.\n'
        ' *\n'
        ' * Forma: [giornata, casa, ospite, calcioInizioISO, stadio, golCasa, golOspite]\n'
        ' */\n'
        f'export const GIORNATE = {giornate};\n'
        'export const CALENDARIO = [\n%s,\n];\n' % ',\n'.join(righe), encoding='utf-8')
    print(f'\nscritto src/calendario-dati.js — {len(cal)} partite, {giornate} giornate')

    voci = []
    eccezioni = leggi_eccezioni()
    for k, t in sorted(fatti.items(), key=lambda x: (int(x[0].split(':')[0]), x[0])):
        g, casa, ospite = k.split(':')
        eventi, mancate = applica_eccezioni(k, doppie_ammonizioni(t['eventi']), eccezioni)
        for x in mancate:
            print(f"  ATTENZIONE: eccezione non applicata in {k}: {json.dumps(x, ensure_ascii=False)}", file=sys.stderr)
        voci.append('  {g:%s,casa:%s,ospite:%s,arbitro:%s,titolari:%s,eventi:%s,cambi:%s}' % (
            g, json.dumps(casa), json.dumps(ospite), json.dumps(t['arbitro']),
            json.dumps(t['titolari']), json.dumps(eventi), json.dumps(t['cambi'])))
    giocate = set(fatti)
    for x in eccezioni:
        if f"{x['giornata']}:{x['casa']}:{x['ospite']}" not in giocate:
            print(f"  ATTENZIONE: eccezione per una partita senza tabellino: {json.dumps(x, ensure_ascii=False)}", file=sys.stderr)
    (RADICE / 'src' / 'eventi-dati.js').write_text(
        '/**\n'
        ' * Tabellini veri del Campionato Sammarinese: formazioni, marcatori, assist,\n'
        ' * cartellini e sostituzioni, col minuto.\n'
        ' *\n'
        ' * GENERATO da scripts/importa-fsgc.py — non modificare a mano.\n'
        ' * Fonte: FSGC. Rilanciare ogni settimana dopo le partite.\n'
        ' *\n'
        ' * eventi: [idGiocatore, minuto, tipo] · cambi: [entra, esce, minuto]\n'
        ' * titolari: [undici di casa, undici ospiti]\n'
        ' */\n'
        'export const REFERTI = [\n%s,\n];\n' % ',\n'.join(voci), encoding='utf-8')
    tot = sum(len(t['eventi']) for t in fatti.values())
    print(f'scritto src/eventi-dati.js — {len(fatti)} tabellini, {tot} eventi')

    # Chi ha giocato ma su Transfermarkt non c'è: la copertura sammarinese è
    # parziale. Senza questi, un gol vero resterebbe senza chi lo ha segnato.
    f_extra = RADICE / 'data' / 'extra.json'
    noti = {e['slug']: e for e in (json.loads(f_extra.read_text(encoding='utf-8')) if f_extra.exists() else [])}
    # I NUOVI IN CODA, NON IN ORDINE ALFABETICO. L'id di un extra e' la sua
    # posizione nella societa' (data.js li numera dopo i tesserati
    # Transfermarkt): infilarne uno nuovo in mezzo spostava di uno quelli
    # dopo, e i tabellini gia' in archivio avrebbero dato il voto a un altro.
    for nome in sorted(mancanti or {}):
        v = mancanti[nome]
        if v.get('club') and nome not in noti:
            noti[nome] = {'slug': nome, 'club': v['club'], 'ruolo': v.get('ruolo') or 'C'}
    extra = []; elenco_extra = []
    for nome, v in noti.items():
        if not v.get('club'):
            continue
        parole = [w.capitalize() for w in re.split(r'[-_\s]+', v['slug']) if w]
        cognome = parole[-1] if len(parole) > 1 else parole[0]
        primo = ' '.join(parole[:-1]) or parole[0]
        # La FSGC scrive a volte «cognome-nome» («molinari-nicola», «sahud-scutella-
        # mathias»): dal solo indirizzo non si capisce. Dove serve, nome e cognome
        # giusti stanno in data/extra.json e vincono (Alex, 10/11).
        primo, cognome = v.get('nome') or primo, v.get('cognome') or cognome
        # un doppione di un giocatore del listone (vedi indice_giocatori) resta
        # al suo posto, col quinto campo che dice chi e' davvero: l'app non lo
        # mette fra quelli da comprare
        vero = (doppioni or {}).get(nome)
        extra.append('  [%s,%s,%s,%s%s]' % (json.dumps(v['club']), json.dumps(primo),
                                            json.dumps(cognome), json.dumps(v.get('ruolo') or 'C'),
                                            ',' + json.dumps(vero) if vero else ''))
        elenco_extra.append({'slug': nome, 'club': v['club'], 'ruolo': v.get('ruolo') or 'C',
                             **({'nome': v['nome'], 'cognome': v['cognome']} if v.get('nome') and v.get('cognome') else {})})
    (RADICE / 'src' / 'listone-extra.js').write_text(
        '/**\n'
        ' * Tesserati presenti nei tabellini FSGC ma assenti dalle rose di\n'
        ' * Transfermarkt, la cui copertura sammarinese è parziale.\n'
        ' *\n'
        ' * GENERATO da scripts/importa-fsgc.py — non modificare a mano.\n'
        ' * Senza di loro un gol vero resterebbe senza marcatore.\n'
        ' * Quotazione: la minima del ruolo, non avendo un valore di mercato.\n'
        ' *\n'
        ' * Forma: [clubId, nome, cognome, ruolo, doppioneDi?]\n'
        ' */\n'
        'export const LISTONE_EXTRA = [\n%s,\n];\n' % ',\n'.join(extra), encoding='utf-8')
    f_extra.write_text(json.dumps(elenco_extra, ensure_ascii=False, indent=1), encoding='utf-8')
    print(f'scritto src/listone-extra.js — {len(extra)} tesserati recuperati dalla FSGC')


def prudente_da(risposta):
    """La risposta del database (elenco JSON delle righe) dice che l'interruttore e' acceso?"""
    try:
        righe = json.loads(risposta)
    except ValueError:
        return False
    return isinstance(righe, list) and any(r.get('chiave') == 'prudente' and r.get('acceso') is True for r in righe)


def in_modalita_prudente():
    """
    La modalita' prudente (supabase/migrations/032) ferma l'import: se la FSGC
    o i calciatori chiedessero di non prendere piu' i dati dal sito, Alex la
    accende dalla console admin e da quel giro qui non si scarica niente.

    Si legge con la chiave pubblica dell'app, la stessa che sta in
    src/config.js. Se il database non risponde si va avanti come prima: un
    guasto di rete non deve fermare i voti di tutti.
    """
    cfg = (RADICE / 'src' / 'config.js').read_text(encoding='utf-8')
    url = re.search(r"SUPABASE_URL = '([^']+)'", cfg)
    chiave = re.search(r"SUPABASE_ANON_KEY = '([^']+)'", cfg)
    if not (url and chiave):
        return False
    r = subprocess.run(['curl', '-sS', '--fail', '-m', '20',
                        '-H', f'apikey: {chiave.group(1)}', '-H', f'Authorization: Bearer {chiave.group(1)}',
                        f'{url.group(1)}/rest/v1/app_interruttori?select=chiave,acceso&chiave=eq.prudente'],
                       capture_output=True)
    if r.returncode != 0:
        print('modalità prudente: interruttore non leggibile (032 non eseguita o rete giù), si importa come sempre', file=sys.stderr)
        return False
    return prudente_da(r.stdout.decode('utf-8', 'replace'))


if __name__ == '__main__':
    if in_modalita_prudente():
        print('modalità prudente accesa (console admin): import dal sito FSGC fermo, nessun dato toccato')
        sys.exit(0)
    main()
