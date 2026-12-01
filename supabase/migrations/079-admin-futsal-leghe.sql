-- =====================================================================
-- 079 — Amministrazione, Leghe: anche le leghe del FantaFutsal (01/12/2026)
--
-- Si può rieseguire. Alex (01/12): «vorrei vedere anche sul futsal, sempre
-- dall'area admin generale, chi crea leghe e se ce ne sono di private».
-- futsal_leghe si legge solo da chi ci è dentro (RLS), quindi serve una
-- funzione per gli amministratori, come admin_leghe per il calcio (014):
-- tutte le leghe del futsal, private e pubbliche, con chi le ha create,
-- quante squadre ci sono e se la testa a testa è già partita.
-- Funzione nuova, admin_leghe non si tocca (cambiarle le colonne vorrebbe
-- dire droparla, e rieseguire la 014 dopo questa morirebbe).
-- =====================================================================

create or replace function public.admin_futsal_leghe(p_limite int default 200)
returns table (id uuid, nome text, tipo text, pubblica boolean, membri int, max_membri int,
               premi jsonb, avvio_giornata int, dalla_giornata int, creata timestamptz,
               creatore text, creatore_squadra text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Serve essere amministratore dell''app'; end if;
  return query
    select l.id, l.nome, l.tipo, l.pubblica,
           (select count(*)::int from public.futsal_membri m where m.lega_id = l.id),
           l.max_membri, l.premi, l.avvio_giornata, l.dalla_giornata, l.created_at,
           (select p.display_name from public.profiles p where p.id = l.creata_da),
           (select fi.squadra from public.futsal_iscritti fi where fi.user_id = l.creata_da)
      from public.futsal_leghe l
     order by l.created_at desc
     limit greatest(1, least(coalesce(p_limite, 200), 500));
end $$;

revoke execute on function public.admin_futsal_leghe(int) from public, anon;
grant execute on function public.admin_futsal_leghe(int) to authenticated;
