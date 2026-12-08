-- 098: gli stemmi delle squadre nel bucket «stemmi» invece che nel database.
--
-- Perche' (08/12: Supabase oltre il piano gratuito): crest_url teneva la foto
-- intera in base64 (41 stemmi, 843 KB) e ogni lettura di league_members la
-- riscaricava per tutta la lega. Ora crest_url tiene solo il percorso
-- «stemmi/<user_id>/<impronta>.<ext>»; l'app costruisce l'indirizzo del
-- bucket pubblico (src/ui.js, fotoStemma/srcStemma) e il file, con un nome
-- che cambia quando cambia la foto, resta in cache un anno.
--
-- Sicurezza (come la 033): niente indirizzi esterni. Si accetta ancora la
-- data URL di prima, oppure un percorso del bucket nella cartella di chi e'
-- il membro. Nel bucket ognuno scrive solo nella sua cartella, solo
-- immagini, al massimo 200 KB.

-- set search_path come la 065: create or replace lo toglierebbe
create or replace function public.squadra_valida() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.color is not null and new.color !~ '^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$' then
    raise exception 'Colore della squadra non valido';
  end if;
  if new.crest_url is not null
     and not (
       (new.crest_url ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$' and length(new.crest_url) <= 400000)
       or (new.crest_url ~ '^stemmi/[A-Za-z0-9_-]+/[a-f0-9]{16,64}\.(jpg|png|webp)$'
           and split_part(new.crest_url, '/', 2) = new.user_id)
     ) then
    raise exception 'Foto dello stemma non valida';
  end if;
  if new.kit is not null then
    if jsonb_typeof(new.kit) <> 'object' then raise exception 'Maglia non valida'; end if;
    if new.kit ? 'c1' and coalesce(new.kit->>'c1', '#000') !~ '^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$' then
      raise exception 'Colore della maglia non valido';
    end if;
    if coalesce(new.kit->>'finitura', '') not in ('', 'titano', 'oro') then raise exception 'Maglia non valida'; end if;
    if length(coalesce(new.kit->>'nome', '')) > 30 then raise exception 'Nome sulla maglia troppo lungo'; end if;
    if exists (select 1 from jsonb_each_text(new.kit) where value ~ '[<>"`]') then
      raise exception 'Maglia non valida';
    end if;
  end if;
  return new;
end $$;

-- Il bucket e le sue regole: solo dove c'e' lo Storage di Supabase (non nel
-- Postgres delle prove in CI).
do $$
begin
  if to_regclass('storage.buckets') is null then
    raise notice '098: storage non disponibile qui, salto il bucket';
    return;
  end if;
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('stemmi', 'stemmi', true, 204800, array['image/jpeg', 'image/png', 'image/webp'])
  on conflict (id) do update set public = true, file_size_limit = 204800,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

  execute 'drop policy if exists stemmi_carica on storage.objects';
  execute $p$create policy stemmi_carica on storage.objects for insert to authenticated
    with check (bucket_id = 'stemmi'
                and (storage.foldername(name))[1] = public.current_user_id()
                and name ~ '^[A-Za-z0-9_-]+/[a-f0-9]{16,64}\.(jpg|png|webp)$')$p$;
end $$;
