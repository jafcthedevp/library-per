-- Pruebas del guardado automático del Estudio (spec 0004, bloque 3): `save_chapter` guarda
-- un borrador en su fila y un publicado en sus cambios sin publicar, rechaza una versión
-- vieja (concurrencia optimista) y solo deja guardar al dueño.
-- Dentro de una transacción `now()` no cambia, así que una versión vieja se simula con una
-- fecha pasada. Al final DESHACE TODO (subtransacción revertida). Cada fila es un caso.

create or replace function pg_temp.guardar_capitulo_0004()
returns table (caso text, ok boolean, detalle text)
language plpgsql
as $$
declare
  casos text[] := '{}';
  oks boolean[] := '{}';
  detalles text[] := '{}';

  autor uuid := gen_random_uuid();
  otro_autor uuid := gen_random_uuid();
  lector uuid := gen_random_uuid();

  vieja constant timestamptz := '2000-01-01T00:00:00Z';
  texto constant jsonb := '[{"kind":"paragraph","text":"Hola mundo"},{"kind":"scene-break"},{"kind":"paragraph","text":"Adiós"}]';
  cambio constant jsonb := '[{"kind":"paragraph","text":"Texto nuevo sin publicar"}]';

  libro_slug text;
  cap uuid;
  version timestamptz;
  guardado timestamptz;
  txt text;
  n integer;
begin
  begin
    -- ---------------- Preparación (como postgres) ----------------
    insert into auth.users (id, email, raw_user_meta_data)
    values
      (autor, 'autor@prueba.test', '{}'),
      (otro_autor, 'otro-autor@prueba.test', '{}'),
      (lector, 'lector@prueba.test', '{}');
    update public.profiles set role = 'author' where id in (autor, otro_autor);

    perform set_config('role', 'authenticated', true);
    perform set_config('request.jwt.claims', json_build_object('sub', autor, 'role', 'authenticated')::text, true);

    libro_slug := public.create_own_book('Libro de prueba', 'Gancho', 'Sinopsis', 'Romance', '#8C2F39', 'zz-guardar-prueba');
    select c.id, c.updated_at into cap, version
    from public.chapters c join public.books b on b.id = c.book_id
    where b.slug = libro_slug and c.number = 1;

    -- ---------------- Borrador: se guarda en su fila ----------------
    guardado := public.save_chapter(cap, 'Primer título', texto, version);
    select title, word_count into txt, n from public.chapters where id = cap;
    casos := array_append(casos, 'autor: guarda su borrador con la versión que vio'); oks := oks || (txt = 'Primer título' and n = 3); detalles := array_append(detalles, format('%s / %s palabras', txt, n));

    select updated_at into version from public.chapters where id = cap;
    casos := array_append(casos, 'autor: el guardado devuelve la nueva versión de la fila'); oks := oks || (guardado = version); detalles := array_append(detalles, guardado::text);

    begin
      perform public.save_chapter(cap, 'Pisado', '[]', vieja);
      casos := array_append(casos, 'autor: una versión vieja del borrador no lo pisa'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      select title into txt from public.chapters where id = cap;
      casos := array_append(casos, 'autor: una versión vieja del borrador no lo pisa'); oks := oks || (sqlerrm = 'jf_stale_chapter' and txt = 'Primer título'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      perform public.save_chapter(cap, 'Inválido', '[{"kind":"paragraph"}]', version);
      casos := array_append(casos, 'autor: no guarda bloques inválidos'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'autor: no guarda bloques inválidos'); oks := oks || (sqlerrm like 'jf_invalid_blocks%'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      perform public.save_chapter(cap, '', texto, version);
      casos := array_append(casos, 'autor: no guarda un título vacío'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when check_violation then
      casos := array_append(casos, 'autor: no guarda un título vacío'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    -- ---------------- Nadie más guarda ----------------
    perform set_config('request.jwt.claims', json_build_object('sub', otro_autor, 'role', 'authenticated')::text, true);
    begin
      perform public.save_chapter(cap, 'Ajeno', texto, version);
      casos := array_append(casos, 'otro autor: no guarda un capítulo ajeno'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'otro autor: no guarda un capítulo ajeno'); oks := oks || (sqlerrm = 'jf_not_owner'); detalles := array_append(detalles, sqlerrm);
    end;

    perform set_config('request.jwt.claims', json_build_object('sub', lector, 'role', 'authenticated')::text, true);
    begin
      perform public.save_chapter(cap, 'Ajeno', texto, version);
      casos := array_append(casos, 'lector: no guarda'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'lector: no guarda'); oks := oks || (sqlerrm = 'jf_not_owner'); detalles := array_append(detalles, sqlerrm);
    end;

    perform set_config('role', 'anon', true);
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    begin
      perform public.save_chapter(cap, 'Ajeno', texto, version);
      casos := array_append(casos, 'anónimo: no puede llamar a save_chapter'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when insufficient_privilege then
      casos := array_append(casos, 'anónimo: no puede llamar a save_chapter'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    -- ---------------- Publicado: se guarda en los cambios sin publicar ----------------
    perform set_config('role', 'authenticated', true);
    perform set_config('request.jwt.claims', json_build_object('sub', autor, 'role', 'authenticated')::text, true);
    perform public.publish_chapter(cap);
    select updated_at into version from public.chapters where id = cap;

    begin
      perform public.save_chapter(cap, 'Pisado', cambio, vieja);
      casos := array_append(casos, 'autor: una versión vieja del publicado no crea cambios'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      select count(*) into n from public.chapter_drafts where chapter_id = cap;
      casos := array_append(casos, 'autor: una versión vieja del publicado no crea cambios'); oks := oks || (sqlerrm = 'jf_stale_chapter' and n = 0); detalles := array_append(detalles, sqlerrm);
    end;

    guardado := public.save_chapter(cap, 'Título nuevo', cambio, version);
    select title into txt from public.chapter_drafts where chapter_id = cap;
    casos := array_append(casos, 'autor: el primer guardado de un publicado crea sus cambios sin publicar'); oks := oks || (txt = 'Título nuevo'); detalles := array_append(detalles, coalesce(txt, 'sin cambios'));

    select updated_at into version from public.chapter_drafts where chapter_id = cap;
    casos := array_append(casos, 'autor: devuelve la versión de los cambios sin publicar'); oks := oks || (guardado = version); detalles := array_append(detalles, guardado::text);

    select title into txt from public.chapters where id = cap;
    casos := array_append(casos, 'autor: el capítulo publicado no cambia al guardar'); oks := oks || (txt = 'Primer título'); detalles := array_append(detalles, txt);

    perform public.save_chapter(cap, 'Título corregido', cambio, version);
    select title into txt from public.chapter_drafts where chapter_id = cap;
    casos := array_append(casos, 'autor: los siguientes guardados actualizan los cambios sin publicar'); oks := oks || (txt = 'Título corregido'); detalles := array_append(detalles, txt);

    begin
      perform public.save_chapter(cap, 'Pisado', cambio, vieja);
      casos := array_append(casos, 'autor: una versión vieja no pisa los cambios sin publicar'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      select title into txt from public.chapter_drafts where chapter_id = cap;
      casos := array_append(casos, 'autor: una versión vieja no pisa los cambios sin publicar'); oks := oks || (sqlerrm = 'jf_stale_chapter' and txt = 'Título corregido'); detalles := array_append(detalles, sqlerrm);
    end;

    -- Otra pestaña publicó los cambios: los cambios sin publicar ya no existen.
    perform public.publish_chapter(cap);
    begin
      perform public.save_chapter(cap, 'Pisado', cambio, vieja);
      casos := array_append(casos, 'autor: tras publicar en otra pestaña, una versión vieja se rechaza'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      select count(*) into n from public.chapter_drafts where chapter_id = cap;
      casos := array_append(casos, 'autor: tras publicar en otra pestaña, una versión vieja se rechaza'); oks := oks || (sqlerrm = 'jf_stale_chapter' and n = 0); detalles := array_append(detalles, sqlerrm);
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

select * from pg_temp.guardar_capitulo_0004();
