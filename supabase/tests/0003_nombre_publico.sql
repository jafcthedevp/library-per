-- Pruebas del nombre público (spec 0003): el registro nunca toma el nombre del correo
-- ni de los metadatos, el dueño elige su nombre y la base calcula el resto.
-- Al final DESHACE TODO (subtransacción revertida). Cada fila es un caso; `ok` debe ser true.

create or replace function pg_temp.nombre_publico_0003()
returns table (caso text, ok boolean, detalle text)
language plpgsql
as $$
declare
  casos text[] := '{}';
  oks boolean[] := '{}';
  detalles text[] := '{}';

  ana uuid := gen_random_uuid();
  otro uuid := gen_random_uuid();
  perfil public.profiles;
  n integer;
begin
  begin
    -- ---------------- Registro (como postgres, igual que Auth) ----------------
    insert into auth.users (id, email, raw_user_meta_data)
    values
      (ana, 'ana.perez@prueba.test', '{"display_name":"Impostora"}'),
      (otro, 'otro@prueba.test', '{}');

    select * into perfil from public.profiles where id = ana;
    casos := array_append(casos, 'registro: no usa el correo ni los metadatos');
    oks := oks || (perfil.display_name = 'Lector' and perfil.initials = 'L' and not perfil.name_chosen);
    detalles := array_append(detalles, format('%s / %s / %s', perfil.display_name, perfil.initials, perfil.name_chosen));

    -- ---------------- La dueña elige su nombre ----------------
    perform set_config('role', 'authenticated', true);
    perform set_config('request.jwt.claims', json_build_object('sub', ana, 'role', 'authenticated')::text, true);

    update public.profiles set display_name = '  Ana   Pérez  ' where id = ana;
    select * into perfil from public.profiles where id = ana;
    casos := array_append(casos, 'dueña: el nombre se normaliza y recalcula iniciales y name_chosen');
    oks := oks || (perfil.display_name = 'Ana Pérez' and perfil.initials = 'AP' and perfil.name_chosen);
    detalles := array_append(detalles, format('%s / %s / %s', perfil.display_name, perfil.initials, perfil.name_chosen));

    begin
      update public.profiles set display_name = '    ' where id = ana;
      casos := array_append(casos, 'nombre solo con espacios rechazado'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'nombre solo con espacios rechazado'); oks := oks || (sqlerrm = 'jf_invalid_name'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      update public.profiles set display_name = repeat('a', 41) where id = ana;
      casos := array_append(casos, 'nombre de 41 caracteres rechazado'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'nombre de 41 caracteres rechazado'); oks := oks || (sqlerrm = 'jf_invalid_name'); detalles := array_append(detalles, sqlerrm);
    end;

    update public.profiles set display_name = repeat('b', 40) where id = ana;
    get diagnostics n = row_count;
    casos := array_append(casos, 'nombre de 40 caracteres aceptado'); oks := oks || (n = 1); detalles := array_append(detalles, n::text || ' filas');

    begin
      update public.profiles set initials = 'ZZ' where id = ana;
      casos := array_append(casos, 'dueña: no escribe sus iniciales'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when insufficient_privilege then
      casos := array_append(casos, 'dueña: no escribe sus iniciales'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    begin
      update public.profiles set name_chosen = false where id = ana;
      casos := array_append(casos, 'dueña: no escribe name_chosen'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when insufficient_privilege then
      casos := array_append(casos, 'dueña: no escribe name_chosen'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    begin
      update public.profiles set role = 'author' where id = ana;
      casos := array_append(casos, 'dueña: no se asigna el rol de autor'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when insufficient_privilege then
      casos := array_append(casos, 'dueña: no se asigna el rol de autor'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    update public.profiles set display_name = 'Suplantado' where id = otro;
    get diagnostics n = row_count;
    casos := array_append(casos, 'lectora: no cambia el nombre de otro'); oks := oks || (n = 0); detalles := array_append(detalles, n::text || ' filas');

    -- ---------------- Anónimo ----------------
    perform set_config('role', 'anon', true);
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);

    begin
      update public.profiles set display_name = 'Anónimo' where id = otro;
      casos := array_append(casos, 'anónimo: no cambia nombres'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when insufficient_privilege then
      casos := array_append(casos, 'anónimo: no cambia nombres'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    perform set_config('role', 'postgres', true);
    select * into perfil from public.profiles where id = otro;
    casos := array_append(casos, 'el perfil ajeno quedó intacto');
    oks := oks || (perfil.display_name = 'Lector' and not perfil.name_chosen);
    detalles := array_append(detalles, format('%s / %s', perfil.display_name, perfil.name_chosen));

    raise exception 'jf_fin_de_pruebas';
  exception when others then
    if sqlerrm <> 'jf_fin_de_pruebas' then
      casos := array_append(casos, 'error inesperado (las pruebas se detuvieron)');
      oks := oks || false;
      detalles := array_append(detalles, sqlerrm);
    end if;
  end;

  return query
    select c, o, d
    from unnest(casos, oks, detalles) as t (c, o, d);
end;
$$;

select * from pg_temp.nombre_publico_0003();
