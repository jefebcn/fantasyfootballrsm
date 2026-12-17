-- 111 · Il personaggio nei contenuti a pagamento di Tre Torri: testo p3 (Alex, 17/12/2026)
--
-- Le carte dei calciatori del gioco di carte (per ora «Tre Torri», nome non
-- ancora deciso: nel testo non c'e', cosi' cambiarlo non costa una p4)
-- potranno uscire anche nelle casse a
-- pagamento (acquisti dentro l'app su App Store e Google Play). La p2 diceva
-- «Sponsor, premi, shop e pubblicita': li' il personaggio non compare senza un
-- tuo accordo scritto a parte», quindi serve un testo nuovo: la «p3».
-- L'uso GRATUITO del personaggio nei giochi di Fantatitano (fantacalcio e
-- gioco di carte) e' gia' coperto da p1 e p2 («nel gioco e nei social»,
-- Alex 17/12): la casella serve solo per i contenuti a pagamento.
--
-- Il consenso commerciale e' una casella FACOLTATIVA, separata e mai gia'
-- spuntata: il personaggio gratuito non dipende da quella scelta (GDPR art.
-- 7.4: un consenso legato per forza a un servizio che non ne ha bisogno
-- rischia di non essere libero, quindi di non valere). Si salva nella colonna
-- `sponsor` di adesioni_giocatori (044), che Tre Torri legge: sponsor = true,
-- stato 'verificato', ritirato_at vuoto, sull'adesione piu' recente. ATTENZIONE
-- per chi legge: `sponsor` = true c'e' anche sulle adesioni v1 della pagina
-- «Per i calciatori» (nome in iniziative con sponsor o premi, senza
-- personaggio): per le casse vale solo con versione 'p3 · ...' o successiva.
--
-- p1 (082) e p2 (102) restano com'erano: chi le ha firmate ha letto quelle e
-- il commerciale vale solo da quando lo da' con la p3. Nessuna riga di
-- adesioni_giocatori toccata, nessuna tabella e nessun permesso nuovi: solo
-- un insert in consensi_testi. Si puo' rieseguire; finche' nessuno ha
-- firmato la p3 si corregge rieseguendo, dopo e' una p4.

insert into public.consensi_testi (versione, testo, impronta, dal)
select 'p3 · 17/12/2026', t, encode(sha256(convert_to(t, 'UTF8')), 'hex'), now()
  from (select replace($testo$Le frasi che si spuntano
[obbligatoria] Voglio il mio personaggio e sono d'accordo che compaia in Fantatitano, nel gioco e nei social.
[facoltativa] Il mio personaggio (disegno e nome) può comparire anche in contenuti a pagamento del gioco di carte di Fantatitano, come le casse di carte acquistabili nell'app. Foto, video e voce no.
[obbligatoria] Dichiaro di essere la persona indicata.
Cosa comprende
Un personaggio a fumetto che ti somiglia, disegnato da Fantatitano con la maglia o i colori della tua squadra. Se giochi, compare accanto al tuo nome nell'app (listone, rose, formazioni, voti, classifiche e la tua pagina); se sei allenatore o fai parte dello staff, nella scheda della tua squadra. In tutti e due i casi anche nei post e nelle storie dei social di Fantatitano.
Il tuo nome, la squadra e il ruolo (in campo o nello staff), nel gioco e nei social. Se giochi, anche le statistiche di gara (presenze, minuti, gol, assist, cartellini).
Come lo disegniamo
Partiamo da foto in cui ci sei tu. Le usiamo solo per fare il disegno, con un servizio a pagamento che non le usa per addestrarsi, e non le pubblichiamo.
Contenuti a pagamento, solo se spunti la casella
Fantatitano ha anche un gioco di carte. Se spunti la casella facoltativa, il tuo personaggio (disegno e nome) può comparire anche in contenuti a pagamento del gioco, come le casse di carte acquistabili nell'app su App Store e Google Play.
Se non la spunti, il personaggio compare solo nelle parti gratuite, anche del gioco di carte: lo facciamo lo stesso e il resto vale uguale.
Cosa non comprende
Sponsor, premi, shop e pubblicità fuori dal gioco di carte: lì il personaggio non compare senza un tuo accordo scritto a parte. Foto, video e voce restano fuori, anche nel gioco di carte.
Per chi
Solo per chi ha 18 anni o più.
Se cambi idea
Puoi ritirare il consenso quando vuoi: dal tuo profilo nell'app, scrivendo a @fantatitano su Instagram o a support@fantatitano.site. Entro 7 giorni il personaggio sparisce dall'app e torna l'avatar di sempre. Puoi anche ritirare solo il consenso per i contenuti a pagamento: entro 7 giorni il personaggio non compare più lì e resta nel resto dell'app. Ritirarlo non costa niente e non ha conseguenze.
Cosa conserviamo
La tua scelta (anche quella sui contenuti a pagamento), il nome, la squadra, il numero di maglia o il ruolo nello staff, il profilo Instagram se lo hai dato, data e ora, l'indirizzo IP e il tipo di dispositivo da cui hai inviato, la versione di questo testo e come abbiamo verificato che sei tu, compreso lo screenshot del messaggio di verifica. Lo legge solo chi gestisce l'app. Lo teniamo finché il consenso vale e per 2 anni dopo un ritiro, come prova di cosa avevi scelto.$testo$, E'\r', '')::text as t) x
on conflict (versione) do update set testo = excluded.testo, impronta = excluded.impronta
  where public.consensi_testi.testo <> excluded.testo
    and not exists (select 1 from public.adesioni_giocatori a where a.versione = excluded.versione);

-- Controllo: p1, p2 e p3 ci sono, ognuna con la sua impronta.
select versione, impronta from public.consensi_testi where versione like 'p_ · %' order by versione;
