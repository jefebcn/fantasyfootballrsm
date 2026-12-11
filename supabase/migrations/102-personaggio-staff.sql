-- 102 · Il personaggio anche per allenatori e staff (Alex, 11/12/2026)
--
-- «È allenatore del Domagnano... prendiamo consensi anche a loro, allarghiamo
-- la lista». Il modulo #/personaggio chiede «Giocatore» o «Allenatore o
-- staff»: allo staff il ruolo invece del numero di maglia, e la nota diventa
-- «Personaggio · staff · <ruolo>» (la console li riconosce da li').
--
-- Il testo letto cambia, quindi e' una versione nuova: «p2». La p1 della
-- 082 resta com'e': chi l'ha firmata ha letto quella, e il suo consenso non
-- cambia (Alex: «se non cambiera nulla con i consensi va bene p2»). Cambia
-- solo dove compare il personaggio di chi non gioca (la scheda della squadra)
-- e cosa conserviamo (il ruolo nello staff al posto della maglia).
--
-- Solo un insert in consensi_testi: nessuna tabella, nessun permesso,
-- nessuna riga di adesioni_giocatori toccata. Si puo' rieseguire; finche'
-- nessuno ha firmato la p2 si corregge rieseguendo, dopo e' una p3.

insert into public.consensi_testi (versione, testo, impronta, dal)
select 'p2 · 11/12/2026', t, encode(sha256(convert_to(t, 'UTF8')), 'hex'), '2026-12-11 12:00+01'
  from (select replace($testo$Le frasi che si spuntano
[obbligatoria] Voglio il mio personaggio e sono d'accordo che compaia in Fantatitano, nel gioco e nei social.
[obbligatoria] Dichiaro di essere la persona indicata.
Cosa comprende
Un personaggio a fumetto che ti somiglia, disegnato da Fantatitano con la maglia o i colori della tua squadra. Se giochi, compare accanto al tuo nome nell'app (listone, rose, formazioni, voti, classifiche e la tua pagina); se sei allenatore o fai parte dello staff, nella scheda della tua squadra. In tutti e due i casi anche nei post e nelle storie dei social di Fantatitano.
Il tuo nome, la squadra e il ruolo (in campo o nello staff), nel gioco e nei social. Se giochi, anche le statistiche di gara (presenze, minuti, gol, assist, cartellini).
Come lo disegniamo
Partiamo da foto in cui ci sei tu. Le usiamo solo per fare il disegno, con un servizio a pagamento che non le usa per addestrarsi, e non le pubblichiamo.
Cosa non comprende
Sponsor, premi, shop e pubblicità: lì il personaggio non compare senza un tuo accordo scritto a parte. Foto, video e voce restano fuori.
Per chi
Solo per chi ha 18 anni o più.
Se cambi idea
Puoi ritirare il consenso quando vuoi: dal tuo profilo nell'app, scrivendo a @fantatitano su Instagram o a support@fantatitano.site. Entro 7 giorni il personaggio sparisce dall'app e torna l'avatar di sempre. Ritirarlo non costa niente e non ha conseguenze.
Cosa conserviamo
La tua scelta, il nome, la squadra, il numero di maglia o il ruolo nello staff, il profilo Instagram se lo hai dato, data e ora, l'indirizzo IP e il tipo di dispositivo da cui hai inviato, la versione di questo testo e come abbiamo verificato che sei tu, compreso lo screenshot del messaggio di verifica. Lo legge solo chi gestisce l'app. Lo teniamo finché il consenso vale e per 2 anni dopo un ritiro, come prova di cosa avevi scelto.$testo$, E'\r', '')::text as t) x
on conflict (versione) do update set testo = excluded.testo, impronta = excluded.impronta
  where public.consensi_testi.testo <> excluded.testo
    and not exists (select 1 from public.adesioni_giocatori a where a.versione = excluded.versione);

-- Controllo: p1 e p2 ci sono tutte e due, ognuna con la sua impronta.
select versione, impronta from public.consensi_testi where versione like 'p_ · %' order by versione;
