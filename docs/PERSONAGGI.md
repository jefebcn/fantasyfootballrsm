# Personaggi somiglianti dei calciatori

Deciso con Alex il 26/11, ripreso il 01/12 (migrazione 082). Al posto
dell'avatar generico (`src/avatar.js`), chi lo chiede ha un personaggio a
fumetto che gli somiglia, con un tocco a sorpresa (mantello, macchina,
animale). Una caricatura riconoscibile è immagine della persona (art. 10 c.c.,
artt. 96-97 L. 633/1941) e l'app ha sponsor e shop: quindi solo col consenso,
e solo per QUEL disegno.

## Le regole (valgono sempre)

- Due strade per il consenso, tutte e due sopra un «Ci sto» verificato, non
  ritirato, maggiorenne (niente U18 nemmeno col genitore):
  - la casella del testo v2 nel modulo `#/giocatori` (chiusa finché Alex non
    accende `personaggi_aperti` col via di Elisa sul testo v2; il database
    rifiuta le richieste col personaggio a interruttore spento);
  - l'accordo scritto a parte (`consensi_immagine`: DM, e-mail o carta), con lo
    screenshot fra le prove della sua richiesta. Si registra dalla console.
- I 25 «Ci sto» v1 NON valgono per il personaggio (Alex, 01/12: «niente finché
  non firmano»). Accordi scritti oggi: Simone Nanni e Daniele Babboni.
- Foto: le manda il calciatore dal modulo (bucket privato `selfie`, cartella =
  suo codice). Mai foto da FSGC, giornali o social. Si cancellano entro 30
  giorni (`selfie_da_cancellare()`), anche dal servizio usato per disegnare.
- Disegno: Gemini via API a pagamento, MAI l'app consumer. Stile fisso, maglia
  nei colori della squadra, niente stemmi o marchi.
- Approvazione: il calciatore vede QUEL disegno e dice sì (console: «Approvato
  via Instagram / dalla società»; oppure `personaggio_rispondi` col codice).
  Ogni disegno nuovo si riapprova.
- Mai nel repo (è pubblico): i disegni stanno nel bucket pubblico
  `personaggi`, nome `<player_id>-<16 hex>`, in due misure (`-256.webp`,
  `-512.webp`). Un disegno nuovo è un nome nuovo.
- Cosa mostrare lo decide il database: `personaggi_attivi()` (approvati,
  consenso valido adesso, non esclusi, nomi brevi spenti). Ritiro, «Non voglio
  comparire», esclusione 041 o accordo ritirato → «ritirato» da solo, e il file
  va cancellato (`personaggi_da_cancellare()`).
- Chi ha già il consenso può solo ritirarlo: `#/personaggio` col codice
  (`personaggio_stato`, `personaggio_ritira`). Resta col nome, torna subito
  all'avatar generico.
- Mai shop, merchandising, pubblicità a pagamento. Con sponsor solo con la
  casella sponsor.

## Dove sta nel codice

| Cosa | File |
|---|---|
| Database, regole, storage | `supabase/migrations/082-personaggi.sql`, prove in `supabase/prove/personaggi.sql` |
| Figura col bordo lime | `src/avatar.js` (`impostaPersonaggi`), caricata in `src/state.js`, CSS `.av-pers` |
| Pagina del calciatore | `src/views/personaggio.js` (`#/personaggio`, anche senza account) |
| Casella e 2 foto nel modulo | `src/views/adesione.js` (`TESTO_CONSENSO_V2`, solo a interruttore acceso) |
| Invito in Home (si chiude con ✕) | `src/views/dashboard.js` (`invitoPersonaggi`) |
| Console: interruttore, accordo scritto, disegno, approvazione | `src/views/admin.js` (`personaggiCard`) |
| Prova nel browser | `prove/personaggi.cjs` |

Il disegno si carica dalla console in PNG o WebP scontornato: l'app lo
ricodifica in webp 256 e 512. Safari non sa scrivere webp: da iPhone la console
lo dice, si carica da Chrome (anche sul computer).

## A mano (Alex)

- Testo v2 (in 082) a Elisa. Finché nessuno ci aderisce si corregge
  rieseguendo la 082 (e `TESTO_CONSENSO_V2` in `adesione.js`: una prova li
  confronta).
- Per Nanni e Babboni: registrare l'accordo scritto con lo screenshot, caricare
  il disegno, mostrarglielo, approvare.
- Cancellare le foto dal computer e dalla cronologia del servizio dopo ogni disegno.

## Scheda di stile (prove del 26/11)

Lo stile è quello dei personaggi 101-230 di `media/avatar`: figura intera in
azione di gioco, testa grande ma non enorme (circa 1/4 dell'altezza), corpo
atletico, pittura digitale tipo figurina, contorno scuro sottile, maglia a tinta
unita col numero, niente fondo. Bocciati: mezzibusti, vettoriale piatto,
giocattolo 3D, fumetto a inchiostro. Il solo testo si avvicina ma non basta
(testa troppo grande, viso troppo fotografico, alone chiaro attorno): servono
le immagini di riferimento, quindi Gemini Pro (Nano Banana Pro) con allegati.

Allegati fissi: `media/avatar/149.webp`, `173.webp`, `205.webp` (stile) + le 2
foto del calciatore (somiglianza). Per le prove: un volto inventato o la propria
foto, mai un calciatore senza consenso. Con le foto vere solo via API (regole sopra).

Prompt (inglese, rende meglio; cambiare solo le parti tra < >):

    Use the first three images ONLY as the art style reference: same full-body
    chibi sports-sticker look, same head-to-body ratio (head about one quarter
    of total height), same digital painting, soft cel shading, glossy hair
    highlights and the same thin dark outline. Do not copy their faces or kits.
    Use the other images ONLY for the person's likeness: face shape, hairline and
    hairstyle, beard, skin tone, eyes, nose, ears. Keep a friendly, flattering
    caricature, never grotesque.
    Pose: <dribbling with the ball at his feet | goal celebration, knee slide |
    pointing to the sky | shooting>. Three-quarter view, whole body in frame.
    Kit: plain <colour> shirt with <colour> trim, white number <n> on chest and
    shorts, <colour> shorts and socks. No logos, no badges, no sponsors, no
    brand marks anywhere, including boots. Plain coloured boots.
    Background: flat solid #1A1230, no ground shadow, nothing else. Square image.

Controllo prima di approvare: si riconosce a 34x40 px (misura delle liste)?
Niente marchi su maglia e scarpe (il 230 ha un baffo sul petto: mai come
riferimento)? Proporzioni uguali agli altri? Poi `make-avatar.py`-style
scontorno sul fondo piatto.
