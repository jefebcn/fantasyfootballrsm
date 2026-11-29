-- 074 · Il link della chat di gruppo della lega (Alex, 29/11).
--
-- Le leghe tra amici vivono su WhatsApp: l'admin incolla il link d'invito del
-- gruppo e nella pagina della lega compare un tasto «Chat del gruppo». E' una
-- comodita', non la cosa principale: la bacheca (064) resta dov'e'.
--
-- Solo link d'invito di WhatsApp o Telegram: un campo libero sarebbe un posto
-- dove mettere qualsiasi indirizzo davanti a tutti i membri. Lo scrive chi
-- amministra la lega con la policy leagues_update che c'e' gia'; leghe_protette
-- (060) non lo blocca, perche' non e' una colonna delicata. Lo legge chi e'
-- nella lega (leagues_read). Si puo' rieseguire.

alter table public.leagues add column if not exists chat_link text;

alter table public.leagues drop constraint if exists leagues_chat_link_valido;
alter table public.leagues add constraint leagues_chat_link_valido check (
  chat_link is null
  or (length(chat_link) <= 200
      and chat_link ~ '^https://(chat\.whatsapp\.com|wa\.me|t\.me)/[A-Za-z0-9_+/=?-]+$')
);
