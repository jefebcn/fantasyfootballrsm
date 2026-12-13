-- Le funzioni chiamate davvero, non solo create.
--
-- Il corpo di una funzione plpgsql non viene controllato quando la si crea:
-- un `user_id = auth.uid()` che confronta text con uuid passa la creazione e
-- scoppia il giorno che qualcuno prova a uscire da una lega. Qui si eseguono,
-- con un'identità in stile fornitore esterno (una stringa, non un uuid), che è
-- il caso che la migrazione 001 doveva rendere possibile.
\set ON_ERROR_STOP on

insert into public.profiles (id, display_name, is_judge) values
  ('user_alex', 'Alex', true), ('user_bea', 'Bea', false), ('user_cip', 'Cip', false)
on conflict (id) do nothing;

create or replace function pg_temp.entra(p text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claims', json_build_object('sub', p)::text, false); end $$;

-- Una formazione VERA per una squadra: dalla 028 il database rifiuta quelle
-- con giocatori che la squadra non ha, o coi ruoli che non tornano. Prende
-- dal listino i giocatori che servono al modulo, liberi in quella lega, e li
-- mette nella rosa della squadra.
create or replace function pg_temp.formazione(m uuid, modulo text) returns jsonb language plpgsql as $$
declare lid uuid; ids text[] := '{}'; r text; n int;
begin
  select league_id into lid from public.league_members where id = m;
  foreach r in array array['P', 'D', 'C', 'A'] loop
    n := case r when 'P' then 1 when 'D' then split_part(modulo, '-', 1)::int
                when 'C' then split_part(modulo, '-', 2)::int else split_part(modulo, '-', 3)::int end;
    ids := ids || array(select q.player_id from public.quotazioni q
                         where q.ruolo = r
                           and not exists (select 1 from public.rosters x where x.league_id = lid and x.player_id = q.player_id
                                             and x.released_at is null and x.member_id <> m)
                         order by q.player_id limit n);
  end loop;
  insert into public.rosters (league_id, member_id, player_id, price_paid)
    select lid, m, x, 1 from unnest(ids) x
     where not exists (select 1 from public.rosters y where y.member_id = m and y.player_id = x and y.released_at is null);
  return jsonb_build_object('formation', modulo, 'modulo', modulo, 'starters', to_jsonb(ids), 'bench', '[]'::jsonb);
end $$;

create or replace function pg_temp.esige(descrizione text, condizione boolean) returns void language plpgsql as $$
begin
  if condizione then raise notice 'ok  %', descrizione;
  else raise exception 'FALLITA: %', descrizione; end if;
end $$;

-- lega
select pg_temp.entra('user_alex');
select public.create_league('Lega di prova','LDP','Hasta El Chapo FC','#1B84C6','HEC') as lega \gset
select pg_temp.esige('Alex crea la lega', :'lega' is not null);

select pg_temp.entra('user_bea');
select public.join_league((select invite_code from public.leagues where id = :'lega'), 'Borgo FC', '#27ae60', 'BFC');
select pg_temp.esige('Bea entra col codice', (select count(*) from public.league_members where league_id = :'lega') = 2);

-- allenatore in seconda
select pg_temp.entra('user_bea');
select public.rigenera_codice_vice((select id from public.league_members where league_id = :'lega' and user_id='user_bea')) as codice \gset
select pg_temp.entra('user_cip');
select public.entra_come_vice(:'codice');
select pg_temp.esige('Cip diventa vice di Bea',
  (select vice_user_id from public.league_members where league_id = :'lega' and user_id='user_bea') = 'user_cip');
select pg_temp.esige('il vice risulta membro', public.is_league_member(:'lega'));
select pg_temp.esige('ma il vice non e amministratore', not public.is_league_admin(:'lega'));
select pg_temp.esige('il codice usato non vale più', not exists (select 1 from public.codici_vice c join public.league_members m on m.id = c.member_id where m.league_id = :'lega' and m.user_id = 'user_bea'));
-- 061: il codice lo legge solo il titolare della squadra, non gli altri della lega
select pg_temp.entra('user_bea');
select public.rigenera_codice_vice((select id from public.league_members where league_id = :'lega' and user_id='user_bea')) as codice2 \gset
set role authenticated;
select pg_temp.esige('Bea legge il suo codice', (select count(*) from public.codici_vice) = 1);
select pg_temp.entra('user_alex');
select pg_temp.esige('Alex, nella stessa lega, non legge il codice di Bea', (select count(*) from public.codici_vice) = 0);
select pg_temp.esige('e nemmeno dalla colonna vecchia', (select count(*) from public.league_members where vice_code is not null) = 0);
reset role;

select pg_temp.entra('user_alex');
select pg_temp.esige('chi crea la lega ne e amministratore', public.is_league_admin(:'lega'));

select pg_temp.entra('user_bea');
select public.togli_vice((select id from public.league_members where league_id = :'lega' and user_id='user_bea'));
select pg_temp.esige('il vice si toglie',
  (select vice_user_id from public.league_members where league_id = :'lega' and user_id='user_bea') is null);

-- calendario dei lock
select pg_temp.entra('user_alex');
select public.sync_matchday_locks(jsonb_build_array(
  jsonb_build_object('matchday',1,'lock_at','2026-09-05T13:00:00Z'),
  jsonb_build_object('matchday',2,'lock_at','2026-09-12T13:00:00Z'))) as scritte \gset
select pg_temp.esige('il Giudice Dati allinea due giornate', :'scritte'::int = 2);
select pg_temp.esige('e la data letta e quella scritta',
  public.matchday_lock_at(1) = '2026-09-05T13:00:00Z'::timestamptz);
select public.sync_matchday_locks(jsonb_build_array(
  jsonb_build_object('matchday',1,'lock_at','2026-09-05T13:00:00Z'),
  jsonb_build_object('matchday',2,'lock_at','2026-09-12T13:00:00Z'))) as riscritte \gset
select pg_temp.esige('rimandare le stesse date non riscrive niente', :'riscritte'::int = 0);

select pg_temp.entra('user_bea');
do $$ begin
  perform public.sync_matchday_locks('[]'::jsonb);
  raise exception 'FALLITA: chi non e Giudice Dati ha potuto scrivere il calendario';
exception when others then
  if sqlerrm like 'FALLITA:%' then raise; end if;
  raise notice 'ok  chi non e Giudice Dati viene respinto (%)', sqlerrm;
end $$;

-- promemoria
-- Attenzione: dalla 009 da_avvisare SCRIVE (segna chi ha avvisato), quindi
-- chiamarla due volte di fila non da' lo stesso risultato. Qui la prima
-- chiamata non trova nessuno, quindi non segna niente e la seconda e' pulita.
insert into public.push_subscriptions (endpoint, user_id, p256dh, auth)
values ('https://push/1','user_bea','k','a') on conflict (endpoint) do nothing;
select pg_temp.esige('senza rosa non si avvisa nessuno', (select count(*) from public.da_avvisare(1)) = 0);
insert into public.rosters (league_id, member_id, player_id, price_paid)
select :'lega'::uuid, id, 1, 10 from public.league_members where league_id = :'lega' and user_id='user_bea';
select pg_temp.esige('con la rosa e senza formazione si avvisa', (select count(*) from public.da_avvisare(1)) = 1);

-- uscire dalla lega
select pg_temp.entra('user_bea');
select public.abbandona_lega(:'lega');
select pg_temp.esige('Bea esce dalla lega',
  (select count(*) from public.league_members where league_id = :'lega') = 1);

-- ---------------------------------------------------------------- scambi
-- Bea e' uscita dalla lega qui sopra: per gli scambi serve una seconda
-- squadra, quindi rientra.
select pg_temp.entra('user_bea');
select public.join_league((select invite_code from public.leagues where id = :'lega'), 'Borgo FC', '#27ae60', 'BFC');

select id into temporary tmp_alex from public.league_members where league_id = :'lega' and user_id = 'user_alex';
select id into temporary tmp_bea  from public.league_members where league_id = :'lega' and user_id = 'user_bea';
select (select id from tmp_alex) as m_alex \gset
select (select id from tmp_bea)  as m_bea  \gset

delete from public.rosters where league_id = :'lega';
insert into public.rosters (league_id, member_id, player_id, price_paid) values
  (:'lega', :'m_alex', 'p1', 40), (:'lega', :'m_alex', 'p2', 25),
  (:'lega', :'m_bea',  'p3', 30), (:'lega', :'m_bea',  'p4', 15);
update public.league_members set credits = 60 where id = :'m_alex';
update public.league_members set credits = 10 where id = :'m_bea';

\echo '--- scambi ---'
select pg_temp.entra('user_alex');

-- numeri diversi per parte: si rifiuta
do $$ begin
  perform public.proponi_scambio((select league_id from public.league_members limit 1), null, '[]'::jsonb, '[]'::jsonb, 0);
  raise exception 'FALLITA: una proposta vuota e passata';
exception when others then
  if sqlerrm like 'FALLITA:%' then raise; end if;
  raise notice 'ok  una proposta senza squadra viene respinta';
end $$;

do $$
declare lega uuid; bea uuid;
begin
  select id into lega from public.leagues order by created_at limit 1;
  select id into bea from public.league_members where league_id = lega and user_id = 'user_bea';
  begin
    perform public.proponi_scambio(lega, bea, '["p1","p2"]'::jsonb, '["p3"]'::jsonb, 0);
    raise exception 'FALLITA: due contro uno e passato';
  exception when others then
    if sqlerrm like 'FALLITA:%' then raise; end if;
    raise notice 'ok  due giocatori contro uno vengono respinti (%)', sqlerrm;
  end;
  begin
    perform public.proponi_scambio(lega, bea, '["p3"]'::jsonb, '["p4"]'::jsonb, 0);
    raise exception 'FALLITA: ha offerto un giocatore che non e suo';
  exception when others then
    if sqlerrm like 'FALLITA:%' then raise; end if;
    raise notice 'ok  non si offre un giocatore che non e proprio (%)', sqlerrm;
  end;
  begin
    perform public.proponi_scambio(lega, bea, '["p1"]'::jsonb, '["p3"]'::jsonb, 999);
    raise exception 'FALLITA: ha promesso crediti che non ha';
  exception when others then
    if sqlerrm like 'FALLITA:%' then raise; end if;
    raise notice 'ok  non si promettono crediti che non si hanno (%)', sqlerrm;
  end;
end $$;

-- una proposta buona
select public.proponi_scambio(:'lega', :'m_bea', '["p1"]'::jsonb, '["p3"]'::jsonb, 20, 'ti do p1 piu 20') as scambio \gset
select pg_temp.esige('la proposta buona passa', :'scambio' is not null);

-- doppia proposta verso la stessa squadra: no
do $$
declare lega uuid; bea uuid;
begin
  select id into lega from public.leagues order by created_at limit 1;
  select id into bea from public.league_members where league_id = lega and user_id = 'user_bea';
  begin
    perform public.proponi_scambio(lega, bea, '["p2"]'::jsonb, '["p4"]'::jsonb, 0);
    raise exception 'FALLITA: seconda proposta aperta verso la stessa squadra';
  exception when others then
    if sqlerrm like 'FALLITA:%' then raise; end if;
    raise notice 'ok  una sola proposta aperta per squadra (%)', sqlerrm;
  end;
end $$;

-- chi propone non puo accettare da solo
do $$
declare s uuid;
begin
  select id into s from public.trades where stato = 'proposta' limit 1;
  begin
    perform public.accetta_scambio(s);
    raise exception 'FALLITA: chi propone ha accettato da solo';
  exception when others then
    if sqlerrm like 'FALLITA:%' then raise; end if;
    raise notice 'ok  chi propone non puo accettare da solo (%)', sqlerrm;
  end;
end $$;

-- l'altra accetta: rose e crediti si muovono
select pg_temp.entra('user_bea');
select public.accetta_scambio(:'scambio');
select pg_temp.esige('p1 e passato a Bea',
  (select member_id from public.rosters where league_id = :'lega' and player_id = 'p1') = :'m_bea');
select pg_temp.esige('p3 e passato ad Alex',
  (select member_id from public.rosters where league_id = :'lega' and player_id = 'p3') = :'m_alex');
select pg_temp.esige('p1 ha tenuto il prezzo pagato',
  (select price_paid from public.rosters where league_id = :'lega' and player_id = 'p1') = 40);
select pg_temp.esige('Alex ha 20 crediti in meno', (select credits from public.league_members where id = :'m_alex') = 40);
select pg_temp.esige('Bea ha 20 crediti in piu', (select credits from public.league_members where id = :'m_bea') = 30);
select pg_temp.esige('lo scambio risulta accettato',
  (select stato from public.trades where id = :'scambio') = 'accettata');

-- accettarlo due volte: no
do $$
declare s uuid;
begin
  select id into s from public.trades where stato = 'accettata' limit 1;
  begin
    perform public.accetta_scambio(s);
    raise exception 'FALLITA: accettato due volte';
  exception when others then
    if sqlerrm like 'FALLITA:%' then raise; end if;
    raise notice 'ok  non si accetta due volte (%)', sqlerrm;
  end;
end $$;

-- il secondo controllo: una proposta nata valida non lo e piu'
select pg_temp.entra('user_alex');
select public.proponi_scambio(:'lega', :'m_bea', '["p3"]'::jsonb, '["p1"]'::jsonb, 0) as rimasta \gset
-- nel frattempo p3 esce dalla rosa di Alex per un'altra strada
update public.rosters set released_at = now() where league_id = :'lega' and player_id = 'p3';
select pg_temp.entra('user_bea');
do $$
declare s uuid;
begin
  select id into s from public.trades where stato = 'proposta' order by creato_at desc limit 1;
  begin
    perform public.accetta_scambio(s);
    raise exception 'FALLITA: accettata una proposta non piu valida';
  exception when others then
    if sqlerrm like 'FALLITA:%' then raise; end if;
    raise notice 'ok  la fattibilita si ricontrolla all accettazione (%)', sqlerrm;
  end;
end $$;

-- rifiutare e ritirare
select pg_temp.entra('user_bea');
select public.rifiuta_scambio(:'rimasta');
select pg_temp.esige('la proposta si puo rifiutare',
  (select stato from public.trades where id = :'rimasta') = 'rifiutata');

update public.rosters set released_at = null where league_id = :'lega' and player_id = 'p3';
select pg_temp.entra('user_alex');
select public.proponi_scambio(:'lega', :'m_bea', '["p3"]'::jsonb, '["p1"]'::jsonb, 0) as terza \gset
select public.annulla_scambio(:'terza');
select pg_temp.esige('chi propone puo ritirare',
  (select stato from public.trades where id = :'terza') = 'annullata');

-- ---------------------------------------------------------- mercato svincolati
\echo '--- mercato svincolati ---'
delete from public.offerte where league_id = :'lega';
delete from public.rosters where league_id = :'lega';
update public.league_members set credits = 100 where id = :'m_alex';
update public.league_members set credits = 100 where id = :'m_bea';

select pg_temp.entra('user_alex');
select pg_temp.esige('un giocatore mai preso e svincolato', public.e_svincolato(:'lega', 'libero1'));

-- offerta sotto 1 credito
do $$
declare lega uuid;
begin
  select id into lega from public.leagues order by created_at limit 1;
  begin
    perform public.offri(lega, 'libero1', 0);
    raise exception 'FALLITA: offerta da zero crediti passata';
  exception when others then
    if sqlerrm like 'FALLITA:%' then raise; end if;
    raise notice 'ok  un''offerta sotto un credito viene respinta (%)', sqlerrm;
  end;
end $$;

select public.offri(:'lega', 'libero1', 30) as off1 \gset
select pg_temp.esige('Alex offre 30', (select crediti from public.offerte where id = :'off1') = 30);
select pg_temp.esige('la finestra e di 24 ore',
  (select scade_at - creata_at from public.offerte where id = :'off1') = interval '24 hours');

-- rilancio che non supera
select pg_temp.entra('user_bea');
do $$
declare lega uuid;
begin
  select id into lega from public.leagues order by created_at limit 1;
  begin
    perform public.offri(lega, 'libero1', 30);
    raise exception 'FALLITA: rilancio pari accettato';
  exception when others then
    if sqlerrm like 'FALLITA:%' then raise; end if;
    raise notice 'ok  bisogna superare l''offerta piu alta (%)', sqlerrm;
  end;
end $$;

select public.offri(:'lega', 'libero1', 40) as off2 \gset
select pg_temp.esige('Bea rilancia a 40', (select crediti from public.offerte where id = :'off2') = 40);
select pg_temp.esige('la finestra NON si allunga col rilancio',
  (select scade_at from public.offerte where id = :'off2') = (select scade_at from public.offerte where id = :'off1'));

-- gli impegni aperti contano
do $$
declare lega uuid;
begin
  select id into lega from public.leagues order by created_at limit 1;
  begin
    perform public.offri(lega, 'libero2', 70);
    raise exception 'FALLITA: ha promesso piu crediti di quelli che ha';
  exception when others then
    if sqlerrm like 'FALLITA:%' then raise; end if;
    raise notice 'ok  le offerte gia aperte contano sui crediti (%)', sqlerrm;
  end;
end $$;

-- il proprio rilancio sostituisce, non si somma
select public.offri(:'lega', 'libero1', 45) as off3 \gset
select pg_temp.esige('un solo impegno aperto per persona su un giocatore',
  (select count(*) from public.offerte where league_id = :'lega' and player_id = 'libero1' and member_id = :'m_bea' and stato = 'aperta') = 1);

-- niente si assegna prima della scadenza
select pg_temp.esige('prima della scadenza non si assegna niente', public.risolvi_offerte(:'lega') = 0);

-- scadenza raggiunta
update public.offerte set scade_at = now() - interval '1 minute' where league_id = :'lega';
select pg_temp.esige('alla scadenza si assegna un giocatore', public.risolvi_offerte(:'lega') = 1);
select pg_temp.esige('ha vinto l''offerta piu alta (Bea a 45)',
  (select member_id from public.rosters where league_id = :'lega' and player_id = 'libero1') = :'m_bea');
select pg_temp.esige('pagato quanto offerto',
  (select price_paid from public.rosters where league_id = :'lega' and player_id = 'libero1') = 45);
select pg_temp.esige('i crediti di Bea sono scesi', (select credits from public.league_members where id = :'m_bea') = 55);
select pg_temp.esige('l''offerta di Alex risulta persa', (select stato from public.offerte where id = :'off1') = 'persa');
select pg_temp.esige('richiamarla non riassegna niente', public.risolvi_offerte(:'lega') = 0);
select pg_temp.esige('ora non e piu svincolato', not public.e_svincolato(:'lega', 'libero1'));

-- chi non ha piu i crediti al momento della chiusura non vince
select pg_temp.entra('user_alex');
select public.offri(:'lega', 'libero3', 90) as off4 \gset
update public.league_members set credits = 5 where id = :'m_alex';
update public.offerte set scade_at = now() - interval '1 minute' where id = :'off4';
select pg_temp.esige('senza piu i crediti non gli viene assegnato', public.risolvi_offerte(:'lega') = 0);
select pg_temp.esige('e l''offerta risulta persa', (select stato from public.offerte where id = :'off4') = 'persa');
select pg_temp.esige('il giocatore resta libero', public.e_svincolato(:'lega', 'libero3'));

-- se nel frattempo lo prende qualcun altro, l'offerta si chiude persa
update public.league_members set credits = 100 where id = :'m_alex';
select public.offri(:'lega', 'libero4', 10) as off5 \gset
insert into public.rosters (league_id, member_id, player_id, price_paid) values (:'lega', :'m_bea', 'libero4', 1);
update public.offerte set scade_at = now() - interval '1 minute' where id = :'off5';
select pg_temp.esige('un giocatore preso altrove non si assegna di nuovo', public.risolvi_offerte(:'lega') = 0);
select pg_temp.esige('e quell''offerta risulta persa', (select stato from public.offerte where id = :'off5') = 'persa');

-- ritirare la propria
select public.offri(:'lega', 'libero5', 12) as off6 \gset
select public.ritira_offerta(:'off6');
select pg_temp.esige('la propria offerta si ritira', (select stato from public.offerte where id = :'off6') = 'ritirata');
select pg_temp.entra('user_bea');
select public.offri(:'lega', 'libero6', 12) as off7 \gset
select pg_temp.entra('user_alex');
do $$
declare o uuid;
begin
  select id into o from public.offerte where stato = 'aperta' and player_id = 'libero6';
  begin
    perform public.ritira_offerta(o);
    raise exception 'FALLITA: ha ritirato l''offerta di un altro';
  exception when others then
    if sqlerrm like 'FALLITA:%' then raise; end if;
    raise notice 'ok  non si ritira l''offerta di un altro (%)', sqlerrm;
  end;
end $$;


-- ---------------------------------------------------------------------------
-- Promemoria della formazione: una volta sola, e non dipendente dall'orologio.
--
-- La 009 sposta il "non ripetersi" dalla finestra temporale al database. Qui
-- si controlla proprio quello: che la seconda chiamata non restituisca niente,
-- e che togliere il segno faccia ripartire l'avviso.
--
-- Lo stato di partenza si ricostruisce da zero invece di ereditare quello che
-- hanno lasciato le prove di sopra: li' in mezzo qualcuno ha abbandonato la
-- lega, qualcun altro si e' giocato tutta la rosa al mercato, e un conto
-- scritto a mano su quello stato sarebbe un numero che non dice niente.
-- ---------------------------------------------------------------------------
delete from public.promemoria_inviati;
delete from public.push_subscriptions;
delete from public.lineups where league_id = :'lega';
delete from public.rosters where league_id = :'lega';
insert into public.rosters (league_id, member_id, player_id, price_paid) values
  (:'lega', :'m_alex', 'q1', 10), (:'lega', :'m_bea', 'q2', 10);
-- Cip torna vice di Bea: un avviso va anche all'allenatore in seconda, che e'
-- l'unico altro che puo' consegnare la formazione.
update public.league_members set vice_user_id = 'user_cip' where id = :'m_bea';

-- Alex da telefono e da tablet: due dispositivi, due avvisi. Un'iscrizione e'
-- legata al dispositivo, non alla persona (005).
insert into public.push_subscriptions (endpoint, user_id, p256dh, auth) values
  ('https://push/alex-telefono', 'user_alex', 'k1', 'a1'),
  ('https://push/alex-tablet',   'user_alex', 'k2', 'a2'),
  ('https://push/bea',           'user_bea',  'k3', 'a3'),
  ('https://push/cip',           'user_cip',  'k4', 'a4'),
  ('https://push/morto',         'user_bea',  'k5', 'a5');
update public.push_subscriptions set failed_at = now() where endpoint = 'https://push/morto';

-- Primo giro: i due dispositivi di Alex, quello di Bea e quello del suo vice.
-- Quello morto no.
select count(*)::int as primo from public.da_avvisare(7) \gset
select pg_temp.esige('il primo giro avvisa i quattro dispositivi vivi', :primo = 4);
select pg_temp.esige('l''indirizzo morto non viene avvisato',
  not exists (select 1 from public.promemoria_inviati where matchday = 7 and endpoint = 'https://push/morto'));
select pg_temp.esige('il vice riceve l''avviso della squadra di Bea',
  exists (select 1 from public.promemoria_inviati where matchday = 7 and endpoint = 'https://push/cip'));

-- Secondo giro subito dopo: non deve uscire piu' niente. E' il punto di tutta
-- la migrazione: con la versione vecchia qui uscivano di nuovo tutti e quattro,
-- ed era solo la finestra da 1,2 ore a impedire che succedesse davvero.
select count(*)::int as secondo from public.da_avvisare(7) \gset
select pg_temp.esige('il secondo giro non ripete niente', :secondo = 0);

-- Una giornata diversa e' un avviso diverso.
select count(*)::int as altra from public.da_avvisare(8) \gset
select pg_temp.esige('un''altra giornata riparte da zero', :altra = 4);

-- Spedizione fallita per un motivo passeggero: il segno si toglie e la corsa
-- dopo riprova. Senza questo, un servizio push che non risponde per un minuto
-- escluderebbe quella persona da quella giornata per sempre.
select public.promemoria_da_rifare(7, array['https://push/bea']) as tolti \gset
select pg_temp.esige('il segno di chi non ha ricevuto si toglie', :tolti = 1);
select count(*)::int as riprova from public.da_avvisare(7) \gset
select pg_temp.esige('e la corsa dopo riprova solo con lui', :riprova = 1);

-- Chi consegna la formazione esce dalla lista: restano i due di Bea.
insert into public.lineups (league_id, member_id, matchday, lineup)
  values (:'lega', :'m_alex', 9, '{}'::jsonb);
select count(*)::int as dopo from public.da_avvisare(9) \gset
select pg_temp.esige('chi ha consegnato non viene avvisato', :dopo = 2);

-- Chi non ha la rosa non viene avvisato: non e' colpa sua se non puo' schierare.
delete from public.rosters where league_id = :'lega' and member_id = :'m_bea';
select count(*)::int as senza from public.da_avvisare(10) \gset
select pg_temp.esige('senza rosa non si avvisa', :senza = 2);


-- ---------------------------------------------------------------------------
-- Cancellare il proprio profilo.
--
-- Due cose da provare, e la prima conta quanto la seconda: che si RIFIUTI
-- quando cancellare lascerebbe una lega senza amministratore.
-- ---------------------------------------------------------------------------
insert into public.profiles (id, display_name) values ('user_dino','Dino'), ('user_eva','Eva')
  on conflict (id) do nothing;

-- Dino crea una lega sua e ci resta da solo
select pg_temp.entra('user_dino');
select public.create_league('Lega di Dino','LDD','Dino FC','#333','DFC') as lega_dino \gset

-- Eva entra nella lega di Alex: Alex diventa un amministratore con gente dentro
select pg_temp.entra('user_eva');
select public.join_league((select invite_code from public.leagues where id = :'lega'), 'Eva FC', '#888', 'EFC');

-- Alex non può sparire: lascerebbe la sua lega senza amministratore
select pg_temp.entra('user_alex');
do $$
begin
  begin
    perform public.elimina_profilo();
    raise exception 'FALLITA: ha cancellato un amministratore con gente in lega';
  exception when others then
    if sqlerrm like 'FALLITA:%' then raise; end if;
    raise notice 'ok  un amministratore con gente in lega non si cancella (%)', sqlerrm;
  end;
end $$;
select pg_temp.esige('e infatti Alex c''è ancora', exists (select 1 from public.profiles where id='user_alex'));

-- Dino invece è solo: se ne va lui e se ne va la sua lega
select pg_temp.entra('user_dino');
insert into public.push_subscriptions (endpoint, user_id, p256dh, auth)
  values ('https://push/dino','user_dino','k','a');
select public.elimina_profilo() as esito_dino \gset
select pg_temp.esige('il profilo di Dino non c''è più', not exists (select 1 from public.profiles where id='user_dino'));
select pg_temp.esige('la sua lega è sparita con lui', not exists (select 1 from public.leagues where id = :'lega_dino'));
select pg_temp.esige('la sua squadra è sparita', not exists (select 1 from public.league_members where user_id='user_dino'));
select pg_temp.esige('e le sue iscrizioni alle notifiche', not exists (select 1 from public.push_subscriptions where user_id='user_dino'));
select pg_temp.esige('la lega di Alex non è stata toccata', exists (select 1 from public.leagues where id = :'lega'));

-- Eva è dentro la lega di Alex ma non ne è amministratore: può andarsene
select pg_temp.entra('user_eva');
select public.elimina_profilo();
select pg_temp.esige('anche Eva se ne va', not exists (select 1 from public.profiles where id='user_eva'));
select pg_temp.esige('e la lega di Alex resta in piedi', exists (select 1 from public.leagues where id = :'lega'));

-- ------------------------------------------------------- lega pubblica (013)
--
-- Le due cose che la distinguono da una lega fra amici: ci si entra senza
-- codice, e i giocatori NON sono esclusivi. La seconda e' quella che regge
-- tutto il resto: con l'esclusivita' addosso, dal ventesimo iscritto non ci
-- sarebbero piu' portieri.
insert into public.profiles (id, display_name) values
  ('user_pub1', 'Primo'), ('user_pub2', 'Secondo'), ('user_pub3', 'Terzo')
on conflict (id) do nothing;

-- La lega pubblica la apre solo chi amministra l'app (014): il primo
-- amministratore si nomina a mano, come il Giudice Dati, e qui si fa cosi'.
select pg_temp.entra('user_pub1');
do $$ begin
  perform public.crea_lega_pubblica('Prima del potere','X','Sq','#1B84C6','SQ', 300, 3, '[]'::jsonb);
  raise exception 'FALLITA: senza is_admin non si doveva poter aprire una lega pubblica';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  senza poteri non si apre una lega pubblica (%)', sqlerrm;
end $$;
-- user_pub1 e' anche il proprietario dell'app (033): da qui in poi nomina
-- e toglie gli amministratori. Si nomina come si fa davvero, da SQL.
update public.profiles set is_admin = true, is_owner = true where id = 'user_pub1';
select public.crea_lega_pubblica('Titano Open','OPEN','Squadra Uno','#1B84C6','SU', 300, 3,
  '[{"posto":1,"premio":"Una cena"},{"posto":2,"premio":"Un caffe"}]'::jsonb) as lp \gset
select pg_temp.esige('si crea una lega pubblica', :'lp' is not null);
select pg_temp.esige('nasce pubblica e a punti',
  (select pubblica and classifica = 'punti' from public.leagues where id = :'lp'));
select pg_temp.esige('i crediti finiscono nelle regole e nella squadra',
  (select (rules->>'budget')::int = 300 from public.leagues where id = :'lp')
  and (select credits = 300 from public.league_members where league_id = :'lp' and user_id = 'user_pub1'));
select pg_temp.esige('i premi sono due, normalizzati',
  (select jsonb_array_length(premi) = 2 and premi->0->>'premio' = 'Una cena'
     and (premi->0->>'posto')::int = 1 from public.leagues where id = :'lp'));

-- si entra senza codice
select pg_temp.entra('user_pub2');
select public.entra_lega_pubblica(:'lp', 'Squadra Due', '#27ae60', 'SD');
select pg_temp.esige('si entra senza codice invito',
  (select count(*) from public.league_members where league_id = :'lp') = 2);
select pg_temp.esige('e con i crediti della lega, non con 500 d''ufficio',
  (select credits = 300 from public.league_members where league_id = :'lp' and user_id = 'user_pub2'));
-- rientrare non e' un errore e non crea un doppione
select public.entra_lega_pubblica(:'lp', 'Squadra Due', '#27ae60', 'SD');
select pg_temp.esige('rientrare non fa un doppione',
  (select count(*) from public.league_members where league_id = :'lp') = 2);

-- LO STESSO GIOCATORE in due rose: qui si deve poter fare
select pg_temp.entra('user_pub1');
insert into public.rosters (league_id, member_id, player_id, price_paid)
  values (:'lp', (select id from public.league_members where league_id = :'lp' and user_id='user_pub1'), 'giocatore-uno', 10);
insert into public.rosters (league_id, member_id, player_id, price_paid)
  values (:'lp', (select id from public.league_members where league_id = :'lp' and user_id='user_pub2'), 'giocatore-uno', 12);
select pg_temp.esige('nella lega pubblica lo stesso giocatore sta in due rose',
  (select count(*) from public.rosters where league_id = :'lp' and player_id = 'giocatore-uno' and released_at is null) = 2);
select pg_temp.esige('e la colonna dell''esclusivita'' resta nulla',
  (select count(*) from public.rosters where league_id = :'lp' and lega_esclusiva is not null) = 0);

-- ...mentre nella lega privata di Alex no, e il vincolo e' un indice unico
insert into public.rosters (league_id, member_id, player_id, price_paid)
  values (:'lega', (select id from public.league_members where league_id = :'lega' and user_id='user_alex'), 'giocatore-due', 10);
do $$
declare mid uuid;
begin
  select id into mid from public.league_members where league_id = (select id from public.leagues where name='Lega di prova') and user_id='user_bea';
  begin
    insert into public.rosters (league_id, member_id, player_id, price_paid)
      values ((select id from public.leagues where name='Lega di prova'), mid, 'giocatore-due', 10);
    raise exception 'FALLITA: nella lega privata il giocatore doveva restare esclusivo';
  exception when unique_violation then raise notice 'ok  nella lega privata il giocatore resta esclusivo';
  end;
end $$;

-- la lega al completo
select pg_temp.entra('user_pub3');
select public.entra_lega_pubblica(:'lp', 'Squadra Tre', '#8e44ad', 'ST');
select pg_temp.esige('il terzo entra e la lega e'' al completo (max 3)',
  (select count(*) from public.league_members where league_id = :'lp') = 3);
insert into public.profiles (id, display_name) values ('user_pub4', 'Quarto') on conflict (id) do nothing;
select pg_temp.entra('user_pub4');
do $$ begin
  perform public.entra_lega_pubblica((select id from public.leagues where name='Titano Open'), 'Squadra Quattro', '#c0392b', 'SQ');
  raise exception 'FALLITA: il quarto non doveva entrare in una lega da tre';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  il quarto trova la lega al completo (%)', sqlerrm;
end $$;

-- una lega privata non si apre senza codice
do $$ begin
  perform public.entra_lega_pubblica((select id from public.leagues where name='Lega di prova'), 'Intrusa', '#000000', 'IN');
  raise exception 'FALLITA: nella lega privata si doveva entrare solo col codice';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  la lega privata non si apre senza codice (%)', sqlerrm;
end $$;

-- l'elenco: numeri e nomi di lega, e dice se ci sei dentro
select pg_temp.entra('user_pub4');
select pg_temp.esige('l''elenco delle pubbliche mostra la lega con i suoi iscritti',
  (select membri = 3 and max_membri = 3 and budget = 300 and not dentro
     from public.leghe_pubbliche() where name = 'Titano Open'));
select pg_temp.esige('e non ci mette dentro le leghe private',
  not exists (select 1 from public.leghe_pubbliche() where name = 'Lega di prova'));
select pg_temp.entra('user_pub1');
select pg_temp.esige('a chi e'' dentro lo dice',
  (select dentro from public.leghe_pubbliche() where name = 'Titano Open'));

-- i premi: li cambia solo chi amministra, e la forma si controlla
select pg_temp.entra('user_pub2');
do $$ begin
  perform public.imposta_premi((select id from public.leagues where name='Titano Open'), '[]'::jsonb);
  raise exception 'FALLITA: un partecipante non doveva poter cambiare i premi';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  i premi non li cambia un partecipante (%)', sqlerrm;
end $$;
select pg_temp.entra('user_pub1');
select public.imposta_premi((select id from public.leagues where name='Titano Open'),
  '[{"posto":"1","premio":"  Coppa del Titano  "}]'::jsonb);
select pg_temp.esige('l''amministratore li cambia, e la descrizione arriva ripulita',
  (select premi->0->>'premio' = 'Coppa del Titano' from public.leagues where name='Titano Open'));
do $$ begin
  perform public.imposta_premi((select id from public.leagues where name='Titano Open'), '[{"posto":0,"premio":"x"}]'::jsonb);
  raise exception 'FALLITA: il posto 0 non doveva passare';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  un posto fuori scala non passa (%)', sqlerrm;
end $$;
do $$ begin
  perform public.imposta_premi((select id from public.leagues where name='Titano Open'), '[{"posto":1}]'::jsonb);
  raise exception 'FALLITA: un premio senza descrizione non doveva passare';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  un premio senza descrizione non passa (%)', sqlerrm;
end $$;

-- e una lega pubblica non puo' finire a scontri diretti
do $$ begin
  update public.leagues set classifica = 'scontri' where name = 'Titano Open';
  raise exception 'FALLITA: pubblica + scontri diretti non doveva passare';
exception when check_violation then raise notice 'ok  una lega pubblica non puo'' andare a scontri diretti';
end $$;

-- ------------------------------------------------------- console admin (014)
--
-- Il pezzo che conta e' l'ultimo: che non si possa diventare amministratori
-- da soli. Prima della 014 la policy su profiles guardava solo is_judge,
-- quindi una colonna nuova non era protetta e chiunque poteva promuoversi.
select pg_temp.entra('user_pub2');
do $$ begin
  perform public.admin_riepilogo();
  raise exception 'FALLITA: un utente normale non doveva leggere il riepilogo';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  il riepilogo e'' chiuso a chi non amministra (%)', sqlerrm;
end $$;
do $$ begin
  perform public.admin_utenti(null, 10);
  raise exception 'FALLITA: un utente normale non doveva leggere l''elenco delle persone';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  l''elenco delle persone e'' chiuso (%)', sqlerrm;
end $$;
do $$ begin
  perform public.admin_imposta_ruolo('user_pub2', 'is_admin', true);
  raise exception 'FALLITA: non si doveva poter nominare nessuno';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  i ruoli non li cambia chi non amministra (%)', sqlerrm;
end $$;
-- ...e nemmeno scrivendo direttamente sul proprio profilo.
--
-- QUESTO PEZZO VA FATTO COL RUOLO VERO. Il resto del file gira come
-- postgres, che e' superutente: la RLS non gli si applica, e il primo
-- tentativo di questa prova passava l'aggiornamento e diceva che il buco
-- c'era. Con "set role authenticated" si diventa il ruolo che usa PostgREST
-- per chi ha fatto l'accesso, e le policy contano.
set role authenticated;
do $$ begin
  begin
    update public.profiles set is_admin = true where id = 'user_pub2';
    raise notice 'ATTENZIONE: l''aggiornamento e'' passato';
  exception when others then raise notice 'ok  promuoversi amministratore viene rifiutato (%)', sqlerrm;
  end;
  begin
    update public.profiles set is_judge = true where id = 'user_pub2';
    raise notice 'ATTENZIONE: l''aggiornamento e'' passato';
  exception when others then raise notice 'ok  nominarsi Giudice Dati viene rifiutato (%)', sqlerrm;
  end;
  -- ma il nome se lo cambia, che e' roba sua: se cadesse anche questo, la
  -- policy sarebbe troppo stretta e non si capirebbe dalle altre due
  update public.profiles set display_name = 'Secondo detto Cip' where id = 'user_pub2';
end $$;
reset role;
select pg_temp.esige('nessuno si promuove amministratore da solo',
  not (select is_admin from public.profiles where id = 'user_pub2'));
select pg_temp.esige('ne'' si nomina Giudice Dati da solo',
  not (select is_judge from public.profiles where id = 'user_pub2'));
select pg_temp.esige('il proprio nome invece si cambia',
  (select display_name from public.profiles where id = 'user_pub2') = 'Secondo detto Cip');

select pg_temp.entra('user_pub1');
select pg_temp.esige('l''amministratore legge il riepilogo',
  (public.admin_riepilogo()->>'utenti')::int >= 3);
select pg_temp.esige('e ci trova le leghe pubbliche contate',
  (public.admin_riepilogo()->>'leghe_pubbliche')::int >= 1);
select pg_temp.esige('l''elenco delle persone porta l''e-mail e l''ultimo accesso',
  exists (select 1 from public.admin_utenti(null, 100) where id = 'user_pub1'));
select pg_temp.esige('la ricerca per nome funziona',
  exists (select 1 from public.admin_utenti('Secondo', 50) where id = 'user_pub2'));
select pg_temp.esige('l''elenco delle leghe vede anche quelle di cui non fa parte',
  (select count(*) from public.admin_leghe(200)) >= 2);
select public.admin_imposta_ruolo('user_pub3', 'is_judge', true);
select pg_temp.esige('l''amministratore nomina un Giudice Dati',
  (select is_judge from public.profiles where id = 'user_pub3'));
select public.admin_imposta_ruolo('user_pub3', 'is_judge', false);
select pg_temp.esige('e glielo toglie',
  not (select is_judge from public.profiles where id = 'user_pub3'));
do $$ begin
  perform public.admin_imposta_ruolo('user_pub1', 'is_admin', false);
  raise exception 'FALLITA: non doveva potersi togliere l''amministrazione da solo';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  non si toglie l''amministrazione a se stessi (%)', sqlerrm;
end $$;
do $$ begin
  perform public.admin_imposta_ruolo('user_pub1', 'is_padrone', true);
  raise exception 'FALLITA: un ruolo inventato non doveva passare';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  un ruolo che non esiste non passa (%)', sqlerrm;
end $$;

-- ------------------------------------------------------ moderazione (015)
--
-- Due strumenti diversi: rinominare quello che si vede, e fermare chi lo
-- scrive. Si prova tutto e due le volte — che chi amministra possa, e che chi
-- non amministra NON possa — perche' una funzione SECURITY DEFINER senza il
-- controllo dentro e' una porta aperta con l'insegna chiusa.
--
-- E si prova anche il caso NORMALE: che prima della sospensione la formazione
-- si salvi e la contestazione si scriva. Se la condizione nuova nelle due
-- policy fosse storta, il gioco si fermerebbe per tutti e nessuna prova sulla
-- sospensione lo vedrebbe: passerebbero tutte, dicendo che il sospeso non
-- scrive.
--
-- NOTA SU psql: dentro un blocco dollar-quoted ($$ ... $$) le variabili di
-- psql NON vengono sostituite — il ":" arriva al server e si becca un errore
-- di sintassi. I valori che servono dentro i blocchi passano da set_config,
-- che e' di sessione e si legge anche dopo "set role".
select matchday from public.matchday_locks where lock_at > now() order by matchday limit 1 \gset aperta_
select id from public.league_members where league_id = :'lega' and user_id = 'user_bea' \gset m_bea_
select set_config('prova.lega', :'lega', false),
       set_config('prova.membro', :'m_bea_id', false),
       set_config('prova.giornata', :aperta_matchday::text, false);

select pg_temp.formazione(:'m_bea_id', '4-4-2')::text as form442 \gset
select pg_temp.formazione(:'m_bea_id', '3-5-2')::text as form352 \gset
select pg_temp.entra('user_bea');
set role authenticated;
insert into public.lineups (league_id, member_id, matchday, lineup)
  values (:'lega', :'m_bea_id', :aperta_matchday, :'form442'::jsonb);
insert into public.contestazioni (league_id, member_id, match_id, text)
  values (:'lega', :'m_bea_id', 'md1_prova', 'il gol non era suo');
reset role;
select pg_temp.esige('prima della sospensione la formazione si salva',
  exists (select 1 from public.lineups where member_id = :'m_bea_id' and matchday = :aperta_matchday));
select pg_temp.esige('e la contestazione si scrive',
  exists (select 1 from public.contestazioni where member_id = :'m_bea_id'));

-- l'elenco delle squadre, per arrivare al nome da cambiare
select pg_temp.entra('user_pub1');
select pg_temp.esige('l''elenco delle squadre trova per nome squadra',
  exists (select 1 from public.admin_squadre('Borgo', 50)));
select pg_temp.esige('e per nome lega',
  exists (select 1 from public.admin_squadre('Lega di prova', 50)));
select public.admin_rinomina(:'m_bea_id', 'Nome Pulito FC');
select pg_temp.esige('chi amministra l''app rinomina una squadra altrui',
  (select team_name from public.league_members where id = :'m_bea_id') = 'Nome Pulito FC');
select pg_temp.esige('e le iniziali si ricalcolano da se''',
  (select initials from public.league_members where id = :'m_bea_id') = 'NPF');
do $$ begin
  perform public.admin_rinomina(current_setting('prova.membro')::uuid, '   ');
  raise exception 'FALLITA: un nome vuoto non doveva passare';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  un nome vuoto non passa (%)', sqlerrm;
end $$;

-- chi non amministra non tocca niente
select pg_temp.entra('user_bea');
do $$ begin
  perform public.admin_rinomina(current_setting('prova.membro')::uuid, 'Me la rinomino io');
  raise exception 'FALLITA: un utente normale non doveva poter rinominare';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  un utente normale non rinomina le squadre (%)', sqlerrm;
end $$;
do $$ begin
  perform public.admin_sospendi('user_cip', true);
  raise exception 'FALLITA: un utente normale non doveva poter sospendere';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  ne'' sospende nessuno (%)', sqlerrm;
end $$;
do $$ declare n int; begin
  select count(*) into n from public.admin_squadre(null, 50);
  raise exception 'FALLITA: un utente normale non doveva vedere le squadre di tutti (%)', n;
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  e non vede l''elenco delle squadre di tutti (%)', sqlerrm;
end $$;

-- sospendere
select pg_temp.entra('user_pub1');
do $$ begin
  perform public.admin_sospendi('user_pub1', true);
  raise exception 'FALLITA: non doveva potersi sospendere da solo';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  non si sospende se stessi (%)', sqlerrm;
end $$;
select public.admin_imposta_ruolo('user_pub3', 'is_admin', true);
do $$ begin
  perform public.admin_sospendi('user_pub3', true);
  raise exception 'FALLITA: un amministratore non doveva potersi sospendere cosi''';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  un amministratore prima si spoglia e poi si sospende (%)', sqlerrm;
end $$;
select public.admin_imposta_ruolo('user_pub3', 'is_admin', false);
select public.admin_sospendi('user_bea', true);
select pg_temp.esige('l''amministratore sospende', (select sospeso from public.profiles where id = 'user_bea'));
select pg_temp.esige('e l''elenco delle persone lo dice',
  (select sospeso from public.admin_persone(null, 200) where id = 'user_bea'));

-- e il sospeso non gioca piu'
select pg_temp.entra('user_bea');
select pg_temp.esige('il sospeso sa di esserlo', public.sono_sospeso());
do $$ begin
  perform public.join_league((select invite_code from public.leagues where pubblica limit 1), 'Ancora io', '#123456', 'AI');
  raise exception 'FALLITA: un sospeso non doveva poter entrare in un''altra lega';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  un sospeso non entra in altre leghe (%)', sqlerrm;
end $$;
set role authenticated;
do $$ begin
  update public.lineups set lineup = '{"modulo":"3-5-2"}'::jsonb
   where member_id = current_setting('prova.membro')::uuid
     and matchday = current_setting('prova.giornata')::int;
  if found then raise exception 'FALLITA: un sospeso non doveva poter cambiare la formazione'; end if;
  raise notice 'ok  un sospeso non cambia la formazione (nessuna riga scritta)';
end $$;
do $$ begin
  insert into public.contestazioni (league_id, member_id, match_id, text)
    values (current_setting('prova.lega')::uuid, current_setting('prova.membro')::uuid, 'md2_prova', 'ci riprovo');
  raise exception 'FALLITA: un sospeso non doveva poter contestare';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  un sospeso non contesta (%)', sqlerrm;
end $$;
do $$ begin
  update public.profiles set sospeso = false where id = 'user_bea';
exception when others then null;
end $$;
reset role;
select pg_temp.esige('e non si riattiva da solo', (select sospeso from public.profiles where id = 'user_bea'));

-- riattivare
select pg_temp.entra('user_pub1');
select public.admin_sospendi('user_bea', false);
select pg_temp.esige('l''amministratore riattiva', not (select sospeso from public.profiles where id = 'user_bea'));
select pg_temp.entra('user_bea');
set role authenticated;
update public.lineups set lineup = :'form352'::jsonb
 where member_id = :'m_bea_id' and matchday = :aperta_matchday;
reset role;
select pg_temp.esige('e riattivato torna a schierare',
  (select lineup->>'modulo' from public.lineups where member_id = :'m_bea_id' and matchday = :aperta_matchday) = '3-5-2');

-- ---------------------------------------------------------------- 016: doppioni
-- I referti entrano in lega da soli, e l'app carica solo le giornate vuote.
-- Quel controllo sta nel browser: due Giudici che aprono l'app insieme
-- vedrebbero la stessa giornata vuota e la scriverebbero tutti e due. Qui si
-- controlla che il database dica di no.
select pg_temp.esige('l''indice unico sugli eventi c''e''',
  exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'match_events_unico'));
select pg_temp.entra('user_alex');   -- il Giudice Dati delle prove
set role authenticated;
insert into public.match_events (match_id, player_id, club_id, minute, type)
  values ('md9_m1', 'tale_10', 'tale', 55, 'goal');
do $$ begin
  insert into public.match_events (match_id, player_id, club_id, minute, type)
    values ('md9_m1', 'tale_10', 'tale', 55, 'goal');
  perform set_config('prova.doppione', 'passato', false);
exception when unique_violation then
  perform set_config('prova.doppione', 'rifiutato', false);
end $$;
select pg_temp.esige('lo stesso evento due volte viene rifiutato',
  current_setting('prova.doppione', true) = 'rifiutato');
select pg_temp.esige('e resta una riga sola',
  (select count(*) from public.match_events where match_id = 'md9_m1') = 1);
-- un evento diverso nello stesso minuto ci sta: l'ammonizione non e' il gol
insert into public.match_events (match_id, player_id, club_id, minute, type)
  values ('md9_m1', 'tale_10', 'tale', 55, 'yellow');
select pg_temp.esige('un altro tipo di evento nello stesso minuto passa',
  (select count(*) from public.match_events where match_id = 'md9_m1') = 2);
delete from public.match_events where match_id = 'md9_m1';
reset role;

-- ---------------------------------------------------------------- 017: sponsor
-- Lo spazio si vende, quindi due cose devono valere nel database e non nella
-- schermata: la finestra delle date (c'e' un contratto dietro) e chi puo'
-- scrivere (uno sponsor che si mette da solo non e' uno sponsor).
select pg_temp.entra('user_pub1');          -- amministratore dell'app
set role authenticated;
insert into public.sponsor (nome, claim, dal, al) values
  ('Bar Titano', 'in corso', current_date - 3, current_date + 3),
  ('Domani Srl', 'programmato', current_date + 2, null),
  ('Ieri Spa', 'scaduto', current_date - 30, current_date - 1),
  ('Spento Srl', 'spento', current_date - 3, null);
update public.sponsor set attivo = false where nome = 'Spento Srl';
reset role;
select pg_temp.esige('chi amministra li vede tutti e quattro',
  (select count(*) from public.sponsor) = 4);

-- chi gioca vede solo quello in corso: niente programmati, niente scaduti
select pg_temp.entra('user_bea');
set role authenticated;
select pg_temp.esige('chi gioca vede solo quello in corso',
  (select count(*) from public.sponsor) = 1
  and (select nome from public.sponsor) = 'Bar Titano');
-- e non puo' vendersi uno spazio da solo
do $$ begin
  insert into public.sponsor (nome, dal) values ('Me stesso', current_date);
  raise exception 'FALLITA: chi non amministra non doveva poter aggiungere uno sponsor';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  chi non amministra non si vende lo spazio (%)', sqlerrm;
end $$;
-- ne' cancellare quello che c'e'
delete from public.sponsor;
reset role;
select pg_temp.esige('ne'' puo'' cancellare quello degli altri',
  (select count(*) from public.sponsor) = 4);

-- il giorno dopo la scadenza sparisce da solo: nessuno deve ricordarsene
select pg_temp.entra('user_pub1');
set role authenticated;
update public.sponsor set al = current_date - 1 where nome = 'Bar Titano';
reset role;
select pg_temp.entra('user_bea');
set role authenticated;
select pg_temp.esige('scaduto ieri, non lo vede piu'' nessuno',
  (select count(*) from public.sponsor) = 0);
reset role;
select pg_temp.entra('user_pub1');
set role authenticated;
delete from public.sponsor;
reset role;

-- ------------------------------------------------- 018: il rendiconto
-- Il contatore e' l'unica porta di scrittura della tabella dei conteggi, ed
-- e' aperto anche a chi non ha un account: la fascia la vede chiunque apra
-- l'app. Quindi le regole che contano stanno DENTRO la funzione, e qui si
-- eseguono — creare una funzione plpgsql non ne controlla il corpo.
select pg_temp.entra('user_pub1');
set role authenticated;
insert into public.sponsor (nome, dal, al) values
  ('Contato', current_date - 1, current_date + 5),
  ('Finito', current_date - 30, current_date - 1);
reset role;
select id from public.sponsor where nome = 'Contato' \gset conta_
select id from public.sponsor where nome = 'Finito' \gset finito_

-- da anonimo: e' il caso vero, la fascia si vede anche senza account
set role anon;
select public.conta_sponsor(:'conta_id', 'vista');
select public.conta_sponsor(:'conta_id', 'tocco');
select public.conta_sponsor(:'conta_id', 'tocco');
-- fuori finestra non si conta, e non si sbaglia: uno sponsor scaduto mentre
-- qualcuno aveva l'app aperta non e' un guasto da mostrare a chi legge
select public.conta_sponsor(:'finito_id', 'vista');
reset role;

select pg_temp.esige('una riga sola, per sponsor e per giorno',
  (select count(*) from public.sponsor_conteggi) = 1);
select pg_temp.esige('con una vista e due tocchi',
  (select viste = 1 and tocchi = 2 from public.sponsor_conteggi where sponsor_id = :'conta_id'));
select pg_temp.esige('sullo sponsor finito non si conta niente',
  (select count(*) from public.sponsor_conteggi where sponsor_id = :'finito_id') = 0);

-- un tipo inventato non passa: se no il giorno che qualcuno scrive 'vsita'
-- il conteggio sparisce in silenzio e il rendiconto mente
set role anon;
do $$ begin
  perform public.conta_sponsor((select id from public.sponsor where nome = 'Contato'), 'clic');
  raise exception 'FALLITA: un tipo inventato non doveva passare';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  un tipo inventato viene rifiutato (%)', sqlerrm;
end $$;
-- e la tabella resta chiusa: nessuno scrive a mano, nemmeno per correggere
do $$ begin
  insert into public.sponsor_conteggi (sponsor_id, giorno, viste)
    values ((select id from public.sponsor where nome = 'Contato'), current_date, 9999);
  raise exception 'FALLITA: un anonimo non doveva poter scrivere i conteggi';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  i conteggi non si scrivono a mano (%)', sqlerrm;
end $$;
reset role;

-- chi gioca non li legge: non e' un segreto, ma e' un dato da trattativa
select pg_temp.entra('user_bea');
set role authenticated;
select pg_temp.esige('chi gioca non vede il rendiconto',
  (select count(*) from public.sponsor_conteggi) = 0);
reset role;
select pg_temp.entra('user_pub1');
set role authenticated;
select pg_temp.esige('chi amministra lo vede',
  (select count(*) from public.sponsor_conteggi) = 1);
reset role;

-- e se lo spazio si cancella, il rendiconto se ne va con lui: non restano
-- conteggi appesi a uno sponsor che non esiste piu'
select pg_temp.entra('user_pub1');
set role authenticated;
delete from public.sponsor where nome in ('Contato', 'Finito');
reset role;
select pg_temp.esige('cancellato lo sponsor, spariscono i suoi conteggi',
  (select count(*) from public.sponsor_conteggi) = 0);

-- ------------------------------------------- 021: lo sponsor di UNA lega
-- La lega brandizzata: un'azienda compra la SUA lega, non un banner per
-- tutti. Quindi due cose devono valere nel database, non nella schermata:
-- chi lo vede, e chi puo' muovergli i numeri.
select pg_temp.entra('user_pub1');
set role authenticated;
insert into public.sponsor (nome, dal, al, lega_id) values
  ('Bar della Lega', current_date - 1, current_date + 5, :'lega');
insert into public.sponsor (nome, dal, al) values
  ('Tutta App Spa', current_date - 1, current_date + 5);
reset role;
select id from public.sponsor where nome = 'Bar della Lega' \gset dilega_
select id from public.sponsor where nome = 'Tutta App Spa' \gset ditutti_

-- chi e' nella lega li vede tutti e due
select pg_temp.entra('user_bea');
set role authenticated;
select pg_temp.esige('chi e'' nella lega vede il suo sponsor e quello di tutta l''app',
  (select count(*) from public.sponsor) = 2);
reset role;

-- chi non c'e' dentro vede solo quello di tutta l'app: se lo vedesse anche
-- lui, l'azienda non avrebbe comprato un posto, avrebbe comprato un banner
select pg_temp.entra('user_pub3');
set role authenticated;
select pg_temp.esige('chi non e'' in quella lega NON vede il suo sponsor',
  (select count(*) from public.sponsor) = 1
  and (select nome from public.sponsor) = 'Tutta App Spa');
reset role;

-- e l'anonimo, che la fascia la vede appena apre l'app, resta a quelli di
-- tutta l'app: qui le pretese si azzerano davvero, claims comprese
select set_config('request.jwt.claims', '', false);
set role anon;
select pg_temp.esige('l''anonimo vede solo lo sponsor di tutta l''app',
  (select count(*) from public.sponsor) = 1);
-- e non puo' nemmeno contargli le viste: il numero che si porta a chi paga
-- non deve poterlo muovere chi non e' nella lega
select public.conta_sponsor(:'dilega_id', 'vista');
reset role;
select pg_temp.esige('l''anonimo non conta le viste dello sponsor di lega',
  (select count(*) from public.sponsor_conteggi where sponsor_id = :'dilega_id') = 0);

-- da fuori la lega, nemmeno con un account
select pg_temp.entra('user_pub3');
set role authenticated;
select public.conta_sponsor(:'dilega_id', 'tocco');
reset role;
select pg_temp.esige('chi non e'' nella lega non gli conta nemmeno i tocchi',
  (select count(*) from public.sponsor_conteggi where sponsor_id = :'dilega_id') = 0);

-- da dentro si', ed e' il caso vero
select pg_temp.entra('user_bea');
set role authenticated;
select public.conta_sponsor(:'dilega_id', 'vista');
select public.conta_sponsor(:'ditutti_id', 'vista');
reset role;
select pg_temp.esige('chi ci gioca dentro invece conta',
  (select viste from public.sponsor_conteggi where sponsor_id = :'dilega_id') = 1);
select pg_temp.esige('e quello di tutta l''app conta come prima',
  (select viste from public.sponsor_conteggi where sponsor_id = :'ditutti_id') = 1);

-- lo spazio senza lega resta quello di prima: le righe gia' scritte non
-- cambiano significato quando arriva una colonna nuova
select pg_temp.esige('una riga senza lega vale per tutta l''app',
  (select lega_id is null from public.sponsor where id = :'ditutti_id'));

select pg_temp.entra('user_pub1');
set role authenticated;
delete from public.sponsor where nome in ('Bar della Lega', 'Tutta App Spa');
reset role;

-- ------------------------------------------- 019: il negozio della lega aperta
-- Chi entra in una lega aperta deve potersi fare la squadra da solo. Le
-- regole che lo rendono un gioco e non un self-service stanno tutte dentro
-- la funzione, quindi vanno ESEGUITE: un corpo plpgsql non viene controllato
-- quando lo si crea.
select pg_temp.entra('user_pub1');
set role authenticated;
select public.crea_lega_pubblica('Titano Open','TOP','Hasta El Roxy','#1B84C6','HER', 100, 50, '[]'::jsonb) as aperta \gset
reset role;
-- Il listino di prova: due portieri, un difensore caro e uno da pochi soldi.
insert into public.quotazioni (player_id, ruolo, quotazione, nome, club) values
  ('prova_p1', 'P', 10, 'Portiere Uno', 'Prova'),
  ('prova_p2', 'P', 12, 'Portiere Due', 'Prova'),
  ('prova_p3', 'P', 8, 'Portiere Tre', 'Prova'),
  ('prova_p4', 'P', 9, 'Portiere Quattro', 'Prova'),
  ('prova_d1', 'D', 95, 'Difensore Caro', 'Prova'),
  ('prova_d2', 'D', 7, 'Difensore Semplice', 'Prova'),
  ('prova_d3', 'D', 6, 'Difensore Economico', 'Prova')
on conflict (player_id) do nothing;
-- Rosa piccola (3 portieri e 2 difensori): con 100 crediti una rosa da 25
-- non si fa, e la riserva crediti (038) fermerebbe il primo acquisto.
update public.leagues set rules = coalesce(rules, '{}'::jsonb) || '{"roster":{"P":3,"D":2,"C":0,"A":0}}'::jsonb where id = :'aperta';

select pg_temp.entra('user_pub1');
set role authenticated;
select pg_temp.esige('il mercato e'' aperto appena entri',
  public.mercato_aperto(:'aperta'));
select public.compra_giocatore(:'aperta', 'prova_p1');
select pg_temp.esige('il giocatore entra in rosa',
  (select count(*) from public.rosters where league_id = :'aperta' and released_at is null) = 1);
-- IL PREZZO LO DECIDE IL DATABASE: chi compra dice solo chi vuole.
select pg_temp.esige('e si paga la quotazione del listino, non quella che dici tu',
  (select price_paid from public.rosters where league_id = :'aperta' and player_id = 'prova_p1') = 10);
select pg_temp.esige('i crediti scendono di quello che e'' costato',
  (select credits from public.league_members where league_id = :'aperta' and user_id = 'user_pub1') = 90);

-- due volte lo stesso no
do $$ begin
  perform public.compra_giocatore((select id from public.leagues where short_name = 'TOP'), 'prova_p1');
  raise exception 'FALLITA: lo stesso giocatore non doveva entrare due volte';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  lo stesso giocatore non si compra due volte (%)', sqlerrm;
end $$;

-- un giocatore che non esiste nel listino non ha prezzo, quindi non si vende
do $$ begin
  perform public.compra_giocatore((select id from public.leagues where short_name = 'TOP'), 'inventato_99');
  raise exception 'FALLITA: un giocatore fuori listino non doveva passare';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  fuori dal listino non si compra (%)', sqlerrm;
end $$;

-- I CREDITI SONO UN LIMITE VERO. Ne restano 90 e il difensore costa 95:
-- senza questo controllo il budget sarebbe un numero scritto sullo schermo.
do $$ begin
  perform public.compra_giocatore((select id from public.leagues where short_name = 'TOP'), 'prova_d1');
  raise exception 'FALLITA: 95 crediti con 90 in tasca non dovevano bastare';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  senza crediti non si compra (%)', sqlerrm;
end $$;
select pg_temp.esige('e la rosa e'' rimasta di uno',
  (select count(*) from public.rosters r join public.leagues l on l.id = r.league_id
    where l.short_name = 'TOP' and r.released_at is null) = 1);

-- la quota per ruolo: tre portieri e basta
select public.compra_giocatore((select id from public.leagues where short_name = 'TOP'), 'prova_p2');
select public.compra_giocatore((select id from public.leagues where short_name = 'TOP'), 'prova_p3');
do $$ begin
  perform public.compra_giocatore((select id from public.leagues where short_name = 'TOP'), 'prova_p4');
  raise exception 'FALLITA: il quarto portiere non doveva entrare';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  quattro portieri no, tre sono il massimo (%)', sqlerrm;
end $$;

-- si vende, e torna indietro esattamente quello che si e' pagato
select public.vendi_giocatore((select id from public.leagues where short_name = 'TOP'), 'prova_p2');
select pg_temp.esige('venduto, il giocatore esce dalla rosa',
  (select count(*) from public.rosters r join public.leagues l on l.id = r.league_id
    where l.short_name = 'TOP' and r.released_at is null) = 2);
select pg_temp.esige('e i crediti tornano interi',
  (select credits from public.league_members m join public.leagues l on l.id = m.league_id
    where l.short_name = 'TOP' and m.user_id = 'user_pub1') = 100 - 10 - 8);
reset role;

-- CHI NON E' DELLA LEGA NON COMPRA. E' la stessa cosa che impedisce di
-- riempire la rosa di un altro: la funzione guarda chi la chiama, non chi le
-- si dichiara.
select pg_temp.entra('user_bea');
set role authenticated;
do $$ begin
  perform public.compra_giocatore((select id from public.leagues where short_name = 'TOP'), 'prova_d2');
  raise exception 'FALLITA: un estraneo non doveva poter comprare';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  chi non e'' nella lega non compra (%)', sqlerrm;
end $$;
reset role;

-- NELLA LEGA PRIVATA IL NEGOZIO NON APRE: li' la rosa si fa con l'asta, e un
-- negozio aperto di fianco la svuoterebbe di senso.
select pg_temp.entra('user_alex');
set role authenticated;
select pg_temp.esige('nella lega privata il mercato non e'' mai aperto',
  not public.mercato_aperto(:'lega'));
do $$ begin
  perform public.compra_giocatore((select id from public.leagues where short_name = 'LDP'), 'prova_d2');
  raise exception 'FALLITA: nella lega privata non si doveva poter comprare';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  nella lega privata il negozio e'' chiuso (%)', sqlerrm;
end $$;
reset role;

-- ============================================================
-- 020 — CHI CONSEGNA, GIORNATA PER GIORNATA
--
-- Il totale delle formazioni non distingue novanta squadre ogni domenica da
-- trecento alla prima e trenta all'ultima. Qui si guarda la serie, e le due
-- proprieta' che la rendono leggibile: solo le giornate gia' chiuse, e il
-- denominatore preso AL MOMENTO DELLA CHIUSURA.
-- ============================================================
update public.profiles set is_admin = true where id = 'user_alex';
-- le squadre di questa lega esistevano da prima: senza backdate sarebbero
-- tutte piu' giovani di qualunque lock e il denominatore verrebbe zero
update public.league_members set created_at = now() - interval '10 days' where league_id = :'lega';
insert into public.matchday_locks (matchday, lock_at) values (21, now() - interval '5 days')
  on conflict (matchday) do update set lock_at = excluded.lock_at;
insert into public.matchday_locks (matchday, lock_at) values (22, now() + interval '5 days')
  on conflict (matchday) do update set lock_at = excluded.lock_at;
delete from public.lineups where matchday in (21, 22);
insert into public.lineups (league_id, member_id, matchday, lineup)
  values (:'lega', :'m_alex', 21, '{"modulo":"4-4-2"}'::jsonb),
         (:'lega', :'m_alex', 22, '{"modulo":"4-4-2"}'::jsonb);

select pg_temp.entra('user_alex');
select public.admin_consegne(10)::text as serie \gset
select pg_temp.esige('la serie porta la giornata gia'' chiusa',
  exists (select 1 from jsonb_array_elements(:'serie'::jsonb) e where (e->>'giornata')::int = 21));
select pg_temp.esige('e conta le formazioni di QUELLA giornata',
  (select (e->>'consegne')::int from jsonb_array_elements(:'serie'::jsonb) e
    where (e->>'giornata')::int = 21) = 1);
select pg_temp.esige('la giornata ancora aperta non compare: li'' si consegna ancora',
  not exists (select 1 from jsonb_array_elements(:'serie'::jsonb) e where (e->>'giornata')::int = 22));

-- IL DENOMINATORE E' AL LOCK, NON DI OGGI. Una squadra iscritta dopo quella
-- chiusura non deve entrare nel conto: se entrasse, ogni nuovo iscritto
-- farebbe sembrare deserte le giornate passate e la curva direbbe il
-- contrario di quello che e' successo.
select (e->>'squadre')::int as sq_prima from jsonb_array_elements(:'serie'::jsonb) e
  where (e->>'giornata')::int = 21 \gset
insert into public.league_members (league_id, user_id, team_name, color, initials)
  values (:'lega', 'user_cip', 'Arrivata Dopo FC', '#888888', 'ADF');
select public.admin_consegne(10)::text as serie2 \gset
select (e->>'squadre')::int as sq_dopo from jsonb_array_elements(:'serie2'::jsonb) e
  where (e->>'giornata')::int = 21 \gset
select pg_temp.esige('chi si iscrive dopo la chiusura non entra nel denominatore di quella giornata',
  :sq_dopo = :sq_prima);
select pg_temp.esige('e il denominatore non e'' zero, se no la percentuale non vuol dire niente',
  :sq_prima > 0);

select pg_temp.entra('user_bea');
set role authenticated;
do $$ begin
  perform public.admin_consegne(10);
  raise exception 'FALLITA: chi non amministra ha potuto leggere le consegne';
exception when others then
  if sqlerrm like 'FALLITA:%' then raise; end if;
  raise notice 'ok  chi non amministra non legge le consegne (%)', sqlerrm;
end $$;
reset role;

-- ============================================================
-- 022 — GLI ERRORI DEI TELEFONI
-- La porta e' aperta anche a chi non ha un account, quindi le regole che
-- contano stanno DENTRO la funzione, e qui si eseguono.
-- ============================================================
delete from public.errori_app;

-- da anonimo, che e' il caso vero: l'errore puo' succedere prima dell'accesso
select set_config('request.jwt.claims', '', false);
set role anon;
select public.segnala_errore('Cannot read properties of undefined', 'fcs-v4.2.107', 'rosa', 'app.js:120', 'Android · Chrome · app');
select public.segnala_errore('Cannot read properties of undefined', 'fcs-v4.2.107', 'rosa', 'app.js:120', 'Android · Chrome · app');
select public.segnala_errore('Cannot read properties of undefined', 'fcs-v4.2.107', 'rosa', 'app.js:120', 'Android · Chrome · app');
-- un indirizzo e-mail dentro il messaggio non deve arrivare fin qui
select public.segnala_errore('Utente mario.rossi@example.com non trovato', 'fcs-v4.2.107', 'login', 'scrive a luca@example.org', '');
-- un messaggio vuoto e' rumore
select public.segnala_errore('   ', 'fcs-v4.2.107', 'rosa', '', '');
reset role;

select pg_temp.esige('lo stesso errore tre volte e'' UNA riga col suo contatore',
  (select count(*) from public.errori_app where schermata = 'rosa') = 1
  and (select quante from public.errori_app where schermata = 'rosa') = 3);
select pg_temp.esige('gli indirizzi e-mail si cancellano nel database, non ci si fida del telefono',
  not exists (select 1 from public.errori_app where messaggio ~ '@' or dettaglio ~ '@')
  and exists (select 1 from public.errori_app where messaggio like '%[e-mail]%'));
select pg_temp.esige('un messaggio vuoto non scrive niente',
  (select count(*) from public.errori_app) = 2);

-- i testi lunghi si tagliano: la porta aperta non deve riempire il database
set role anon;
select public.segnala_errore(repeat('x', 5000), repeat('v', 500), repeat('s', 500), repeat('d', 50000), repeat('t', 500));
reset role;
select pg_temp.esige('i testi lunghi si tagliano',
  (select max(length(messaggio)) <= 300 and max(length(dettaglio)) <= 1200 and max(length(versione)) <= 40
      and max(length(schermata)) <= 60 and max(length(dispositivo)) <= 60 from public.errori_app));

-- il tetto di 500 righe al giorno: oltre, niente di nuovo...
insert into public.errori_app (messaggio, versione, schermata)
  select 'riempitivo ' || g, 'v', 's' from generate_series(1, 500) g;
set role anon;
select public.segnala_errore('uno nuovo oltre il tetto', 'v', 's', '', '');
select public.segnala_errore('riempitivo 7', 'v', 's', '', '');
reset role;
select pg_temp.esige('oltre le 500 righe del giorno non se ne aggiungono',
  not exists (select 1 from public.errori_app where messaggio = 'uno nuovo oltre il tetto'));
select pg_temp.esige('ma quelle che ci sono continuano a contare',
  (select quante from public.errori_app where messaggio = 'riempitivo 7') = 2);

-- dopo trenta giorni se ne vanno da soli
delete from public.errori_app;
insert into public.errori_app (giorno, messaggio) values (current_date - 31, 'vecchio'), (current_date - 29, 'recente');
set role anon;
select public.segnala_errore('oggi', '', '', '', '');
reset role;
select pg_temp.esige('gli errori di piu'' di trenta giorni si cancellano da soli',
  not exists (select 1 from public.errori_app where messaggio = 'vecchio')
  and exists (select 1 from public.errori_app where messaggio = 'recente'));

-- chi legge: solo chi amministra
set role anon;
do $$ begin
  perform count(*) from public.errori_app;
  raise exception 'FALLITA: l''anonimo non doveva poter leggere gli errori';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  l''anonimo non legge gli errori (%)', sqlerrm;
end $$;
reset role;
select pg_temp.entra('user_bea');
set role authenticated;
select pg_temp.esige('chi gioca non li legge',
  (select count(*) from public.errori_app) = 0);
-- e nessuno li scrive a mano, nemmeno con un account
do $$ begin
  insert into public.errori_app (messaggio) values ('scritto a mano');
  raise exception 'FALLITA: chi ha un account non doveva poter scrivere gli errori a mano';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  gli errori non si scrivono a mano (%)', sqlerrm;
end $$;
reset role;
update public.profiles set is_admin = true where id = 'user_alex';
select pg_temp.entra('user_alex');
set role authenticated;
select pg_temp.esige('chi amministra li legge',
  (select count(*) from public.errori_app) = 2);
reset role;
delete from public.errori_app;


-- I Reclutatori (023): chi porta un amico lo vede contato, una volta sola, e
-- nessuno si scrive il contatore da solo.
reset role;
insert into public.profiles (id, display_name) values ('user_dan', 'Dan'), ('user_eva', 'Eva'), ('user_fra', 'Fra')
on conflict (id) do nothing;
select pg_temp.entra('user_dan');
select pg_temp.esige('l''amico arrivato dal link di Bea viene segnato', public.registra_invito('user_bea') = 'ok');
select pg_temp.esige('ma finche'' non gioca non conta',
  (select reclutati from public.profiles where id = 'user_bea') = 0);
select public.join_league((select invite_code from public.leagues where id = :'lega'), 'Dan United', '#e67e22', 'DU');
select pg_temp.esige('entrato in una lega, Bea ha un amico',
  (select reclutati from public.profiles where id = 'user_bea') = 1);
select public.create_league('Lega di Dan','LDD','Dan Due','#e67e22','DD');
select pg_temp.esige('una seconda lega non lo conta due volte',
  (select reclutati from public.profiles where id = 'user_bea') = 1);
select pg_temp.esige('e chi l''ha invitato non si cambia', public.registra_invito('user_alex') = 'gia');

select pg_temp.entra('user_eva');
select pg_temp.esige('il proprio link non vale', public.registra_invito('user_eva') = 'se-stesso');
select pg_temp.esige('un link di nessuno non vale', public.registra_invito('user_che_non_esiste') = 'sconosciuto');
reset role;
update public.profiles set created_at = now() - interval '8 days' where id = 'user_eva';
select pg_temp.entra('user_eva');
select pg_temp.esige('un account vecchio non si fa attribuire', public.registra_invito('user_bea') = 'tardi');

-- chi gioca gia' e poi apre il link: contato subito
reset role;
insert into public.league_members (league_id, user_id, team_name) values (:'lega', 'user_fra', 'Fra FC');
select pg_temp.entra('user_fra');
select public.registra_invito('user_bea') as esito_fra \gset
select pg_temp.esige('chi gioca gia'' e arriva dal link conta subito',
  :'esito_fra' = 'ok' and (select reclutati from public.profiles where id = 'user_bea') = 2);

-- nessuno si scrive il contatore
select pg_temp.entra('user_eva');
set role authenticated;
update public.profiles set reclutati = 99, invitato_da = 'user_bea', display_name = 'Eva Bis' where id = 'user_eva';
reset role;
select pg_temp.esige('dal client il contatore e l''invito restano com''erano, il nome cambia',
  (select reclutati = 0 and invitato_da is null and display_name = 'Eva Bis' from public.profiles where id = 'user_eva'));
select pg_temp.entra('user_gio');
set role authenticated;
insert into public.profiles (id, display_name, reclutati, invitato_da) values ('user_gio', 'Gio', 50, 'user_bea');
reset role;
select pg_temp.esige('nemmeno creando il profilo',
  (select reclutati = 0 and invitato_da is null from public.profiles where id = 'user_gio'));

-- i premi: solo a chi li ha sbloccati, anche scrivendoli a mano
select pg_temp.entra('user_dan');
set role authenticated;
update public.league_members set kit = kit || '{"finitura":"titano"}' where user_id = 'user_dan' and league_id = :'lega';
update public.league_members set kit = kit || '{"finitura":"oro","personaggio":31}' where user_id = 'user_dan' and team_name = 'Dan Due';
reset role;
select pg_temp.esige('chi arriva da un invito ha la maglia biancazzurra',
  (select kit ->> 'finitura' from public.league_members where user_id = 'user_dan' and league_id = :'lega') = 'titano');
select pg_temp.esige('ma senza amici portati niente maglia d''oro e niente TITO d''oro',
  (select kit ->> 'finitura' is null and kit ->> 'personaggio' is null from public.league_members where user_id = 'user_dan' and team_name = 'Dan Due'));
select pg_temp.entra('user_eva');
select public.join_league((select invite_code from public.leagues where id = :'lega'), 'Eva FC', '#8e44ad', 'EFC');
set role authenticated;
update public.league_members set kit = kit || '{"finitura":"titano"}' where user_id = 'user_eva';
reset role;
select pg_temp.esige('chi non e'' stato invitato non si mette la biancazzurra',
  (select kit ->> 'finitura' is null from public.league_members where user_id = 'user_eva'));
select pg_temp.entra('user_bea');
set role authenticated;
update public.league_members set kit = kit || '{"finitura":"oro"}' where user_id = 'user_bea' and league_id = :'lega';
reset role;
select pg_temp.esige('Bea, con due amici, si mette la maglia d''oro',
  (select kit ->> 'finitura' from public.league_members where user_id = 'user_bea' and league_id = :'lega') = 'oro');
select pg_temp.entra('user_bea');
set role authenticated;
update public.league_members set kit = kit || '{"personaggio":31}' where user_id = 'user_bea' and league_id = :'lega';
reset role;
select pg_temp.esige('ma TITO d''oro ne vuole tre',
  (select kit ->> 'personaggio' is null from public.league_members where user_id = 'user_bea' and league_id = :'lega'));

-- la classifica della settimana: solo squadra e numero, anche senza account
select team_name as squadra_bea from public.league_members m join public.leagues l on l.id = m.league_id
 where m.user_id = 'user_bea' order by l.pubblica desc, m.created_at desc limit 1 \gset
set role anon;
select pg_temp.esige('la classifica si legge senza account, con la squadra di Bea e i suoi due amici',
  (select squadra = :'squadra_bea' and amici = 2 from public.reclutatori_settimana() limit 1));
do $$ begin
  perform public.registra_invito('user_bea');
  raise exception 'FALLITA: l''anonimo non doveva poter registrare un invito';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  l''anonimo non registra inviti (%)', sqlerrm;
end $$;
reset role;

-- chi ha invitato cancella il profilo: gli amici restano, senza il legame
-- (un profilo nuovo: quello di Bea si porta dietro tutte le prove di sopra)
insert into public.profiles (id, display_name) values ('user_hal', 'Hal'), ('user_ivo', 'Ivo') on conflict (id) do nothing;
select pg_temp.entra('user_ivo');
select public.registra_invito('user_hal');
select pg_temp.entra('user_hal');
set role authenticated;
select public.elimina_profilo();
reset role;
select pg_temp.esige('cancellato chi aveva invitato, l''amico resta senza legame',
  (select invitato_da is null from public.profiles where id = 'user_ivo'));

-- ------------------------------------------- 024: cancellarsi dopo aver fatto qualcosa
-- Prima della 024 bastava aver deciso UNO scambio per non potersi più
-- cancellare: trades.deciso_da puntava al profilo senza dire cosa fare quando
-- sparisce. Lia ha fatto un po' di tutto: ha deciso uno scambio, creato una
-- lega poi passata ad altri, messo uno sponsor, e da Giudice ha scritto un
-- evento e congelato la giornata. Deve potersene andare lo stesso, e i dati
-- restano senza il suo nome.
insert into public.profiles (id, display_name, is_judge) values ('user_lia', 'Lia', true)
on conflict (id) do nothing;
select id as scambio_lia from public.trades where stato = 'accettata' limit 1 \gset
update public.trades set deciso_da = 'user_lia' where id = :'scambio_lia';
update public.leagues set created_by = 'user_lia' where id = :'lega';
insert into public.sponsor (nome, dal, creato_da) values ('Bar di Lia', current_date, 'user_lia');
select pg_temp.entra('user_lia');
insert into public.match_events (match_id, player_id, club_id, minute, type, created_by)
  values ('md29_m1', 'tale_10', 'tale', 12, 'goal', 'user_lia');
select pg_temp.entra('user_alex');
insert into public.match_events (match_id, player_id, club_id, minute, type, created_by)
  values ('md29_m1', 'tale_10', 'tale', 80, 'yellow', 'user_alex');
insert into public.match_overrides (match_id, updated_by) values ('md29_m1', 'user_lia')
on conflict (match_id) do update set updated_by = 'user_lia';
insert into public.matchday_status (matchday, status, changed_by) values (29, 'frozen', 'user_lia')
on conflict (matchday) do update set status = 'frozen', changed_by = 'user_lia';
update public.matchday_locks set updated_by = 'user_lia' where matchday = 29;
select count(*) as righe_registro from public.change_log \gset

select pg_temp.entra('user_lia');
set role authenticated;
select public.elimina_profilo();
reset role;
select pg_temp.esige('chi ha deciso uno scambio e scritto voti si cancella',
  not exists (select 1 from public.profiles where id = 'user_lia'));
select pg_temp.esige('lo scambio resta, senza chi l''ha deciso',
  (select stato = 'accettata' and deciso_da is null from public.trades where id = :'scambio_lia'));
select pg_temp.esige('la lega che aveva creato resta in piedi',
  (select created_by is null from public.leagues where id = :'lega'));
select pg_temp.esige('lo sponsor resta',
  (select creato_da is null from public.sponsor where nome = 'Bar di Lia'));
select pg_temp.esige('l''evento nella giornata congelata resta, senza firma',
  (select created_by is null from public.match_events where match_id = 'md29_m1' and minute = 12));
select pg_temp.esige('la correzione del voto resta, senza firma',
  (select updated_by is null from public.match_overrides where match_id = 'md29_m1'));
select pg_temp.esige('e la giornata resta congelata',
  (select status = 'frozen' and changed_by is null from public.matchday_status where matchday = 29));
select pg_temp.esige('il registro non si riempie di righe finte',
  (select count(*) from public.change_log) = :righe_registro);
select pg_temp.esige('e le sue righe nel registro restano, anonime',
  not exists (select 1 from public.change_log where by_user = 'user_lia'));

-- l'eccezione vale solo per chi se n'è andato: un Giudice vivo non può
-- togliersi la firma da una giornata congelata, né cambiarci altro
select pg_temp.entra('user_alex');
do $$ begin
  update public.match_events set created_by = null where match_id = 'md29_m1' and minute = 80;
  raise exception 'FALLITA: un Giudice vivo si è tolto la firma da una giornata congelata';
exception when others then
  if sqlerrm like 'FALLITA:%' then raise; end if;
  raise notice 'ok  un Giudice vivo non si toglie la firma da una giornata congelata (%)', sqlerrm;
end $$;
do $$ begin
  update public.match_events set minute = 81 where match_id = 'md29_m1' and minute = 12;
  raise exception 'FALLITA: un evento senza firma si è potuto modificare a giornata congelata';
exception when others then
  if sqlerrm like 'FALLITA:%' then raise; end if;
  raise notice 'ok  e l''evento rimasto senza firma non si ritocca (%)', sqlerrm;
end $$;
delete from public.matchday_status where matchday = 29;
delete from public.match_events where match_id = 'md29_m1';
delete from public.match_overrides where match_id = 'md29_m1';
delete from public.sponsor where nome = 'Bar di Lia';

-- ------------------------------------------------ 025: nessuno si da' un ruolo da solo
-- Prima della 025 un utente appena iscritto poteva creare il suo profilo gia'
-- amministratore e Giudice Dati: la policy guardava solo che fosse il suo.
select pg_temp.entra('user_furbo');
set role authenticated;
insert into public.profiles (id, display_name, is_admin, is_judge, sospeso) values ('user_furbo', 'Furbo', true, true, false);
reset role;
select pg_temp.esige('un profilo nuovo nasce senza ruoli, anche se li chiede',
  (select not is_admin and not is_judge from public.profiles where id = 'user_furbo'));
set role authenticated;
update public.profiles set is_admin = true, is_judge = true, display_name = 'Furbo 2' where id = 'user_furbo';
reset role;
select pg_temp.esige('e non se li da'' dopo: il nome cambia, i ruoli no',
  (select display_name = 'Furbo 2' and not is_admin and not is_judge from public.profiles where id = 'user_furbo'));
update public.profiles set sospeso = true where id = 'user_furbo';
set role authenticated;
update public.profiles set sospeso = false where id = 'user_furbo';
reset role;
select pg_temp.esige('e un sospeso non si toglie la sospensione',
  (select sospeso from public.profiles where id = 'user_furbo'));
update public.profiles set sospeso = false where id = 'user_furbo';
-- la console invece i ruoli li da' ancora (funzione del proprietario)
select pg_temp.entra('user_pub1');
select public.admin_imposta_ruolo('user_furbo', 'is_judge', true);
select pg_temp.esige('la console i ruoli li da'' ancora',
  (select is_judge from public.profiles where id = 'user_furbo'));
select public.admin_imposta_ruolo('user_furbo', 'is_judge', false);

-- ------------------------------------------------ 026: dei profili altrui solo il necessario
select pg_temp.entra('user_furbo');
set role authenticated;
do $$ begin
  perform invitato_da from public.profiles limit 1;
  raise exception 'FALLITA: chi ha invitato chi si legge ancora dall''API';
exception when insufficient_privilege then raise notice 'ok  chi ha invitato chi non si legge dall''API';
end $$;
do $$ begin
  perform sospeso from public.profiles limit 1;
  raise exception 'FALLITA: chi e'' sospeso si legge ancora dall''API';
exception when insufficient_privilege then raise notice 'ok  chi e'' sospeso non si legge dall''API';
end $$;
do $$ begin
  perform * from public.profiles limit 1;
  raise exception 'FALLITA: select * sui profili passa ancora';
exception when insufficient_privilege then raise notice 'ok  e nemmeno select * sui profili';
end $$;
select pg_temp.esige('nome e amici portati degli altri si leggono',
  (select count(*) > 1 from (select id, display_name, reclutati from public.profiles) q));
reset role;
select pg_temp.entra('user_alex');
set role authenticated;
select pg_temp.esige('anche nella lega, accanto alla squadra',
  (select count(*) > 0 from public.league_members m join public.profiles p on p.id = m.user_id where p.display_name is not null));
reset role;
select pg_temp.entra('user_furbo');
set role authenticated;
select pg_temp.esige('il proprio profilo intero arriva da mio_profilo()',
  (select (public.mio_profilo() ->> 'id') = 'user_furbo' and (public.mio_profilo() ? 'sospeso') and (public.mio_profilo() ? 'is_admin')));
update public.profiles set display_name = 'Furbo 3' where id = 'user_furbo';
-- l'upsert che fa l'app al primo accesso (ensureProfile), senza leggere niente indietro
insert into public.profiles (id, display_name) values ('user_furbo', 'Furbo 3') on conflict (id) do update set display_name = excluded.display_name;
reset role;
select pg_temp.esige('e il nome si cambia ancora',
  (select display_name = 'Furbo 3' from public.profiles where id = 'user_furbo'));
-- Il primo accesso (Console, 17/10: «permission denied for table profiles»).
-- Chi entra per la prima volta non ha ancora il profilo: mio_profilo() non
-- trova niente, senza errore, e l'app lo crea con l'upsert che ignora i
-- doppioni (ensureProfile) — senza leggere niente dalla tabella.
select pg_temp.entra('user_nuovo');
set role authenticated;
select pg_temp.esige('a chi entra la prima volta mio_profilo() risponde null, senza errore',
  (select public.mio_profilo() is null));
insert into public.profiles (id, display_name) values ('user_nuovo', 'Nuovo') on conflict (id) do nothing;
select pg_temp.esige('l''app crea il profilo e mio_profilo() lo restituisce intero',
  (select (public.mio_profilo() ->> 'display_name') = 'Nuovo' and (public.mio_profilo() ? 'is_admin')));
reset role;
set role anon;
do $$ begin
  perform public.mio_profilo();
  raise exception 'FALLITA: l''anonimo chiama mio_profilo()';
exception when insufficient_privilege then raise notice 'ok  da anonimo mio_profilo() si rifiuta (l''app la legge come sessione persa)';
end $$;
reset role;
set role anon;
do $$ begin
  perform display_name from public.profiles limit 1;
  raise exception 'FALLITA: l''anonimo legge i profili';
exception when insufficient_privilege then raise notice 'ok  l''anonimo non legge i profili';
end $$;
reset role;

-- ------------------------------------------------ 027: i crediti non se li scrive nessuno
-- Prima della 027 un fantallenatore qualunque si scriveva i crediti che
-- voleva sulla propria riga: la policy proteggeva solo il ruolo.
insert into public.profiles (id, display_name) values ('user_ugo', 'Ugo'), ('user_ada', 'Ada') on conflict (id) do nothing;
select pg_temp.entra('user_ada');
select public.create_league('Lega di Ada', 'LDA', 'Ada FC', '#123456', 'AF') as lega_ada \gset
select pg_temp.entra('user_ugo');
select public.join_league((select invite_code from public.leagues where id = :'lega_ada'), 'Ugo FC', '#654321', 'UF');
select id as m_ugo, credits as crediti_ugo from public.league_members where league_id = :'lega_ada' and user_id = 'user_ugo' \gset
set role authenticated;
update public.league_members set credits = 99999, role = 'admin', team_name = 'Ugo United' where id = :'m_ugo';
reset role;
select pg_temp.esige('un fantallenatore non si scrive i crediti, ne'' il ruolo',
  (select credits = :crediti_ugo and role <> 'admin' from public.league_members where id = :'m_ugo'));
select pg_temp.esige('ma il nome della squadra lo cambia',
  (select team_name = 'Ugo United' from public.league_members where id = :'m_ugo'));
set role authenticated;
update public.league_members set league_id = (select id from public.leagues where id <> :'lega_ada' limit 1), user_id = 'user_ada' where id = :'m_ugo';
reset role;
select pg_temp.esige('e non sposta la sua squadra in un''altra lega o a un altro utente',
  (select league_id = :'lega_ada' and user_id = 'user_ugo' from public.league_members where id = :'m_ugo'));
select pg_temp.entra('user_ada');
set role authenticated;
update public.league_members set credits = 321 where id = :'m_ugo';
reset role;
select pg_temp.esige('l''amministratore della lega i crediti li cambia ancora (asta, gestione rose)',
  (select credits = 321 from public.league_members where id = :'m_ugo'));

-- ------------------------------------------------ 028: si schiera con i giocatori che hai
-- Prima della 028 il database accettava qualunque undici: anche giocatori mai
-- comprati, e i punteggi li calcolano i telefoni dalla formazione salvata.
select pg_temp.formazione(:'m_ugo', '4-4-2')::text as f_ugo \gset
select q.player_id as estraneo from public.quotazioni q
 where q.ruolo = 'A' and not exists (select 1 from public.rosters r where r.member_id = :'m_ugo' and r.player_id = q.player_id)
 order by q.player_id desc limit 1 \gset
select set_config('prova.f_ugo', :'f_ugo', false), set_config('prova.m_ugo', :'m_ugo', false),
       set_config('prova.lega_ada', :'lega_ada', false), set_config('prova.estraneo', :'estraneo', false),
       set_config('prova.aperta', :aperta_matchday::text, false);
select pg_temp.entra('user_ugo');
set role authenticated;
insert into public.lineups (league_id, member_id, matchday, lineup) values (:'lega_ada', :'m_ugo', :aperta_matchday, :'f_ugo'::jsonb);
reset role;
select pg_temp.esige('una formazione vera si consegna', exists (select 1 from public.lineups where member_id = :'m_ugo'));
create or replace function pg_temp.rifiutata(descrizione text, lineup jsonb) returns void language plpgsql as $$
begin
  begin
    update public.lineups set lineup = rifiutata.lineup
     where member_id = current_setting('prova.m_ugo')::uuid and matchday = current_setting('prova.aperta')::int;
    raise exception 'FALLITA: %', descrizione;
  exception when others then
    if sqlerrm like 'FALLITA:%' then raise; end if;
    raise notice 'ok  % (%)', descrizione, sqlerrm;
  end;
end $$;
set role authenticated;
select pg_temp.rifiutata('un giocatore che non hai non si schiera',
  jsonb_set(current_setting('prova.f_ugo')::jsonb, '{starters,10}', to_jsonb(current_setting('prova.estraneo'))));
select pg_temp.rifiutata('lo stesso giocatore due volte no',
  jsonb_set(current_setting('prova.f_ugo')::jsonb, '{starters,10}', (current_setting('prova.f_ugo')::jsonb -> 'starters' -> 9)));
select pg_temp.rifiutata('10 titolari no',
  jsonb_set(current_setting('prova.f_ugo')::jsonb, '{starters}', (current_setting('prova.f_ugo')::jsonb -> 'starters') - 10));
select pg_temp.rifiutata('i ruoli devono tornare col modulo',
  jsonb_set(jsonb_set(current_setting('prova.f_ugo')::jsonb, '{formation}', '"3-4-3"'), '{modulo}', '"3-4-3"'));
select pg_temp.rifiutata('un modulo che non esiste no',
  jsonb_set(current_setting('prova.f_ugo')::jsonb, '{formation}', '"1-1-8"'));
select pg_temp.rifiutata('il capitano deve essere titolare',
  jsonb_set(current_setting('prova.f_ugo')::jsonb, '{captainId}', to_jsonb(current_setting('prova.estraneo'))));
reset role;
select pg_temp.esige('e la formazione buona resta com''era',
  (select lineup -> 'starters' = (:'f_ugo'::jsonb -> 'starters') from public.lineups where member_id = :'m_ugo'));

-- 029: il codice d'invito di una lega pubblica porta nella lega pubblica.
-- Prima join_league la trattava come una lega fra amici: «Lega al completo
-- (max 12)» per chiunque arrivasse da un link, con venti squadre dentro.
reset role;
update public.profiles set is_admin = true where id = 'user_pub1';
select pg_temp.entra('user_pub1');
select public.crea_lega_pubblica('Open dei Link','LINK','Squadra Link','#1B84C6','SL', 400, 40, '[]'::jsonb) as lpl \gset
reset role;
insert into public.profiles (id, display_name)
  select 'user_link' || g, 'Link ' || g from generate_series(1, 13) g on conflict (id) do nothing;
insert into public.league_members (league_id, user_id, team_name, owner_name, credits)
  select :'lpl', 'user_link' || g, 'Squadra ' || g, 'Link ' || g, 400 from generate_series(1, 12) g;
select pg_temp.esige('la pubblica ha gia'' 13 squadre, piu'' delle 12 di una lega fra amici',
  (select count(*) from public.league_members where league_id = :'lpl') = 13);
insert into public.profiles (id, display_name) values ('user_dallink', 'Dal Link') on conflict (id) do nothing;
-- il codice arriva col link: chi lo apre non lo legge dal database
select invite_code as codice_link from public.leagues where id = :'lpl' \gset
select pg_temp.entra('user_dallink');
set role authenticated;
select public.join_league(:'codice_link', 'Arrivato dal link', '#123456', 'AL') = :'lpl'::uuid as entrato \gset
reset role;
select pg_temp.esige('col codice della pubblica si entra anche oltre le 12 squadre', :'entrato');
select pg_temp.esige('e con i crediti della lega, non con quelli d''ufficio',
  (select credits = 400 from public.league_members where league_id = :'lpl' and user_id = 'user_dallink'));
select pg_temp.entra('user_dallink');
set role authenticated;
select public.join_league(:'codice_link', 'Arrivato dal link', '#123456', 'AL');
reset role;
select pg_temp.esige('riaprire il link non fa un doppione',
  (select count(*) from public.league_members where league_id = :'lpl' and user_id = 'user_dallink') = 1);
-- e una lega fra amici resta a 12
insert into public.profiles (id, display_name)
  select 'user_amico' || g, 'Amico ' || g from generate_series(1, 13) g on conflict (id) do nothing;
select pg_temp.entra('user_amico1');
select public.create_league('Dodici Amici', 'DA', 'Amici 1', '#111111', 'A1') as ldodici \gset
reset role;
select invite_code as codice_amici from public.leagues where id = :'ldodici' \gset
select set_config('prova.codice_amici', :'codice_amici', false);
insert into public.league_members (league_id, user_id, team_name, owner_name)
  select :'ldodici', 'user_amico' || g, 'Amici ' || g, 'Amico ' || g from generate_series(2, 12) g;
select pg_temp.entra('user_amico13');
set role authenticated;
do $$ begin
  perform public.join_league(current_setting('prova.codice_amici'), 'Tredicesimo', '#222222', 'TR');
  raise exception 'FALLITA: in una lega fra amici da 12 il tredicesimo non doveva entrare';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  la lega fra amici resta a 12 (%)', sqlerrm;
end $$;
reset role;

-- 030: chi non riceve la mail di conferma lo conferma l'amministratore
reset role;
insert into auth.users (email, raw_user_meta_data, confirmation_sent_at)
  values ('senzamail@esempio.it', '{"display_name":"Matty"}', now() - interval '1 hour')
  returning id::text as id_senzamail \gset
select pg_temp.entra('user_bea');
set role authenticated;
do $$ begin
  perform public.admin_conferma_email((select id::text from auth.users where email = 'senzamail@esempio.it'));
  raise exception 'FALLITA: un giocatore qualunque non doveva poter confermare un account';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  un giocatore qualunque non conferma account (%)', sqlerrm;
end $$;
do $$ begin
  perform * from public.admin_da_confermare();
  raise exception 'FALLITA: un giocatore qualunque non doveva vedere chi non ha confermato';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  e non vede chi deve ancora confermare (%)', sqlerrm;
end $$;
reset role;
update public.profiles set is_admin = true where id = 'user_pub1';
select pg_temp.entra('user_pub1');
set role authenticated;
select count(*) = 1 as in_lista from public.admin_da_confermare() where email = 'senzamail@esempio.it' and nome = 'Matty' and mail_inviata is not null \gset
select public.admin_conferma_email(:'id_senzamail') as esito \gset
select public.admin_conferma_email(:'id_senzamail') ->> 'gia' as seconda \gset
reset role;
select pg_temp.esige('l''amministratore vede chi non ha confermato, col nome e la mail partita', :'in_lista');
select pg_temp.esige('e lo conferma a mano',
  (select email_confirmed_at is not null from auth.users where email = 'senzamail@esempio.it'));
select pg_temp.esige('la risposta dice l''e-mail e che la mail di benvenuto qui non e'' partita (manca Resend)',
  (:'esito'::jsonb ->> 'email') = 'senzamail@esempio.it' and (:'esito'::jsonb ->> 'avvisato') = 'false');
select pg_temp.esige('confermarlo di nuovo non fa niente', :'seconda' = 'true');
select pg_temp.esige('la conferma a mano resta scritta, con chi l''ha fatta',
  (select count(*) = 1 and bool_and(da_chi = 'user_pub1') from interno.conferme_a_mano));

-- 031: gli errori risolti si tolgono dalla Console
reset role;
delete from public.errori_app;
insert into public.errori_app (giorno, messaggio, versione, schermata) values
  (current_date, 'null is not an object (evaluating ''me.id'')', 'fcs-v4.2.160', 'rosa'),
  (current_date - 1, 'null is not an object (evaluating ''me.id'')', 'fcs-v4.2.158', 'rosa'),
  (current_date, 'Script error.', 'fcs-v4.2.160', 'leghe');
select id as id_errore from public.errori_app where versione = 'fcs-v4.2.160' and schermata = 'rosa' \gset
select set_config('prova.id_errore', :'id_errore', false);
select pg_temp.entra('user_bea');
set role authenticated;
do $$ begin
  perform public.admin_risolvi_errore(current_setting('prova.id_errore')::bigint);
  raise exception 'FALLITA: un giocatore qualunque non doveva poter togliere errori';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  un giocatore qualunque non toglie errori (%)', sqlerrm;
end $$;
reset role;
select pg_temp.entra('user_pub1');
set role authenticated;
select public.admin_risolvi_errore(:'id_errore') as tolti \gset
select public.admin_risolvi_errore(:'id_errore') as tolti_ancora \gset
reset role;
select pg_temp.esige('l''amministratore toglie l''errore risolto, in tutti i giorni e versioni',
  :'tolti'::int = 2 and not exists (select 1 from public.errori_app where messaggio like 'null is not an object%'));
select pg_temp.esige('e gli altri errori restano', (select count(*) from public.errori_app) = 1);
select pg_temp.esige('toglierlo due volte non fa niente', :'tolti_ancora'::int = 0);

-- 033: il proprietario sopra gli amministratori
\echo '--- proprietario e controlli del 13/10 ---'
reset role;
insert into public.profiles (id, display_name) values ('user_adm2', 'Secondo admin'), ('user_nuovo', 'Nuovo')
on conflict (id) do nothing;
update public.profiles set is_admin = true where id = 'user_adm2';
select pg_temp.esige('c''e'' un solo proprietario', (select count(*) from public.profiles where is_owner) = 1);
do $$ begin
  update public.profiles set is_owner = true where id = 'user_adm2';
  raise exception 'FALLITA: due proprietari';
exception when unique_violation then raise notice 'ok  un secondo proprietario non si crea';
end $$;
select pg_temp.entra('user_adm2');
do $$ begin
  perform public.admin_imposta_ruolo('user_nuovo', 'is_admin', true);
  raise exception 'FALLITA: un amministratore qualunque ha nominato un amministratore';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  un amministratore non nomina amministratori (%)', sqlerrm;
end $$;
do $$ begin
  perform public.admin_imposta_ruolo('user_pub1', 'is_admin', false);
  raise exception 'FALLITA: ha tolto l''amministrazione al proprietario';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  al proprietario non si toglie niente (%)', sqlerrm;
end $$;
do $$ begin
  perform public.admin_imposta_ruolo('user_pub1', 'is_judge', false);
  raise exception 'FALLITA: ha toccato i ruoli del proprietario';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  nemmeno il ruolo di Giudice (%)', sqlerrm;
end $$;
do $$ begin
  perform public.admin_sospendi('user_pub1', true);
  raise exception 'FALLITA: ha sospeso il proprietario';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  il proprietario non si sospende (%)', sqlerrm;
end $$;
do $$ begin
  perform public.admin_rinomina((select id from public.league_members where user_id = 'user_pub1' limit 1), 'Rubata FC');
  raise exception 'FALLITA: ha rinominato la squadra del proprietario';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  la squadra del proprietario non si rinomina (%)', sqlerrm;
end $$;
select public.admin_imposta_ruolo('user_nuovo', 'is_judge', true);
select pg_temp.esige('i Giudici li nomina anche un amministratore', (select is_judge from public.profiles where id = 'user_nuovo'));
select pg_temp.esige('il proprietario lo vede chi amministra', public.proprietario_app() = 'user_pub1');
select pg_temp.esige('le e-mail agli altri amministratori arrivano mascherate',
  public.maschera_email('mario.rossi@gmail.com') = 'ma•••@gmail.com');
set role authenticated;
select pg_temp.esige('il registro non lo legge un amministratore qualunque', (select count(*) from public.registro_admin) = 0);
do $$ begin
  insert into public.sponsor (nome, dal) values ('Sponsor del secondo admin', current_date);
  raise exception 'FALLITA: un amministratore qualunque ha aggiunto uno sponsor';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  gli sponsor li gestisce il proprietario (%)', sqlerrm;
end $$;
do $$ declare n int; begin
  update public.app_interruttori set acceso = true where chiave = 'prudente';
  get diagnostics n = row_count;
  if n > 0 then raise exception 'FALLITA: un amministratore qualunque ha acceso la modalita'' prudente'; end if;
  raise notice 'ok  la modalita'' prudente la tocca solo il proprietario';
end $$;
reset role;
select pg_temp.entra('user_pub1');
select public.admin_imposta_ruolo('user_nuovo', 'is_admin', true);
select pg_temp.esige('il proprietario nomina un amministratore', (select is_admin from public.profiles where id = 'user_nuovo'));
select public.admin_imposta_ruolo('user_nuovo', 'is_admin', false);
set role authenticated;
select pg_temp.esige('e il registro, che legge solo lui, lo ricorda',
  (select count(*) from public.registro_admin where bersaglio = 'user_nuovo') >= 3);
insert into public.sponsor (nome, dal) values ('Sponsor del proprietario', current_date);
select pg_temp.esige('il proprietario aggiunge uno sponsor', exists (select 1 from public.sponsor where nome = 'Sponsor del proprietario'));
reset role;

-- colore, maglia e foto: solo valori validi
select id as m_valida from public.league_members where user_id = 'user_bea' limit 1 \gset
select set_config('prova.m_valida', :'m_valida', false);
do $$ begin
  update public.league_members set color = 'red"><img src=x>' where id = current_setting('prova.m_valida')::uuid;
  raise exception 'FALLITA: e'' passato un colore che non e'' un colore';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  un colore che non e'' un colore non passa (%)', sqlerrm;
end $$;
do $$ begin
  update public.league_members set kit = '{"c1":"blue;x"}' where id = current_setting('prova.m_valida')::uuid;
  raise exception 'FALLITA: maglia con un colore finto';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  neanche nella maglia (%)', sqlerrm;
end $$;
do $$ begin
  update public.league_members set crest_url = 'https://esempio.org/x.png' where id = current_setting('prova.m_valida')::uuid;
  raise exception 'FALLITA: stemma da un sito esterno';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  lo stemma non arriva da un sito esterno (%)', sqlerrm;
end $$;
update public.league_members set color = '#27AE60', kit = '{"c1":"#27AE60","nome":"Bea","finitura":"oro","personaggio":7}',
  crest_url = 'data:image/jpeg;base64,/9j/AAAA' where id = :'m_valida';
select pg_temp.esige('colore, maglia e foto veri passano',
  (select color from public.league_members where id = :'m_valida') = '#27AE60');

-- chiudere una giornata: chi gioca soltanto non la chiude a meta'
reset role;
delete from public.matchday_status where matchday = 27;
insert into public.match_events (match_id, player_id, club_id, minute, type)
  values ('md27_m1', 'tale_10', 'tale', 30, 'goal');
select pg_temp.entra('user_bea');
do $$ begin
  perform public.chiudi_giornata(27);
  raise exception 'FALLITA: chi gioca ha chiuso una giornata con una partita sola';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  una giornata a meta'' non la chiude chi gioca (%)', sqlerrm;
end $$;
select pg_temp.entra('user_pub1');
select public.chiudi_giornata(27);
select pg_temp.esige('il Giudice o chi amministra la chiude', exists (select 1 from public.matchday_status where matchday = 27 and status = 'frozen'));
reset role;
delete from public.matchday_status where matchday = 27;
delete from public.match_events where match_id = 'md27_m1';

-- il creatore di una lega non lo declassa ne' lo toglie un altro amministratore della lega
select pg_temp.entra('user_cip');
select public.create_league('Lega di Cip','LDC','Cip FC','#1B84C6','CIP') as lega_cip \gset
select pg_temp.entra('user_bea');
select public.join_league((select invite_code from public.leagues where id = :'lega_cip'), 'Bea United', '#27ae60', 'BEU');
update public.league_members set role = 'admin' where league_id = :'lega_cip' and user_id = 'user_bea';
select set_config('prova.lega_cip', :'lega_cip', false);
set role authenticated;
update public.league_members set role = 'member' where league_id = :'lega_cip' and user_id = 'user_cip';
do $$ begin
  delete from public.league_members where league_id = current_setting('prova.lega_cip')::uuid and user_id = 'user_cip';
  raise exception 'FALLITA: un co-amministratore ha tolto il creatore dalla lega';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  il creatore non si toglie dalla lega (%)', sqlerrm;
end $$;
reset role;
select pg_temp.esige('ne'' si declassa', (select role from public.league_members where league_id = :'lega_cip' and user_id = 'user_cip') = 'admin');

-- 034: i doppioni dei giocatori (Tordella, 13/10)
reset role;
delete from public.matchday_status where matchday = 26;
insert into public.match_appearances (match_id, player_id, club_id, started, minutes_played)
  values ('md26_m1', 'cailungo_29', 'cailungo', true, 90);
insert into public.match_events (match_id, player_id, club_id, minute, type) values ('md26_m1', 'cailungo_29', 'cailungo', 50, 'yellow');
insert into public.matchday_status (matchday, status) values (26, 'frozen');
select id as m_dop from public.league_members where user_id = 'user_bea' limit 1 \gset
insert into public.rosters (league_id, member_id, player_id, price_paid)
  select league_id, id, 'cailungo_29', 6 from public.league_members where id = :'m_dop';
insert into public.lineups (league_id, member_id, matchday, lineup)
  select league_id, id, 26, '{"starters":["cailungo_29"],"bench":[],"captainId":"cailungo_29"}'::jsonb
    from public.league_members where id = :'m_dop'
on conflict (league_id, member_id, matchday) do update set lineup = excluded.lineup;
\i supabase/migrations/034-doppioni-dei-giocatori.sql
select pg_temp.esige('la presenza del doppione passa al giocatore del listone',
  exists (select 1 from public.match_appearances where match_id = 'md26_m1' and player_id = 'cailungo_1')
  and not exists (select 1 from public.match_appearances where player_id = 'cailungo_29'));
select pg_temp.esige('anche il cartellino', exists (select 1 from public.match_events where match_id = 'md26_m1' and player_id = 'cailungo_1'));
select pg_temp.esige('nella rosa il doppione diventa il giocatore vero',
  exists (select 1 from public.rosters where member_id = :'m_dop' and player_id = 'cailungo_1' and released_at is null)
  and not exists (select 1 from public.rosters where player_id = 'cailungo_29' and released_at is null));
select pg_temp.esige('e nella formazione, capitano compreso',
  (select lineup->>'captainId' from public.lineups where member_id = :'m_dop' and matchday = 26) = 'cailungo_1');
select pg_temp.esige('la giornata chiusa torna chiusa', exists (select 1 from public.matchday_status where matchday = 26 and status = 'frozen'));
\i supabase/migrations/034-doppioni-dei-giocatori.sql
select pg_temp.esige('rieseguita non cambia niente', (select count(*) from public.rosters where member_id = :'m_dop' and player_id = 'cailungo_1' and released_at is null) = 1);
delete from public.matchday_status where matchday = 26;
delete from public.match_events where match_id = 'md26_m1';
delete from public.match_appearances where match_id = 'md26_m1';
delete from public.lineups where matchday = 26;

-- 035: una giornata si chiude dal martedi' alle 20:00 (ora di San Marino)
reset role;
insert into public.matchday_locks (matchday, lock_at) values (28, '2026-10-09 21:15+02')
on conflict (matchday) do update set lock_at = excluded.lock_at;
select pg_temp.esige('lock venerdi'' sera: si chiude dal martedi'' dopo alle 20:00',
  public.chiusura_giornata(28) = '2026-10-13 20:00+02'::timestamptz);
update public.matchday_locks set lock_at = '2026-10-13 18:30+02' where matchday = 28;
select pg_temp.esige('063: turno infrasettimanale di martedi'' pomeriggio: giovedi'' alle 20:00',
  public.chiusura_giornata(28) = '2026-10-15 20:00+02'::timestamptz);
update public.matchday_locks set lock_at = '2026-10-13 20:45+02' where matchday = 28;
select pg_temp.esige('063: martedi'' sera tardi: giovedi'' alle 20:00, non il martedi'' dopo',
  public.chiusura_giornata(28) = '2026-10-15 20:00+02'::timestamptz);
update public.matchday_locks set lock_at = now() - interval '1 hour' where matchday = 28;
-- il martedi' fra le 20 e le 21 "un'ora fa" cade prima delle 20 e la chiusura
-- e' gia' passata: la prova falliva per l'ora in cui girava. Allora la
-- giornata parte adesso, e la chiusura e' il martedi' dopo.
update public.matchday_locks set lock_at = now() where matchday = 28 and public.chiusura_giornata(28) <= now();
insert into public.match_events (match_id, player_id, club_id, minute, type) values ('md28_m1', 'tale_10', 'tale', 30, 'goal');
delete from public.matchday_status where matchday = 28;
select pg_temp.entra('user_bea');
do $$ begin
  perform public.chiudi_giornata(28);
  raise exception 'FALLITA: chiusa prima del martedi''';
exception when others then
  if sqlerrm like 'FALLITA%' or sqlerrm not like '%si calcola da%' then raise; end if;
  raise notice 'ok  prima del martedi'' sera non si chiude (%)', sqlerrm;
end $$;
-- e nemmeno il Giudice dalla sua pagina, che scrive la tabella direttamente
update public.profiles set is_judge = true where id = 'user_cip';
select pg_temp.entra('user_cip');
set role authenticated;
do $$ begin
  insert into public.matchday_status (matchday, status) values (28, 'frozen');
  raise exception 'FALLITA: il Giudice ha chiuso prima del martedi''';
exception when others then
  if sqlerrm like 'FALLITA%' or sqlerrm not like '%si calcola da%' then raise; end if;
  raise notice 'ok  nemmeno il Giudice dalla sua pagina (%)', sqlerrm;
end $$;
reset role;
select pg_temp.entra('user_pub1');
select public.chiudi_giornata(28);
select pg_temp.esige('il proprietario, nei casi eccezionali, si''', exists (select 1 from public.matchday_status where matchday = 28 and status = 'frozen'));
reset role;
delete from public.matchday_status where matchday = 28;
delete from public.match_events where match_id = 'md28_m1';
delete from public.matchday_locks where matchday = 28;

-- 037: nella lega pubblica la formazione si consegna con la rosa completa
select id as m_pub1 from public.league_members where league_id = :'aperta' and user_id = 'user_pub1' \gset
select pg_temp.esige('la lega pubblica chiede la somma delle sue quote (qui 5)', public.rosa_richiesta(:'aperta') = 5);
select pg_temp.esige('senza quote sue se ne contano 25', public.rosa_richiesta(:'lega') = 25);
select pg_temp.entra('user_pub1');
set role authenticated;
do $$ begin
  insert into public.lineups (league_id, member_id, matchday, lineup)
  select l.id, m.id, 22, '{"formation":"4-4-2","starters":[],"bench":[]}'::jsonb
    from public.leagues l join public.league_members m on m.league_id = l.id
   where l.short_name = 'TOP' and m.user_id = 'user_pub1';
  raise exception 'FALLITA: con mezza rosa la formazione non doveva passare';
exception when others then
  if sqlerrm like 'FALLITA%' or sqlerrm not like '%rosa completa%' then raise; end if;
  raise notice 'ok  con mezza rosa la formazione non si consegna (%)', sqlerrm;
end $$;
reset role;
-- la finestra del negozio e' passata: entrato prima del lock della 21
update public.league_members set created_at = now() - interval '6 days' where id = :'m_pub1';
delete from public.matchday_locks where matchday < 21 and lock_at > now() - interval '6 days';
select pg_temp.entra('user_pub1');
set role authenticated;
select pg_temp.esige('il mercato della prima giornata e'' chiuso', not public.mercato_aperto(:'aperta'));
select public.compra_giocatore(:'aperta', 'prova_d2');
select pg_temp.esige('ma con la rosa a meta'' si compra ancora, per completarla',
  exists (select 1 from public.rosters where member_id = :'m_pub1' and player_id = 'prova_d2' and released_at is null));
-- 038: con la rosa a meta' si vende anche, per liberare crediti
select public.vendi_giocatore(:'aperta', 'prova_d2');
select pg_temp.esige('con la rosa a meta'' si vende anche a mercato chiuso (038)',
  not exists (select 1 from public.rosters where member_id = :'m_pub1' and player_id = 'prova_d2' and released_at is null));
select public.compra_giocatore(:'aperta', 'prova_d2');
-- RISERVA CREDITI: con 15 crediti, preso il portiere da 12 ne restano 3, e
-- per l'ultimo difensore (il meno caro costa 6) non basterebbero.
reset role;
update public.league_members set credits = 15 where id = :'m_pub1';
select pg_temp.entra('user_pub1');
set role authenticated;
do $$ begin
  perform public.compra_giocatore((select id from public.leagues where short_name = 'TOP'), 'prova_p2');
  raise exception 'FALLITA: la riserva crediti doveva fermarlo';
exception when others then
  if sqlerrm like 'FALLITA%' or sqlerrm not like 'Riserva crediti%' then raise; end if;
  raise notice 'ok  la riserva crediti ferma l''acquisto che lascerebbe bloccati (%)', sqlerrm;
end $$;
reset role;
-- con le quote della lega a 3 la rosa (p1, p3, d2) e' completa
update public.leagues set rules = coalesce(rules, '{}'::jsonb) || '{"roster":{"P":2,"D":1,"C":0,"A":0}}'::jsonb where id = :'aperta';
select pg_temp.entra('user_pub1');
set role authenticated;
do $$ begin
  insert into public.lineups (league_id, member_id, matchday, lineup)
  select l.id, m.id, 22, '{"formation":"4-4-2","starters":[],"bench":[]}'::jsonb
    from public.leagues l join public.league_members m on m.league_id = l.id
   where l.short_name = 'TOP' and m.user_id = 'user_pub1';
  raise exception 'FALLITA: doveva fermarla formazione_valida (11 titolari)';
exception when others then
  if sqlerrm like 'FALLITA%' or sqlerrm like '%rosa completa%' then raise; end if;
  raise notice 'ok  a rosa completa la regola lascia passare (%)', sqlerrm;
end $$;
do $$ begin
  perform public.compra_giocatore((select id from public.leagues where short_name = 'TOP'), 'prova_p4');
  raise exception 'FALLITA: a rosa completa e mercato chiuso non si doveva comprare';
exception when others then
  if sqlerrm like 'FALLITA%' or sqlerrm not like '%chiuso%' then raise; end if;
  raise notice 'ok  a rosa completa il mercato chiuso resta chiuso (%)', sqlerrm;
end $$;
reset role;

-- 039: il mercato di riparazione riapre tutto a tutti, per qualche giorno
insert into public.finestre_mercato (nome, inizio, fine) values ('Riparazione di prova', now() - interval '1 hour', now() + interval '1 day');
select pg_temp.entra('user_pub1');
set role authenticated;
select pg_temp.esige('con la finestra di riparazione il mercato e'' aperto anche a rosa completa', public.mercato_aperto(:'aperta'));
select public.vendi_giocatore(:'aperta', 'prova_d2');
select pg_temp.esige('e si vende', not exists (select 1 from public.rosters where member_id = :'m_pub1' and player_id = 'prova_d2' and released_at is null));
select public.compra_giocatore(:'aperta', 'prova_d3');
select pg_temp.esige('e si compra', exists (select 1 from public.rosters where member_id = :'m_pub1' and player_id = 'prova_d3' and released_at is null));
reset role;
-- 040: vendere un giocatore schierato toglie la formazione ancora da giocare
insert into public.matchday_locks (matchday, lock_at) values (29, now() + interval '3 days'), (30, now() - interval '1 day')
  on conflict (matchday) do update set lock_at = excluded.lock_at;
delete from public.lineups where member_id = :'m_pub1' and matchday in (29, 30);
insert into public.lineups (league_id, member_id, matchday, lineup) values
  (:'aperta', :'m_pub1', 29, '{"formation":"4-4-2","starters":["prova_d3"],"bench":[]}'),
  (:'aperta', :'m_pub1', 30, '{"formation":"4-4-2","starters":["prova_d3"],"bench":[]}');
select pg_temp.entra('user_pub1');
set role authenticated;
select (public.vendi_giocatore(:'aperta', 'prova_d3') ->> 'formazioni_tolte')::int as tolte \gset
reset role;
select pg_temp.esige('vendendo un giocatore schierato la formazione da giocare si toglie (040)',
  :tolte = 1 and not exists (select 1 from public.lineups where member_id = :'m_pub1' and matchday = 29));
select pg_temp.esige('ma quella di una giornata gia'' cominciata resta',
  exists (select 1 from public.lineups where member_id = :'m_pub1' and matchday = 30));
delete from public.lineups where member_id = :'m_pub1' and matchday in (29, 30);
delete from public.matchday_locks where matchday in (29, 30);
-- 050: nella lega pubblica la formazione consegnata vale per le giornate dopo
insert into public.matchday_locks (matchday, lock_at) values
  (26, now() - interval '2 days'), (27, now() + interval '1 day'), (28, now() + interval '2 days'),
  (29, now() + interval '3 days'), (30, now() - interval '1 day')
  on conflict (matchday) do update set lock_at = excluded.lock_at;
delete from public.lineups where member_id = :'m_pub1' and matchday >= 26;
select pg_temp.entra('user_pub1');
set role authenticated;
select public.compra_giocatore(:'aperta', 'prova_d3');
reset role;
insert into public.lineups (league_id, member_id, matchday, lineup) values
  (:'aperta', :'m_pub1', 26, '{"formation":"4-4-2","starters":["vecchia"],"bench":[]}'),
  (:'aperta', :'m_pub1', 27, '{"formation":"4-4-2","starters":["prova_d3"],"bench":[]}');
select pg_temp.esige('consegnata la 27, vale anche per la 28 e la 29 (050)',
  (select count(*) from public.lineups where member_id = :'m_pub1' and matchday in (28, 29)
      and lineup -> 'starters' = '["prova_d3"]') = 2);
select pg_temp.esige('ma non per una giornata gia'' chiusa',
  not exists (select 1 from public.lineups where member_id = :'m_pub1' and matchday = 30));
update public.lineups set lineup = '{"formation":"4-3-3","starters":["prova_d3"],"bench":[]}'
 where member_id = :'m_pub1' and matchday = 28;
select pg_temp.esige('cambiata la 28, cambia anche la 29',
  (select lineup ->> 'formation' from public.lineups where member_id = :'m_pub1' and matchday = 29) = '4-3-3');
select pg_temp.esige('e la 27 resta com''era',
  (select lineup ->> 'formation' from public.lineups where member_id = :'m_pub1' and matchday = 27) = '4-4-2');
select pg_temp.esige('e quella chiusa prima non si tocca',
  (select lineup -> 'starters' from public.lineups where member_id = :'m_pub1' and matchday = 26) = '["vecchia"]');
select pg_temp.entra('user_pub1');
set role authenticated;
select (public.vendi_giocatore(:'aperta', 'prova_d3') ->> 'formazioni_tolte')::int as tolte \gset
reset role;
select pg_temp.esige('vendendo un giocatore schierato vanno riconfermate tutte quelle da giocare (tolte ' || :tolte || ', restano ' || coalesce((select string_agg(matchday::text, ',') from public.lineups where member_id = :'m_pub1'), '-') || ')',
  :tolte = 3 and not exists (select 1 from public.lineups where member_id = :'m_pub1' and matchday in (27, 28, 29)));
select id as m_lega_bea from public.league_members where league_id = :'lega' and user_id = 'user_bea' \gset
delete from public.lineups where member_id = :'m_lega_bea' and matchday >= 26;
insert into public.lineups (league_id, member_id, matchday, lineup) values
  (:'lega', :'m_lega_bea', 27, '{"formation":"4-4-2","starters":[],"bench":[]}');
select pg_temp.esige('nella lega fra amici ogni giornata si consegna',
  not exists (select 1 from public.lineups where member_id = :'m_lega_bea' and matchday > 27));
delete from public.lineups where member_id in (:'m_pub1', :'m_lega_bea') and matchday >= 26;
delete from public.matchday_locks where matchday between 26 and 30;
-- user_pub1 qui e' il proprietario: la prova di chi non lo e' la fa user_bea
select pg_temp.entra('user_bea');
set role authenticated;
do $$ begin
  insert into public.finestre_mercato (nome, inizio, fine) values ('Furbo', now(), now() + interval '1 year');
  raise exception 'FALLITA: un giocatore qualunque non doveva poter aprire il mercato';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  il mercato di riparazione lo apre solo il proprietario (%)', sqlerrm;
end $$;
reset role;
delete from public.finestre_mercato;
select pg_temp.entra('user_pub1');
set role authenticated;
select pg_temp.esige('chiusa la finestra, il mercato torna chiuso', not public.mercato_aperto(:'aperta'));
reset role;

-- 041: chi chiede di non comparire, chi aderisce, nomi brevi
select set_config('request.jwt.claims', '', false);
set role anon;
insert into public.adesioni_giocatori (nome, squadra, scelta, contatto) values ('Mario Rossi', 'Folgore', 'escludimi', '@mario');
select pg_temp.esige('senza account si legge chi e'' escluso (041)', (select count(*) from public.giocatori_esclusi) >= 0);
do $$ begin
  perform 1 from public.adesioni_giocatori;
  raise exception 'FALLITA: senza account non si dovevano leggere le richieste degli altri';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  le richieste dei calciatori non le legge chi passa (%)', sqlerrm;
end $$;
do $$ begin
  insert into public.adesioni_giocatori (nome, scelta) values ('X', 'aderisco');
  raise exception 'FALLITA: un nome di una lettera doveva essere rifiutato';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  un modulo vuoto non passa (%)', sqlerrm;
end $$;
do $$ begin
  insert into public.giocatori_esclusi (player_id) values ('prova_d3');
  raise exception 'FALLITA: senza account non si doveva escludere nessuno';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  escludere un giocatore non lo fa chi passa (%)', sqlerrm;
end $$;
reset role;
select pg_temp.entra('user_bea');
set role authenticated;
do $$ begin
  insert into public.giocatori_esclusi (player_id) values ('prova_d3');
  raise exception 'FALLITA: un giocatore qualunque non doveva poter escludere';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  escludere lo fa solo chi amministra (%)', sqlerrm;
end $$;
select pg_temp.esige('e le richieste un giocatore qualunque non le vede', (select count(*) from public.adesioni_giocatori) = 0);
reset role;
select pg_temp.entra('user_pub1');
set role authenticated;
insert into public.giocatori_esclusi (player_id, nota) values ('prova_d3', 'ha scritto il 15/10');
select pg_temp.esige('chi amministra esclude', exists (select 1 from public.giocatori_esclusi where player_id = 'prova_d3'));
select pg_temp.esige('e legge le richieste', exists (select 1 from public.adesioni_giocatori where nome = 'Mario Rossi'));
update public.adesioni_giocatori set letta = true where nome = 'Mario Rossi';
select pg_temp.esige('e le segna come fatte', (select letta from public.adesioni_giocatori where nome = 'Mario Rossi'));
delete from public.giocatori_esclusi where player_id = 'prova_d3';
reset role;
select pg_temp.esige('l''interruttore dei nomi brevi c''e'' ed e'' spento', not (select acceso from public.app_interruttori where chiave = 'nomi_brevi'));

-- 042: le squalifiche le scrive il Giudice (o chi amministra), le legge chiunque
select pg_temp.entra('user_bea');
set role authenticated;
do $$ begin
  insert into public.squalifiche (player_id, matchday) values ('prova_d1', 6);
  raise exception 'FALLITA: un giocatore qualunque non doveva poter squalificare';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  squalificare lo fa solo il Giudice (%)', sqlerrm;
end $$;
reset role;
select pg_temp.entra('user_pub1');
set role authenticated;
insert into public.squalifiche (player_id, matchday, nota) values ('prova_d1', 6, 'somma di ammonizioni');
reset role;
select set_config('request.jwt.claims', '', false);
set role anon;
select pg_temp.esige('la squalifica la vede anche chi non ha un account (042)', exists (select 1 from public.squalifiche where player_id = 'prova_d1' and matchday = 6));
reset role;
delete from public.squalifiche;

-- 043: Piscitella in vendita due volte (17/10). Uno ha solo il doppione, un
-- altro li ha tutti e due: il primo si ritrova quello vero, il secondo
-- riprende i crediti del doppione.
reset role;
delete from public.matchday_status where matchday = 26;
insert into public.match_appearances (match_id, player_id, club_id, started, minutes_played)
  values ('md26_m1', 'virtus_25', 'virtus', true, 90);
insert into public.match_events (match_id, player_id, club_id, minute, type) values ('md26_m1', 'virtus_25', 'virtus', 29, 'goal');
insert into public.matchday_status (matchday, status) values (26, 'frozen');
-- nella lega pubblica: ognuno ha i suoi, lo stesso giocatore sta in piu' rose
select id as m_solo from public.league_members where league_id = :'lp' and user_id = 'user_pub1' \gset
select id as m_tutti, credits as crediti_prima from public.league_members where league_id = :'lp' and user_id = 'user_pub2' \gset
delete from public.rosters where player_id in ('virtus_14', 'virtus_25');
insert into public.rosters (league_id, member_id, player_id, price_paid)
  select league_id, id, 'virtus_25', 6 from public.league_members where id in (:'m_solo', :'m_tutti');
insert into public.rosters (league_id, member_id, player_id, price_paid)
  select league_id, id, 'virtus_14', 23 from public.league_members where id = :'m_tutti';
insert into public.lineups (league_id, member_id, matchday, lineup)
  select league_id, id, 26, '{"starters":["virtus_25"],"bench":[],"captainId":"virtus_25"}'::jsonb
    from public.league_members where id = :'m_solo'
on conflict (league_id, member_id, matchday) do update set lineup = excluded.lineup;
\i supabase/migrations/043-doppioni-piscitella.sql
select pg_temp.esige('presenza e gol del doppione passano a Piscitella del listone',
  exists (select 1 from public.match_appearances where match_id = 'md26_m1' and player_id = 'virtus_14')
  and exists (select 1 from public.match_events where match_id = 'md26_m1' and player_id = 'virtus_14' and type = 'goal')
  and not exists (select 1 from public.match_appearances where player_id = 'virtus_25'));
select pg_temp.esige('chi aveva solo il doppione si ritrova quello vero, anche in formazione',
  exists (select 1 from public.rosters where member_id = :'m_solo' and player_id = 'virtus_14' and released_at is null)
  and (select lineup->>'captainId' from public.lineups where member_id = :'m_solo' and matchday = 26) = 'virtus_14');
select pg_temp.esige('chi li aveva tutti e due tiene quello vero e riprende i 6 crediti',
  (select count(*) from public.rosters where member_id = :'m_tutti' and player_id = 'virtus_14' and released_at is null) = 1
  and (select credits from public.league_members where id = :'m_tutti') = :crediti_prima + 6);
select pg_temp.esige('nel listino Piscitella e'' attaccante e il doppione non c''e'' piu''',
  (select ruolo from public.quotazioni where player_id = 'virtus_14') = 'A'
  and not exists (select 1 from public.quotazioni where player_id = 'virtus_25'));
select pg_temp.esige('i giocatori dei tabellini che mancavano ora si possono comprare',
  exists (select 1 from public.quotazioni where player_id = 'folgore_27'));
select pg_temp.esige('la giornata chiusa torna chiusa (043)', exists (select 1 from public.matchday_status where matchday = 26 and status = 'frozen'));
\i supabase/migrations/043-doppioni-piscitella.sql
select pg_temp.esige('rieseguita non rimborsa due volte', (select credits from public.league_members where id = :'m_tutti') = :crediti_prima + 6);
delete from public.matchday_status where matchday = 26;
delete from public.match_events where match_id = 'md26_m1';
delete from public.match_appearances where match_id = 'md26_m1';
delete from public.lineups where matchday = 26;
delete from public.rosters where player_id in ('virtus_14', 'virtus_25');

-- 044: il consenso dei calciatori, con le prove. Chi passa scrive solo
-- richieste in attesa; data, IP e dispositivo li mette il database; la
-- verifica vuole la prova; niente si ritocca; il registro e' una catena.
select set_config('request.jwt.claims', '', false);
select set_config('request.headers', '{"x-forwarded-for":"203.0.113.7, 10.0.0.1","user-agent":"Prova/1.0"}', false);
set role anon;
insert into public.adesioni_giocatori (nome, squadra, scelta, sponsor, maggiorenne, instagram, codice, versione, created_at, ip)
  values ('Mario Rossi', 'Virtus', 'aderisco', true, true, '@mariorossi', 'FT-AB12', 'v1 · 17/10/2026', '2020-01-01', '1.1.1.1');
insert into public.adesioni_giocatori (nome, scelta, stato, player_id, codice) values ('Furbo', 'aderisco', 'verificato', 'virtus_14', 'FT-FU80');
do $$ begin
  insert into public.adesioni_giocatori (nome, scelta, maggiorenne) values ('Ragazzo Senza', 'aderisco', false);
  raise exception 'FALLITA: un minorenne che aderisce senza genitore doveva essere rifiutato';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  sotto i 18 anni serve il genitore (%)', sqlerrm;
end $$;
do $$ begin
  insert into public.adesioni_giocatori (nome, scelta, sponsor) values ('No Sponsor', 'escludimi', true);
  raise exception 'FALLITA: gli sponsor senza il si'' al gioco dovevano essere rifiutati';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  gli sponsor solo per chi dice si'' (%)', sqlerrm;
end $$;
do $$ begin
  insert into public.adesioni_giocatori (nome, scelta, versione) values ('Testo Finto', 'aderisco', 'v9');
  raise exception 'FALLITA: una versione del testo che non esiste doveva essere rifiutata';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  si aderisce solo a un testo che esiste (%)', sqlerrm;
end $$;
select pg_temp.esige('nessun bollino prima della verifica', not exists (select 1 from public.giocatori_aderenti()));
reset role;
select pg_temp.esige('chi passa non si verifica da solo: la richiesta resta in attesa, senza giocatore',
  (select stato = 'attesa' and player_id is null from public.adesioni_giocatori where codice = 'FT-FU80'));
select pg_temp.esige('data, IP e dispositivo li scrive il database, non il telefono',
  (select ip = '203.0.113.7' and dispositivo = 'Prova/1.0' and created_at > now() - interval '1 hour'
     from public.adesioni_giocatori where codice = 'FT-AB12'));
select pg_temp.esige('il testo v1 e'' conservato con la sua impronta',
  (select impronta = encode(sha256(convert_to(testo, 'UTF8')), 'hex') and testo like '%Ci sto.%' and testo like '%@fantatitano%'
          and position(E'\r' in testo) = 0
     from public.consensi_testi where versione = 'v1 · 17/10/2026'));
select pg_temp.entra('user_pub1');
set role authenticated;
do $$ begin
  update public.adesioni_giocatori set stato = 'verificato', verificato_come = 'instagram', player_id = 'virtus_14' where codice = 'FT-AB12';
  raise exception 'FALLITA: una verifica senza prova doveva essere rifiutata';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  senza lo screenshot non si verifica (%)', sqlerrm;
end $$;
do $$ begin
  update public.adesioni_giocatori set scelta = 'escludimi' where codice = 'FT-AB12';
  raise exception 'FALLITA: la scelta del calciatore non doveva potersi cambiare';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  quello che ha scelto il calciatore non si ritocca (%)', sqlerrm;
end $$;
do $$ begin
  delete from public.adesioni_giocatori where codice = 'FT-AB12';
  if found then raise exception 'FALLITA: una richiesta non doveva potersi cancellare'; end if;
  raise notice 'ok  una richiesta non si cancella (nessuna riga toccata)';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  una richiesta non si cancella (%)', sqlerrm;
end $$;
do $$ begin
  update public.adesioni_giocatori set stato = 'verificato', verificato_come = 'instagram', player_id = 'virtus_14',
    prova = '999999', verificato_at = now() where codice = 'FT-AB12';
  raise exception 'FALLITA: una prova che non esiste doveva essere rifiutata';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  la prova deve essere uno screenshot caricato per questa richiesta (%)', sqlerrm;
end $$;
insert into public.prove_consenso (adesione_id, tipo, dati)
  select id, 'image/png', 'data:image/png;base64,iVBORw0KGgo=' from public.adesioni_giocatori where codice = 'FT-AB12'
  returning id as prova_id \gset
update public.adesioni_giocatori set stato = 'verificato', verificato_come = 'instagram', player_id = 'virtus_14',
  prova = :'prova_id', verificato_at = now() where codice = 'FT-AB12';
do $$ begin
  update public.prove_consenso set dati = 'data:image/png;base64,ALTRO';
  raise exception 'FALLITA: uno screenshot caricato non doveva potersi sostituire';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  uno screenshot caricato non si sostituisce (%)', sqlerrm;
end $$;
insert into public.adesioni_giocatori (nome, scelta, stato, player_id, codice) values ('Inventato', 'aderisco', 'verificato', 'virtus_14', 'FT-ZZ99');
reset role;
select pg_temp.esige('una richiesta scritta da chi amministra nasce comunque in attesa',
  (select stato = 'attesa' and player_id is null from public.adesioni_giocatori where codice = 'FT-ZZ99'));
select pg_temp.esige('lo screenshot ha la sua impronta, e finisce nel registro della verifica',
  (select r.dati ->> 'impronta_prova' = pc.impronta and length(pc.impronta) = 64
     from public.consensi_registro r join public.prove_consenso pc on pc.id::text = r.dati ->> 'prova'
    where r.evento = 'verificata'));
select pg_temp.esige('chi ha verificato lo scrive il database',
  (select verificato_da = 'user_pub1' from public.adesioni_giocatori where codice = 'FT-AB12'));
select set_config('request.jwt.claims', '', false);
set role anon;
select pg_temp.esige('verificata: il bollino lo vede anche chi non ha un account',
  exists (select 1 from public.giocatori_aderenti() g where g = 'virtus_14'));
reset role;
select pg_temp.entra('user_pub1');
set role authenticated;
do $$ begin
  update public.adesioni_giocatori set player_id = 'virtus_15' where codice = 'FT-AB12';
  raise exception 'FALLITA: una verifica fatta non doveva potersi cambiare';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  una verifica fatta non si cambia (%)', sqlerrm;
end $$;
update public.adesioni_giocatori set ritirato_at = now() where codice = 'FT-AB12';
reset role;
select set_config('request.jwt.claims', '', false);
select pg_temp.esige('ritirato: il bollino sparisce', not exists (select 1 from public.giocatori_aderenti() g where g = 'virtus_14'));
select pg_temp.esige('il registro ha tutti i passaggi, in ordine',
  (select string_agg(r.evento, ',' order by r.id) from public.consensi_registro r
     join public.adesioni_giocatori a on a.id = r.adesione_id where a.codice = 'FT-AB12') = 'inviata,verificata,ritirata');
do $$ begin
  update public.consensi_registro set evento = 'falso';
  raise exception 'FALLITA: il registro non doveva potersi modificare';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  il registro non si modifica, nemmeno da proprietario del database (%)', sqlerrm;
end $$;
select pg_temp.entra('user_pub1');
set role authenticated;
select pg_temp.esige('la catena delle impronte e'' integra', (select integro from public.verifica_registro()));
reset role;
-- e se qualcuno la manomette togliendo la regola, la catena se ne accorge
alter table public.consensi_registro disable trigger registro_intoccabile;
update public.consensi_registro set dati = dati || '{"scelta":"escludimi"}' where evento = 'inviata'
  and adesione_id = (select id from public.adesioni_giocatori where codice = 'FT-AB12');
alter table public.consensi_registro enable trigger registro_intoccabile;
select pg_temp.entra('user_pub1');
set role authenticated;
select pg_temp.esige('una riga ritoccata rompe la catena e si sa quale',
  (select not integro and prima_rotta is not null from public.verifica_registro()));
reset role;
select set_config('request.jwt.claims', '', false);
-- 084: il personaggio nel profilo. Chi manda il modulo con l'accesso e'
-- collegato da solo; chi l'ha mandato senza lo collega col codice; solo il
-- proprio account lo ritira, e il registro sa chi.
set role anon;
insert into public.adesioni_giocatori (nome, squadra, scelta, nota, maggiorenne, codice, versione)
  values ('Senza Accesso', 'Virtus', 'aderisco', 'Personaggio · maglia 9', true, 'FT-PG01', 'p1 · 01/12/2026');
reset role;
select pg_temp.entra('user_pub2');
set role authenticated;
insert into public.adesioni_giocatori (nome, squadra, scelta, nota, maggiorenne, codice, versione)
  values ('Con Accesso', 'Virtus', 'aderisco', 'Personaggio · maglia 10', true, 'FT-PG02', 'p1 · 01/12/2026');
insert into public.adesioni_giocatori (nome, squadra, scelta, nota, maggiorenne, codice, versione, utente)
  values ('Si Intesta', 'Virtus', 'aderisco', 'Personaggio · maglia 11', true, 'FT-PG03', 'p1 · 01/12/2026', 'user_pub3');
select pg_temp.esige('chi manda il modulo con l''accesso e'' collegato da solo, e l''account lo scrive il database',
  (select string_agg(codice, ',' order by codice) from public.miei_personaggi()) = 'FT-PG02,FT-PG03');
reset role;
select pg_temp.esige('senza accesso la richiesta non e'' di nessuno',
  (select utente is null from public.adesioni_giocatori where codice = 'FT-PG01'));
select pg_temp.entra('user_pub3');
set role authenticated;
select pg_temp.esige('la richiesta di un altro account non si prende col codice',
  (select not (r ->> 'ok')::boolean and r ->> 'motivo' like '%altro account%' from public.collega_personaggio('FT-PG02') r));
select pg_temp.esige('col codice (anche scritto senza FT- e minuscolo) la richiesta diventa mia',
  (select (r ->> 'ok')::boolean from public.collega_personaggio(' pg01 ') r));
select pg_temp.esige('e il profilo la vede', (select string_agg(codice, ',') from public.miei_personaggi()) = 'FT-PG01');
select pg_temp.esige('ricollegarla e'' innocuo', (select (r ->> 'ok')::boolean from public.collega_personaggio('FT-PG01') r));
reset role;
select id as pg01 from public.adesioni_giocatori where codice = 'FT-PG01' \gset
select pg_temp.entra('user_pub2');
set role authenticated;
do $$ begin
  perform public.ritira_personaggio((select id from public.adesioni_giocatori where false) );
  raise exception 'FALLITA: senza una richiesta non si ritira niente';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  senza una richiesta non si ritira niente (%)', sqlerrm;
end $$;
select set_config('prova.pg01', :'pg01', false);
do $$ begin
  perform public.ritira_personaggio(current_setting('prova.pg01')::bigint);
  raise exception 'FALLITA: il personaggio di un altro non doveva potersi ritirare';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  il personaggio di un altro non si ritira (%)', sqlerrm;
end $$;
select pg_temp.entra('user_pub3');
select pg_temp.esige('il mio lo ritiro dal profilo', public.ritira_personaggio(:pg01) is not null);
select pg_temp.esige('e il profilo lo vede ritirato', (select ritirato_at is not null from public.miei_personaggi() where id = :pg01));
do $$ begin
  perform public.ritira_personaggio(current_setting('prova.pg01')::bigint);
  raise exception 'FALLITA: un ritiro non doveva potersi rifare';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  il ritiro ha una data sola (%)', sqlerrm;
end $$;
-- chi prova a indovinare i codici si ferma a dieci
select public.collega_personaggio('FT-ZZ0' || n) from generate_series(0, 8) n;
do $$ begin
  perform public.collega_personaggio('FT-ZZZZ');
  raise exception 'FALLITA: dopo dieci codici sbagliati doveva fermarsi';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  dieci codici sbagliati al giorno e basta (%)', sqlerrm;
end $$;
reset role;
select pg_temp.esige('il registro sa che l''ha ritirato quell''account',
  (select string_agg(r.evento || ':' || coalesce(r.chi, '-'), ',' order by r.id) from public.consensi_registro r
     where r.adesione_id = :pg01) = 'inviata:-,ritirata:user_pub3');
select pg_temp.entra('user_pub1');
set role authenticated;
do $$ begin
  update public.adesioni_giocatori set utente = 'user_pub1' where codice = 'FT-PG02';
  raise exception 'FALLITA: una richiesta collegata non doveva cambiare account';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  una richiesta collegata non cambia account, nemmeno da chi amministra (%)', sqlerrm;
end $$;
reset role;
select set_config('request.jwt.claims', '', false);
set role anon;
do $$ begin
  perform public.miei_personaggi();
  raise exception 'FALLITA: senza account non si leggono richieste';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  senza account niente richieste (%)', sqlerrm;
end $$;
reset role;
delete from public.personaggio_tentativi;
select set_config('request.headers', '', false);
alter table public.consensi_registro disable trigger registro_intoccabile;
delete from public.consensi_registro;
alter table public.consensi_registro enable trigger registro_intoccabile;
alter table public.prove_consenso disable trigger prove_sigillo;
delete from public.prove_consenso;
alter table public.prove_consenso enable trigger prove_sigillo;
alter table public.adesioni_giocatori disable trigger adesioni_sigillo;
delete from public.adesioni_giocatori;
alter table public.adesioni_giocatori enable trigger adesioni_sigillo;

-- 045: i conteggi del banner dei calciatori, anonimi
select set_config('request.jwt.claims', '', false);
set role anon;
select public.conta_banner('visto'); select public.conta_banner('visto'); select public.conta_banner('ci_gioco');
select public.conta_banner('chissacosa');
reset role;
select pg_temp.esige('il banner si conta anche senza account, un giorno per riga',
  (select n from public.banner_conteggi where evento = 'visto' and giorno = (now() at time zone 'Europe/Rome')::date) = 2
  and (select n from public.banner_conteggi where evento = 'ci_gioco') = 1);
select pg_temp.esige('un tipo sconosciuto non si conta e non fa errore', (select count(*) from public.banner_conteggi) = 2);
set role anon;
do $$ begin
  perform * from public.banner_conteggi;
  raise exception 'FALLITA: i conteggi non dovevano leggersi senza account';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  i conteggi li legge solo chi amministra (%)', sqlerrm;
end $$;
reset role;
delete from public.banner_conteggi;

-- 046: formazioni preparate e conferma da amministratore
reset role;
select set_config('request.jwt.claims', '', false);
insert into public.profiles (id, display_name) values ('user_boz', 'Bozzo'), ('user_boz2', 'Altro') on conflict (id) do nothing;
select pg_temp.entra('user_boz');
select public.create_league('Lega Bozze', 'LBZ', 'Bozze FC', '#123456', 'BF') as lega_boz \gset
reset role;
select id as m_boz from public.league_members where league_id = :'lega_boz' and user_id = 'user_boz' \gset
insert into public.matchday_locks (matchday, lock_at) values (27, now() + interval '3 days')
  on conflict (matchday) do update set lock_at = excluded.lock_at;
insert into public.matchday_locks (matchday, lock_at) values (26, now() - interval '3 days')
  on conflict (matchday) do update set lock_at = excluded.lock_at;
select pg_temp.formazione(:'m_boz', '4-4-2')::text as f_boz \gset
select set_config('prova.lega_boz', :'lega_boz', false), set_config('prova.m_boz', :'m_boz', false);
select pg_temp.entra('user_boz');
set role authenticated;
insert into public.formazioni_bozze (league_id, member_id, matchday, lineup) values (:'lega_boz', :'m_boz', 27, :'f_boz'::jsonb);
reset role;
select pg_temp.esige('la bozza la salva chi prepara la formazione',
  exists (select 1 from public.formazioni_bozze where member_id = :'m_boz' and matchday = 27));
select pg_temp.entra('user_boz2');
set role authenticated;
select pg_temp.esige('le bozze degli altri non si vedono',
  not exists (select 1 from public.formazioni_bozze where member_id = :'m_boz'));
do $$ begin
  perform public.admin_formazioni(27);
  raise exception 'FALLITA: l''elenco doveva essere chiuso a chi non amministra';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  l''elenco delle formazioni e'' solo per chi amministra (%)', sqlerrm;
end $$;
reset role;
update public.profiles set is_admin = true where id = 'user_pub1';
select pg_temp.entra('user_pub1');
set role authenticated;
select pg_temp.esige('l''amministratore vede la squadra con la bozza e senza consegna',
  exists (select 1 from jsonb_array_elements(public.admin_formazioni(27) -> 'squadre') s
           where s ->> 'squadra_id' = :'m_boz' and s ->> 'bozza_at' is not null and s ->> 'consegnata_at' is null));
select public.admin_conferma_formazione(:'lega_boz', :'m_boz', 27, 'bozza');
reset role;
select pg_temp.esige('confermata dall''amministratore: ora e'' consegnata, uguale alla bozza',
  (select lineup -> 'starters' = (:'f_boz'::jsonb -> 'starters') from public.lineups where member_id = :'m_boz' and matchday = 27));
select pg_temp.esige('e resta nel registro degli amministratori',
  exists (select 1 from public.registro_admin where azione = 'conferma_formazione' and bersaglio = :'m_boz'));
-- una bozza sbagliata non passa: gli stessi controlli di una consegna normale
update public.formazioni_bozze set lineup = jsonb_set(lineup, '{starters}', (lineup -> 'starters') - 10) where member_id = :'m_boz';
select pg_temp.entra('user_pub1');
set role authenticated;
do $$ begin
  perform public.admin_conferma_formazione(current_setting('prova.lega_boz')::uuid, current_setting('prova.m_boz')::uuid, 27, 'bozza');
  raise exception 'FALLITA: una bozza con 10 titolari non doveva passare';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  la conferma passa dagli stessi controlli della consegna (%)', sqlerrm;
end $$;
reset role;
select pg_temp.esige('e la formazione buona resta', (select jsonb_array_length(lineup -> 'starters') = 11 from public.lineups where member_id = :'m_boz' and matchday = 27));
-- a giornata chiusa non si consegna per conto di nessuno
select pg_temp.entra('user_pub1');
set role authenticated;
do $$ begin
  perform public.admin_conferma_formazione(current_setting('prova.lega_boz')::uuid, current_setting('prova.m_boz')::uuid, 26, 'ultima');
  raise exception 'FALLITA: a giornata chiusa la conferma doveva essere rifiutata';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  a giornata chiusa non si conferma (%)', sqlerrm;
end $$;
-- «come l'ultima»: la 27 consegnata si ripete alla 28
reset role;
insert into public.matchday_locks (matchday, lock_at) values (28, now() + interval '10 days')
  on conflict (matchday) do update set lock_at = excluded.lock_at;
select pg_temp.entra('user_pub1');
set role authenticated;
select pg_temp.esige('«come l''ultima» ripete la formazione della 27',
  (public.admin_conferma_formazione(:'lega_boz', :'m_boz', 28, 'ultima') ->> 'dalla_giornata') = '27');
reset role;
select pg_temp.esige('e la 28 risulta consegnata', exists (select 1 from public.lineups where member_id = :'m_boz' and matchday = 28));
select set_config('request.jwt.claims', '', false);

-- «Chi è?» (048, 049): si salva solo com'e' andata, i tentativi solo in su,
-- l'admin conta, la classifica e la serie si calcolano dal database.
reset role;
delete from public.gioco_partite where user_id in ('user_bea', 'user_cip');
-- la storia di Bea: indovinato anche l'altro ieri (oltre ieri non si scrive
-- dal telefono, quindi la si mette a mano)
insert into public.gioco_partite (user_id, giorno, tentativi, vinto)
  values ('user_bea', (now() at time zone 'Europe/Rome')::date - 2, 1, true);
select pg_temp.entra('user_bea');
set role authenticated;
select public.salva_partita_gioco((now() at time zone 'Europe/Rome')::date - 1, 2, true);
select public.salva_partita_gioco((now() at time zone 'Europe/Rome')::date, 3, true);
select public.salva_partita_gioco((now() at time zone 'Europe/Rome')::date, 2, false);   -- indietro no
select public.salva_partita_gioco((now() at time zone 'Europe/Rome')::date - 5, 1, true); -- troppo vecchio
select pg_temp.entra('user_cip');
select public.salva_partita_gioco((now() at time zone 'Europe/Rome')::date, 0, true);     -- 062: vinto in 0 tentativi è impossibile
reset role;
select pg_temp.esige('una vittoria con 0 tentativi non si salva (varrebbe 7 punti)',
  not exists (select 1 from public.gioco_partite where user_id = 'user_cip' and vinto));
select pg_temp.entra('user_bea');
set role authenticated;
do $$ begin
  perform * from public.gioco_partite;
  raise exception 'FALLITA: gioco_partite non doveva leggersi';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  gioco_partite non si legge da fuori (%)', sqlerrm;
end $$;
do $$ begin
  perform * from public.admin_gioco_conteggi(14);
  raise exception 'FALLITA: i conteggi sono solo per l''admin';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  i conteggi del gioco sono solo per l''admin (%)', sqlerrm;
end $$;
select pg_temp.esige('la serie di Bea e'' 3, la piu'' lunga 3',
  (select serie = 3 and serie_max = 3 and vinte = 3 and giocate = 3 from public.mio_gioco()));
reset role;
select pg_temp.esige('oggi resta a 3 tentativi, indovinato',
  (select tentativi = 3 and vinto from public.gioco_partite where user_id = 'user_bea' and giorno = (now() at time zone 'Europe/Rome')::date));
select pg_temp.esige('cinque giorni fa non si e'' scritto',
  not exists (select 1 from public.gioco_partite where user_id = 'user_bea' and giorno = (now() at time zone 'Europe/Rome')::date - 5));
-- Cip oggi non indovina: serie a zero, in classifica dopo Bea
select pg_temp.entra('user_cip');
set role authenticated;
select public.salva_partita_gioco((now() at time zone 'Europe/Rome')::date, 6, false);
select pg_temp.esige('Cip ha perso oggi: serie 0', (select serie = 0 from public.mio_gioco()));
select pg_temp.esige('in classifica Bea e'' prima e Cip vede la sua riga',
  (select string_agg(nome || ':' || punti || ':' || posizione || ':' || io, ',' order by posizione) from public.classifica_gioco())
  like 'Bea:%:1:false%Cip:0:2:true%');
select pg_temp.esige('i punti del mese di Bea: (7-1) + (7-2) + (7-3), se tutti nel mese',
  (select punti between 4 and 15 from public.classifica_gioco() where nome = 'Bea'));
reset role;
update public.profiles set is_admin = true where id = 'user_alex';
select pg_temp.entra('user_alex');
set role authenticated;
select pg_temp.esige('l''admin conta due giocatori oggi',
  (select giocatori = 2 and vinti = 1 from public.admin_gioco_conteggi(14) where giorno = (now() at time zone 'Europe/Rome')::date));
reset role;
update public.profiles set is_admin = false where id = 'user_alex';
select set_config('request.jwt.claims', '', false);

-- Chi apre l'app (051): un giorno per persona, solo per se', l'admin conta,
-- e il profilo cancellato si porta via i suoi giorni.
reset role;
delete from public.accessi where user_id in ('user_bea', 'user_cip', 'user_via');
-- Bea c'era anche la settimana scorsa: e' una che torna
insert into public.accessi (user_id, giorno)
  values ('user_bea', (now() at time zone 'Europe/Rome')::date - 9),
         ('user_bea', (now() at time zone 'Europe/Rome')::date - 500);
select pg_temp.entra('user_bea');
set role authenticated;
select public.segna_accesso();
select public.segna_accesso();   -- due aperture lo stesso giorno: una riga
do $$ begin
  perform * from public.accessi;
  raise exception 'FALLITA: accessi non doveva leggersi';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  accessi non si legge da fuori (%)', sqlerrm;
end $$;
do $$ begin
  perform public.admin_accessi(14);
  raise exception 'FALLITA: i conteggi degli accessi sono solo per l''admin';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  i conteggi degli accessi sono solo per l''admin (%)', sqlerrm;
end $$;
select pg_temp.entra('user_cip');
set role authenticated;
select public.segna_accesso();
reset role;
select pg_temp.esige('Bea oggi conta una volta sola',
  (select count(*) = 1 from public.accessi where user_id = 'user_bea' and giorno = (now() at time zone 'Europe/Rome')::date));
select pg_temp.esige('il giorno di 500 giorni fa se n''e'' andato da solo',
  not exists (select 1 from public.accessi where user_id = 'user_bea' and giorno < (now() at time zone 'Europe/Rome')::date - 400));
select set_config('request.jwt.claims', '', false);
set role anon;
do $$ begin
  perform public.segna_accesso();
  raise exception 'FALLITA: senza account non si segna niente';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  senza account segna_accesso non si chiama (%)', sqlerrm;
end $$;
reset role;
update public.profiles set is_admin = true where id = 'user_alex';
select pg_temp.entra('user_alex');
set role authenticated;
select pg_temp.esige('l''admin vede 2 persone oggi, 2 in 7 giorni, 1 della settimana prima tornata',
  (select (r ->> 'oggi')::int = 2 and (r ->> 'sette')::int = 2 and (r ->> 'prima')::int = 1 and (r ->> 'tornati')::int = 1
            and jsonb_array_length(r -> 'giorni') = 14 and (r -> 'giorni' -> 0 ->> 'persone')::int = 2
     from public.admin_accessi(14) r));
reset role;
update public.profiles set is_admin = false where id = 'user_alex';
-- il profilo cancellato si porta via i suoi giorni
insert into public.profiles (id, display_name) values ('user_via', 'Via') on conflict (id) do nothing;
insert into public.accessi (user_id, giorno) values ('user_via', (now() at time zone 'Europe/Rome')::date);
delete from public.profiles where id = 'user_via';
select pg_temp.esige('cancellato il profilo, i suoi giorni non ci sono piu''',
  not exists (select 1 from public.accessi where user_id = 'user_via'));
select set_config('request.jwt.claims', '', false);

-- Cosa fanno le persone (076): le sezioni si contano in totale, senza chi;
-- i numeri li legge solo il proprietario, non gli altri admin.
reset role;
delete from public.uso_sezioni;
select pg_temp.entra('user_bea');
set role authenticated;
select public.segna_sezioni(array['home', 'classifica', 'classifica', 'futsal/formazione', 'NON VA BENE', '../x']);
select pg_temp.entra('user_cip');
select public.segna_sezioni(array['home']);
do $$ begin
  perform * from public.uso_sezioni;
  raise exception 'FALLITA: uso_sezioni non doveva leggersi';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  uso_sezioni non si legge da fuori (%)', sqlerrm;
end $$;
reset role;
select pg_temp.esige('home 2, classifica 1 (doppione nella stessa chiamata), futsal 1, nomi storti fuori',
  (select string_agg(sezione || '=' || volte, ',' order by sezione) from public.uso_sezioni)
    = 'classifica=1,futsal/formazione=1,home=2');
select pg_temp.esige('nella tabella delle sezioni non c''e'' nessuna colonna con la persona',
  not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'uso_sezioni' and column_name like '%user%'));
update public.profiles set is_admin = true where id = 'user_alex';
select pg_temp.entra('user_alex');
set role authenticated;
do $$ begin
  perform public.admin_attivita(14);
  raise exception 'FALLITA: un admin che non e'' il proprietario legge le attivita''';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  le attivita'' le legge solo il proprietario (%)', sqlerrm;
end $$;
select pg_temp.entra('user_pub1');
select pg_temp.esige('il proprietario vede 14 giorni, le sezioni in ordine e 24 ore',
  (select jsonb_array_length(r -> 'giorni') = 14 and r -> 'sezioni' -> 0 ->> 'sezione' = 'home'
            and (r -> 'sezioni' -> 0 ->> 'sette')::int = 2 and jsonb_array_length(r -> 'ore') = 24
            and (r -> 'percorso' ->> 'iscritti')::int > 0 and r -> 'futsal' ? 'giornate'
     from public.admin_attivita(14) r));
reset role;
update public.profiles set is_admin = false where id = 'user_alex';
select set_config('request.jwt.claims', '', false);
set role anon;
do $$ begin
  perform public.segna_sezioni(array['home']);
  raise exception 'FALLITA: senza account non si segna nessuna sezione';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  senza account segna_sezioni non si chiama (%)', sqlerrm;
end $$;
reset role;

-- Da dove arrivano (077): app dell'App Store, app Android o sito. Ogni posto
-- si segna la prima volta; parole storte fuori; i totali solo al proprietario.
reset role;
delete from public.provenienza;
insert into public.profiles (id, display_name) values ('user_prov', 'Prov') on conflict (id) do nothing;
select pg_temp.entra('user_prov');
set role authenticated;
select public.segna_provenienza('sito');
select public.segna_provenienza('app-ios');
select public.segna_provenienza('app-ios');
select public.segna_provenienza('NON VA');
do $$ begin
  perform * from public.provenienza;
  raise exception 'FALLITA: provenienza non doveva leggersi';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  provenienza non si legge da fuori (%)', sqlerrm;
end $$;
reset role;
select pg_temp.esige('la prima volta dal sito, poi anche dall''app iPhone; niente Android',
  (select prima = 'sito' and sito_at is not null and app_ios_at is not null and app_android_at is null and sito_home_at is null
     from public.provenienza where user_id = 'user_prov'));
select pg_temp.esige('le parole dell''iscrizione: quella detta, Apple = app iPhone, se no non si sa',
  public.origine_iscrizione('{"iscritto_da":"app-android"}', '{}') = 'app-android'
  and public.origine_iscrizione('{}', '{"provider":"apple"}') = 'app-ios'
  and public.origine_iscrizione('{"iscritto_da":"<b>"}', '{"provider":"email"}') = '?');
update public.profiles set is_admin = true where id = 'user_alex';
select pg_temp.entra('user_alex');
set role authenticated;
do $$ begin
  perform public.admin_provenienza();
  raise exception 'FALLITA: un admin che non e'' il proprietario legge la provenienza';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  la provenienza la legge solo il proprietario (%)', sqlerrm;
end $$;
select pg_temp.entra('user_pub1');
select pg_temp.esige('il proprietario vede chi usa l''app iPhone e il sito',
  (select (r -> 'usano' ->> 'app-ios')::int = 1 and (r -> 'usano' ->> 'sito')::int = 1 and (r ->> 'visti')::int = 1
            and (r ->> 'solo_sito')::int = 0 and r ? 'iscritti_da'
     from public.admin_provenienza() r));
reset role;
update public.profiles set is_admin = false where id = 'user_alex';
delete from public.profiles where id = 'user_prov';
select pg_temp.esige('cancellato il profilo, se ne va anche la sua provenienza',
  not exists (select 1 from public.provenienza where user_id = 'user_prov'));
select set_config('request.jwt.claims', '', false);
set role anon;
do $$ begin
  perform public.segna_provenienza('sito');
  raise exception 'FALLITA: senza account non si segna la provenienza';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  senza account segna_provenienza non si chiama (%)', sqlerrm;
end $$;
reset role;

-- Le notifiche del gol e della giornata finita (052): a chi ha il giocatore
-- fra i titolari, una volta sola per telefono, il capitano detto, e solo
-- dal service role.
reset role;
select set_config('request.jwt.claims', '', false);
insert into public.profiles (id, display_name) values ('user_gol', 'Golea'), ('user_gol2', 'Panca') on conflict (id) do nothing;
select pg_temp.entra('user_gol');
select public.create_league('Lega Gol', 'LGL', 'Gol FC', '#123456', 'GF') as lega_gol \gset
reset role;
select id as m_gol from public.league_members where league_id = :'lega_gol' and user_id = 'user_gol' \gset
select pg_temp.formazione(:'m_gol', '4-4-2')::text as f_gol \gset
select (:'f_gol'::jsonb -> 'starters' ->> 10) as bomber, (:'f_gol'::jsonb -> 'starters' ->> 0) as portiere \gset
-- il bomber e' il capitano di Golea
insert into public.lineups (league_id, member_id, matchday, lineup)
  values (:'lega_gol', :'m_gol', 29, :'f_gol'::jsonb || jsonb_build_object('captainId', :'bomber'));
delete from public.avvisi_inviati;
delete from public.push_subscriptions where user_id in ('user_gol', 'user_gol2');
insert into public.push_subscriptions (endpoint, user_id, p256dh, auth) values
  ('https://push/gol-telefono', 'user_gol', 'k1', 'a1'),
  ('https://push/gol-morto', 'user_gol', 'k2', 'a2'),
  ('https://push/panca', 'user_gol2', 'k3', 'a3');
update public.push_subscriptions set failed_at = now() where endpoint = 'https://push/gol-morto';
select count(*)::int as gol1 from public.avvisi_gol('29-a-b-a-1', :'bomber', 29) \gset
select pg_temp.esige('il gol del bomber avvisa il telefono vivo di chi lo schiera, non quello morto ne'' gli altri', :gol1 = 1);
select pg_temp.esige('e dice che e'' il capitano',
  (select bool_and(capitano) from public.avvisi_gol('29-a-b-a-2', :'bomber', 29)));
select count(*)::int as gol_bis from public.avvisi_gol('29-a-b-a-1', :'bomber', 29) \gset
select pg_temp.esige('lo stesso gol non si avvisa due volte', :gol_bis = 0);
select count(*)::int as gol_altra from public.avvisi_gol('28-a-b-a-1', :'bomber', 28) \gset
select pg_temp.esige('nelle giornate senza formazione non si avvisa', :gol_altra = 0);
select count(*)::int as gol_fuori from public.avvisi_gol('29-a-b-a-3', 'nessuno_99', 29) \gset
select pg_temp.esige('chi non e'' fra i titolari non fa partire avvisi', :gol_fuori = 0);
select pg_temp.esige('il portiere non e'' il capitano',
  (select not bool_or(capitano) from public.avvisi_gol('29-a-b-b-1', :'portiere', 29)));
select public.avvisi_da_rifare('29-a-b-a-1', array['https://push/gol-telefono']) as rifare \gset
select pg_temp.esige('un invio fallito si toglie e si riprova', :rifare = 1
  and (select count(*) from public.avvisi_gol('29-a-b-a-1', :'bomber', 29)) = 1);
select count(*)::int as fine1 from public.avvisi_fine_giornata(29) \gset
select pg_temp.esige('a giornata finita si avvisa chi aveva la formazione', :fine1 = 1);
select count(*)::int as fine2 from public.avvisi_fine_giornata(29) \gset
select pg_temp.esige('una volta sola', :fine2 = 0);
select pg_temp.entra('user_gol');
set role authenticated;
do $$ begin
  perform * from public.avvisi_gol('x', 'y', 1);
  raise exception 'FALLITA: gli avvisi li chiede solo il service role';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  avvisi_gol non si chiama dall''app (%)', sqlerrm;
end $$;
do $$ begin
  perform * from public.avvisi_inviati;
  raise exception 'FALLITA: avvisi_inviati non doveva leggersi';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  avvisi_inviati non si legge da fuori (%)', sqlerrm;
end $$;
reset role;
select set_config('request.jwt.claims', '', false);

\echo '--- nomi senza caratteri da pagina web (059) ---'
do $$ begin
  update public.league_members set team_name = '<img src=x onerror=alert(1)>' where id = (select id from public.league_members limit 1);
  raise exception 'FALLITA: un nome squadra con < > è passato';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  nome squadra con < > respinto (%)', sqlerrm;
end $$;
do $$ begin
  update public.leagues set name = 'Lega "x"' where id = (select id from public.leagues limit 1);
  raise exception 'FALLITA: un nome di lega con " è passato';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  nome lega con " respinto';
end $$;
do $$ begin
  update public.profiles set display_name = 'Alex `x`' where id = 'user_alex';
  raise exception 'FALLITA: un nome con ` è passato';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  nome persona con ` respinto';
end $$;
update public.league_members set team_name = 'Squadra d''Alex & C.' where id = (select id from public.league_members limit 1);
select pg_temp.esige('apostrofo ed & restano permessi nei nomi', true);
-- il controllo gira anche per chi scrive dall'app (ruolo authenticated), non solo per il superutente
select pg_temp.entra('user_alex');
set role authenticated;
update public.profiles set display_name = 'Alex Nuovo' where id = 'user_alex';
do $$ begin
  update public.profiles set display_name = 'Alex <b>' where id = 'user_alex';
  raise exception 'FALLITA: dall''app un nome con < è passato';
exception when others then
  if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  anche dall''app il nome con < viene respinto (%)', sqlerrm;
end $$;
reset role;
select set_config('request.jwt.claims', '', false);
select pg_temp.esige('dall''app un nome normale si salva', (select display_name from public.profiles where id = 'user_alex') = 'Alex Nuovo');

\echo '--- una lega privata non si fa pubblica dall''app (060) ---'
select pg_temp.entra('user_alex');
select public.create_league('Lega privata 060','P60','Squadra 060','#1B84C6','S6') as lega60 \gset
set role authenticated;
update public.leagues set pubblica = true, classifica = 'punti', max_membri = 1000,
  premi = '[{"posto":1,"premio":"Mille euro"}]'::jsonb, created_by = null, name = 'Lega di prova rinominata'
 where id = :'lega60';
reset role;
select set_config('request.jwt.claims', '', false);
select pg_temp.esige('l''admin di una lega privata non la rende pubblica né cambia premi, posti e creatore',
  (select not pubblica and classifica = 'scontri' and max_membri <> 1000 and premi is distinct from '[{"posto":1,"premio":"Mille euro"}]'::jsonb and created_by is not null
     from public.leagues where name = 'Lega di prova rinominata'));
select pg_temp.esige('ma il nome della lega lo cambia', exists (select 1 from public.leagues where name = 'Lega di prova rinominata'));

\echo '--- bacheca della lega (064) ---'
select pg_temp.entra('user_alex');
set role authenticated;
insert into public.lega_messaggi (league_id, member_id, testo)
  values (:'lega60', public.my_member_id(:'lega60'), '  Ciao a tutti  ');
select pg_temp.esige('chi è nella lega scrive e legge, il testo arriva ripulito',
  (select testo from public.lega_messaggi where league_id = :'lega60') = 'Ciao a tutti');
do $$ begin
  insert into public.lega_messaggi (league_id, member_id, testo)
    values ((select id from public.leagues where name = 'Lega di prova rinominata'), public.my_member_id((select id from public.leagues where name = 'Lega di prova rinominata')), 'subito un altro');
  raise exception 'FALLITA: due messaggi di fila';
exception when others then if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  un messaggio ogni 10 secondi (%)', sqlerrm;
end $$;
select pg_temp.entra('user_bea');
select pg_temp.esige('chi non è nella lega non legge la bacheca', (select count(*) from public.lega_messaggi where league_id = :'lega60') = 0);
do $$ begin
  insert into public.lega_messaggi (league_id, member_id, testo)
    values ((select id from public.leagues where name = 'Lega di prova rinominata' limit 1), (select id from public.league_members limit 1), 'intruso');
  raise exception 'FALLITA: un estraneo ha scritto in bacheca';
exception when others then if sqlerrm like 'FALLITA%' then raise; end if;
  raise notice 'ok  un estraneo non scrive in bacheca';
end $$;
reset role;
select set_config('request.jwt.claims', '', false);

-- ---------------------------------------------------------------- 090: chi elimina la lega
-- Nella privata la elimina anche un admin che non l'ha creata; un
-- fantallenatore no. La pubblica solo chi l'ha creata.
select pg_temp.entra('user_alex');
select public.create_league('Lega da chiudere','LDC','Alex FC','#1B84C6','AFC') as lega90 \gset
select pg_temp.entra('user_bea');
select public.join_league((select invite_code from public.leagues where id = :'lega90'), 'Borgo FC', '#27ae60', 'BFC');
select pg_temp.entra('user_cip');
select public.join_league((select invite_code from public.leagues where id = :'lega90'), 'Cip FC', '#e67e22', 'CFC');
update public.league_members set role = 'admin' where league_id = :'lega90' and user_id = 'user_bea';
set role authenticated;
select pg_temp.entra('user_cip');
delete from public.leagues where id = :'lega90';
select pg_temp.esige('un fantallenatore non elimina la lega', exists (select 1 from public.leagues where id = :'lega90'));
select pg_temp.entra('user_bea');
delete from public.leagues where id = :'lega90';
select pg_temp.esige('un admin che non l''ha creata elimina la lega privata', not exists (select 1 from public.leagues where id = :'lega90'));
reset role;
select pg_temp.esige('e le squadre se ne vanno con lei', (select count(*) from public.league_members where league_id = :'lega90') = 0);
insert into public.leagues (name, short_name, created_by, pubblica, classifica) values ('Pubblica 90', 'P90', 'user_alex', true, 'punti') returning id as pub90 \gset
insert into public.league_members (league_id, user_id, role, team_name) values (:'pub90', 'user_bea', 'admin', 'Borgo FC');
set role authenticated;
select pg_temp.entra('user_bea');
delete from public.leagues where id = :'pub90';
select pg_temp.esige('nella pubblica un admin che non l''ha creata non la elimina', exists (select 1 from public.leagues where id = :'pub90'));
reset role;
select set_config('request.jwt.claims', '', false);

-- ---------------------------------------------------------------- 101: sponsor partner
-- Il principale conta fascia e cornice, il partner la sua fila; la pagina
-- sponsor conta tutti e due. I posti nuovi devono entrare nella tabella.
insert into public.sponsor (nome, dal, cornice, livello) values
  ('Principale 101', current_date, true, 'principale'),
  ('Partner 101', current_date, false, 'partner');
select id from public.sponsor where nome = 'Principale 101' \gset pr101_
select id from public.sponsor where nome = 'Partner 101' \gset pa101_
set role anon;
select public.conta_sponsor(:'pa101_id', 'vista', 'fila');
select public.conta_sponsor(:'pa101_id', 'tocco', 'fila_futsal');
select public.conta_sponsor(:'pa101_id', 'vista', 'pagina');
select public.conta_sponsor(:'pa101_id', 'vista', 'home');
select public.conta_sponsor(:'pr101_id', 'vista', 'home');
select public.conta_sponsor(:'pr101_id', 'vista', 'pagina');
select public.conta_sponsor(:'pr101_id', 'vista', 'fila');
reset role;
select pg_temp.esige('il partner conta fila, fila del futsal e pagina',
  (select count(*) from public.sponsor_conteggi where sponsor_id = :'pa101_id'
     and posto in ('fila', 'fila_futsal', 'pagina')) = 3);
select pg_temp.esige('il partner non conta la fascia grande',
  not exists (select 1 from public.sponsor_conteggi where sponsor_id = :'pa101_id' and posto = 'home'));
select pg_temp.esige('il principale conta fascia e pagina, non la fila',
  (select string_agg(posto, ',' order by posto) from public.sponsor_conteggi
    where sponsor_id = :'pr101_id') = 'home,pagina');
do $$ begin
  insert into public.sponsor (nome, dal, livello) values ('Livello finto', current_date, 'oro');
  raise exception 'FALLITA: un livello sconosciuto doveva essere rifiutato';
exception when check_violation then null;
end $$;
delete from public.sponsor where nome in ('Principale 101', 'Partner 101');

select 'tutte le prove sulle funzioni sono passate' as esito;
