# Messaggi Instagram collegati all'app (codici del personaggio)

Obiettivo: quando un giocatore manda il codice `FT-XXXX` a @fantatitano in DM, la console lo
segna da sola («codice arrivato da @utente»), senza che Alex debba confrontare a mano chat e
richieste. Oggi (13/12) il link «Apri Instagram» è già `https://ig.me/m/fantatitano?ref=FT-XXXX`:
il `ref` si legge solo col webhook qui sotto. Finché il webhook non c'è, il link apre comunque la
chat e il codice è negli appunti: non cambia niente per il giocatore.

## Cosa deve fare Alex (pannelli Meta, una volta)

1. **App Meta**: developers.facebook.com → Le mie app → Crea app → caso d'uso «Gestisci
   messaggi e contenuti su Instagram» (Instagram API con accesso Instagram, senza Pagina
   Facebook). Nome app: Fantatitano.
2. **Account**: nel caso d'uso, «Genera token di accesso» → collega @fantatitano (deve essere
   account professionale). Permessi: `instagram_business_basic`,
   `instagram_business_manage_messages`.
3. **Webhook**: stessa pagina, «Configura webhook»:
   - URL di callback: `https://<progetto>.supabase.co/functions/v1/messaggi-ig` (lo scrive Claude);
   - token di verifica: una parola a caso che Alex salva anche come segreto Supabase
     `IG_VERIFICA` (mai in chat);
   - campi da attivare: `messages`, `messaging_referral`.
   - Il segreto dell'app (Impostazioni → Base) va nel segreto Supabase `IG_APP_SECRET`: serve
     a controllare la firma `X-Hub-Signature-256` di ogni messaggio.
4. **Pubblicare l'app** (modalità Live): senza, Meta non manda webhook.
5. **Accesso avanzato**: con l'accesso standard Meta manda i messaggi solo di chi ha un ruolo
   nell'app, quindi per i giocatori serve la revisione dell'app (App Review) per
   `instagram_business_manage_messages` + la verifica dell'attività. Per la revisione Meta
   chiede: almeno una chiamata riuscita, un video della funzione, e una persona vera che
   risponde in chat (Alex). Prima si prova con l'accesso standard dall'account di Alex.

## Cosa fa Claude (quando i passi sopra ci sono)

- Funzione Supabase `messaggi-ig` (`verify_jwt = false`):
  - GET: risponde `hub.challenge` se `hub.verify_token` = `IG_VERIFICA`;
  - POST: controlla la firma con `IG_APP_SECRET`, poi per ogni evento prende il codice dal
    testo (`/FT-[A-Z0-9]{4}/`) o da `referral.ref`, e il mittente (`sender.id`, poi lo username
    con una chiamata a `graph.instagram.com/<id>?fields=username`).
- Il registro dei consensi resta immutabile: la funzione **scrive in una tabella a parte**
  (es. `messaggi_instagram`: codice, utente, quando), e la console unisce le due. Migrazione da
  approvare con «ok database».
- Console: la riga mostra «codice arrivato da @utente»; resta ad Alex il clic su «È lui».
- Niente risposte automatiche ai giocatori senza decisione di Alex.

## Trappole

- `ig.me` non può scrivere il testo nella chat: il codice va incollato (è già negli appunti).
- Il `ref` arriva solo alla prima apertura della chat da quel link (`messaging_referral`); se il
  giocatore ha già una chat aperta arriva solo il testo. Per questo si cerca il codice in entrambi.
- Meta cambia nomi e menu spesso: prima di fare i passi, controllare le pagine «Webhooks» e
  «App Review» della documentazione Instagram Platform.
