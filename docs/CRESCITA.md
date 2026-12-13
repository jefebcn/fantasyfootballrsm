# Piano di crescita: inviti, condivisioni, premi

Deciso con Alex il 25/11/2026, dopo che la FSGC ha annunciato su Instagram
qualcosa che sembra un fantacalcio. Linea: **niente provocazioni verso la
federazione**, si cresce con condivisioni, inviti e premi messi dai progetti di
Alex. Lo stato giorno per giorno sta in `docs/STATO.md`; qui c'è il piano.

## Decisioni di Alex (25/11)

- **Chi organizza:** la sua società (decisione del 25/11). Dal 02/12 il
  titolare del trattamento in app è Alex Conti, a San Marino (`TITOLARE` in
  `src/config.js`): prima dei premi veri, organizzatore e titolare vanno allineati.
- **Chi offre i premi, per ora:** due progetti di Alex.
  - **SanderBV** (sanderbv.it, progetto Vercel `sander`): l'app per trovare
    con chi giocare a beach volley, con partite vicino a te, tornei e
    classifica del comune; nata in Riviera Romagnola, gratis in tutta Italia.
  - **FreshDrops** (progetto Vercel `ribasso-sito`): contro lo spreco di
    cibo; i fornitori mettono in vendita a prezzo ridotto i lotti che i
    supermercati rifiutano per la scadenza breve, per ristoranti e privati.
- **Traguardo inviti:** 3 amici che consegnano almeno 2 formazioni.
- **Premi (25/11, tabella completa in `legale/premi-regolamento-bozza.md` §3):**
  giornata FreshDrops (cassetta salvata o buono, 15-20 €); mese SanderBV
  (pallone e canotta); Coppa FreshDrops (box aperitivo con gin da 1 l, **gin
  solo ai maggiorenni**, sotto i 18 box senza alcolici); podio tutti e due
  (torneo di beach in Riviera, kit, cassette); traguardo inviti SanderBV
  (maglietta o borraccia). In app, gratis: personaggio di Tito esclusivo e
  stemma d'oro.
- **Logistica:** FreshDrops sta per attivarsi a San Marino (fino ad allora un
  buono); SanderBV ha già canotte, magliette e gadget.
- **Gin nei social:** mai la bottiglia nelle grafiche e mai il nome del
  marchio, il pubblico è giovane; nel regolamento solo «una bottiglia di gin».

## 1. La regola che regge tutto

- **Alcolici:** solo ai maggiorenni, con un documento alla consegna.
- **Mai pagare per partecipare.** Iscrizione a pagamento più premio vuol dire
  gioco con posta, e serve una licenza.
- **Il premio lo offre il progetto, non Fantatitano.** Il progetto organizza la
  promozione a nome suo, Fantatitano fornisce solo la classifica
  (`legale/montepremi-bozza.md` §6).
- **Niente sorteggi.** Un'estrazione fra chi invita amici è una lotteria.
  Si vince per classifica o per un traguardo uguale per tutti.
- **Premi in natura o buoni, mai denaro** (in Italia DPR 430/2001).
- **Prima di annunciare, una verifica con un legale**, anche sulle regole di San
  Marino: le domande sono già in `legale/montepremi-bozza.md` §§3 e 6.
- Minori: l'app accetta iscritti dai 14 anni; i premi senza alcolici sono per
  tutti (consenso del genitore da confermare col legale).

## 2. Inviti e condivisioni

Già nell'app: pulsante «Invita» nelle leghe, link con il codice
(`S.linkInvito`), livelli dei Reclutatori (migrazione 023,
`src/reclutatori.js`).

| Cosa | Stato |
|---|---|
| **Card della giornata da condividere**: immagine 1080x1920 con fantapunti, posto nella giornata e in classifica, i migliori, il personaggio; link d'invito nel testo che l'accompagna | fatta (`src/card-giornata.js`, `src/views/scheda.js`) |
| **Traguardo inviti**: 3 amici che consegnano almeno 2 formazioni danno una maglietta o una borraccia «Fantatitano x Sander». Contano solo amici che giocano, così non servono account finti. Conta l'amico arrivato dal link (`profiles.invitato_da`, 023) che ha confermato la formazione in 2 giornate diverse: le copie automatiche della lega pubblica (050) hanno lo stesso `submitted_at` dell'originale e non contano | **contatore fatto** (migrazione 070, riquadro Reclutatori in Gestione lega, elenco in console › Numeri); premio deciso, da mostrare nel riquadro dopo il legale |
| **Traguardo inviti FantaFutsal** (Alex, 01/12): link personale (`?futsal-da=`, tasto WhatsApp nella home del futsal) e contatore. Vale l'amico che si iscrive al futsal dal link (anche se aveva già Fantatitano: `futsal_iscritti.invitato_da`) e ha la squadra in campo in almeno una giornata chiusa. **3 amici: Aura del Titano** (stemma con alone d'oro animato in tutte le classifiche e leghe del futsal, da sola, `futsal_aure`); **10 amici: maglietta Fantatitano x SanderBV**, la consegna Alex dall'elenco in console › Numeri | fatto (migrazione futsal-15, `prove/futsal-inviti.cjs`); la maglietta è un premio fisico: vale la regola «prima di annunciare, una verifica con un legale» |
| **Classifica delle leghe tra amici**: la lega con la media più alta del mese vince un premio per il gruppo | da fare |

## 3. Premi «offerti da» i progetti di Alex

Ogni premio porta il nome del progetto che lo offre e il suo spazio nell'app
(spazio sponsor con viste e tocchi già nella console, migrazioni 017 e 021).

| Premio | Frequenza | Perché |
|---|---|---|
| Miglior punteggio della giornata | ogni weekend | fa tornare la gente ogni settimana |
| Miglior squadra del mese | mensile | tiene vivo chi è indietro |
| Vincitore della Coppa Fantatitano | a fine coppa | dà valore alla coppa |
| Podio di fine stagione | una volta | il premio più grosso |
| Traguardo inviti | quando si raggiunge | fa crescere gli iscritti |

Gli sponsor esterni vengono dopo: si va dalle aziende quando per tre giornate
di fila almeno metà delle squadre consegna la formazione
(`MONETIZZAZIONE.md` §4b).

## 4. Social

- Ogni lunedì un post con il vincitore della giornata e il premio, con il nome
  del progetto che lo offre.
- Una storia sul traguardo inviti al lancio, poi una al mese.
- Mai «commenta» o «tagga»; nelle grafiche «Link in bio», non l'indirizzo.

## 5. Ordine di lavoro

1. **Card da condividere** (fatta il 25/11).
2. **Decisioni di Alex**: progetti, organizzatore e premi decisi il 25/11.
   Regolamento breve e domande al legale in `legale/premi-regolamento-bozza.md`;
   prossimo passo: farlo leggere a un legale.
3. **Nell'app**: contatore del traguardo inviti fatto (25/11); poi premi «offerti da».
4. **Lancio** con un post e una storia, poi il vincitore ogni lunedì.

## 6. I numeri da guardare ogni settimana

Punto di partenza (25/11): 233 profili, circa 80 formazioni per giornata,
20 leghe, 19 formazioni di coppa.

- formazioni consegnate per giornata;
- nuovi iscritti arrivati da un invito (`reclutati`) e quanti sono attivi
  (console › Numeri › Traguardo inviti; il 25/11: 27 arrivati, 10 attivi,
  nessuno ancora a 3);
- quanti tornano la giornata dopo.
