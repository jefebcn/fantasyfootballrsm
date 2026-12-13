-- =====================================================================
-- 090 — Nelle leghe private la elimina anche un admin (Alex, 03/12/2026)
--
-- Si può rieseguire.
--
-- Alex, 03/12: «nelle leghe private devi poter dare la possibilita di
-- chiudere e quindi eliminare la tua lega se sei admin di essa».
-- Prima (002) la eliminava solo chi l'aveva creata. Ora in una lega privata
-- la elimina anche chi ne è admin (league_members.role = 'admin', lo decide
-- chi la gestisce con «Fai admin»). La lega pubblica resta come prima: la
-- elimina solo chi l'ha creata.
-- Squadre, rose, formazioni e il resto se ne vanno con la lega (on delete
-- cascade, 002).
-- =====================================================================

drop policy if exists leagues_delete on public.leagues;
create policy leagues_delete on public.leagues for delete to authenticated
  using (created_by = public.current_user_id()
         or (not coalesce(pubblica, false) and public.is_league_admin(id)));
