# Pubblicare Fantatitano sull'App Store

La strada completa, in ordine. Il resto è già nel repository. Xcode ce l'hai
già (13/11): il lavoro sul Mac è il **passo 7**, e tutto quello che viene prima
si fa da iPhone o dal browser.

**Chi fa cosa.** Da San Marino Apple non accetta l'iscrizione al programma
sviluppatori, quindi l'account lo intesta **l'amico** (cittadino croato, UE).
Lui fa solo i passi marcati **AMICO**: iscriversi, invitare Alex, rinnovare
ogni anno. Una volta invitato come Admin, **TU** (Alex) fai tutto il resto con
il tuo ID Apple. **IO** sono le parti che faccio io nel repository.

Come per Google Play (PLAY.md), l'app **è il sito**: un guscio nativo
(Capacitor) apre `https://fantatitano.site` a schermo intero. Quello che si
aggiorna sul sito arriva anche nell'app, senza passare da Apple. In più il
guscio aggiunge le cose che Apple vuole da un'app vera: notifiche native,
condivisione nativa, link che aprono l'app.

---

## Dove trovi cosa

| Cosa | Dove sta | Quando serve |
|---|---|---|
| Questa guida | `IOS.md` | sempre |
| Testi della scheda, privacy, età, note per il revisore | `store/scheda-appstore.md` | passi 4 e 9 |
| Icona 1024×1024 | `store/ios/icona-1024.png` (è anche già dentro Xcode) | passo 4 |
| Screenshot iPhone 1290×2796 (3 calcio, 3 futsal) | `store/ios/*.jpg` | passo 4 |
| Progetto Xcode | `ios/App/App.xcodeproj` | passo 7 |
| Impostazioni dell'app (indirizzo del sito, nome, bundle id) | `capacitor.config.json` | non si tocca |
| Pagina mostrata se manca la rete | `nativo/www/offline.html` | non si tocca |
| Notifiche nell'app (lato telefono) | `src/notifiche.js` | non si tocca |
| Notifiche (lato server, invio tramite Apple) | `supabase/functions/promemoria/index.ts` | passo 3 |
| Link universali (i link del sito aprono l'app) | `scripts/ios-link-universali.mjs` | passo 2 |
| Pagina di assistenza per la scheda | `assistenza.html` → `fantatitano.site/assistenza.html` | passo 4 |
| Acquisti in-app delle casse (StoreKit 2) | `ios/App/App/AcquistiApple.swift`; il resto nel repository del gioco | passo 14 |

**Dati fissi dell'app**, da copiare dove servono:

| | |
|---|---|
| Nome | `Fantatitano` |
| Bundle ID | `site.fantatitano.app` |
| SKU (codice interno, lo vedi solo tu) | `fantatitano-ios` |
| Lingua principale | Italiano |
| Versione / build | `1.3` / `5` (19/12, acquisti in-app delle casse; la build 4 mostrava i prezzi di un altro negozio; prima 1.0/1, 1.1/2 e 1.2/3) |

---

## 1. Account Apple Developer — **AMICO**, da iPhone, subito

È il passo più lento: parte per primo.

1. Sull'iPhone installa l'app **Apple Developer** (gratis, dall'App Store).
2. Entra con il **suo** ID Apple. Serve l'**autenticazione a due fattori**
   attiva (Impostazioni → il suo nome → Accesso e sicurezza).
3. Tocca **Iscriviti ora** (*Enroll*), sceglie **Persona fisica**
   (*Individual*), fotografa il suo documento quando lo chiede.
4. Paga **99 € l'anno** (puoi rimborsarglieli tu: per Apple paga lui).

Tempi: di solito 24-48 ore. Gli arriva un'e-mail «Welcome to the Apple
Developer Program».

**Cosa vuol dire intestarlo a lui.** Per Apple l'app è **sua**: il suo nome
compare sullo Store come sviluppatore, il contratto con Apple è a suo nome e
solo lui può rinnovare l'iscrizione e accettare i nuovi contratti quando
Apple li cambia (arriva un avviso in App Store Connect: va accettato, se no si
bloccano gli aggiornamenti). Tutto il resto lo fai tu come Admin (passo 1b).

**«Sei un operatore commerciale?» (DSA).** Le regole europee obbligano Apple a
chiederlo. Se risponde **sì** (l'app ha sponsor, quindi è un'attività),
sulla scheda compaiono **il suo nome, indirizzo, telefono ed e-mail**. Per
telefono ed e-mail può mettere quelli dell'app (`support@fantatitano.site`);
l'indirizzo deve essere il suo. Se risponde **no** l'app resta disponibile
con l'avviso che non è un operatore commerciale: finché gli sponsor non sono
attivi è una risposta difendibile, e si può cambiare in seguito da App Store
Connect → Business. Decidetelo insieme prima che risponda.

**Una cosa da fare fra voi.** Una scrittura privata semplice, anche una mail
firmata da tutti e due: l'app, il nome Fantatitano e i dati sono tuoi, lui
tiene l'account per conto tuo e lo trasferisce quando glielo chiedi. Apple
permette di **trasferire un'app pubblicata** a un altro account (per esempio
quello di una società) mantenendo recensioni e utenti: passo 11.

## 1b. L'invito ad Alex come Admin — **AMICO**, 5 minuti, poi **TU**

Appena l'account è attivo, dal computer:

1. [appstoreconnect.apple.com](https://appstoreconnect.apple.com) → **Utenti e
   accesso** → **+**.
2. Nome, cognome ed **e-mail dell'ID Apple di Alex**.
3. Ruolo **Admin**, e spunta **Accesso a Certificati, Identificatori e
   Profili** (serve per la chiave delle notifiche e per firmare l'app).
4. **Invita**.

**TU**: ti arriva un'e-mail da Apple, tocca **Accetta l'invito** ed entra con
il tuo ID Apple (anche lui con l'autenticazione a due fattori). Da qui in
avanti, ogni volta che la guida dice «developer.apple.com» o «App Store
Connect», entri **tu** col tuo ID Apple e scegli il team dell'amico (in alto
a destra, se hai più team).

## 2. Il Team ID — **TU**, poi **IO**

**Fatto il 14/11**: Team ID `8VQ5WP5Y4L`. Il file dei link è scritto e il
Team è già impostato nel progetto Xcode (in *Signing* lo trovi già scelto).

Dopo l'invito: [developer.apple.com/account](https://developer.apple.com/account)
→ **Membership details** → **Team ID** (10 lettere e numeri). È quello del
team dell'amico.

Mandamelo: con quello lancio

```sh
node scripts/ios-link-universali.mjs IL_TEAM_ID
```

che scrive `.well-known/apple-app-site-association` e lo pubblico col sito.
È il file che fa aprire l'app (invece di Safari) quando qualcuno tocca un
link di fantatitano.site su un iPhone che ha l'app. Non contiene niente di
segreto: il Team ID compare comunque in ogni app pubblicata.

## 3. Chiave per le notifiche (APNs) — **TU**, dal computer, 10 minuti

Le notifiche nell'app iPhone passano da Apple, che vuole una chiave.

1. [developer.apple.com/account](https://developer.apple.com/account) →
   **Certificates, Identifiers & Profiles** → **Keys** → **+**.
2. Nome: `Fantatitano notifiche`. Spunta **Apple Push Notifications service
   (APNs)** → *Configure* → Environment **Sandbox & Production** → Continue →
   Register.
3. **Download**: scarica il file `AuthKey_XXXXXXXXXX.p8`. **Si scarica una
   volta sola**: tienilo in un posto sicuro, non mandarlo in chat e non
   metterlo nel repository. Annota il **Key ID** (10 caratteri).
4. Supabase → il progetto → **Edge Functions** → **Secrets**, aggiungi:

   | Nome | Valore |
   |---|---|
   | `APNS_KEY` | tutto il contenuto del file .p8 (aprilo con un editor di testo), righe `BEGIN` / `END` comprese |
   | `APNS_KEY_ID` | il Key ID |
   | `APNS_TEAM_ID` | il Team ID del passo 2 |

5. **Non serve ridistribuire la funzione**: Supabase rende i secret
   disponibili subito, e la funzione online (`promemoria-`) sa già parlare
   con Apple. **Fatto il 14/11.**

Finché i secret non ci sono, gli iPhone dell'app vengono saltati (e rimessi
in coda) e le notifiche web partono come oggi: niente si rompe.

## 4. L'app su App Store Connect — **TU**, dal computer, 30-40 minuti

Si fa tutto dal browser, **prima** del giorno del Mac.

**4a. Registra il Bundle ID.** developer.apple.com → Certificates,
Identifiers & Profiles → **Identifiers** → **+** → *App IDs* → *App*.
Descrizione `Fantatitano`, Bundle ID **Explicit** `site.fantatitano.app`.
Nelle *Capabilities* spunta **Push Notifications** e **Associated Domains**.
Register.

**4b. Crea l'app.** [appstoreconnect.apple.com](https://appstoreconnect.apple.com)
→ **App** → **+** → **Nuova app**: piattaforma iOS, nome `Fantatitano`,
lingua Italiano, Bundle ID `site.fantatitano.app`, SKU `fantatitano-ios`,
accesso completo.

Se il nome «Fantatitano» risultasse già preso, prova `Fantatitano -
Fantacalcio` e dimmelo: aggiorno la scheda.

**4c. Compila la scheda** copiando da `store/scheda-appstore.md`:
sottotitolo, testo promozionale, descrizione, parole chiave, URL, categoria,
prezzo (Gratis), classificazione per età, privacy dell'app. Carica gli
screenshot da `store/ios/` (sei) nella sezione **iPhone 6,9"**, nell'ordine scritto
nella scheda.

La build non c'è ancora: il bottone «Invia per la revisione» resta spento
fino al passo 7. Va bene così.

## 5. Il tuo Mac — **TU**, un controllo di 10 minuti

Xcode c'è già. Controlla che sia quello giusto:

1. **macOS 15.6 o più recente** (Mela → Informazioni su questo Mac). Da
   aprile 2026 Apple accetta solo app fatte con **Xcode 26**, che su macOS
   più vecchi non si installa. Qualsiasi Mac con chip Apple (M1 o più nuovi)
   va bene; un Intel vecchio potrebbe non arrivarci.
2. **Xcode 26 o più recente**: Xcode → *About Xcode*. Se è più vecchio,
   aggiornalo dall'App Store del Mac (sono ore: lancialo la sera). Aprilo una
   volta e, se chiede di installare i componenti iOS (*iOS platform*), di' sì.
3. **Almeno 40 GB liberi** sul disco.
4. **Node.js** versione LTS da [nodejs.org](https://nodejs.org) (il
   pacchetto .pkg, cinque minuti). Si può fare anche il giorno stesso.

Non serve installare altro: niente CocoaPods, niente Android Studio.

## 6. L'account di prova per Apple — **TU** (o insieme)

Il revisore Apple apre l'app ed entra: se non ha un account che funziona,
rifiuta al primo giro. Serve un account **apposta**:

1. Crea un indirizzo e-mail nuovo, per esempio un Gmail
   `fantatitano.revisione@gmail.com`, e iscriviti all'app con quello.
2. L'account deve avere **una lega con una rosa completa**, così il revisore
   vede la formazione, i voti e la classifica. Il modo più semplice: una lega
   privata «Prova Apple» creata da quell'account, con la rosa assegnata.
   Questo passaggio lo prepariamo insieme quando l'account esiste.
3. Scrivi e-mail e password nelle note per il revisore (passo 9).

## 7. La build sul Mac — **TU**, 1-2 ore

Apri il **Terminale** sul Mac (Cmd+Spazio, scrivi «Terminale»):

```sh
git clone https://github.com/jefebcn/fantasyfootballrsm.git
cd fantasyfootballrsm
npm install
npx cap sync ios
npx cap open ios
```

Se `git` non c'è, il Mac propone di installare gli «strumenti da riga di
comando»: si accetta e si riprova. In alternativa: su GitHub *Code →
Download ZIP*, si scompatta, e nel Terminale si entra nella cartella con
`cd ` seguito dal trascinamento della cartella nella finestra.

Si apre Xcode. Poi:

1. **Xcode → Settings → Accounts → +** → *Apple ID* → entra con **il tuo** ID
   Apple (quello invitato come Admin al passo 1b).
2. Nella colonna a sinistra clicca **App** (l'icona blu in cima), poi il
   target **App** → scheda **Signing & Capabilities**:
   - spunta **Automatically manage signing**;
   - **Team**: il team dell'amico (porta il suo nome);
   - controlla che ci siano **Push Notifications** e **Associated Domains**
     (arrivano già dal progetto). Se una manca: **+ Capability** e aggiungila.
3. Aspetta che Xcode scarichi i pacchetti (barra in alto: *Resolving
   Package Graph*). Serve internet; ci mette qualche minuto la prima volta.
4. In alto, come destinazione scegli **Any iOS Device (arm64)**.
5. Menu **Product → Archive**. Dopo qualche minuto si apre l'**Organizer**.
6. **Distribute App → App Store Connect → Upload** → avanti con le scelte
   proposte → **Upload**.
7. Arriva un'e-mail quando Apple ha elaborato la build: 15-30 minuti.

Se vuoi provarla subito sul tuo iPhone col cavo: collega il telefono,
sceglilo come destinazione al posto di *Any iOS Device* e premi ▶. Su
iPhone va attivata la *Modalità sviluppatore* (Impostazioni → Privacy e
sicurezza). Le notifiche in questa modalità passano dal server di prova di
Apple: per provarle così serve il secret `APNS_SANDBOX` = `1` su Supabase, da
**togliere** dopo. Con TestFlight (passo 8) non serve.

**Errori che possono capitare**

| Messaggio | Cosa fare |
|---|---|
| *The file "capacitor.config.json" couldn't be opened* (con *config.xml*, *public* e *Command Ld failed*) | manca `npx cap sync ios`, o è partito da un'altra cartella: da GitHub Desktop **Repository → Open in Terminal**, rilancialo, poi in Xcode **Product → Clean Build Folder** e ▶ (successo ad Alex il 14/11) |
| *No account for team* / *Signing requires a development team* | punto 1 e 2: account in Xcode e Team scelto |
| *Failed to register bundle identifier* | il Bundle ID è già registrato su un altro account: dimmelo |
| *You do not have permission to create certificates* | nell'invito del passo 1b manca la spunta «Accesso a Certificati, Identificatori e Profili»: l'amico la aggiunge da Utenti e accesso |
| *Missing package product* / errori sui pacchetti | File → Packages → **Reset Package Caches**, poi riprova |
| *SDK version issue* (90725) all'upload | Xcode troppo vecchio: serve Xcode 26 o più recente |
| L'upload chiede la crittografia | è già dichiarata nel progetto; se lo chiede: «Nessuno degli algoritmi» |

## 8. TestFlight: la prova sul tuo iPhone — **TU**, 20 minuti

App Store Connect → l'app → **TestFlight** → aggiungi te stesso come
*tester interno*. Sull'iPhone installa l'app **TestFlight**, accetta
l'invito e installa Fantatitano.

Da provare, una riga alla volta:

- [ ] L'app si apre con l'icona e la schermata blu con la corona
- [ ] Accesso con e-mail e password
- [ ] Formazione: si apre, si salva
- [ ] Impostazioni → Preferenze notifiche → **Consenti le notifiche**:
      compare la richiesta di iOS, e il foglio dice che il telefono è iscritto
- [ ] Un invito alla lega condiviso: si apre il foglio di condivisione di iOS
- [ ] Un link di fantatitano.site toccato da WhatsApp apre l'app (dopo il
      passo 2)
- [ ] In modalità aereo: compare la pagina «Non riesco a collegarmi», e
      «Riprova» funziona tornata la rete
- [ ] La barra in alto (ora, batteria) si legge su chiaro e su scuro

Se qualcosa non va, mandami uno screenshot: si corregge sul sito e spesso non
serve neanche rifare la build.

## 9. Invio in revisione — **TU**

App Store Connect → l'app → la versione 1.0:

1. **Build**: scegli quella caricata.
2. **Informazioni per la revisione**: e-mail e password dell'account di
   prova (passo 6), le note in inglese da `store/scheda-appstore.md`, il tuo
   recapito (lo vede solo Apple).
3. **Rilascio**: «Rilascia manualmente», così decidi tu il giorno.
4. **Aggiungi per la revisione → Invia**.

Tempi: di solito 24-48 ore. L'esito arriva per e-mail e nell'app App Store
Connect sul telefono.

## 10. Se Apple rifiuta

Succede spesso al primo invio, e non è grave: si risponde dal Resolution
Center e si rimanda.

| Regola citata | Cosa vuol dire | Cosa rispondere / fare |
|---|---|---|
| **4.2** Minimum Functionality | «è solo un sito impacchettato» | Elencare le funzioni native: notifiche push native per il promemoria della formazione, condivisione nativa, link universali, schermata offline. Se insistono, si aggiunge altro di nativo (vibrazione, widget): dimmelo |
| **5.2.1** Intellectual Property | chiedono i diritti su nomi e dati | Spiegare che sono dati pubblici delle partite usati in modo descrittivo, e allegare l'accordo con l'Associazione Calciatori appena c'è |
| **2.1** App Completeness | non sono riusciti a entrare o a vedere i contenuti | Controllare l'account di prova (passo 6) e riprovare |
| **5.1.1(v)** Account deletion | non trovano dove si cancella l'account | Indicare: Profilo → «Elimina account» |

## 11. Dopo la pubblicazione

- **Gli aggiornamenti del sito arrivano da soli** nell'app: niente build
  nuova, niente revisione.
- **Una build nuova serve solo** se cambia la parte nativa (icona, plugin,
  versione minima di iOS) o quando Apple alza i requisiti, circa una volta
  l'anno. Si rifà il passo 7 con il numero di build aumentato (Xcode → target
  App → General → Build: 2, 3, ...).
- Senza Mac si può usare un servizio che compila nel cloud su Mac in affitto
  (per esempio Codemagic, che ha un piano gratuito): si configura una volta
  con le chiavi di App Store Connect. Quando servirà, lo preparo.
- L'abbonamento sviluppatore si rinnova ogni anno (99 €) e lo rinnova
  **l'amico**: se scade, l'app sparisce dallo Store. Conviene il rinnovo
  automatico.
- **Passare l'app a un altro account** (tuo, se un giorno Apple lo permette
  da San Marino, o di una società): App Store Connect → l'app → Informazioni
  sull'app → **Trasferisci app**. Lo avvia l'amico, lo accetta il nuovo
  titolare; l'app resta sullo Store con recensioni e utenti. Prima del
  trasferimento si aggiornano i secret delle notifiche (nuova chiave del
  nuovo team) e il file dei link (passo 2).

## 12. «Accedi con Apple» (dalla versione 1.1, 14/11)

**Già fatto (Apple e Supabase):** capability Sign In with Apple su
`site.fantatitano.app`; Services ID `site.fantatitano.web` per il sito
(domini `fantatitano.site` e quello di Supabase, ritorno su
`…supabase.co/auth/v1/callback`); chiave Sign in with Apple con Key ID
`4AQX3MQX53` (il file .p8 lo tiene Alex); su Supabase il provider Apple è
acceso con Client IDs `site.fantatitano.app,site.fantatitano.web`.

**Come funziona**

| Dove | Strada | Serve il secret? |
|---|---|---|
| App iPhone 1.1 | foglio nativo di Apple (`ios/App/App/AccediConApple.swift`) → gettone → Supabase `signInWithIdToken` | **no** |
| App iPhone 1.0 | il pulsante non compare | — |
| Sito | giro OAuth di Supabase con il Services ID | **sì**, e si accende con `APPLE_WEB` in `src/config.js` |

Stesso account in tutti e due i casi. Se l'e-mail che Apple manda è già di
un account Fantatitano confermato, Supabase **aggiunge Apple a quell'account**
(stesso profilo, stesse leghe): nessun doppione. L'unica eccezione è chi
sceglie «Nascondi la mia e-mail»: Apple inventa un indirizzo, e per Supabase
è un account nuovo. Lo dice la riga sotto il pulsante.

**Il secret per il sito — TU, sul Mac, 2 minuti, ogni 6 mesi**

1. Terminale nella cartella `fantasyfootballrsm` (GitHub Desktop → Repository → Open in Terminal).
2. `node scripts/apple-secret.mjs ~/Downloads/AuthKey_4AQX3MQX53.p8`
   (il percorso giusto del tuo file .p8: puoi trascinarlo nella finestra).
3. Esce una riga lunga (tre pezzi separati da punti) e la data di scadenza.
4. Supabase → Authentication → Sign In / Providers → **Apple** →
   **Secret Key (for OAuth)** → incolla la riga → **Save**.
5. Dimmelo: accendo `APPLE_WEB` e il pulsante compare anche sul sito.

Il .p8 non si carica da nessuna parte e la riga non si incolla in chat: solo
su Supabase. **Apple non accetta un secret che duri più di 6 mesi**: prima
della scadenza (la stampa lo script) si rifà dal punto 2. Se scade, sul sito
l'accesso con Apple dà errore; nell'app continua a funzionare.

**Cancellazione dell'account con Apple — TU, su Supabase, 3 minuti**

Apple chiede che, quando un utente entrato con Apple cancella l'account,
l'app chiuda anche l'accesso presso Apple (regola 5.1.1(v)). Nell'app 1.1 la
cancellazione chiede di nuovo il foglio di Apple, e la funzione
`apple-revoca` (già pubblicata) fa il resto. Le servono due secret, in
Supabase → Edge Functions → **Secrets**:

| Nome | Valore |
|---|---|
| `APPLE_SIWA_KEY` | tutto il testo del file `AuthKey_4AQX3MQX53.p8`, righe BEGIN/END comprese — **lo incolli tu** |
| `APPLE_SIWA_KEY_ID` | `4AQX3MQX53` |

(Il Team ID lo prende da `APNS_TEAM_ID`, che c'è già.) Senza questi due la
cancellazione funziona lo stesso, ma l'accesso presso Apple resta aperto.

**La build 1.1 — TU, sul Mac**

1. GitHub Desktop → Fetch origin → Pull.
2. Terminale: `npx cap sync ios`, poi `npx cap open ios`.
3. Xcode → target App → Signing & Capabilities: deve esserci **Sign In with
   Apple** (arriva dal progetto). Versione `1.1`, build `2` (già impostate).
4. Prova nel simulatore o sul telefono: Accedi → **Accedi con Apple**.
5. Any iOS Device → Product → Archive → Distribute App → App Store Connect.

Finché la 1.0 è in revisione la 1.1 si può **caricare** ma non **inviare**:
si invia dopo l'esito della 1.0 (App Store Connect → **+ Versione** → 1.1).
Nelle note per il revisore aggiungere: *"Version 1.1 adds Sign in with
Apple on the login screen (native AuthenticationServices). The demo account
above still works with e-mail and password."*

## 13. Il widget per la schermata Home (dalla 1.1, 15/11) — TU in Xcode, 10 minuti

Mostra la prossima giornata: quanto manca alla chiusura della formazione e le
partite; durante la giornata dice «In campo». Toccandolo si apre l'app sulla
formazione. Legge `https://fantatitano.site/widget.json`, un file pubblico
fatto a ogni pubblicazione del sito (`scripts/widget-dati.mjs`): niente
account, niente chiavi.

Il codice è pronto in `ios/widget/FantaWidget.swift`. Il «target» del widget
invece si crea da Xcode (a mano nel progetto sarebbe fragile):

1. GitHub Desktop → **Fetch origin** → **Pull**, poi `npx cap sync ios` e
   `npx cap open ios`.
2. Xcode → **File → New → Target…** → iOS → **Widget Extension** → Next.
3. Product Name **`FantaWidget`**, Team quello solito. **Togli** le spunte
   «Include Live Activity», «Include Control» e «Include Configuration App
   Intent». **Finish**. Se chiede di attivare lo schema: **Activate**.
4. Nella colonna a sinistra compare la cartella **FantaWidget**: tasto destro
   su **FantaWidgetBundle.swift** → **Delete** → **Move to Trash**.
5. Terminale, nella cartella del progetto:
   `cp ios/widget/FantaWidget.swift ios/App/FantaWidget/FantaWidget.swift`
6. Target **FantaWidget** → **General** → **Minimum Deployments**: **iOS 17.0**.
   In **Signing & Capabilities**: Automatically manage signing, stesso Team.
7. Schema **App** (in alto) → ▶ sul simulatore. Sulla schermata Home tieni
   premuto → **Modifica** → **Aggiungi widget** → Fantatitano.
8. GitHub Desktop: fai **Commit** e **Push** del progetto (Xcode ha cambiato
   `project.pbxproj`): se no al prossimo Pull si incastra.

Poi la build 1.1 si archivia come sempre: il widget viaggia dentro l'app.

## 14. Acquisti in-app delle casse (versione 1.3, 18/12) — **TU** e **IO**

Le casse di Titan Deck (il gioco dentro l'app) si comprano con l'App Store, come chiede la regola 3.1.1:
su iPhone e iPad niente Google Play e nessun link a pagamenti fuori. **IO** ho fatto la parte di codice:

- `ios/App/App/AcquistiApple.swift`: il plugin StoreKit 2 (prezzi, acquisto, chiusura della transazione,
  transazioni in sospeso, avviso di quelle approvate più tardi), registrato in `AccediConApple.swift`;
- nel repository del gioco: il ponte `src/casa/nuova/negozio-apple.js` e il controllo sul server
  (`supabase/funzioni/tretorri-partita/apple.js`), che chiede ad Apple ogni transazione con l'App Store Server
  API prima di consegnare le buste. Lo stesso ID di transazione non si consegna mai due volte.

Prodotti (già su App Store Connect, consumabili): `tretorri.cassa.piccola` 2,39 €, `tretorri.cassa.media`
5,99 €, `tretorri.cassa.grande` 11,99 €. Niente «Ripristina acquisti»: per i consumabili Apple non lo chiede.

**TU**, in quest'ordine:

1. **La chiave per il server.** App Store Connect → Utenti e accessi → Integrazioni → **Acquisti in-app** →
   genera una chiave e scarica il file `.p8` (si scarica una volta sola). Annota l'**Issuer ID** (in alto nella
   pagina) e il **Key ID** della chiave. In Supabase (progetto dell'app) → Edge Functions → **Secrets** crea:
   - `APPLE_IAP_ISSUER_ID` = l'Issuer ID;
   - `APPLE_IAP_KEY_ID` = il Key ID;
   - `APPLE_IAP_CHIAVE` = tutto il testo del file `.p8`, con le righe `-----BEGIN PRIVATE KEY-----` e
     `-----END PRIVATE KEY-----`.
   Non incollarla in chat: va solo lì.
2. **La build 1.3** come al passo 7. In **Signing & Capabilities** controlla che ci sia **In-App Purchase**
   (se manca: **+ Capability**). Il resto non cambia.
3. **La prova con la Sandbox.** App Store Connect → Utenti e accessi → **Sandbox** → Tester → crea un tester
   (un'e-mail nuova, non il tuo ID Apple). Sull'iPhone: Impostazioni → App Store → **Account Sandbox** → entra
   col tester. Installa la 1.3 da TestFlight, apri il gioco → **Premi → Casse**: sul tasto devono comparire i
   prezzi dell'App Store. Compra una cassa: la finestra di Apple dice «[Sandbox]» e non paghi niente. La cassa
   si apre; ricomprala subito per controllare che si possa ripetere. Dimmelo e controllo nel database.
   Sotto le casse (lo vedi solo tu) c'è scritto da dove vengono i prezzi, per esempio «Prezzi dallo store · negozio
   ITA · EUR». Se compare **USA · USD** (il tasto dice $1.99 e la finestra di Apple 2,39 €, successo il 19/12 con la
   build 4), StoreKit sta leggendo il negozio americano: su iPhone vai in Impostazioni → App Store → **Account
   Sandbox** → Gestisci → paese **Italia**, oppure esci dall'account Sandbox (con TestFlight si compra comunque in
   prova). Dalla build 5 il gioco richiede i prezzi da solo quando il negozio cambia.
4. **In revisione.** Nella pagina della versione 1.3, sezione **Acquisti in-app**, aggiungi le tre casse
   (vanno mandate insieme alla prima versione che le usa). Ogni cassa ha lo screenshot in «Informazioni per la
   verifica». Aggiorna le note per il revisore con il testo di `store/scheda-appstore.md`.
5. **L'account di prova deve poter aprire il gioco.** Titan Deck si apre solo per te e per chi è nella beta:
   l'account del passo 6 va aggiunto alla beta (con un tuo link d'invito del gioco, o dimmelo e lo aggiungo io).
   Senza, il revisore non trova le casse e rifiuta.

**Fatto il 19/12:** 1.3 build 5 inviata in revisione con le tre casse (rilascio manuale). L'account
revisione@fantatitano.site è nella beta del gioco. In TestFlight StoreKit può dire «negozio USA» e mostrare
i dollari anche con un Apple ID italiano: è l'ambiente di prova di Apple, non il codice (la riga di controllo sotto
le casse lo mostra).

## Tempi in breve

| Passo | Chi | Tempo |
|---|---|---|
| 1. Account Apple Developer | AMICO | 1-2 giorni di attesa |
| 1b. Invito di Alex come Admin | AMICO, poi TU | 5 minuti |
| 2-4. Team ID, chiave notifiche, scheda | TU (+ IO) | 1 ora in tutto |
| 5. Controllare Xcode | TU | 10 minuti |
| 6. Account di prova | insieme | 20 minuti |
| 7. Build e upload | TU sul Mac | 2-3 ore |
| 8. TestFlight | TU | 20 minuti |
| 9. Revisione Apple | Apple | 1-2 giorni (+ un giro se rifiutano) |
