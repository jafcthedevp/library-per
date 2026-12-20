-- 0008 · Cuenta con contraseña
--
-- El registro pide `@usuario` y nombre público (llegan en los metadatos de `signUp`), y un
-- teléfono opcional que solo ve su dueño. Entrar con `@usuario` necesita el correo de la
-- cuenta: lo da `login_email`, que solo puede ejecutar la clave secreta del servidor.

-- ---------------------------------------------------------------------------
-- 1. `@usuario`
-- ---------------------------------------------------------------------------

-- Reglas de la spec 0006: minúsculas, números y guion bajo, de 3 a 30. Al guardarse en
-- minúsculas, `unique` ya impide repetirlo con otras mayúsculas. Nullable solo por las
-- cuentas creadas antes de esta spec: la app les pide completarlo.
alter table public.profiles
  add column username text unique
  constraint profiles_username_format check (username ~ '^[a-z0-9_]{3,30}$');

comment on column public.profiles.username is
  '@usuario público, en minúsculas. Se elige al registrarse o al completar la cuenta; cambiarlo llega con la spec 0006.';

-- Lectura pública como el resto del perfil. Se escribe solo si aún es null (lo comprueba
-- el trigger); RLS ya limita el `update` al perfil propio.
grant select (username) on table public.profiles to anon, authenticated;
grant update (username) on table public.profiles to authenticated;

-- Misma regla que `validateUsername` (src/lib/auth/auth-model.ts): sin espacios en los
-- extremos, sin `@` inicial y en minúsculas. Devuelve null si no cumple el formato.
create function private.normalize_username(p_raw text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when lower(regexp_replace(btrim(p_raw), '^@', '')) ~ '^[a-z0-9_]{3,30}$'
      then lower(regexp_replace(btrim(p_raw), '^@', ''))
  end;
$$;

revoke all on function private.normalize_username(text) from public;
-- El trigger de `profiles` corre con el rol de quien edita su perfil.
grant execute on function private.normalize_username(text) to authenticated;

-- Misma regla que `validateDisplayName`: espacios normalizados y de 1 a 40 caracteres.
create function private.normalize_display_name(p_raw text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when char_length(btrim(regexp_replace(p_raw, '\s+', ' ', 'g'))) between 1 and 40
      then btrim(regexp_replace(p_raw, '\s+', ' ', 'g'))
  end;
$$;

revoke all on function private.normalize_display_name(text) from public;
-- El trigger de `profiles` corre con el rol de quien edita su perfil.
grant execute on function private.normalize_display_name(text) to authenticated;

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
    -- Una vez elegido no cambia (la spec 0006 traerá el cambio con su límite).
    if old.username is not null then
      raise exception using errcode = 'P0001', message = 'jf_username_locked';
    end if;
    new.username := private.normalize_username(new.username);
    if new.username is null then
      raise exception using errcode = 'P0001', message = 'jf_invalid_username';
    end if;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Registro
-- ---------------------------------------------------------------------------

-- Con `username` en los metadatos (el registro de la app), los dos campos deben cumplir
-- las reglas: si no, la cuenta no se crea. Cualquiera puede llamar a la API con
-- metadatos arbitrarios, así que la base es la que decide. Sin `username` (cuentas
-- creadas desde el panel, o por la API con un código) el perfil se llama "Lector" hasta
-- que su dueño complete la cuenta, como en la spec 0003.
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
  chosen_name := private.normalize_display_name(new.raw_user_meta_data ->> 'display_name');
  if chosen_name is null then
    raise exception using errcode = 'P0001', message = 'jf_invalid_name';
  end if;

  begin
    insert into public.profiles (id, display_name, initials, name_chosen, username)
    values (new.id, chosen_name, private.initials_for(chosen_name), true, chosen_username);
  exception when unique_violation then
    raise exception using errcode = 'P0001', message = 'jf_username_taken';
  end;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Teléfono (privado)
-- ---------------------------------------------------------------------------

create table public.profile_contacts (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  phone text not null constraint profile_contacts_phone_format check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  updated_at timestamptz not null default now()
);

comment on table public.profile_contacts is
  'Datos de contacto privados: solo los lee y escribe su dueño (profiles es público).';

alter table public.profile_contacts enable row level security;

revoke all on table public.profile_contacts from anon, authenticated;
grant select, insert, delete on table public.profile_contacts to authenticated;
grant update (phone) on table public.profile_contacts to authenticated;

create policy "contactos: el dueño lee"
  on public.profile_contacts for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "contactos: el dueño crea"
  on public.profile_contacts for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "contactos: el dueño cambia"
  on public.profile_contacts for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "contactos: el dueño borra"
  on public.profile_contacts for delete
  to authenticated
  using (user_id = (select auth.uid()));

create trigger profile_contacts_set_updated_at
  before update on public.profile_contacts
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- 4. Entrar con `@usuario`
-- ---------------------------------------------------------------------------

-- Correo de la cuenta con ese `@usuario` (o null). Lo llama solo el servidor de la app,
-- con la clave secreta, para entrar con contraseña; el correo nunca llega al cliente.
-- Las funciones nuevas de `public` se conceden a `anon` y `authenticated` por defecto:
-- se les retira explícitamente.
create function public.login_email(p_username text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select u.email
  from public.profiles as p
  join auth.users as u on u.id = p.id
  where p.username = private.normalize_username(p_username);
$$;

revoke all on function public.login_email(text) from public, anon, authenticated;
grant execute on function public.login_email(text) to service_role;
