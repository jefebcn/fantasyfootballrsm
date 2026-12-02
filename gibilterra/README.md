# FantaTitano Gibraltar — anteprima (gibraltar.fantatitano.site)

Progetto Vercel **a parte**, stesso repository, *Root Directory* = `gibilterra`. San Marino e Malta
non cambiano: è la copia del modello di Malta (`malta/README.md`) con dati e vestito di Gibilterra.

- Dati: `python3 scripts/importa-gfa.py` (sito della federazione GFA → `data/gibilterra/`).
- Ruoli e valori: `python3 scripts/gibilterra-ruoli.py` (Transfermarkt → `data/gibilterra/ruoli.json`).
- Build: `node scripts/costruisci-gibilterra.mjs` (da `gibilterra/vercel.json`) → `gibilterra/pubblico/`.
  Parte dal sito di San Marino e ci mette sopra dati, inglese (`en.json`, `testi/`, `viste/`) e spagnolo
  (`es.json`, `testi-es/`, copia `src-es/`), colori della bandiera
  e castello (`tema.css`), marchio e ritocchi (`avvio.js`), la Rocca, login, video e stemmi (`media/`).
- Backend finto nel browser: ogni visitatore ha la sua lega, niente arriva a Supabase. `noindex` su tutto.
- Stemmi **provvisori** (`stemmi.py`, sigle sul colore preso dallo stemma vero): quelli veri dopo il permesso GFA.
- Pagine legali statiche: `node scripts/genera-legali-gibilterra.cjs` → `gibilterra/pagine/`.
- Prova: `node prove/gibilterra-anteprima.cjs` (`SCHERMATE=1` per gli screenshot, `MANCANTI=1` per le frasi senza inglese).

Su Vercel: importare il repository, Root Directory `gibilterra`, lasciare attivo «Include files
outside the root directory», dominio `gibraltar.fantatitano.site`; su GoDaddy un CNAME `gibraltar`
verso il valore che mostra Vercel.
