-- 0003 · Nombre público
--
-- Los perfiles son públicos, así que el nombre nunca sale del correo ni de los metadatos
-- del registro (cualquiera puede enviar metadatos arbitrarios llamando a la API): todo
-- perfil nuevo se llama "Lector" hasta que su dueño elige un nombre en la app.
--
-- Al cambiar el nombre, la base lo normaliza (espacios), exige 1–40 caracteres,
-- recalcula las iniciales y marca `name_chosen`. El cliente ya no puede escribir las
-- iniciales; `name_chosen` y `role` nunca se escriben desde la API.

alter table public.profiles
  add column name_chosen boolean not null default false;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, initials)
  values (new.id, 'Lector', private.initials_for('Lector'));
  return new;
end;
$$;

create function private.profiles_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.display_name is distinct from old.display_name then
    new.display_name := btrim(regexp_replace(new.display_name, '\s+', ' ', 'g'));
    if char_length(new.display_name) not between 1 and 40 then
      raise exception using errcode = 'P0001', message = 'jf_invalid_name';
    end if;
    new.initials := private.initials_for(new.display_name);
    new.name_chosen := true;
  end if;
  return new;
end;
$$;

revoke all on function private.profiles_before_update() from public;

create trigger profiles_before_update
  before update on public.profiles
  for each row execute function private.profiles_before_update();

revoke update (initials) on table public.profiles from authenticated;
