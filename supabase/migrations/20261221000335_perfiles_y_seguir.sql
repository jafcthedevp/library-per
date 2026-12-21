-- 0006 · Perfiles y seguir (bloque 1): biografía, cambiar el `@usuario` cada 30 días,
-- nombres reservados y `follows`. Las reglas viven aquí (triggers) para que nadie se las
-- salte llamando a la API; los errores usan mensajes `jf_*` que la app traduce.

-- ---------------------------------------------------------------------------
-- 1. Nombres reservados
-- ---------------------------------------------------------------------------

-- El nombre del sitio no va aquí (es provisional y vive en `SITE_NAME`): lo rechaza la app.
create table private.reserved_usernames (
  name text primary key check (name ~ '^[a-z0-9_]{3,30}$')
);

comment on table private.reserved_usernames is
  'Nombres que nadie puede elegir como @usuario (spec 0006). Fuera de la API.';

alter table private.reserved_usernames enable row level security;
revoke all on table private.reserved_usernames from public, anon, authenticated;

insert into private.reserved_usernames (name) values
  ('admin'), ('administrador'), ('soporte'), ('ayuda'), ('moderacion'), ('moderador'),
  ('sistema'), ('root'), ('oficial'), ('staff'), ('equipo'), ('autor'),
  ('libros'), ('quotes'), ('estudio'), ('entrar'), ('registro'), ('recuperar'),
  ('cuenta'), ('perfil'), ('api');

-- `security definer`: el trigger de `profiles` corre con el rol de quien edita, que no
-- puede leer la tabla.
create function private.is_reserved_username(p_username text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from private.reserved_usernames where name = p_username);
$$;

revoke all on function private.is_reserved_username(text) from public;
grant execute on function private.is_reserved_username(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Perfil: biografía y cambio del `@usuario`
-- ---------------------------------------------------------------------------

alter table public.profiles
  add column bio text
    constraint profiles_bio_length check (bio is null or char_length(bio) between 1 and 160),
  add column username_changed_at timestamptz;

comment on column public.profiles.username_changed_at is
  'Cuándo se eligió o cambió el @usuario por última vez (lo pone el trigger). Null: nunca, o antes de la spec 0006.';

-- `profiles` ya se concede entera en lectura; escribir solo la biografía (y lo de antes).
grant update (bio) on table public.profiles to authenticated;

create or replace function private.profiles_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.display_name is distinct from old.display_name then
    new.display_name := private.normalize_display_name(new.display_name);
    if new.display_name is null then
      raise exception using errcode = 'P0001', message = 'jf_invalid_name';
    end if;
    new.initials := private.initials_for(new.display_name);
    new.name_chosen := true;
  end if;

  if new.username is distinct from old.username then
    -- Elegirlo por primera vez es libre; cambiarlo, una vez cada 30 días.
    if old.username is not null
       and old.username_changed_at is not null
       and old.username_changed_at > now() - interval '30 days' then
      raise exception using errcode = 'P0001', message = 'jf_username_recent';
    end if;
    new.username := private.normalize_username(new.username);
    if new.username is null then
      raise exception using errcode = 'P0001', message = 'jf_invalid_username';
    end if;
    if private.is_reserved_username(new.username) then
      raise exception using errcode = 'P0001', message = 'jf_username_reserved';
    end if;
    new.username_changed_at := now();
  end if;

  if new.bio is distinct from old.bio then
    new.bio := nullif(btrim(new.bio, E' \t\n\r'), '');
    if new.bio is not null then
      if char_length(new.bio) > 160 then
        raise exception using errcode = 'P0001', message = 'jf_invalid_bio';
      end if;
      if private.is_api_user() and not private.is_author() then
        perform private.assert_links_allowed(new.bio);
      end if;
    end if;
  end if;
  return new;
end;
$$;

-- El registro: lo mismo que en la spec 0008, más los reservados y la fecha del `@usuario`.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  raw_username text := new.raw_user_meta_data ->> 'username';
  chosen_username text;
  chosen_name text;
begin
  if raw_username is null then
    insert into public.profiles (id, display_name, initials)
    values (new.id, 'Lector', private.initials_for('Lector'));
    return new;
  end if;

  chosen_username := private.normalize_username(raw_username);
  if chosen_username is null then
    raise exception using errcode = 'P0001', message = 'jf_invalid_username';
  end if;
  if private.is_reserved_username(chosen_username) then
    raise exception using errcode = 'P0001', message = 'jf_username_reserved';
  end if;
  chosen_name := private.normalize_display_name(new.raw_user_meta_data ->> 'display_name');
  if chosen_name is null then
    raise exception using errcode = 'P0001', message = 'jf_invalid_name';
  end if;

  begin
    insert into public.profiles (id, display_name, initials, name_chosen, username, username_changed_at)
    values (new.id, chosen_name, private.initials_for(chosen_name), true, chosen_username, now());
  exception when unique_violation then
    raise exception using errcode = 'P0001', message = 'jf_username_taken';
  end;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Seguir
-- ---------------------------------------------------------------------------

create table public.follows (
  follower_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  followee_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint follows_pkey primary key (follower_id, followee_id),
  constraint follows_not_self check (follower_id <> followee_id)
);

comment on table public.follows is
  'Quién sigue a quién (spec 0006): en una dirección y sin aprobación.';

-- Seguidores de un perfil y a quién sigue alguien, de lo más reciente a lo más antiguo.
create index follows_followee_created_idx on public.follows (followee_id, created_at desc);
create index follows_follower_created_idx on public.follows (follower_id, created_at desc);

alter table public.follows enable row level security;

revoke all on table public.follows from anon, authenticated;
grant select on table public.follows to anon, authenticated;
-- Lo que el cliente puede enviar: a quién sigue. Quién sigue y cuándo los pone la base.
grant insert (followee_id) on table public.follows to authenticated;
grant delete on table public.follows to authenticated;

create policy "seguir: lectura pública"
  on public.follows for select
  to anon, authenticated
  using (true);

create policy "seguir: un usuario con sesión sigue a su nombre"
  on public.follows for insert
  to authenticated
  with check (follower_id = (select auth.uid()));

create policy "seguir: solo quien sigue deja de seguir"
  on public.follows for delete
  to authenticated
  using (follower_id = (select auth.uid()));

-- Quien sigue y el seguido necesitan `@usuario` (sin él no hay perfil); 100 por hora.
create function private.follows_before_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if not private.is_api_user() then
    return new;
  end if;
  if uid is null then
    raise exception using errcode = 'P0001', message = 'jf_auth_required';
  end if;
  if new.followee_id = uid then
    raise exception using errcode = 'P0001', message = 'jf_cannot_follow_self';
  end if;
  if not exists (select 1 from public.profiles where id = uid and username is not null) then
    raise exception using errcode = 'P0001', message = 'jf_username_required';
  end if;
  if not exists (
    select 1 from public.profiles where id = new.followee_id and username is not null
  ) then
    raise exception using errcode = 'P0001', message = 'jf_target_unavailable';
  end if;
  if (
    select count(*) from public.follows
    where follower_id = uid and created_at > now() - interval '1 hour'
  ) >= 100 then
    raise exception using errcode = 'P0001', message = 'jf_rate_limited';
  end if;
  return new;
end;
$$;

create trigger follows_before_insert
  before insert on public.follows
  for each row execute function private.follows_before_insert();
