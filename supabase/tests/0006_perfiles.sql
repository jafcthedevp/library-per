-- Pruebas de perfiles y seguir (spec 0006, bloque 1): biografía, cambiar el `@usuario`
-- cada 30 días, nombres reservados y `follows`. Al final DESHACE TODO (subtransacción
-- revertida). Cada fila es un caso; `ok` debe ser true.

create or replace function pg_temp.perfiles_0006()
returns table (caso text, ok boolean, detalle text)
language plpgsql
as $$
declare
  casos text[] := '{}';
  oks boolean[] := '{}';
  detalles text[] := '{}';

  ana uuid := gen_random_uuid();
  beto uuid := gen_random_uuid();
  carla uuid := gen_random_uuid();
  vieja uuid := gen_random_uuid();
  nueva uuid := gen_random_uuid();
  perfil public.profiles;
  n integer;
  txt text;
begin
  begin
    -- ---------------- Registro (como postgres, igual que Auth) ----------------
    insert into auth.users (id, email, raw_user_meta_data)
    values
      (ana, 'ana@prueba.test', '{"username":"ana_0006","display_name":"Ana"}'),
      (beto, 'beto@prueba.test', '{"username":"beto_0006","display_name":"Beto"}'),
      (carla, 'carla@prueba.test', '{"username":"carla_0006","display_name":"Carla"}'),
      (vieja, 'vieja@prueba.test', '{}'),
      (nueva, 'nueva@prueba.test', '{"username":"nueva_0006","display_name":"Nueva"}');
    -- Cuentas con más de 24 horas (pueden poner enlaces), salvo `nueva`.
    update public.profiles set created_at = now() - interval '2 days' where id in (ana, beto, carla, vieja);

    select * into perfil from public.profiles where id = ana;
    casos := array_append(casos, 'registro: guarda cuándo se eligió el @usuario');
    oks := oks || (perfil.username_changed_at is not null and perfil.username_changed_at > now() - interval '1 minute' and perfil.bio is null);
    detalles := array_append(detalles, coalesce(perfil.username_changed_at::text, 'null'));

    begin
      insert into auth.users (id, email, raw_user_meta_data)
      values (gen_random_uuid(), 'admin@prueba.test', '{"username":"Admin","display_name":"Falso"}');
      casos := array_append(casos, 'registro: nombre reservado rechazado'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'registro: nombre reservado rechazado'); oks := oks || (sqlerrm = 'jf_username_reserved'); detalles := array_append(detalles, sqlerrm);
    end;

    -- ---------------- Cambiar el @usuario (como Ana) ----------------
    perform set_config('role', 'authenticated', true);
    perform set_config('request.jwt.claims', json_build_object('sub', ana, 'role', 'authenticated')::text, true);

    begin
      update public.profiles set username = 'ana_nueva' where id = ana;
      casos := array_append(casos, '@usuario: no se cambia antes de 30 días'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, '@usuario: no se cambia antes de 30 días'); oks := oks || (sqlerrm = 'jf_username_recent'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      update public.profiles set username_changed_at = now() - interval '1 year' where id = ana;
      casos := array_append(casos, '@usuario: la fecha del cambio no la escribe el cliente'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when insufficient_privilege then
      casos := array_append(casos, '@usuario: la fecha del cambio no la escribe el cliente'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    perform set_config('role', 'postgres', true);
    update public.profiles set username_changed_at = now() - interval '31 days' where id = ana;
    perform set_config('role', 'authenticated', true);

    begin
      update public.profiles set username = 'soporte' where id = ana;
      casos := array_append(casos, '@usuario: no se cambia a un nombre reservado'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, '@usuario: no se cambia a un nombre reservado'); oks := oks || (sqlerrm = 'jf_username_reserved'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      update public.profiles set username = 'BETO_0006' where id = ana;
      casos := array_append(casos, '@usuario: no se cambia a uno ocupado'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when unique_violation then
      casos := array_append(casos, '@usuario: no se cambia a uno ocupado'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    update public.profiles set username = ' @Ana_Nueva ' where id = ana;
    select * into perfil from public.profiles where id = ana;
    casos := array_append(casos, '@usuario: a los 30 días se cambia (normalizado) y se renueva la fecha');
    oks := oks || (perfil.username = 'ana_nueva' and perfil.username_changed_at > now() - interval '1 minute');
    detalles := array_append(detalles, format('%s / %s', perfil.username, perfil.username_changed_at));

    begin
      update public.profiles set username = 'ana_otra' where id = ana;
      casos := array_append(casos, '@usuario: tras cambiarlo, otros 30 días'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, '@usuario: tras cambiarlo, otros 30 días'); oks := oks || (sqlerrm = 'jf_username_recent'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      update public.profiles set username = 'robado_0006' where id = beto;
      get diagnostics n = row_count;
      casos := array_append(casos, '@usuario: nadie cambia el de otro'); oks := oks || (n = 0); detalles := array_append(detalles, n::text);
    exception when others then
      casos := array_append(casos, '@usuario: nadie cambia el de otro'); oks := oks || false; detalles := array_append(detalles, sqlerrm);
    end;

    -- ---------------- Biografía ----------------
    update public.profiles set bio = E'  Leo poesía de noche.\n ' where id = ana;
    select bio into txt from public.profiles where id = ana;
    casos := array_append(casos, 'biografía: se guarda recortada'); oks := oks || (txt = 'Leo poesía de noche.'); detalles := array_append(detalles, coalesce(txt, 'null'));

    update public.profiles set bio = '   ' where id = ana;
    select bio into txt from public.profiles where id = ana;
    casos := array_append(casos, 'biografía: vacía queda sin biografía'); oks := oks || (txt is null); detalles := array_append(detalles, coalesce(txt, 'null'));

    begin
      update public.profiles set bio = repeat('a', 161) where id = ana;
      casos := array_append(casos, 'biografía: más de 160 caracteres rechazada'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'biografía: más de 160 caracteres rechazada'); oks := oks || (sqlerrm = 'jf_invalid_bio'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      update public.profiles set bio = 'https://a.pe https://b.pe www.c.pe' where id = ana;
      casos := array_append(casos, 'biografía: más de 2 enlaces rechazada'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'biografía: más de 2 enlaces rechazada'); oks := oks || (sqlerrm = 'jf_too_many_links'); detalles := array_append(detalles, sqlerrm);
    end;

    perform set_config('request.jwt.claims', json_build_object('sub', nueva, 'role', 'authenticated')::text, true);
    begin
      update public.profiles set bio = 'Mira https://es.wikisource.org' where id = nueva;
      casos := array_append(casos, 'biografía: una cuenta nueva no pone enlaces'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'biografía: una cuenta nueva no pone enlaces'); oks := oks || (sqlerrm = 'jf_links_new_account'); detalles := array_append(detalles, sqlerrm);
    end;

    -- ---------------- Completar una cuenta anterior ----------------
    perform set_config('request.jwt.claims', json_build_object('sub', vieja, 'role', 'authenticated')::text, true);
    begin
      update public.profiles set username = 'moderador' where id = vieja;
      casos := array_append(casos, 'completar: nombre reservado rechazado'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'completar: nombre reservado rechazado'); oks := oks || (sqlerrm = 'jf_username_reserved'); detalles := array_append(detalles, sqlerrm);
    end;

    -- ---------------- Seguir ----------------
    begin
      insert into public.follows (followee_id) values (ana);
      casos := array_append(casos, 'seguir: sin @usuario no se sigue'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'seguir: sin @usuario no se sigue'); oks := oks || (sqlerrm = 'jf_username_required'); detalles := array_append(detalles, sqlerrm);
    end;

    perform set_config('request.jwt.claims', json_build_object('sub', beto, 'role', 'authenticated')::text, true);
    insert into public.follows (followee_id) values (ana);
    select count(*) into n from public.follows where follower_id = beto and followee_id = ana;
    casos := array_append(casos, 'seguir: Beto sigue a Ana a su nombre'); oks := oks || (n = 1); detalles := array_append(detalles, n::text);

    begin
      insert into public.follows (followee_id) values (ana);
      casos := array_append(casos, 'seguir: no se sigue dos veces'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when unique_violation then
      casos := array_append(casos, 'seguir: no se sigue dos veces'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    begin
      insert into public.follows (followee_id) values (beto);
      casos := array_append(casos, 'seguir: nadie se sigue a sí mismo'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'seguir: nadie se sigue a sí mismo'); oks := oks || (sqlerrm = 'jf_cannot_follow_self'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      insert into public.follows (followee_id) values (vieja);
      casos := array_append(casos, 'seguir: no se sigue a una cuenta sin @usuario'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'seguir: no se sigue a una cuenta sin @usuario'); oks := oks || (sqlerrm = 'jf_target_unavailable'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      insert into public.follows (follower_id, followee_id) values (carla, ana);
      casos := array_append(casos, 'seguir: no se sigue a nombre de otro'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when insufficient_privilege then
      casos := array_append(casos, 'seguir: no se sigue a nombre de otro'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    -- Carla sigue a Ana; Beto no puede deshacerlo.
    perform set_config('request.jwt.claims', json_build_object('sub', carla, 'role', 'authenticated')::text, true);
    insert into public.follows (followee_id) values (ana);
    perform set_config('request.jwt.claims', json_build_object('sub', beto, 'role', 'authenticated')::text, true);
    delete from public.follows where follower_id = carla;
    get diagnostics n = row_count;
    casos := array_append(casos, 'seguir: nadie deja de seguir por otro'); oks := oks || (n = 0); detalles := array_append(detalles, n::text);

    -- ---------------- Anónimo ----------------
    perform set_config('role', 'anon', true);
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    select count(*) into n from public.follows where followee_id = ana;
    casos := array_append(casos, 'anónimo: lee los seguidores'); oks := oks || (n = 2); detalles := array_append(detalles, n::text);

    select bio into txt from public.profiles where id = ana;
    casos := array_append(casos, 'anónimo: lee la biografía (vacía aquí)'); oks := oks || (txt is null); detalles := array_append(detalles, coalesce(txt, 'null'));

    begin
      insert into public.follows (followee_id) values (ana);
      casos := array_append(casos, 'anónimo: no sigue'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when insufficient_privilege then
      casos := array_append(casos, 'anónimo: no sigue'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    -- ---------------- Dejar de seguir y límite ----------------
    perform set_config('role', 'authenticated', true);
    perform set_config('request.jwt.claims', json_build_object('sub', beto, 'role', 'authenticated')::text, true);
    delete from public.follows where follower_id = beto and followee_id = ana;
    get diagnostics n = row_count;
    casos := array_append(casos, 'seguir: Beto deja de seguir a Ana'); oks := oks || (n = 1); detalles := array_append(detalles, n::text);

    -- 100 seguimientos de Beto en la última hora (como postgres, sin el trigger).
    perform set_config('role', 'postgres', true);
    insert into auth.users (id, email, raw_user_meta_data)
    select gen_random_uuid(), format('masa%s@prueba.test', i), '{}'
    from generate_series(1, 100) as i;
    insert into public.follows (follower_id, followee_id)
    select beto, p.id from public.profiles p
    join auth.users u on u.id = p.id
    where u.email like 'masa%@prueba.test';
    perform set_config('role', 'authenticated', true);
    begin
      insert into public.follows (followee_id) values (ana);
      casos := array_append(casos, 'seguir: más de 100 por hora rechazado'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'seguir: más de 100 por hora rechazado'); oks := oks || (sqlerrm = 'jf_rate_limited'); detalles := array_append(detalles, sqlerrm);
    end;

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

select * from pg_temp.perfiles_0006();
