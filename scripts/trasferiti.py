"""Chi ha cambiato squadra dentro il campionato, da src/trasferiti.js (l'id resta quello vecchio)."""
import re
from pathlib import Path

_TESTO = (Path(__file__).resolve().parent.parent / 'src' / 'trasferiti.js').read_text(encoding='utf-8')
TRASFERITI = {pid: (a, int(g)) for pid, a, g in
              re.findall(r"^\s*(\w+_\d+):\s*\{\s*a:\s*'(\w+)',\s*dalla:\s*(\d+)\s*\}", _TESTO, re.M)}


def club_di(pid, giornata=99, referto=None, casa=None, ospite=None):
    """La squadra di pid in quella giornata: prima il lato del tabellino, poi l'id."""
    titolari = (referto or {}).get('titolari') or [[], []]
    lato = {p: sq for sq, l in zip((casa, ospite), titolari) for p in l}
    for dentro, esce, *_ in (referto or {}).get('cambi') or []:
        if esce in lato:
            lato.setdefault(dentro, lato[esce])
    a, dalla = TRASFERITI.get(pid, (None, 99))
    return lato.get(pid) or (a if a and giornata >= dalla else pid.rsplit('_', 1)[0])
