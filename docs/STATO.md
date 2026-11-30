# Stato – Fantatitano

Aggiornato: 2026-11-30 · temi: provenienza degli iscritti (App Store, app Android o sito), copertine degli highlights Instagram, copertina del lunedì

## Dove siamo
- App online su fantatitano.site e sulle app degli store; versione su main 4.2.408. Migrazioni applicate fino alla 077 (la 072 dei personaggi resta sul ramo `claude/personaggi-prova`, NON applicata).
- 077 (PR #203, unita il 30/11): l'e-mail del nuovo iscritto dice «Arriva da: App Store / App Android / Sito sulla Home / Sito»; pannello admin → scheda Attività → «Da dove arrivano». Gli iscritti prima del 30/11 risultano «non si sa»; le persone vengono contate quando riaprono app o sito.
- Coda Buffer @fantatitano: 6/10, da lun 30/11 a mer 2/12 (post 14:00 + storia 14:15). Da gio 3/12 si aspettano i referti dell'11ª. Id e titoli in `kit/STATO.md` del kit social.
- Copertine highlights (8, 1080×1920, senza scritte; futsal col pallone originale del sito futsal) consegnate: Alex le carica lui.
- Futsal: si apre a tutti da solo il 01/12 alle 8:00 (`futsalPerTutti`), corona del lancio fino al 14/12.

## Aperto / in corso
- Highlights: se Alex vuole, preparare le 5 storie «INIZIA» (poi REGOLE e LEGHE), una al giorno su Buffer.
- Personaggi: stile da decidere; consenso v2 da far leggere a Elisa.
- Legale sui premi: 7 domande in `legale/premi-regolamento-bozza.md`.
- Dopo il lancio futsal: cancellare `.github/workflows/futsal-prova.yml`.
- Per Alex, dal pannello: password rubate su Supabase Auth; backup fuori da GitHub; seconda chiave Buffer.

## Prossimo passo consigliato
- Mar 1/12: verificare che il futsal si apra alle 8 (e la notizia del Pianello).
- Gio 3/12, coi referti dell'11ª: riempire la coda Buffer da giovedì in poi.
- Fra qualche giorno: guardare «Da dove arrivano» nel pannello e le e-mail dei nuovi iscritti.

## Decisioni recenti di Alex ancora valide
- Social: titoli a due righe «|» per i big match; nomi sulle maglie leggibili nel testa a testa; FantaFutsal solo con il kit futsal, mai viola/lime.
- Provenienza: basta il pannello admin più la riga nell'e-mail del nuovo iscritto; gli scaricamenti dagli store si guardano in App Store Connect → Analytics e Play Console → Statistiche.
- Premi in natura o buoni, mai denaro né sorteggi; niente annunci prima del legale.
- Instagram: almeno 5 post e 4-5 storie a settimana; mai «fantatitano.site» nelle grafiche.
- Merge solo dopo il suo «ok merge»; migrazioni sul database solo dopo «Applica».

## Attenzione
- PR in attesa: gli import automatici alzano `sw.js`/`src/versione.js`. Unire main, tenere la versione di main, rilanciare `bump-sw.py`, e controllare che i moduli nuovi di `src/` siano ancora nel guscio di `sw.js` (con `--theirs` si perdono).
- L'avviso del nuovo iscritto sta in due posti (077 e `supabase/avviso-nuovi-iscritti.sql`): se lo cambi, cambialo in tutti e due.
- GitHub: solo `gh api` REST (niente `gh pr`). Unire solo con CI verde sull'ultima testa.
- `delete_trigger` è bloccato: spegnere i controlli con `update_trigger enabled=false`.
- Commit e push in comandi separati se il controllo dei permessi li blocca insieme.
