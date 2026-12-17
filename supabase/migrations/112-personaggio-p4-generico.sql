-- 112 · Testo p4, la p3 piu' generica (Alex, 17/12/2026): il gioco non e' ancora uscito
--
-- La 111 descriveva i contenuti a pagamento come «casse di carte» del «gioco di
-- carte di Fantatitano». Alex (17/12) preferisce non dare dettagli finche' il
-- gioco non esce: la casella facoltativa ora parla di «contenuti digitali a
-- pagamento dentro l'app di Fantatitano, come pacchetti di gioco acquistabili».
-- Resta chiaro cosa (disegno e nome), dove (dentro l'app, App Store e Google
-- Play) e che e' separata e facoltativa (GDPR art. 7.4).
--
-- E' una p4 e non una correzione della p3: il 17/12 qualcuno ha firmato la
-- p3 prima che uscisse questo testo, e la sua firma resta legata a quello che
-- ha letto (la 111 non cambia). Il contenuto e' lo stesso della p3, con parole
-- piu' generiche; per i contenuti a pagamento valgono p3 e p4 (e successive)
-- con la casella spuntata. Nessuna riga di adesioni_giocatori toccata.

insert into public.consensi_testi (versione, testo, impronta, dal)
select 'p4 · 17/12/2026', t, encode(sha256(convert_to(t, 'UTF8')), 'hex'), now()
  from (select replace($testo$Le frasi che si spuntano
[obbligatoria] Voglio il mio personaggio e sono d'accordo che compaia in Fantatitano, nel gioco e nei social.
[facoltativa] Il mio personaggio (disegno e nome) può comparire anche in contenuti digitali a pagamento dentro l'app di Fantatitano, come pacchetti di gioco acquistabili. Foto, video e voce no.
[obbligatoria] Dichiaro di essere la persona indicata.
Cosa comprende
Un personaggio a fumetto che ti somiglia, disegnato da Fantatitano con la maglia o i colori della tua squadra. Se giochi, compare accanto al tuo nome nell'app (listone, rose, formazioni, voti, classifiche e la tua pagina); se sei allenatore o fai parte dello staff, nella scheda della tua squadra. In tutti e due i casi anche nei post e nelle storie dei social di Fantatitano.
Il tuo nome, la squadra e il ruolo (in campo o nello staff), nel gioco e nei social. Se giochi, anche le statistiche di gara (presenze, minuti, gol, assist, cartellini).
Come lo disegniamo
Partiamo da foto in cui ci sei tu. Le usiamo solo per fare il disegno, con un servizio a pagamento che non le usa per addestrarsi, e non le pubblichiamo.
Contenuti a pagamento, solo se spunti la casella
Se spunti la casella facoltativa, il tuo personaggio (disegno e nome) può comparire anche in contenuti digitali a pagamento dentro l'app di Fantatitano, come pacchetti di gioco acquistabili nell'app su App Store e Google Play.
Se non la spunti, il personaggio compare solo nelle parti gratuite: lo facciamo lo stesso e il resto vale uguale.
Cosa non comprende
Sponsor, premi, shop e pubblicità: lì il personaggio non compare senza un tuo accordo scritto a parte. Foto, video e voce restano fuori, anche nei contenuti a pagamento.
Per chi
Solo per chi ha 18 anni o più.
Se cambi idea
Puoi ritirare il consenso quando vuoi: dal tuo profilo nell'app, scrivendo a @fantatitano su Instagram o a support@fantatitano.site. Entro 7 giorni il personaggio sparisce dall'app e torna l'avatar di sempre. Puoi anche ritirare solo il consenso per i contenuti a pagamento: entro 7 giorni il personaggio non compare più lì e resta nel resto dell'app. Ritirarlo non costa niente e non ha conseguenze.
Cosa conserviamo
La tua scelta (anche quella sui contenuti a pagamento), il nome, la squadra, il numero di maglia o il ruolo nello staff, il profilo Instagram se lo hai dato, data e ora, l'indirizzo IP e il tipo di dispositivo da cui hai inviato, la versione di questo testo e come abbiamo verificato che sei tu, compreso lo screenshot del messaggio di verifica. Lo legge solo chi gestisce l'app. Lo teniamo finché il consenso vale e per 2 anni dopo un ritiro, come prova di cosa avevi scelto.$testo$, E'\r', '')::text as t) x
on conflict (versione) do update set testo = excluded.testo, impronta = excluded.impronta
  where public.consensi_testi.testo <> excluded.testo
    and not exists (select 1 from public.adesioni_giocatori a where a.versione = excluded.versione);

-- Controllo: p1, p2, p3 e p4 ci sono, ognuna con la sua impronta.
select versione, impronta from public.consensi_testi where versione like 'p_ · %' order by versione;
