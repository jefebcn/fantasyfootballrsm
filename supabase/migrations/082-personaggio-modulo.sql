-- 082 · «Vuoi il tuo personaggio?» (Alex, 01/12/2026)
--
-- Il modulo #/personaggio scrive in adesioni_giocatori come #/giocatori
-- (scelta 'aderisco', stesso codice da mandare in DM, stessa verifica dalla
-- console), con due differenze:
--   - il testo letto e' «p1»: il personaggio somigliante e' immagine della
--     persona, e la v1 dice proprio che l'immagine non e' compresa;
--   - nella nota c'e' «Personaggio · maglia N», cosi' chi verifica sa che
--     cosa e' stato chiesto (la nota e' sigillata come il resto, 044).
--
-- I disegni non stanno nel repository (e' pubblico: un ritiro non si
-- toglie dalla storia di git). Stanno nel bucket pubblico «personaggi»:
-- gli esempi del modulo in esempi/, li carica Alex dal pannello di
-- Supabase (Storage). Nessuna regola di scrittura: da app e da anon non
-- si carica niente, solo chi entra nel pannello.
--
-- Si puo' rieseguire. Il testo p1, finche' nessuno l'ha firmato, si
-- corregge rieseguendo; dopo, una correzione e' una p2.

insert into public.consensi_testi (versione, testo, impronta, dal)
select 'p1 · 01/12/2026', t, encode(sha256(convert_to(t, 'UTF8')), 'hex'), '2026-12-01 12:00+01'
  from (select replace($testo$Le frasi che si spuntano
[obbligatoria] Voglio il mio personaggio e sono d'accordo che compaia in Fantatitano, nel gioco e nei social.
[obbligatoria] Dichiaro di essere la persona indicata.
Cosa comprende
Un personaggio a fumetto che ti somiglia, disegnato da Fantatitano con la maglia della tua squadra. Compare accanto al tuo nome nell'app (listone, rose, formazioni, voti, classifiche e la tua pagina) e nei post e nelle storie dei social di Fantatitano.
Il tuo nome, ruolo, squadra e statistiche di gara (presenze, minuti, gol, assist, cartellini), nel gioco e nei social.
Come lo disegniamo
Partiamo da foto in cui ci sei tu. Le usiamo solo per fare il disegno, con un servizio a pagamento che non le usa per addestrarsi, e non le pubblichiamo.
Cosa non comprende
Sponsor, premi, shop e pubblicità: lì il personaggio non compare senza un tuo accordo scritto a parte. Foto, video e voce restano fuori.
Per chi
Solo per chi ha 18 anni o più.
Se cambi idea
Puoi ritirare il consenso quando vuoi: dal tuo profilo nell'app, scrivendo a @fantatitano su Instagram o a support@fantatitano.site. Entro 7 giorni il personaggio sparisce dall'app e torna l'avatar di sempre. Ritirarlo non costa niente e non ha conseguenze.
Cosa conserviamo
La tua scelta, il nome, la squadra, il numero di maglia, il profilo Instagram se lo hai dato, data e ora, l'indirizzo IP e il tipo di dispositivo da cui hai inviato, la versione di questo testo e come abbiamo verificato che sei tu, compreso lo screenshot del messaggio di verifica. Lo legge solo chi gestisce l'app. Lo teniamo finché il consenso vale e per 2 anni dopo un ritiro, come prova di cosa avevi scelto.$testo$, E'\r', '')::text as t) x
on conflict (versione) do update set testo = excluded.testo, impronta = excluded.impronta
  where public.consensi_testi.testo <> excluded.testo
    and not exists (select 1 from public.adesioni_giocatori a where a.versione = excluded.versione);

-- Il bucket degli esempi (e poi dei personaggi veri). Pubblico in lettura;
-- solo immagini, al massimo 1 MB l'una.
-- Su Supabase lo schema storage c'e'; nel Postgres nudo delle prove no (come la 047).
do $$ begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('personaggi', 'personaggi', true, 1048576, array['image/webp', 'image/png', 'image/jpeg'])
    on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
  end if;
end $$;
