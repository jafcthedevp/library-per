-- Pruebas del Estudio para escribir y publicar (spec 0004, parte 1): libros ocultos hasta
-- publicar, capítulos por dueño, cambios sin publicar privados, crear libros y capítulos,
-- publicar y borrar solo el último borrador.
-- Al final DESHACE TODO (subtransacción revertida). Cada fila es un caso; `ok` debe ser true.

create or replace function pg_temp.estudio_0004()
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

  slug1 text;
  slug2 text;
  libro uuid;
  pos1 integer;
  pos2 integer;
  cap1 uuid;
  cap2 uuid;
  num integer;
  n integer;
  txt text;
  ok_flag boolean;
begin
  begin
    -- ---------------- Preparación (como postgres) ----------------
    insert into auth.users (id, email, raw_user_meta_data)
    values
      (autor, 'autor@prueba.test', '{}'),
      (otro_autor, 'otro-autor@prueba.test', '{}'),
      (lector, 'lector@prueba.test', '{}');
    update public.profiles set role = 'author' where id in (autor, otro_autor);

    select private.count_words('[{"kind":"paragraph","text":"Hola mundo"},{"kind":"scene-break"}]') into n;
    casos := array_append(casos, 'count_words: el separador de escena cuenta 0 palabras'); oks := oks || (n = 2); detalles := array_append(detalles, n::text);

    -- ---------------- Crear libros ----------------
    perform set_config('role', 'authenticated', true);
    perform set_config('request.jwt.claims', json_build_object('sub', autor, 'role', 'authenticated')::text, true);

    slug1 := public.create_own_book('Libro de prueba', 'Gancho', 'Sinopsis', 'Romance', '#8C2F39', 'zz-estudio-prueba');
    casos := array_append(casos, 'autor: crea un libro con el slug propuesto'); oks := oks || (slug1 = 'zz-estudio-prueba'); detalles := array_append(detalles, slug1);

    slug2 := public.create_own_book('Otro libro', 'Gancho', 'Sinopsis', 'Historias', '#8C2F39', 'zz-estudio-prueba');
    casos := array_append(casos, 'autor: un slug ocupado recibe sufijo'); oks := oks || (slug2 = 'zz-estudio-prueba-2'); detalles := array_append(detalles, slug2);

    select id, position into libro, pos1 from public.books where slug = slug1;
    select position into pos2 from public.books where slug = slug2;
    casos := array_append(casos, 'autor: el libro nuevo va al final del estante'); oks := oks || (pos2 = pos1 + 1); detalles := array_append(detalles, format('%s → %s', pos1, pos2));

    select count(*) into n from public.books where slug = slug1 and owner_id = autor and shelf = 'mine';
    casos := array_append(casos, 'autor: el libro queda a su nombre'); oks := oks || (n = 1); detalles := array_append(detalles, n::text);

    select id into cap1 from public.chapters where book_id = libro and number = 1 and status = 'borrador' and title = 'Capítulo 1';
    casos := array_append(casos, 'autor: el libro nace con su capítulo 1 en borrador'); oks := oks || (cap1 is not null); detalles := array_append(detalles, coalesce(cap1::text, 'sin capítulo'));

    -- Lector y anónimo no crean libros.
    perform set_config('request.jwt.claims', json_build_object('sub', lector, 'role', 'authenticated')::text, true);
    begin
      perform public.create_own_book('Intruso', 'Gancho', 'Sinopsis', 'Romance', '#8C2F39', 'zz-intruso');
      casos := array_append(casos, 'lector: no crea libros'); oks := oks || false; detalles := array_append(detalles, 'se creó');
    exception when others then
      casos := array_append(casos, 'lector: no crea libros'); oks := oks || (sqlerrm = 'jf_author_only'); detalles := array_append(detalles, sqlerrm);
    end;

    perform set_config('role', 'anon', true);
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    begin
      perform public.create_own_book('Intruso', 'Gancho', 'Sinopsis', 'Romance', '#8C2F39', 'zz-intruso');
      casos := array_append(casos, 'anónimo: no puede llamar a create_own_book'); oks := oks || false; detalles := array_append(detalles, 'se creó');
    exception when insufficient_privilege then
      casos := array_append(casos, 'anónimo: no puede llamar a create_own_book'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    -- ---------------- Libro oculto hasta publicar ----------------
    select count(*) into n from public.books where slug = slug1;
    casos := array_append(casos, 'anónimo: no ve un libro sin capítulos publicados'); oks := oks || (n = 0); detalles := array_append(detalles, n::text);

    perform set_config('role', 'authenticated', true);
    perform set_config('request.jwt.claims', json_build_object('sub', lector, 'role', 'authenticated')::text, true);
    select count(*) into n from public.books where slug = slug1;
    casos := array_append(casos, 'lector: no ve un libro sin capítulos publicados'); oks := oks || (n = 0); detalles := array_append(detalles, n::text);

    perform set_config('request.jwt.claims', json_build_object('sub', otro_autor, 'role', 'authenticated')::text, true);
    select count(*) into n from public.books where slug = slug1;
    casos := array_append(casos, 'otro autor: no ve un libro ajeno sin publicar'); oks := oks || (n = 0); detalles := array_append(detalles, n::text);

    select count(*) into n from public.chapters where book_id = libro;
    casos := array_append(casos, 'otro autor: no lee los borradores de un libro ajeno'); oks := oks || (n = 0); detalles := array_append(detalles, n::text);

    begin
      perform public.create_own_chapter(slug1);
      casos := array_append(casos, 'otro autor: no añade capítulos a un libro ajeno'); oks := oks || false; detalles := array_append(detalles, 'se creó');
    exception when others then
      casos := array_append(casos, 'otro autor: no añade capítulos a un libro ajeno'); oks := oks || (sqlerrm = 'jf_target_unavailable'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      insert into public.chapters (book_id, number, title) values (libro, 50, 'Intruso');
      casos := array_append(casos, 'otro autor: no inserta capítulos en un libro ajeno'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when insufficient_privilege then
      casos := array_append(casos, 'otro autor: no inserta capítulos en un libro ajeno'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    -- ---------------- Escribir y publicar (dueño) ----------------
    perform set_config('request.jwt.claims', json_build_object('sub', autor, 'role', 'authenticated')::text, true);

    select count(*) into n from public.books where slug = slug1;
    casos := array_append(casos, 'autor: ve su libro sin publicar'); oks := oks || (n = 1); detalles := array_append(detalles, n::text);

    num := public.create_own_chapter(slug1);
    select id into cap2 from public.chapters where book_id = libro and number = 2;
    casos := array_append(casos, 'autor: añade el capítulo siguiente en borrador'); oks := oks || (num = 2 and cap2 is not null); detalles := array_append(detalles, num::text);

    begin
      perform public.publish_chapter(cap1);
      casos := array_append(casos, 'autor: no publica un capítulo vacío'); oks := oks || false; detalles := array_append(detalles, 'se publicó');
    exception when others then
      casos := array_append(casos, 'autor: no publica un capítulo vacío'); oks := oks || (sqlerrm = 'jf_empty_chapter'); detalles := array_append(detalles, sqlerrm);
    end;

    update public.chapters
      set blocks = '[{"kind":"paragraph","text":"Hola mundo"},{"kind":"scene-break"},{"kind":"paragraph","text":"Adiós"}]'
      where id = cap1;
    select word_count into n from public.chapters where id = cap1;
    casos := array_append(casos, 'autor: escribe su borrador (el separador no suma palabras)'); oks := oks || (n = 3); detalles := array_append(detalles, n::text);

    begin
      insert into public.chapter_drafts (chapter_id, title, blocks) values (cap1, 'Cambio', '[]');
      casos := array_append(casos, 'autor: un borrador no usa cambios sin publicar'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'autor: un borrador no usa cambios sin publicar'); oks := oks || (sqlerrm = 'jf_not_published'); detalles := array_append(detalles, sqlerrm);
    end;

    perform public.publish_chapter(cap1);
    select count(*) into n from public.chapters where id = cap1 and status = 'publicado' and published_at is not null;
    casos := array_append(casos, 'autor: publica su borrador'); oks := oks || (n = 1); detalles := array_append(detalles, n::text);

    begin
      perform public.publish_chapter(cap1);
      casos := array_append(casos, 'autor: sin cambios pendientes no hay nada que publicar'); oks := oks || false; detalles := array_append(detalles, 'se publicó');
    exception when others then
      casos := array_append(casos, 'autor: sin cambios pendientes no hay nada que publicar'); oks := oks || (sqlerrm = 'jf_no_changes'); detalles := array_append(detalles, sqlerrm);
    end;

    insert into public.chapter_drafts (chapter_id, title, blocks)
    values (cap1, 'Título nuevo', '[{"kind":"paragraph","text":"Texto nuevo sin publicar"}]');
    select word_count into n from public.chapter_drafts where chapter_id = cap1;
    casos := array_append(casos, 'autor: guarda cambios sin publicar de un publicado'); oks := oks || (n = 4); detalles := array_append(detalles, n::text);

    -- ---------------- Lo publicado y lo pendiente, vistos por otros ----------------
    perform set_config('role', 'anon', true);
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);

    select count(*) into n from public.books where slug = slug1;
    casos := array_append(casos, 'anónimo: ve el libro al publicar su primer capítulo'); oks := oks || (n = 1); detalles := array_append(detalles, n::text);

    select title into txt from public.chapters where id = cap1;
    casos := array_append(casos, 'anónimo: sigue viendo la versión publicada'); oks := oks || (txt = 'Capítulo 1'); detalles := array_append(detalles, coalesce(txt, 'nada'));

    begin
      select count(*) into n from public.chapter_drafts;
      casos := array_append(casos, 'anónimo: no puede leer cambios sin publicar'); oks := oks || false; detalles := array_append(detalles, n::text || ' filas');
    exception when insufficient_privilege then
      casos := array_append(casos, 'anónimo: no puede leer cambios sin publicar'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    perform set_config('role', 'authenticated', true);
    perform set_config('request.jwt.claims', json_build_object('sub', lector, 'role', 'authenticated')::text, true);

    select count(*) into n from public.chapter_drafts where chapter_id = cap1;
    casos := array_append(casos, 'lector: no lee cambios sin publicar'); oks := oks || (n = 0); detalles := array_append(detalles, n::text);

    select count(*) into n from public.chapters where id = cap2;
    casos := array_append(casos, 'lector: no lee el borrador de un libro publicado'); oks := oks || (n = 0); detalles := array_append(detalles, n::text);

    begin
      perform public.publish_chapter(cap1);
      casos := array_append(casos, 'lector: no publica'); oks := oks || false; detalles := array_append(detalles, 'se publicó');
    exception when others then
      casos := array_append(casos, 'lector: no publica'); oks := oks || (sqlerrm = 'jf_not_owner'); detalles := array_append(detalles, sqlerrm);
    end;

    perform set_config('request.jwt.claims', json_build_object('sub', otro_autor, 'role', 'authenticated')::text, true);

    select count(*) into n from public.chapter_drafts where chapter_id = cap1;
    casos := array_append(casos, 'otro autor: no lee cambios sin publicar ajenos'); oks := oks || (n = 0); detalles := array_append(detalles, n::text);

    update public.chapters set title = 'Ajeno' where id = cap1;
    get diagnostics n = row_count;
    casos := array_append(casos, 'otro autor: no edita un capítulo publicado ajeno'); oks := oks || (n = 0); detalles := array_append(detalles, n::text || ' filas');

    begin
      perform public.publish_chapter(cap1);
      casos := array_append(casos, 'otro autor: no publica cambios ajenos'); oks := oks || false; detalles := array_append(detalles, 'se publicó');
    exception when others then
      casos := array_append(casos, 'otro autor: no publica cambios ajenos'); oks := oks || (sqlerrm = 'jf_not_owner'); detalles := array_append(detalles, sqlerrm);
    end;

    -- ---------------- Publicar cambios y borrar (dueño) ----------------
    perform set_config('request.jwt.claims', json_build_object('sub', autor, 'role', 'authenticated')::text, true);

    update public.chapter_drafts set blocks = '[]' where chapter_id = cap1;
    begin
      perform public.publish_chapter(cap1);
      casos := array_append(casos, 'autor: no publica cambios vacíos'); oks := oks || false; detalles := array_append(detalles, 'se publicó');
    exception when others then
      casos := array_append(casos, 'autor: no publica cambios vacíos'); oks := oks || (sqlerrm = 'jf_empty_chapter'); detalles := array_append(detalles, sqlerrm);
    end;

    update public.chapter_drafts
      set blocks = '[{"kind":"paragraph","text":"Texto nuevo sin publicar"}]'
      where chapter_id = cap1;
    perform public.publish_chapter(cap1);
    select title into txt from public.chapters where id = cap1;
    select count(*) into n from public.chapter_drafts where chapter_id = cap1;
    casos := array_append(casos, 'autor: publica los cambios y se borran los pendientes'); oks := oks || (txt = 'Título nuevo' and n = 0); detalles := array_append(detalles, format('%s / %s pendientes', txt, n));

    begin
      delete from public.chapters where id = cap1;
      casos := array_append(casos, 'autor: no borra un capítulo publicado'); oks := oks || false; detalles := array_append(detalles, 'se borró');
    exception when others then
      casos := array_append(casos, 'autor: no borra un capítulo publicado'); oks := oks || (sqlerrm = 'jf_chapter_published'); detalles := array_append(detalles, sqlerrm);
    end;

    num := public.create_own_chapter(slug1);
    begin
      delete from public.chapters where id = cap2;
      casos := array_append(casos, 'autor: no borra un borrador que no es el último'); oks := oks || false; detalles := array_append(detalles, 'se borró');
    exception when others then
      casos := array_append(casos, 'autor: no borra un borrador que no es el último'); oks := oks || (sqlerrm = 'jf_not_last_chapter'); detalles := array_append(detalles, sqlerrm);
    end;

    perform set_config('request.jwt.claims', json_build_object('sub', otro_autor, 'role', 'authenticated')::text, true);
    delete from public.chapters where book_id = libro and number = num;
    get diagnostics n = row_count;
    casos := array_append(casos, 'otro autor: no borra el último borrador ajeno'); oks := oks || (n = 0); detalles := array_append(detalles, n::text || ' filas');

    perform set_config('request.jwt.claims', json_build_object('sub', autor, 'role', 'authenticated')::text, true);
    delete from public.chapters where book_id = libro and number = num;
    get diagnostics n = row_count;
    casos := array_append(casos, 'autor: borra el último capítulo si es borrador'); oks := oks || (n = 1); detalles := array_append(detalles, n::text || ' filas');

    delete from public.books where id = libro;
    get diagnostics n = row_count;
    ok_flag := not exists (select 1 from public.chapters where book_id = libro);
    casos := array_append(casos, 'autor: borrar su libro borra sus capítulos en cascada'); oks := oks || (n = 1 and ok_flag); detalles := array_append(detalles, n::text || ' filas');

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

select * from pg_temp.estudio_0004();
