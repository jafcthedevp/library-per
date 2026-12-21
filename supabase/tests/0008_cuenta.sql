-- Pruebas de la cuenta con contraseña (spec 0008): el registro con `@usuario` y nombre,
-- elegir el `@usuario` una sola vez, el teléfono privado y `login_email` solo para la
-- clave secreta. Al final DESHACE TODO (subtransacción revertida). Cada fila es un caso;
-- `ok` debe ser true.

create or replace function pg_temp.cuenta_0008()
returns table (caso text, ok boolean, detalle text)
language plpgsql
as $$
declare
  casos text[] := '{}';
  oks boolean[] := '{}';
  detalles text[] := '{}';

  ana uuid := gen_random_uuid();
  beto uuid := gen_random_uuid();
  vieja uuid := gen_random_uuid();
  perfil public.profiles;
  n integer;
  txt text;
begin
  begin
    -- ---------------- Registro (como postgres, igual que Auth) ----------------
    insert into auth.users (id, email, raw_user_meta_data)
    values (ana, 'ana@prueba.test', '{"username":" @Ana_P ","display_name":"  Ana   Pérez "}');
    select * into perfil from public.profiles where id = ana;
    casos := array_append(casos, 'registro: @usuario en minúsculas y nombre normalizado');
    oks := oks || (perfil.username = 'ana_p' and perfil.display_name = 'Ana Pérez' and perfil.initials = 'AP' and perfil.name_chosen);
    detalles := array_append(detalles, format('%s / %s / %s / %s', perfil.username, perfil.display_name, perfil.initials, perfil.name_chosen));

    begin
      insert into auth.users (id, email, raw_user_meta_data)
      values (gen_random_uuid(), 'copia@prueba.test', '{"username":"ANA_P","display_name":"Copia"}');
      casos := array_append(casos, 'registro: @usuario ocupado (otras mayúsculas) rechazado'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'registro: @usuario ocupado (otras mayúsculas) rechazado'); oks := oks || (sqlerrm = 'jf_username_taken'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      insert into auth.users (id, email, raw_user_meta_data)
      values (gen_random_uuid(), 'corto@prueba.test', '{"username":"ab","display_name":"Corto"}');
      casos := array_append(casos, 'registro: @usuario de 2 caracteres rechazado'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'registro: @usuario de 2 caracteres rechazado'); oks := oks || (sqlerrm = 'jf_invalid_username'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      insert into auth.users (id, email, raw_user_meta_data)
      values (gen_random_uuid(), 'guion@prueba.test', '{"username":"ana-p","display_name":"Guion"}');
      casos := array_append(casos, 'registro: @usuario con guion rechazado'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'registro: @usuario con guion rechazado'); oks := oks || (sqlerrm = 'jf_invalid_username'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      insert into auth.users (id, email, raw_user_meta_data)
      values (gen_random_uuid(), 'sin-nombre@prueba.test', '{"username":"sin_nombre","display_name":"   "}');
      casos := array_append(casos, 'registro: con @usuario y sin nombre rechazado'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'registro: con @usuario y sin nombre rechazado'); oks := oks || (sqlerrm = 'jf_invalid_name'); detalles := array_append(detalles, sqlerrm);
    end;

    insert into auth.users (id, email, raw_user_meta_data)
    values
      (beto, 'beto@prueba.test', '{"username":"beto","display_name":"Beto"}'),
      (vieja, 'vieja@prueba.test', '{"display_name":"Impostora"}');
    select * into perfil from public.profiles where id = vieja;
    casos := array_append(casos, 'registro sin @usuario: perfil "Lector" sin @usuario');
    oks := oks || (perfil.username is null and perfil.display_name = 'Lector' and not perfil.name_chosen);
    detalles := array_append(detalles, format('%s / %s / %s', perfil.username, perfil.display_name, perfil.name_chosen));

    -- ---------------- Completar la cuenta ----------------
    perform set_config('role', 'authenticated', true);
    perform set_config('request.jwt.claims', json_build_object('sub', vieja, 'role', 'authenticated')::text, true);

    begin
      update public.profiles set username = 'no vale' where id = vieja;
      casos := array_append(casos, 'completar: @usuario con espacio rechazado'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'completar: @usuario con espacio rechazado'); oks := oks || (sqlerrm = 'jf_invalid_username'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      update public.profiles set username = 'Beto' where id = vieja;
      casos := array_append(casos, 'completar: @usuario ocupado rechazado'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when unique_violation then
      casos := array_append(casos, 'completar: @usuario ocupado rechazado'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    update public.profiles set username = '@Vieja_1' where id = vieja;
    select username into txt from public.profiles where id = vieja;
    casos := array_append(casos, 'completar: elige su @usuario'); oks := oks || (txt = 'vieja_1'); detalles := array_append(detalles, coalesce(txt, 'null'));

    begin
      update public.profiles set username = 'otra_vez' where id = vieja;
      casos := array_append(casos, 'completar: recién elegido no se cambia (spec 0006: 30 días)'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'completar: recién elegido no se cambia (spec 0006: 30 días)'); oks := oks || (sqlerrm = 'jf_username_recent'); detalles := array_append(detalles, sqlerrm);
    end;

    update public.profiles set username = 'ajeno' where id = ana;
    get diagnostics n = row_count;
    casos := array_append(casos, 'nadie cambia el @usuario de otro'); oks := oks || (n = 0); detalles := array_append(detalles, n::text || ' filas');

    -- ---------------- Teléfono ----------------
    perform set_config('request.jwt.claims', json_build_object('sub', ana, 'role', 'authenticated')::text, true);
    insert into public.profile_contacts (user_id, phone) values (ana, '+51987654321');
    get diagnostics n = row_count;
    casos := array_append(casos, 'teléfono: la dueña lo guarda'); oks := oks || (n = 1); detalles := array_append(detalles, n::text || ' filas');

    -- Como lo envía PostgREST con `upsert` (on conflict actualiza todas las columnas).
    insert into public.profile_contacts (user_id, phone) values (ana, '+51912345678')
      on conflict (user_id) do update set user_id = excluded.user_id, phone = excluded.phone;
    select phone into txt from public.profile_contacts where user_id = ana;
    casos := array_append(casos, 'teléfono: la dueña lo reemplaza con upsert'); oks := oks || (txt = '+51912345678'); detalles := array_append(detalles, coalesce(txt, 'null'));

    begin
      update public.profile_contacts set phone = '987654321' where user_id = ana;
      casos := array_append(casos, 'teléfono: sin formato internacional rechazado'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when check_violation then
      casos := array_append(casos, 'teléfono: sin formato internacional rechazado'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    perform set_config('request.jwt.claims', json_build_object('sub', beto, 'role', 'authenticated')::text, true);
    select count(*) into n from public.profile_contacts;
    casos := array_append(casos, 'teléfono: otro usuario no lo lee'); oks := oks || (n = 0); detalles := array_append(detalles, n::text);

    update public.profile_contacts set phone = '+51911111111' where user_id = ana;
    get diagnostics n = row_count;
    casos := array_append(casos, 'teléfono: otro usuario no lo cambia'); oks := oks || (n = 0); detalles := array_append(detalles, n::text || ' filas');

    delete from public.profile_contacts where user_id = ana;
    get diagnostics n = row_count;
    casos := array_append(casos, 'teléfono: otro usuario no lo borra'); oks := oks || (n = 0); detalles := array_append(detalles, n::text || ' filas');

    begin
      insert into public.profile_contacts (user_id, phone) values (vieja, '+51922222222');
      casos := array_append(casos, 'teléfono: nadie lo guarda a nombre de otro'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when insufficient_privilege then
      casos := array_append(casos, 'teléfono: nadie lo guarda a nombre de otro'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    begin
      perform public.login_email('ana_p');
      casos := array_append(casos, 'login_email: rechazado con sesión'); oks := oks || false; detalles := array_append(detalles, 'se ejecutó');
    exception when insufficient_privilege then
      casos := array_append(casos, 'login_email: rechazado con sesión'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    -- ---------------- Anónimo ----------------
    perform set_config('role', 'anon', true);
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);

    select username into txt from public.profiles where id = ana;
    casos := array_append(casos, 'anónimo: lee el @usuario'); oks := oks || (txt = 'ana_p'); detalles := array_append(detalles, coalesce(txt, 'null'));

    begin
      select count(*) into n from public.profile_contacts;
      casos := array_append(casos, 'anónimo: no lee teléfonos'); oks := oks || false; detalles := array_append(detalles, n::text);
    exception when insufficient_privilege then
      casos := array_append(casos, 'anónimo: no lee teléfonos'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    begin
      perform public.login_email('ana_p');
      casos := array_append(casos, 'login_email: rechazado al anónimo'); oks := oks || false; detalles := array_append(detalles, 'se ejecutó');
    exception when insufficient_privilege then
      casos := array_append(casos, 'login_email: rechazado al anónimo'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    -- ---------------- Clave secreta ----------------
    perform set_config('role', 'service_role', true);
    perform set_config('request.jwt.claims', '{"role":"service_role"}', true);

    txt := public.login_email(' @ANA_P ');
    casos := array_append(casos, 'login_email: correo del @usuario (normalizado)'); oks := oks || (txt = 'ana@prueba.test'); detalles := array_append(detalles, coalesce(txt, 'null'));

    txt := public.login_email('nadie_aqui');
    casos := array_append(casos, 'login_email: null si no existe'); oks := oks || (txt is null); detalles := array_append(detalles, coalesce(txt, 'null'));

    perform set_config('role', 'postgres', true);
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

select * from pg_temp.cuenta_0008();
