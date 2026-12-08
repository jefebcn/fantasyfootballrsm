# Le e-mail di FantaTitano Malta

Stessa veste della mail di benvenuto: testata blu notte con FANTATITANO e
MALTA, Fenek, tasto rosso. Si generano da **`scripts/email-malta.mjs`**
(`node scripts/email-malta.mjs`): si cambia lì, non nei file HTML. Le pose di
Fenek stanno in `malta/media/email/` e si caricano da malta.fantatitano.site:
per cambiare un disegno basta il PNG, senza toccare i modelli.

## I 4 modelli dell'accesso (da incollare a mano)

Solo nel progetto Supabase di Malta (**fantatitano-malta**), mai in quello di
San Marino: **Authentication → Emails → Templates**

| Modello in Supabase | Oggetto (Subject) | File |
|---|---|---|
| Confirm signup | `Confirm your email · FantaTitano Malta` | `confirm-signup.html` |
| Magic Link | `Your link to sign in to FantaTitano Malta` | `magic-link.html` |
| Reset Password | `New password for FantaTitano Malta` | `reset-password.html` |
| Change Email Address | `Confirm your new address · FantaTitano Malta` | `change-email.html` |

Per ognuno: apri il modello, scrivi l'oggetto, nel riquadro del messaggio
(Source) cancella tutto e incolla il contenuto del file, **Save**.

`{{ .ConfirmationURL }}` e `{{ .Token }}` li riempie Supabase: il primo è il
link, il secondo il codice a 6 cifre che l'app accetta quando il link si apre
nel browser sbagliato.

La conferma dell'e-mail è spenta (come San Marino): «Confirm signup» oggi non
parte, ma resta pronto se un giorno si riaccende.

## Avviso e benvenuto (dal database)

`../avviso-e-benvenuto.sql`, lanciato da Alex l'8/12. Anteprima del benvenuto:
`../benvenuto.html`.
