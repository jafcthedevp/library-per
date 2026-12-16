-- 0002 · Perfiles y roles
-- Esquema `private`: funciones auxiliares que la API (PostgREST) no expone.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

create type public.user_role as enum ('reader', 'author');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 60),
  initials text not null check (char_length(initials) between 1 and 3),
  role public.user_role not null default 'reader',
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- ¿El usuario de la petición es el autor del sitio?
-- `stable` + `(select auth.uid())` para que Postgres la evalúe una vez por consulta.
create function private.is_author()
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'author'
  );
$$;

revoke all on function private.is_author() from public;
grant execute on function private.is_author() to anon, authenticated;

-- Las restricciones de lectores aplican a los roles de la API; la clave secreta,
-- las migraciones y los triggers `security definer` actúan como roles de servicio.
create function private.is_api_user()
returns boolean
language sql
stable
set search_path = ''
as $$
  select current_user in ('anon', 'authenticated');
$$;

revoke all on function private.is_api_user() from public;
grant execute on function private.is_api_user() to anon, authenticated;

-- Iniciales a partir del nombre: primera letra de las dos primeras palabras.
create function private.initials_for(full_name text)
returns text
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    nullif(
      upper(
        left(split_part(btrim(full_name), ' ', 1), 1)
        || left(split_part(regexp_replace(btrim(full_name), '\s+', ' ', 'g'), ' ', 2), 1)
      ),
      ''
    ),
    'L'
  );
$$;

-- Crea el perfil al registrarse. Nunca asigna el rol de autor.
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  chosen_name text := left(
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''),
      nullif(split_part(new.email, '@', 1), ''),
      'Lector'
    ),
    60
  );
begin
  insert into public.profiles (id, display_name, initials)
  values (new.id, chosen_name, private.initials_for(chosen_name));
  return new;
end;
$$;

revoke all on function private.handle_new_user() from public;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- `updated_at` lo pone la base, no el cliente.
create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Permisos: lectura pública; el dueño solo cambia su nombre e iniciales (nunca `role`).
revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to anon, authenticated;
grant update (display_name, initials) on table public.profiles to authenticated;

create policy "perfiles: lectura pública"
  on public.profiles for select
  to anon, authenticated
  using (true);

create policy "perfiles: el dueño edita su nombre"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));
