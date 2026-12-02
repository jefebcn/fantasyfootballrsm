# Stato – Fantatitano

Aggiornato: 2026-12-01 · temi: traguardo inviti futsal (futsal-15), catalogo foto futsal completo per giocatore, copia offline, prove CI più robuste, portieri visibili nel futsal

## Dove siamo
- App online su fantatitano.site e sulle app degli store; versione su main 4.2.433. Migrazioni su main fino alla 080 (e-mail di benvenuto, da un'altra chat) e futsal-15 (traguardo inviti con la maglietta, applicata il 01/12, PR #213). La 072 dei personaggi resta sul ramo `claude/personaggi-prova`, NON applicata.
- Foto futsal: Alex ha ricaricato su Drive tutto l'archivio Flickr FSGC (13.862 foto + i loro `.json`, per questo Drive ne conta ~27.700). Cartelle e foglio «catalogo-futsal» in `docs/futsal/STATO.md` (PR #219).
- Catalogo per giocatore (PR #222): 14.647 foto delle giornate 1-12 guardate una per una, 6.877 con giocatori, 203/208 giocatori, 210 foto di squadra → `social/futsal/foto-giocatori.json` e `foto-squadre.json`. Pagina: https://claude.ai/artifact/VgywahuBDVCrPNAtKVRTAB. Copia offline in un file solo (47 MB, va anche senza JavaScript) mandata ad Alex in chat; si rifà con `scripts/foto-futsal/offline.py`.
- Portieri futsal (PR #226, online il 01/12, dopo il messaggio di un portiere su Instagram): la Porta mostra i cognomi dei suoi portieri (testata, lista per comprare, distinta, elenco «I portieri»); ogni portiere ha la sua pagina con presenze in distinta, gol, cartellini e partite, senza prezzo. Le regole non cambiano: si compra sempre la Porta. Prova: `prove/futsal-portieri.cjs`.
- Prove CI: se apt non raggiunge security.ubuntu.com (font di Playwright), Chromium si installa senza dipendenze e le prove partono lo stesso (`.github/workflows/prove.yml`).

## Aperto / in corso
- Natale, sfida 4 «Palleggi con Tito» (21-24/12, chiude il 24 alle 21, classifica dal vivo, partite illimitate; Alex 02/12): ramo `claude/natale-palleggi`, migrazione 087 + funzione Edge `palleggi` da applicare dopo «ok database», merge dopo «ok merge». Fino al 21/12 resta «Sfida a sorpresa».
- Buffer: post del poker 6b0d38b3e88bd9210b37bcc0 (5/12) in attesa della decisione di Alex.
- Premio della classifica generale ancora «in arrivo».
- Catalogo foto: 66 partite viste dal modello leggero, possibili errori sparsi; se Alex segnala una partita, si rifà con il modello più preciso. Senza foto: Cecchetti (SG, portiere), Pelliccioni (TP, portiere), Guidi (Cosmos), Gatti (Domagnano), M. Zanotti (Libertas).
- Personaggi: bozza del modulo approvata a schermate il 01/12 (banner «Vuoi il tuo personaggio?» + modulo, niente ancora nel codice; ramo `claude/personaggi-prova` con la 072 non applicata). Testo del consenso da far leggere a Elisa.
- Legale sui premi: 7 domande in `legale/premi-regolamento-bozza.md`.
- Dopo il lancio futsal: cancellare `.github/workflows/futsal-prova.yml`.
- Per Alex, dal pannello: password rubate su Supabase Auth; backup fuori da GitHub; seconda chiave Buffer.

## Prossimo passo consigliato
- Verificare che il futsal sia aperto a tutti (doveva aprirsi da solo il 01/12 alle 8) e poi cancellare `futsal-prova.yml`.
- Gio 3/12, coi referti: riempire la coda Buffer; per il futsal la routine delle 9:47 prende le foto dal catalogo nuovo.
- Album Flickr nuovi (13ª in poi): solo le giornate nuove nel catalogo, poi `salva.py` (ricetta in `docs/futsal/RICETTE.md`).

## Decisioni recenti di Alex ancora valide
- Personaggi (01/12): stile come i disegni di Ambrosini, Nanni e Babboni (sfondo bianco, maglia della squadra, un tema). Modulo: in alto i personaggi da scorrere; solo nome, squadra, numero, Instagram, 18+, consenso; il codice da mandare in DM sta nella stessa schermata e «Invia e apri Instagram». Niente foto da caricare (le ha Alex), niente approvazione del disegno: verificato il codice, il personaggio entra nell'app. «Togli il mio personaggio» poi nel profilo personale di chi ha accettato. Il banner non deve più comparire a chi ha già risposto.
- Portieri futsal: visibili per nome e con la loro pagina, ma si compra sempre la Porta (il referto non dice chi era in porta).
- Traguardo inviti futsal: la maglietta si mostra («tanto non vale nulla»).
- Social: titoli a due righe «|» per i big match; FantaFutsal solo con il kit futsal, mai viola/lime.
- Premi in natura o buoni, mai denaro né sorteggi; niente annunci prima del legale.
- Instagram: almeno 5 post e 4-5 storie a settimana; mai «fantatitano.site» nelle grafiche.
- Merge solo dopo il suo «ok merge»; database solo dopo «ok database».

## Attenzione
- Main si muove spesso (altre chat, import): prima del merge unire main, rilanciare `bump-sw.py` se la versione coincide, e controllare il guscio di `sw.js`. Il merge via API risponde 405 «Base branch was modified» quando main è cambiato.
- Da qui non si rilancia un job CI né si avvia un workflow (403): serve una modifica vera, oppure il «Re-run» di Alex.
- GitHub: solo `gh api` REST (niente `gh pr`). Unire solo con CI verde sull'ultima testa.
- Flickr: senza User-Agent da browser risponde 429. L'artefatto non mostra immagini esterne: miniature a mosaico pubblicate come file.
