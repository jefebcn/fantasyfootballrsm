-- =====================================================================
-- 115 — Altri due doppioni (Ceccaroni, Caverzan) e un cognome come la FSGC
--
-- Stesso schema della 043 (Piscitella): tutto in UN blocco DO, tutto-o-niente.
-- Da eseguire DOPO aver pubblicato la versione dell'app che la accompagna
-- (4.2.721 o successiva). Si può rieseguire: la seconda volta non trova più
-- niente da correggere.
--
-- COSA ERA SUCCESSO (20/12, controllo di Alex sui nomi dei poster):
--   Ceccaroni (Murata): Transfermarkt «Giacomo», difensore, 19 anni; la FSGC
--     «Gianmarco», difensore, nato il 14/09/2007. Stessa persona: l'import
--     ne aveva fatto un extra (murata_28) e i voti andavano lì; chi aveva in
--     rosa il Ceccaroni del listone (murata_7) non ha mai preso niente.
--   Caverzan (San Giovanni): Transfermarkt «Caverzani», difensore, 22, 21
--     anni; sulla maglia e per la FSGC «Caverzan» (sangiovanni_26, e il suo
--     doppione «nome girato» sangiovanni_27). Chi aveva il listone
--     (sangiovanni_9) non ha mai preso i voti.
--   Pyantkivskyi (Murata): per la FSGC «Piantkivskyy». Una riga sola: cambia
--     solo il nome nel listino.
--
-- COSA FA, decisione di Alex del 20/12 (come la 043):
--   1. riapre per un momento le giornate chiuse e le richiude alla fine;
--   2. presenze, eventi e contestazioni del doppione passano al giocatore
--      del listone: i voti delle giornate passate si ricalcolano da soli;
--   3. Ceccaroni e Caverzan restano DIFENSORI, al prezzo del listone (sono
--      difensori per la FSGC, e il listone e' la riga che hanno le rose);
--   4. nelle rose e nelle formazioni il doppione diventa il giocatore del
--      listone. Chi li aveva tutti e due, o (lega privata) quello del listone
--      e' di un altro: il doppione si svincola e i crediti spesi tornano;
--   5. il doppione esce dal listino e dalle offerte aperte; i nomi del
--      listino diventano quelli della FSGC.
-- L'adesione firmata di Caverzan (FT-R3U9) passa sulla riga del listone,
-- sangiovanni_9 (Alex, 20/12: «si procedi»). Solo il player_id, il resto
-- dell'adesione resta com'e'.
-- =====================================================================

do $correzione$
begin
  drop table if exists doppi; drop table if exists chiuse; drop table if exists rimborsi;
  create temp table doppi (extra text primary key, vero text not null) on commit drop;
  insert into doppi (extra, vero) values
    ('murata_28', 'murata_7'),             -- Ceccaroni
    ('sangiovanni_26', 'sangiovanni_9'),   -- Caverzan
    ('sangiovanni_27', 'sangiovanni_9');   -- Caverzan (nome girato)

  -- 1. le giornate chiuse si riaprono per il tempo di questa correzione
  create temp table chiuse on commit drop as
    select * from public.matchday_status where status = 'frozen';
  delete from public.matchday_status where status = 'frozen';

  -- 2. presenze, eventi, contestazioni
  delete from public.match_appearances a using doppi d
   where a.player_id = d.extra
     and exists (select 1 from public.match_appearances b where b.match_id = a.match_id and b.player_id = d.vero);
  update public.match_appearances a set player_id = d.vero from doppi d where a.player_id = d.extra;
  update public.match_events e set player_id = d.vero from doppi d where e.player_id = d.extra;
  update public.contestazioni c set player_id = d.vero from doppi d where c.player_id = d.extra;

  -- 4. rose. Chi ha gia' anche quello vero, o (lega privata) quello vero e'
  -- di un altro: il doppione si svincola e i crediti spesi tornano.
  create temp table rimborsi on commit drop as
    select r.id, r.member_id, r.price_paid from public.rosters r join doppi d on d.extra = r.player_id
     where r.released_at is null
       and exists (select 1 from public.rosters r2 where r2.player_id = d.vero and r2.released_at is null
                     and (r2.member_id = r.member_id
                          or (r.lega_esclusiva is not null and r2.lega_esclusiva = r.lega_esclusiva)));
  update public.rosters set released_at = now() where id in (select id from rimborsi);
  update public.league_members m set credits = m.credits + x.tot
    from (select member_id, sum(price_paid) tot from rimborsi group by member_id) x
   where m.id = x.member_id;
  -- tutti gli altri: il doppione diventa il giocatore vero (anche nello
  -- storico delle rose, che non ha vincoli)
  update public.rosters r set player_id = d.vero from doppi d
   where r.player_id = d.extra
     and (r.released_at is not null
          or not exists (select 1 from public.rosters r2 where r2.player_id = d.vero and r2.released_at is null
                           and (r2.member_id = r.member_id
                                or (r2.lega_esclusiva is not null and r2.lega_esclusiva = r.lega_esclusiva))));

  -- formazioni: dove c'e' gia' quello vero il doppione diventa un posto vuoto
  update public.lineups l set lineup = replace(l.lineup::text, '"' || d.extra || '"', '""')::jsonb
    from doppi d
   where l.lineup::text like '%"' || d.extra || '"%' and l.lineup::text like '%"' || d.vero || '"%';
  update public.lineups l set lineup = replace(l.lineup::text, '"' || d.extra || '"', '"' || d.vero || '"')::jsonb
    from doppi d
   where l.lineup::text like '%"' || d.extra || '"%';

  -- scambi ancora aperti che nominano un doppione: il giocatore e' lo stesso
  update public.trades t
     set offre = replace(t.offre::text, '"' || d.extra || '"', '"' || d.vero || '"')::jsonb,
         chiede = replace(t.chiede::text, '"' || d.extra || '"', '"' || d.vero || '"')::jsonb
    from doppi d
   where t.stato = 'proposta' and (t.offre::text || t.chiede::text) like '%"' || d.extra || '"%';

  -- 5. il listino: via i doppioni, i nomi come la FSGC
  update public.offerte o set stato = 'ritirata', chiusa_at = now()
    from doppi d where o.player_id = d.extra and o.stato = 'aperta';
  delete from public.quotazioni q using doppi d where q.player_id = d.extra;
  update public.quotazioni set nome = 'Ceccaroni Gianmarco' where player_id = 'murata_7';
  update public.quotazioni set nome = 'Caverzan Thomas' where player_id = 'sangiovanni_9';
  update public.quotazioni set nome = 'Piantkivskyy I.' where player_id = 'murata_13';
  update public.adesioni_giocatori set player_id = 'sangiovanni_9'
  where player_id = 'sangiovanni_26' and codice = 'FT-R3U9';

  -- le giornate chiuse tornano chiuse, come prima
  insert into public.matchday_status select * from chiuse
  on conflict (matchday) do update set status = excluded.status;
end $correzione$;

-- quanto e' rimasto da correggere: i primi cinque devono essere zero
with doppi(extra, vero) as (values
  ('murata_28', 'murata_7'), ('sangiovanni_26', 'sangiovanni_9'), ('sangiovanni_27', 'sangiovanni_9'))
select
  (select count(*) from public.match_appearances a join doppi d on d.extra = a.player_id) as presenze_doppioni,
  (select count(*) from public.match_events e join doppi d on d.extra = e.player_id) as eventi_doppioni,
  (select count(*) from public.rosters r join doppi d on d.extra = r.player_id where r.released_at is null) as rose_doppioni,
  (select count(*) from public.lineups l, doppi d where l.lineup::text like '%"' || d.extra || '"%') as formazioni_doppioni,
  (select count(*) from public.quotazioni q join doppi d on d.extra = q.player_id) as listino_doppioni,
  (select string_agg(nome, ', ' order by player_id) from public.quotazioni
    where player_id in ('murata_7', 'murata_13', 'sangiovanni_9')) as nomi,
  (select count(*) from public.matchday_status where status = 'frozen') as giornate_chiuse;
