# Fantatitano

Fantacalcio gratuito sul Campionato Sammarinese (fantatitano.site), PWA statica + Supabase, app iPhone/Android con Capacitor. Proprietario: Alex Conti. Scrivi e rispondi sempre in italiano.

## Dove guardare (leggere solo quello che serve al lavoro di oggi)

| Lavoro | File |
|---|---|
| Mappa del codice (motore, stato, backend, viste, stili) | `README.md`, sezione «Struttura» |
| Regole di gioco, giornate, ruoli, viste | `README.md` (sezioni omonime) e `src/engine.js` |
| Database, RLS, funzioni, migrazioni | `supabase/README.md`, `supabase/migrations/`; tabelle o regole nuove (calcio, futsal, altri giochi): prima `docs/DATABASE-VELOCE.md` |
| App Store / Play Store | `IOS.md`, `PLAY.md`, `store/` |
| Dominio e DNS | `DNS.md` |
| Collaborazione con Il Pianello (notizie, rubrica sul sito) | `docs/PIANELLO.md`, `social/pianello/` (copia in Drive: «Fantatitano – Il Pianello») |
| Monetizzazione, crescita (inviti, card, premi), ordine dei lavori | `MONETIZZAZIONE.md`, `docs/CRESCITA.md`, `docs/PIANO-LAVORI.md` |
| Controlli e avvisi automatici | `MONITORAGGIO.md`, `.github/workflows/` |
| Storie e gol per i social | `social/`, `scripts/storie-gol.mjs`, `scripts/pubblica-storia.mjs` |
| FantaTitano Futsal (gioco, import, Instagram @fantatitano.futsal) | `docs/futsal/STATO.md`, `docs/futsal/RICETTE.md`, `FUTSAL.md`; si apre a tutti da solo il 01/12 alle 8 (`futsalPerTutti` in `src/lancio-futsal.js`) |
| Instagram automatico (post e storie su Buffer) | kit social fuori dal repo (`kit/STATO.md`, `kit/PLAYBOOK.md`); controllo della coda lun/mer/ven che riempie i 10 posti (regole nei giri lunedì e giovedì, spenti); ricette in `docs/RICETTE.md` |
| FantaTitano Malta (campionato maltese, dati MFA) | `docs/malta/STATO.md` (decisioni, fonte, trappole, regole per non toccare San Marino), `scripts/importa-mfa.py`, `data/malta/`; social `social/malta/` (Metricool, ricetta in `docs/RICETTE.md`) |
| FantaTitano Gibraltar (Gibraltar Football League, dati GFA) | `docs/gibilterra/STATO.md`, `docs/gibilterra/MAIL.md`, `scripts/importa-gfa.py`, `gibilterra/` (copia del modello di Malta) |
| Video (HyperFrames) | `/regia-hyperframes` o la skill `hyperframes` (porta d'ingresso); progetti in `videos/` e `regia/`. Le altre 20 skill video sono nascoste (`disable-model-invocation: true`) per non pagarle in ogni sessione: quando un passo dice `/nome`, leggi `.claude/skills/<nome>/SKILL.md`. Se `npx hyperframes skills update` toglie quella riga, rimettila. |

I documenti grandi (`IOS.md` e `PLAY.md` 23 KB, `MONETIZZAZIONE.md` 17 KB) si leggono solo per quel lavoro, cercando con grep la sezione giusta.

## Regole

- Prima del push: `npm test` (lint + prove). Il deploy su Vercel parte solo se le prove sono verdi (`scripts/vercel-controlla.sh`).
- Prima della PR: `git fetch origin main` e unisci main; se poi la versione coincide con main, rilancia `scripts/bump-sw.py` (gli import automatici alzano la versione anche loro); committa anche `src/versione.js`.
- Le modifiche al database vanno salvate anche in `supabase/migrations/`.
- Cambi una frase italiana in `src/`? Cercala anche in `malta/` e `gibilterra/` (`testi/`, `en.json`, `es.json`, `avvio.js`): se no il loro build si ferma. Dopo la prova locale (`node scripts/costruisci-malta.mjs`) cancella `malta/pubblico` e `gibilterra/pubblico`: il lint li legge.
- Frase nuova visibile in app (anche a una data futura)? Via `t()` con traduzione in `src/lingue/es-*.js`, se no la prova `spagnolo` diventa rossa quel giorno e blocca il deploy.
- Le app iPhone/Android aprono fantatitano.site: ogni deploy arriva anche lì, senza aggiornamento sugli store (serve solo per cambiare la parte nativa).
- Brand: il logo originale (corona viola disegnata a mano) non si modifica. Marchio = corona + «FANTATITANO» in Anton, alti uguali e attaccati (FANTA bianco/nero, TITANO lime/viola); niente lettere speciali nella scritta (Alex, 29/11). Font: Anton per i titoli grandi, Bebas Neue per i titoli alternativi, Montserrat per sottotitoli e testi. La mascotte è Tito, draghetto viola streetwear (felpa nera, cargo viola), senza corona.
- Social: niente inviti tipo «scrivetelo nei commenti». Le partite si giocano sabato e domenica.
- Nomi (app e social, dal 02/12 dopo le email FSGC): «campionato del Titano», «futsal di San Marino», «Coppa FantaFutsal», «referti ufficiali». Mai «Campionato Sammarinese», «sammarinese» (anche minuscolo), «Coppa Titano», «referto FSGC». Restano il credito foto «© FSGC / Fotografo» e, fuori da storie e poster, «non affiliato alla FSGC» (Alex, 20/12).
- Social: se un post o una storia nomina un giocatore, la foto è davvero di lui (numero o cognome controllati guardandola; futsal: `social/futsal/foto-giocatori.json`, calcio: `social/gol/`). Se non c'è: foto di gruppo della sua squadra o niente foto, mai un altro giocatore col suo nome (Alex, 01/12).
- Poster gol (`storie/poster-gol/<id>.jpg`, `social/gol/poster-gol.json`): il file si chiama con l'id del listone e il nome è stampato nell'immagine. Unisci doppioni, cambi id o correggi un nome? Il poster va rinominato o rifatto: avvisa Alex.
- Mai citare le app a cui ci ispiriamo (app, social, codice, documenti): il gioco si presenta da solo.
- Buffer: al massimo una chiamata per pubblicazione, mai controlli in continuo (20/11: blocco di 24 ore). Le storie uscite si leggono dalla funzione `storie-oggi`.
- Non inventare dati del campionato: le fonti sono il referto FSGC e gli script `scripts/importa-*.py`.
- Questo file resta corto: i dettagli vanno nei documenti indicati sopra, non qui.

## Ripartenza: sapere a che punto siamo (pochi token)

All'inizio di ogni sessione (o quando Alex scrive «RIPRENDI <progetto>»), prima di qualsiasi altro file:
1. Questo CLAUDE.md è già caricato: non rileggerlo.
2. Leggi `docs/STATO.md` (corto: dove siamo, cosa è aperto, prossimo passo, decisioni recenti di Alex).
3. Controlla cosa è successo dopo la data di STATO.md, che è la fonte più precisa: `git log --oneline -15` e `git status -s` (altre chat, PR unite, automazioni). Se git e STATO non coincidono, vale git, e lo dici in una riga.
4. Se Alex ha già detto il lavoro di oggi, grep della parola chiave in `docs/RICETTE.md`, poi apri solo i documenti di quell'area. Se non l'ha detto, riassumi in 3 righe dove siamo e chiedi soltanto cosa fare oggi e se è cambiato qualcosa fuori dal repo (pannelli, store, social).
5. Non esplorare il repo e non aprire documenti grandi prima di sapere il lavoro.

## Fine lavoro: salvare il punto e imparare senza appesantire

Quando Alex scrive «SESSIONE FINITA» (o un lavoro si chiude), prima della risposta finale:
1. **Riscrivi `docs/STATO.md`** (al massimo ~40 righe, si sostituisce, non si accoda), con le sezioni: data e tema della sessione; Dove siamo (3-6 righe); Aperto / in corso (con file o PR); Prossimo passo consigliato; Decisioni recenti di Alex ancora valide; Attenzione (trappole attive). Le cose chiuse escono dallo STATO: restano in git.
2. Ripensa alla sessione senza rileggere file: cosa è costato più tentativi o letture, cosa ha funzionato al primo colpo, cosa si ripeterà.
3. Salva solo ciò che fa risparmiare la volta dopo, nel posto giusto:
   - regola valida per tutto il progetto (comando, trappola, scelta di Alex) → una riga in questo CLAUDE.md;
   - dettaglio di un'area (come funziona un modulo, un servizio, un deploy) → il documento di quell'area già indicato sopra;
   - lavoro che si ripete (pubblicare, importare, rigenerare, rilasciare) → una riga in `docs/RICETTE.md` (crealo se manca): `COSA | comando o script | trappole | la prossima volta: …`.
4. Limiti di peso, perché questo file si carica in ogni sessione: CLAUDE.md al massimo ~8 KB; righe corte; se una riga nuova sostituisce una vecchia, togli la vecchia; niente diario («fatto il …»), niente elenchi di commit, niente stato del giorno qui (va in STATO.md).
5. Commit di STATO, RICETTE e CLAUDE.md insieme al lavoro (stesso ramo o stessa PR).
6. Nella risposta finale, una riga: cosa hai salvato e dove.
