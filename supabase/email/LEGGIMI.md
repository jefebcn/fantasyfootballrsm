# Le e-mail di Fantatitano

Tutte con la stessa veste (1/12/2026): corona + FANTATITANO, Tito, tasto lime
col bordo viola come nell'app. Si generano da **`scripts/email-modelli.mjs`**
(`node scripts/email-modelli.mjs`): si cambia lì, non nei file HTML. Le
immagini stanno in `media/email/` (PNG, si caricano dal sito pubblicato).

## I 4 modelli dell'accesso (da incollare a mano)

**Supabase → Authentication → Emails → Templates**

| Modello in Supabase | Oggetto | File |
|---|---|---|
| Confirm signup | `Conferma la tua e-mail · Fantatitano` | `conferma-registrazione.html` |
| Magic Link | `Il tuo link per entrare in Fantatitano` | `link-accesso.html` |
| Reset Password | `Nuova password per Fantatitano` | `reset-password.html` |
| Change Email Address | `Conferma il nuovo indirizzo · Fantatitano` | `cambio-email.html` |

Per ognuno: apri il modello, scrivi l'oggetto, nel riquadro del messaggio
cancella tutto e incolla il contenuto del file, **Save**.

`{{ .ConfirmationURL }}` e `{{ .Token }}` li riempie Supabase: il primo è il
link, il secondo il codice a 6 cifre che l'app accetta quando il link si apre
nel browser sbagliato.

In **Authentication → Emails → SMTP Settings** il *Sender name* va messo a
`Fantatitano`. Con Resend Pro (niente tetto giornaliero) in
**Authentication → Rate Limits** il limite delle e-mail all'ora va alzato:
con un SMTP proprio Supabase parte da 30 all'ora, troppo poche nei giorni di
molte iscrizioni.

## La mail di benvenuto (dal database)

`benvenuto.html` è l'anteprima. La spedisce il database a ogni account
confermato (migrazione `080-email-benvenuto.sql`, stessa chiave Resend
dell'avviso ad Alex), una volta per persona; le e-mail anonime di Apple si
saltano.
