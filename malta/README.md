# FantaTitano Malta — anteprima (malta.fantatitano.site)

Progetto Vercel **a parte**, stesso repository, *Root Directory* = `malta`. San Marino non cambia:
il suo progetto continua a usare `vercel.json` e `scripts/costruisci.mjs` della radice.

- Build: `node scripts/costruisci-malta.mjs` (da `malta/vercel.json`) → `malta/pubblico/`.
  Parte dal sito di San Marino e ci mette sopra dati `data/malta/`, inglese (`en.json`), colori
  (`tema.css`), marchio e ritocchi (`avvio.js`), sfondo e stemmi (`media/`).
- Backend finto nel browser (lo stesso delle prove): ogni visitatore ha la sua lega, niente arriva
  a Supabase. `noindex` su tutto.
- Stemmi **provvisori** (`stemmi.py`, sigle sul colore della squadra): quelli veri dopo il permesso MFA.
- Ruoli e valori: `python3 scripts/malta-ruoli.py` (Transfermarkt → `data/malta/ruoli.json`).
- Prova: `node prove/malta-anteprima.cjs` (`SCHERMATE=1` per gli screenshot, `MANCANTI=1` per le frasi senza inglese).

Impostazioni del progetto su Vercel: importare il repository, Root Directory `malta`, lasciare
attivo «Include files outside the root directory», dominio `malta.fantatitano.site`; su GoDaddy un
CNAME `malta` verso il valore che mostra Vercel.
