-- 0003 · Escribir con nombre (paso 2)
--
-- Hasta elegir su nombre público, un perfil se llama "Lector" (migración nombre_publico).
-- Comentar y abrir hilos exige haberlo elegido. Lo comprueba la base y no solo la Server
-- Action: con su token, cualquiera puede llamar a la API directamente.
-- Me gusta y reacciones no muestran el nombre, así que no lo exigen.
-- El autor y los procesos con la clave secreta siguen exentos (no pasan por aquí).

create or replace function private.assert_posting_allowed(content text)
returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  normalized text := private.normalize_text(content);
  last_minute integer;
  last_hour integer;
begin
  if uid is null then
    raise exception using errcode = 'P0001', message = 'jf_auth_required';
  end if;

  if not exists (
    select 1 from public.profiles where id = uid and name_chosen
  ) then
    raise exception using errcode = 'P0001', message = 'jf_name_required';
  end if;

  -- Serializa las publicaciones del mismo usuario para que el conteo sea exacto.
  perform pg_advisory_xact_lock(hashtextextended('jf_post:' || uid::text, 0));

  select
    count(*) filter (where created_at > now() - interval '1 minute'),
    count(*)
  into last_minute, last_hour
  from (
    select created_at from public.comments
    where author_id = uid and created_at > now() - interval '1 hour'
    union all
    select created_at from public.threads
    where opened_by = uid and created_at > now() - interval '1 hour'
  ) recent;

  if last_minute >= 5 or last_hour >= 30 then
    raise exception using errcode = 'P0001', message = 'jf_rate_limited';
  end if;

  if exists (
    select 1 from public.comments
    where author_id = uid
      and created_at > now() - interval '24 hours'
      and private.normalize_text(body) = normalized
  ) or exists (
    select 1 from public.threads
    where opened_by = uid
      and created_at > now() - interval '24 hours'
      and private.normalize_text(body) = normalized
  ) then
    raise exception using errcode = 'P0001', message = 'jf_duplicate';
  end if;

  perform private.assert_links_allowed(content);
end;
$$;
