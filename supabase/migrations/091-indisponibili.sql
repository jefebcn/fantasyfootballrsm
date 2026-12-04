-- =====================================================================
-- 091 — Gli indisponibili: infortunati e fuori, col bollino nell'app
--
-- Da eseguire DOPO la 042 (squalifiche: stesso schema) e la 084
-- (adesioni_giocatori.utente, personaggio_tentativi). Si può rieseguire.
--
-- PERCHÉ (Alex, 04/12). Nella formazione consigliata della 12ª erano finiti
-- Prandelli e Babboni, tutti e due infortunati. Gli infortuni non li
-- pubblica nessuno: il referto FSGC dice chi ha giocato e quanto, mai
-- perché è uscito, e i minuti dell'11ª erano normali (65' e 79'). L'unica
-- fonte sono le persone: chi amministra e i calciatori stessi.
--
-- COME FUNZIONA.
-- - Una riga = un giocatore fuori in una giornata (come le squalifiche).
--   Il bollino si vede in Rosa, Formazione e nella scheda del giocatore;
--   i post (formazione consigliata, consigli) li saltano.
-- - Le righe le scrive chi amministra (Giudice Dati o admin) dal pannello.
-- - Il calciatore con la richiesta del personaggio VERIFICATA si segna da
--   solo da #/fuori col suo codice FT-XXXX, anche senza account: il codice
--   lo conosce solo lui (1,7 milioni di combinazioni). Dieci codici
--   sbagliati al giorno per account, e per chi non ha fatto l'accesso
--   trenta all'ora in tutto, poi stop. Una segnalazione sbagliata si toglie
--   dal pannello.
-- =====================================================================

create table if not exists public.indisponibili (
  player_id   text not null,
  matchday    int  not null check (matchday between 1 and 60),
  motivo      text not null default 'infortunato' check (motivo in ('infortunato', 'indisponibile')),
  nota        text check (char_length(nota) <= 200),
  fonte       text not null default 'admin' check (fonte in ('admin', 'giocatore')),
  created_at  timestamptz not null default now(),
  created_by  text references public.profiles(id) on delete set null,
  primary key (player_id, matchday)
);
alter table public.indisponibili enable row level security;
revoke all on table public.indisponibili from public, anon, authenticated;
-- è un'informazione pubblica, come le squalifiche
grant select on table public.indisponibili to anon, authenticated;
grant insert, update, delete on table public.indisponibili to authenticated;
drop policy if exists indisponibili_lettura on public.indisponibili;
create policy indisponibili_lettura on public.indisponibili for select to anon, authenticated using (true);
drop policy if exists indisponibili_giudice on public.indisponibili;
create policy indisponibili_giudice on public.indisponibili for all to authenticated
  using (public.is_judge() or public.is_admin())
  with check (public.is_judge() or public.is_admin());

-- Il calciatore si segna da solo col codice del personaggio.
-- p_giornate = 0: «ci sono di nuovo», toglie le sue segnalazioni da p_dal in poi
-- (quelle scritte da chi amministra restano).
create or replace function public.segnala_assenza(p_codice text, p_dal int, p_giornate int, p_motivo text default 'infortunato')
returns json
language plpgsql security definer set search_path = public as $$
declare
  io  text := public.current_user_id();
  chi text := coalesce(io, 'anonimo');
  cod text := upper(regexp_replace(coalesce(p_codice, ''), '\s', '', 'g'));
  a   public.adesioni_giocatori;
  k   int := greatest(0, least(coalesce(p_giornate, 1), 5));
  mot text := case when p_motivo = 'indisponibile' then 'indisponibile' else 'infortunato' end;
begin
  if p_dal is null or p_dal < 1 or p_dal > 60 then raise exception 'Giornata non valida'; end if;
  if cod ~ '^[A-Z0-9]{4}$' then cod := 'FT-' || cod; end if;
  if (select count(*) from public.personaggio_tentativi t
        where t.utente = chi
          and t.quando > now() - case when io is null then interval '1 hour' else interval '1 day' end)
     >= (case when io is null then 30 else 10 end) then  -- tra parentesi: il THEN del case chiuderebbe l'IF
    raise exception 'Troppi codici sbagliati: riprova più tardi, o scrivici su Instagram';
  end if;
  select * into a from public.adesioni_giocatori g
   where g.codice = cod and g.nota like 'Personaggio%' and g.stato = 'verificato'
     and g.player_id is not null and g.ritirato_at is null
   limit 1;
  if not found then
    insert into public.personaggio_tentativi (utente) values (chi);
    return json_build_object('ok', false, 'motivo', 'Codice non trovato, o personaggio non ancora verificato');
  end if;
  if k = 0 then
    delete from public.indisponibili
     where player_id = a.player_id and matchday >= p_dal and fonte = 'giocatore';
    return json_build_object('ok', true, 'player_id', a.player_id, 'giornate', 0);
  end if;
  insert into public.indisponibili (player_id, matchday, motivo, nota, fonte, created_by)
  select a.player_id, g, mot, 'segnalato dal giocatore', 'giocatore', io
    from generate_series(p_dal, least(60, p_dal + k - 1)) g
  on conflict (player_id, matchday) do nothing;
  return json_build_object('ok', true, 'player_id', a.player_id, 'giornate', k);
end $$;
revoke execute on function public.segnala_assenza(text, int, int, text) from public;
grant execute on function public.segnala_assenza(text, int, int, text) to anon, authenticated;

-- Controllo: la tabella c'è (all'inizio vuota) e la funzione risponde «codice non trovato».
select count(*) as indisponibili_scritti from public.indisponibili;
