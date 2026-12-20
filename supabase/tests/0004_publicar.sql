-- Pruebas de publicar y descartar desde el editor (spec 0004, bloque 4): `publish_chapter`
-- comprueba la versión que guardó el editor y devuelve la nueva; descartar borra los
-- cambios sin publicar solo al dueño.
-- Dentro de una transacción `now()` no cambia, así que una versión vieja se simula con una
-- fecha pasada. Al final DESHACE TODO (subtransacción revertida). Cada fila es un caso.

create or replace function pg_temp.publicar_0004()
returns table (caso text, ok boolean, detalle text)
language plpgsql
as $$
declare
  casos text[] := '{}';
  oks boolean[] := '{}';
  detalles text[] := '{}';

  autor uuid := gen_random_uuid();
  otro_autor uuid := gen_random_uuid();

  vieja constant timestamptz := '2000-01-01T00:00:00Z';
  texto constant jsonb := '[{"kind":"paragraph","text":"Hola mundo"}]';
  cambio constant jsonb := '[{"kind":"paragraph","text":"Texto nuevo"}]';

  libro_slug text;
  cap uuid;
  version timestamptz;
  devuelta timestamptz;
  txt text;
  n integer;
begin
  begin
    -- ---------------- Preparación (como postgres) ----------------
    insert into auth.users (id, email, raw_user_meta_data)
    values
      (autor, 'autor@prueba.test', '{}'),
      (otro_autor, 'otro-autor@prueba.test', '{}');
    update public.profiles set role = 'author' where id in (autor, otro_autor);

    perform set_config('role', 'authenticated', true);
    perform set_config('request.jwt.claims', json_build_object('sub', autor, 'role', 'authenticated')::text, true);

    libro_slug := public.create_own_book('Libro de prueba', 'Gancho', 'Sinopsis', 'Romance', '#8C2F39', 'zz-publicar-prueba');
    select c.id, c.updated_at into cap, version
    from public.chapters c join public.books b on b.id = c.book_id
    where b.slug = libro_slug and c.number = 1;
    version := public.save_chapter(cap, 'Primer título', texto, version);

    -- ---------------- Publicar un borrador ----------------
    begin
      perform public.publish_chapter(cap, vieja);
      casos := array_append(casos, 'autor: una versión vieja del borrador no se publica'); oks := oks || false; detalles := array_append(detalles, 'se publicó');
    exception when others then
      select status::text into txt from public.chapters where id = cap;
      casos := array_append(casos, 'autor: una versión vieja del borrador no se publica'); oks := oks || (sqlerrm = 'jf_stale_chapter' and txt = 'borrador'); detalles := array_append(detalles, sqlerrm);
    end;

    devuelta := public.publish_chapter(cap, version);
    select status::text, updated_at into txt, version from public.chapters where id = cap;
    casos := array_append(casos, 'autor: publica el borrador que guardó y recibe la versión nueva'); oks := oks || (txt = 'publicado' and devuelta = version); detalles := array_append(detalles, format('%s / %s', txt, devuelta));

    -- ---------------- Publicar cambios ----------------
    begin
      perform public.publish_chapter(cap, version);
      casos := array_append(casos, 'autor: sin cambios guardados, publicar con versión es un conflicto'); oks := oks || false; detalles := array_append(detalles, 'se publicó');
    exception when others then
      casos := array_append(casos, 'autor: sin cambios guardados, publicar con versión es un conflicto'); oks := oks || (sqlerrm = 'jf_stale_chapter'); detalles := array_append(detalles, sqlerrm);
    end;

    version := public.save_chapter(cap, 'Título nuevo', cambio, version);

    begin
      perform public.publish_chapter(cap, vieja);
      casos := array_append(casos, 'autor: una versión vieja de los cambios no se publica'); oks := oks || false; detalles := array_append(detalles, 'se publicó');
    exception when others then
      select count(*) into n from public.chapter_drafts where chapter_id = cap;
      select title into txt from public.chapters where id = cap;
      casos := array_append(casos, 'autor: una versión vieja de los cambios no se publica'); oks := oks || (sqlerrm = 'jf_stale_chapter' and n = 1 and txt = 'Primer título'); detalles := array_append(detalles, sqlerrm);
    end;

    devuelta := public.publish_chapter(cap, version);
    select title, updated_at into txt, version from public.chapters where id = cap;
    select count(*) into n from public.chapter_drafts where chapter_id = cap;
    casos := array_append(casos, 'autor: publica los cambios que guardó y recibe la versión nueva'); oks := oks || (txt = 'Título nuevo' and n = 0 and devuelta = version); detalles := array_append(detalles, format('%s / %s pendientes', txt, n));

    -- ---------------- Descartar ----------------
    perform public.save_chapter(cap, 'Otro cambio', cambio, version);

    perform set_config('request.jwt.claims', json_build_object('sub', otro_autor, 'role', 'authenticated')::text, true);
    delete from public.chapter_drafts where chapter_id = cap;
    get diagnostics n = row_count;
    casos := array_append(casos, 'otro autor: no descarta cambios ajenos'); oks := oks || (n = 0); detalles := array_append(detalles, n::text || ' filas');

    perform set_config('request.jwt.claims', json_build_object('sub', autor, 'role', 'authenticated')::text, true);
    delete from public.chapter_drafts where chapter_id = cap;
    get diagnostics n = row_count;
    select title into txt from public.chapters where id = cap;
    casos := array_append(casos, 'autor: descarta sus cambios y queda lo publicado'); oks := oks || (n = 1 and txt = 'Título nuevo'); detalles := array_append(detalles, n::text || ' filas');

    perform set_config('role', 'anon', true);
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    begin
      perform public.publish_chapter(cap, version);
      casos := array_append(casos, 'anónimo: no puede llamar a publish_chapter'); oks := oks || false; detalles := array_append(detalles, 'se publicó');
    exception when insufficient_privilege then
      casos := array_append(casos, 'anónimo: no puede llamar a publish_chapter'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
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

select * from pg_temp.publicar_0004();
