-- Il FantaFutsal sul server (futsal-01..05), con le policy che contano:
-- si gioca come «authenticated», il ruolo che PostgREST usa per chi ha fatto
-- l'accesso.
\set ON_ERROR_STOP on

insert into public.profiles (id, display_name) values ('fut_alex', 'Alex'), ('fut_bea', 'Bea'), ('fut_cip', 'Cip')
on conflict (id) do nothing;

create or replace function pg_temp.entra(p text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claims', json_build_object('sub', p)::text, false); end $$;
create or replace function pg_temp.esige(descrizione text, condizione boolean) returns void language plpgsql as $$
begin
  if condizione then raise notice 'ok  %', descrizione;
  else raise exception 'FALLITA: %', descrizione; end if;
end $$;

-- Una rosa valida presa dal listone (futsal-04): la Porta del cailungo, poi
-- 4 difensori e 4 attaccanti di otto squadre diverse, i meno cari della
-- giornata; in campo quanti ne vuole lo schema, il sesto uomo e' il primo
-- che resta fuori.
create or replace function pg_temp.formazione(schema text, n int default 29) returns jsonb language plpgsql as $$
declare usati text[] := array['cailungo']; d text[] := '{}'; a text[] := '{}'; r text; g record; tit text[]; fuori text[]; nd int;
begin
  foreach r in array array['D', 'D', 'D', 'D', 'A', 'A', 'A', 'A'] loop
    select x.id, x.club into g from public.futsal_giocatori x join public.futsal_quotazioni q on q.id = x.id and q.giornata = n
     where x.ruolo = r and not x.club = any(usati) order by q.valore, x.id limit 1;
    if r = 'D' then d := d || g.id; else a := a || g.id; end if;
    usati := usati || g.club;
  end loop;
  nd := split_part(schema, '-', 1)::int;
  tit := d[1:nd] || a[1:4 - nd];
  fuori := array(select x from unnest(d || a) x where not x = any(tit));
  return jsonb_build_object('schema', schema, 'porta', 'cailungo', 'D', to_jsonb(d), 'A', to_jsonb(a), 'titolari', to_jsonb(tit),
                            'sesto', fuori[1], 'capitano', tit[1], 'vice', tit[2]);
end $$;

select pg_temp.esige('il listone del futsal e'' nel database', (select count(*) from public.futsal_giocatori) > 150);
-- la FSGC ha messo le date solo alle prime giornate: le altre arrivano con
-- le importazioni successive, e fino ad allora la giornata risulta chiusa
select pg_temp.esige('ci sono le chiusure delle giornate gia'' in calendario', (select count(*) from public.futsal_lock) >= 12);
select pg_temp.esige('una giornata senza data risulta chiusa', public.futsal_chiusa(30));

-- una giornata aperta (la 29, spostata nel futuro) e una chiusa (la 1); la
-- 29 ha le sue quotazioni (quelle dell'ultima giornata pronta), la 28 no:
-- li' il mercato e' chiuso
insert into public.futsal_lock (giornata, lock_at) values (29, now() + interval '3 days'), (28, now() + interval '2 days')
on conflict (giornata) do update set lock_at = excluded.lock_at;
update public.futsal_lock set lock_at = now() - interval '3 days' where giornata = 1;
insert into public.futsal_quotazioni (giornata, id, valore)
select 29, id, valore from public.futsal_quotazioni where giornata = (select max(giornata) from public.futsal_quotazioni where giornata < 28)
on conflict do nothing;
select pg_temp.esige('le quotazioni del futsal sono nel database', (select count(*) from public.futsal_quotazioni where giornata = 1) > 150);

set role authenticated;

select pg_temp.entra('fut_alex');
insert into public.futsal_iscritti (user_id, squadra, colore, iniziali, club_cuore) values ('fut_alex', 'Titani Futsal', '#1B84C6', 'TF', 'murata');
select pg_temp.entra('fut_bea');
insert into public.futsal_iscritti (user_id, squadra) values ('fut_bea', 'Borgo C5');
do $$ begin
  insert into public.futsal_iscritti (user_id, squadra) values ('fut_alex', 'Finto');
  raise exception 'FALLITA: si e'' iscritto qualcun altro';
exception when others then
  if sqlerrm like 'FALLITA:%' then raise; end if;
  raise notice 'ok  non si iscrive un altro al suo posto';
end $$;
-- futsal-09: data d'iscrizione e squadra del cuore non si riscrivono dall'app
select pg_temp.entra('fut_alex');
update public.futsal_iscritti set created_at = '2026-01-01', club_cuore = 'virtus', squadra = 'Titani C5' where user_id = 'fut_alex';
select pg_temp.esige('l''iscrizione non si retrodata e la squadra del cuore resta, il nome invece cambia',
  (select created_at > '2026-06-01' and club_cuore = 'murata' and squadra = 'Titani C5' from public.futsal_iscritti where user_id = 'fut_alex'));
select pg_temp.entra('fut_bea');
update public.futsal_iscritti set club_cuore = 'virtus' where user_id = 'fut_bea';
select pg_temp.esige('chi non l''aveva scelta la sceglie una volta', (select club_cuore from public.futsal_iscritti where user_id = 'fut_bea') = 'virtus');
-- futsal-10: due squadre non si chiamano uguali (maiuscole e spazi non contano)
do $$ begin
  update public.futsal_iscritti set squadra = ' titani c5 ' where user_id = 'fut_bea';
  raise exception 'FALLITA: due squadre con lo stesso nome';
exception when others then if sqlerrm like 'FALLITA:%' then raise; end if;
  raise notice 'ok  il nome di una squadra già presa non passa (%)', sqlerrm;
end $$;

-- rosa e formazione
select pg_temp.entra('fut_alex');
insert into public.futsal_formazioni (user_id, giornata, formazione) values ('fut_alex', 29, pg_temp.formazione('2-2'));
select pg_temp.esige('una rosa 2-2 valida si consegna', exists (select 1 from public.futsal_formazioni where user_id = 'fut_alex' and giornata = 29));
update public.futsal_formazioni set formazione = pg_temp.formazione('3-1') where user_id = 'fut_alex' and giornata = 29;
select pg_temp.esige('e si passa al 3-1 con la stessa rosa',
  (select formazione ->> 'schema' from public.futsal_formazioni where user_id = 'fut_alex' and giornata = 29) = '3-1');
update public.futsal_formazioni set formazione = pg_temp.formazione('1-3') where user_id = 'fut_alex' and giornata = 29;
select pg_temp.esige('e al 1-3', (select formazione ->> 'schema' from public.futsal_formazioni where user_id = 'fut_alex' and giornata = 29) = '1-3');

do $$ declare f jsonb; begin
  begin
    insert into public.futsal_formazioni (user_id, giornata, formazione) values ('fut_alex', 1, pg_temp.formazione('2-2'));
    raise exception 'FALLITA: consegnata a giornata chiusa';
  exception when others then if sqlerrm like 'FALLITA:%' then raise; end if;
    raise notice 'ok  a giornata chiusa non si consegna';
  end;
  begin
    f := pg_temp.formazione('2-2'); f := jsonb_set(f, '{schema}', '"3-1"');
    update public.futsal_formazioni set formazione = f where user_id = 'fut_alex' and giornata = 29;
    raise exception 'FALLITA: ruoli sbagliati accettati';
  exception when others then if sqlerrm like 'FALLITA:%' then raise; end if;
    raise notice 'ok  ruoli in campo che non tornano con lo schema: rifiutata (%)', sqlerrm;
  end;
  begin
    -- un attaccante del cailungo (la squadra della Porta) messo fra i difensori
    f := pg_temp.formazione('2-2');
    f := jsonb_set(f, '{D,3}', to_jsonb((select id from public.futsal_giocatori where ruolo = 'A' and club = 'cailungo' order by id limit 1)));
    update public.futsal_formazioni set formazione = f where user_id = 'fut_alex' and giornata = 29;
    raise exception 'FALLITA: un attaccante fra i difensori accettato';
  exception when others then if sqlerrm like 'FALLITA:%' then raise; end if;
    raise notice 'ok  un giocatore nel ruolo sbagliato: rifiutata (%)', sqlerrm;
  end;
  begin
    -- Porta del club del primo difensore, e lo stesso club per un attaccante: tre
    f := pg_temp.formazione('2-2');
    f := jsonb_set(f, '{porta}', to_jsonb((select club from public.futsal_giocatori where id = f -> 'D' ->> 0)));
    f := jsonb_set(f, '{A,3}', to_jsonb((select id from public.futsal_giocatori where ruolo = 'A' and club = f ->> 'porta'
      and not id = any(array(select jsonb_array_elements_text(f -> 'A'))) order by id limit 1)));
    update public.futsal_formazioni set formazione = f where user_id = 'fut_alex' and giornata = 29;
    raise exception 'FALLITA: tre della stessa squadra accettati';
  exception when others then if sqlerrm like 'FALLITA:%' then raise; end if;
    raise notice 'ok  tre della stessa squadra: rifiutata (%)', sqlerrm;
  end;
  begin
    f := pg_temp.formazione('2-2'); f := jsonb_set(f, '{vice}', f -> 'capitano');
    update public.futsal_formazioni set formazione = f where user_id = 'fut_alex' and giornata = 29;
    raise exception 'FALLITA: capitano e vice uguali accettati';
  exception when others then if sqlerrm like 'FALLITA:%' then raise; end if;
    raise notice 'ok  capitano e vice uguali: rifiutata';
  end;
  begin
    f := pg_temp.formazione('2-2'); f := jsonb_set(f, '{sesto}', f -> 'titolari' -> 0);
    update public.futsal_formazioni set formazione = f where user_id = 'fut_alex' and giornata = 29;
    raise exception 'FALLITA: sesto uomo in campo accettato';
  exception when others then if sqlerrm like 'FALLITA:%' then raise; end if;
    raise notice 'ok  il sesto uomo non puo'' essere anche in campo';
  end;
end $$;

-- il mercato: a quotazioni definitive servono i crediti
reset role;
update public.futsal_quotazioni set valore = 15 where giornata = 29 and id not like 'P:%';
set role authenticated;
select pg_temp.entra('fut_bea');
do $$ begin
  insert into public.futsal_formazioni (user_id, giornata, formazione) values ('fut_bea', 29, pg_temp.formazione('2-2'));
  raise exception 'FALLITA: rosa da 120 crediti accettata';
exception when others then if sqlerrm like 'FALLITA:%' then raise; end if;
  raise notice 'ok  una rosa che costa piu'' di 70 crediti: rifiutata (%)', sqlerrm;
end $$;
-- futsal-14: la PRIMA rosa si compra anche senza le quotazioni della
-- giornata (la 28 non le ha), ai prezzi dell'ultima giornata pronta
insert into public.futsal_formazioni (user_id, giornata, formazione) values ('fut_bea', 28, pg_temp.formazione('2-2', 1));
select pg_temp.esige('la prima rosa si compra anche coi referti della giornata prima ancora da arrivare',
  exists (select 1 from public.futsal_formazioni where user_id = 'fut_bea' and giornata = 28));
-- ...ma i crediti si contano lo stesso, sull'ultimo listino
reset role;
insert into public.futsal_quotazioni (giornata, id, valore)
select 27, id, 15 from public.futsal_quotazioni where giornata = 1 on conflict (giornata, id) do update set valore = 15;
set role authenticated;
select pg_temp.entra('fut_cip');
insert into public.futsal_iscritti (user_id, squadra) values ('fut_cip', 'Cip Calcetto');
do $$ begin
  insert into public.futsal_formazioni (user_id, giornata, formazione) values ('fut_cip', 28, pg_temp.formazione('2-2', 1));
  raise exception 'FALLITA: prima rosa da 120 crediti accettata sul listino vecchio';
exception when others then if sqlerrm like 'FALLITA:%' then raise; end if;
  raise notice 'ok  la prima rosa senza quotazioni si paga ai prezzi dell''ultimo listino (%)', sqlerrm;
end $$;
-- chi ha gia' una squadra invece aspetta i referti
reset role;
delete from public.futsal_quotazioni where giornata = 27;
insert into public.futsal_formazioni (user_id, giornata, formazione) values ('fut_cip', 27, pg_temp.formazione('2-2', 1));
set role authenticated;
select pg_temp.entra('fut_cip');
do $$ begin
  insert into public.futsal_formazioni (user_id, giornata, formazione) values ('fut_cip', 28, pg_temp.formazione('2-2', 1) || '{"porta": "murata"}');
  raise exception 'FALLITA: rosa cambiata senza quotazioni da chi ha gia'' una squadra';
exception when others then if sqlerrm like 'FALLITA:%' then raise; end if;
  raise notice 'ok  chi ha gia'' una squadra: senza le quotazioni della giornata il mercato e'' chiuso (%)', sqlerrm;
end $$;
-- le prove dopo vogliono Bea senza squadra e Cip non iscritto: si pulisce
reset role;
delete from public.futsal_formazioni where (user_id = 'fut_bea' and giornata = 28) or user_id = 'fut_cip';
delete from public.futsal_iscritti where user_id = 'fut_cip';
set role authenticated;
select pg_temp.entra('fut_alex');
update public.futsal_formazioni set formazione = jsonb_set(formazione, '{capitano}', formazione -> 'vice') || jsonb_build_object('vice', formazione -> 'capitano')
 where user_id = 'fut_alex' and giornata = 29;
select pg_temp.esige('chi non cambia la rosa non paga niente, anche se i prezzi sono saliti',
  (select formazione ->> 'capitano' = formazione -> 'titolari' ->> 1 from public.futsal_formazioni where user_id = 'fut_alex' and giornata = 29));
reset role;
select pg_temp.esige('il patrimonio parte da 70 crediti', public.futsal_patrimonio('fut_alex', 29) = 70);
set role authenticated;

-- chi vede cosa
select pg_temp.entra('fut_bea');
select pg_temp.esige('Bea non vede la formazione di Alex a giornata aperta',
  not exists (select 1 from public.futsal_formazioni where user_id = 'fut_alex' and giornata = 29));
reset role;
insert into public.futsal_formazioni (user_id, giornata, formazione) values ('fut_alex', 1, pg_temp.formazione('2-2', 1));
set role authenticated;
select pg_temp.esige('ma la vede a giornata chiusa',
  exists (select 1 from public.futsal_formazioni where user_id = 'fut_alex' and giornata = 1));
do $$ begin
  update public.futsal_formazioni set formazione = formazione where user_id = 'fut_alex' and giornata = 29;
  if found then raise exception 'FALLITA: Bea ha cambiato la formazione di Alex'; end if;
  raise notice 'ok  Bea non tocca la formazione di Alex';
end $$;

-- leghe
select pg_temp.entra('fut_alex');
select (public.futsal_crea_lega('Amici del lunedi', 'testa')).codice as codice \gset
select pg_temp.esige('Alex crea una lega testa a testa', :'codice' like 'F%');
select pg_temp.entra('fut_bea');
select public.futsal_entra_lega(:'codice');
select pg_temp.esige('Bea entra col codice', (select count(*) from public.futsal_membri m join public.futsal_leghe l on l.id = m.lega_id where l.codice = :'codice') = 2);
do $$ begin
  perform public.futsal_avvia_lega((select id from public.futsal_leghe limit 1));
  raise exception 'FALLITA: Bea ha avviato la lega di Alex';
exception when others then if sqlerrm like 'FALLITA:%' then raise; end if;
  raise notice 'ok  solo chi ha creato la lega la avvia';
end $$;
select pg_temp.entra('fut_alex');
select public.futsal_avvia_lega((select id from public.futsal_leghe where codice = :'codice')) as avvio \gset
select pg_temp.esige('avviata dalla prima giornata ancora aperta', :avvio = (select min(giornata) from public.futsal_lock where lock_at > now()));
select pg_temp.esige('con i membri di quel momento, in ordine di arrivo',
  (select membri_avvio from public.futsal_leghe where codice = :'codice') = array['fut_alex', 'fut_bea']);
select pg_temp.entra('fut_cip');
do $$ begin
  perform public.futsal_entra_lega((select codice from public.futsal_leghe limit 1));
  raise exception 'FALLITA: Cip, non iscritto, e'' entrato';
exception when others then if sqlerrm like 'FALLITA:%' then raise; end if;
  raise notice 'ok  chi non e'' iscritto al FantaFutsal non entra in una lega (%)', sqlerrm;
end $$;
select pg_temp.esige('Cip non vede la lega degli altri', not exists (select 1 from public.futsal_leghe));
select pg_temp.entra('fut_bea');
select public.futsal_esci_lega((select id from public.futsal_leghe where codice = :'codice'));
select pg_temp.esige('Bea esce dalla lega', not public.futsal_in_lega((select id from public.futsal_leghe limit 1)));
-- futsal-09: chi crea un testa a testa ed esce prima dell'avvio lo passa al membro entrato prima
select pg_temp.entra('fut_alex');
select (public.futsal_crea_lega('Da passare', 'testa')).codice as codice2 \gset
select pg_temp.entra('fut_bea');
select public.futsal_entra_lega(:'codice2');
select pg_temp.entra('fut_alex');
select public.futsal_esci_lega((select id from public.futsal_leghe where codice = :'codice2'));
select pg_temp.entra('fut_bea');
select pg_temp.esige('la lega non avviata passa a Bea, che la può avviare',
  (select creata_da from public.futsal_leghe where codice = :'codice2') = 'fut_bea');
-- futsal-16: il testa a testa parte da solo quando chiude la sua prima giornata
select pg_temp.entra('fut_alex');
select (public.futsal_crea_lega('Parte da sola', 'testa')).codice as codice3 \gset
select (public.futsal_crea_lega('Alex da solo', 'testa')).codice as codice4 \gset
select pg_temp.entra('fut_bea');
select public.futsal_entra_lega(:'codice3');
do $$ begin
  perform public.futsal_avvio_automatico();
  raise exception 'FALLITA: un utente ha lanciato l''avvio automatico';
exception when others then if sqlerrm like 'FALLITA:%' then raise; end if;
  raise notice 'ok  l''avvio automatico lo lancia solo il server';
end $$;
reset role;
select dalla_giornata as g3 from public.futsal_leghe where codice = :'codice3' \gset
select lock_at as lock3 from public.futsal_lock where giornata = :g3 \gset
select public.futsal_avvio_automatico();
select pg_temp.esige('prima della chiusura non parte', (select avvio_giornata from public.futsal_leghe where codice = :'codice3') is null);
update public.futsal_lock set lock_at = now() - interval '1 minute' where giornata = :g3;
set role authenticated;
select pg_temp.entra('fut_bea');
select public.futsal_entra_lega(:'codice3');
select pg_temp.esige('chiusa la giornata, chi passa dal codice la trova partita da quella giornata',
  (select avvio_giornata from public.futsal_leghe where codice = :'codice3') = :g3);
select pg_temp.esige('con le squadre di quel momento',
  (select membri_avvio from public.futsal_leghe where codice = :'codice3') = array['fut_alex', 'fut_bea']);
reset role;
select public.futsal_avvio_automatico();
select pg_temp.esige('con una squadra sola non parte',
  (select avvio_giornata from public.futsal_leghe where codice = :'codice4') is null);
update public.futsal_lock set lock_at = :'lock3' where giornata = :g3;
delete from public.futsal_leghe where codice in (:'codice3', :'codice4');

-- promemoria (futsal-03): chi e' iscritto, ha un telefono e non ha consegnato
insert into public.push_subscriptions (endpoint, user_id, p256dh, auth) values
  ('https://push.example/bea', 'fut_bea', 'k', 'a'), ('https://push.example/alex', 'fut_alex', 'k', 'a')
on conflict (endpoint) do nothing;
select pg_temp.esige('il promemoria va a Bea, che non ha ancora una squadra, e non ad Alex',
  (select array_agg(user_id) from public.futsal_da_avvisare(29)) = array['fut_bea']);
select pg_temp.esige('e una volta sola', not exists (select 1 from public.futsal_da_avvisare(29)));
select pg_temp.esige('un invio fallito si rimette in coda', public.futsal_promemoria_da_rifare(29, array['https://push.example/bea']) = 1);
-- futsal-11: «mercato aperto» a tutti gli iscritti col telefono, una volta per giornata, solo con le quotazioni
select pg_temp.esige('mercato aperto: lo sanno Alex e Bea',
  (select array_agg(user_id order by user_id) from public.futsal_mercato_da_avvisare(29)) = array['fut_alex', 'fut_bea']);
select pg_temp.esige('e una volta sola', not exists (select 1 from public.futsal_mercato_da_avvisare(29)));
select pg_temp.esige('senza quotazioni della giornata nessun avviso', not exists (select 1 from public.futsal_mercato_da_avvisare(39)));
-- futsal-18: «voti arrivati» a chi ha una formazione in vigore, con la formazione, una volta sola
select pg_temp.esige('voti arrivati: lo sa Alex, che ha la formazione, e non Bea',
  (select array_agg(endpoint) from public.futsal_voti_da_avvisare(29)) = array['https://push.example/alex']);
select pg_temp.esige('e una volta sola', not exists (select 1 from public.futsal_voti_da_avvisare(29)));
select pg_temp.esige('un invio fallito si rimette in coda', public.avvisi_da_rifare('futsal-voti-29', array['https://push.example/alex']) = 1);
select pg_temp.esige('e arriva con la formazione in vigore',
  (select formazione ? 'titolari' from public.futsal_voti_da_avvisare(29)));
set role authenticated;
select pg_temp.entra('fut_bea');
do $$ begin
  perform public.futsal_voti_da_avvisare(28);
  raise exception 'FALLITA: un utente ha letto chi avvisare dei voti';
exception when others then if sqlerrm like 'FALLITA:%' then raise; end if;
  raise notice 'ok  chi avvisare dei voti lo legge solo la funzione promemoria';
end $$;
reset role;
set role authenticated;
select pg_temp.entra('fut_bea');
do $$ begin
  perform public.futsal_mercato_da_avvisare(28);
  raise exception 'FALLITA: un utente ha letto chi avvisare del mercato';
exception when others then if sqlerrm like 'FALLITA:%' then raise; end if;
  raise notice 'ok  chi avvisare del mercato lo legge solo la funzione promemoria';
end $$;
select pg_temp.entra('fut_bea');
do $$ begin
  perform public.futsal_da_avvisare(29);
  raise exception 'FALLITA: un utente ha letto chi avvisare';
exception when others then if sqlerrm like 'FALLITA:%' then raise; end if;
  raise notice 'ok  chi avvisare lo legge solo la funzione promemoria (%)', sqlerrm;
end $$;
reset role;

-- futsal-12: il risultato provvisorio a mano lo scrive solo un amministratore, lo leggono tutti
update public.profiles set is_admin = true where id = 'fut_alex';
set role authenticated;
select pg_temp.entra('fut_bea');
do $$ begin
  insert into public.futsal_risultati_provvisori (giornata, casa, ospite, gc, go) values (11, 'sangiovanni', 'trefiori', 2, 1);
  raise exception 'FALLITA: un utente qualunque ha scritto un risultato provvisorio';
exception when others then if sqlerrm like 'FALLITA:%' then raise; end if;
  raise notice 'ok  un utente qualunque non scrive risultati provvisori';
end $$;
select pg_temp.entra('fut_alex');
insert into public.futsal_risultati_provvisori (giornata, casa, ospite, gc, go) values (11, 'sangiovanni', 'trefiori', 2, 1);
update public.futsal_risultati_provvisori set gc = 3 where giornata = 11 and casa = 'sangiovanni';
select pg_temp.entra('fut_bea');
select pg_temp.esige('Bea legge il 3-1 scritto da Alex',
  (select gc * 10 + go from public.futsal_risultati_provvisori where giornata = 11 and casa = 'sangiovanni') = 31);
delete from public.futsal_risultati_provvisori;
select pg_temp.esige('e non lo cancella', exists (select 1 from public.futsal_risultati_provvisori where giornata = 11));
select pg_temp.entra('fut_alex');
delete from public.futsal_risultati_provvisori where giornata = 11;
reset role;
update public.profiles set is_admin = false where id = 'fut_alex';
