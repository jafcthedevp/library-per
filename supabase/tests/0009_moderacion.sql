-- Pruebas de la cola de moderación (spec 0009): qué entra en `moderation_queue`, quién la
-- lee y quién puede resolverla (volver a mostrar y descartar reportes). Al final DESHACE
-- TODO (subtransacción revertida). Cada fila es un caso; `ok` debe ser true.

create or replace function pg_temp.moderacion_0009()
returns table (caso text, ok boolean, detalle text)
language plpgsql
as $$
declare
  casos text[] := '{}';
  oks boolean[] := '{}';
  detalles text[] := '{}';

  autor uuid := gen_random_uuid();
  ana uuid := gen_random_uuid();
  beto uuid := gen_random_uuid();
  r1 uuid := gen_random_uuid();
  r2 uuid := gen_random_uuid();
  r3 uuid := gen_random_uuid();

  libro uuid;
  cap uuid;
  cita uuid;
  hilo uuid;
  com_oculto uuid;
  com_capitulo uuid;
  com_quote uuid;
  com_hilo uuid;
  com_respuesta uuid;
  com_limpio uuid;
  fila public.moderation_queue;
  n integer;
begin
  begin
    -- ---------------- Preparación (como postgres) ----------------
    insert into auth.users (id, email, raw_user_meta_data)
    values
      (autor, 'autor@prueba.test', '{}'),
      (ana, 'ana@prueba.test', '{"username":"ana_mod","display_name":"Ana Moderada"}'),
      (beto, 'beto@prueba.test', '{"display_name":"Beto"}'),
      (r1, 'r1@prueba.test', '{}'),
      (r2, 'r2@prueba.test', '{}'),
      (r3, 'r3@prueba.test', '{}');
    update public.profiles set role = 'author' where id = autor;
    -- Sin `@usuario` el registro deja "Lector" (spec 0008): el nombre se pone después.
    update public.profiles set display_name = 'Beto' where id = beto;

    insert into public.books (slug, shelf, position, title, hook, synopsis, category, cover_color, owner_id)
    values ('libro-moderacion', 'mine', 99, 'Libro moderado', 'Gancho', 'Sinopsis', 'Romance', '#8C2F39', autor)
    returning id into libro;
    insert into public.chapters (book_id, number, title, status, published_at, blocks)
    values (libro, 1, 'Publicado', 'publicado', now(), '[]') returning id into cap;
    insert into public.quotes (owner_id, chapter_id, text, feed_position) values (autor, cap, 'Una frase', 9101) returning id into cita;
    insert into public.threads (book_id, opened_by, topic, body)
    values (libro, ana, 'Tema del hilo', 'Cuerpo del hilo') returning id into hilo;

    insert into public.comments (author_id, book_id, body) values (ana, libro, 'Oculto por reportes') returning id into com_oculto;
    insert into public.comments (author_id, chapter_id, body) values (beto, cap, 'Con un reporte') returning id into com_capitulo;
    insert into public.comments (author_id, quote_id, body) values (beto, cita, 'Con dos reportes') returning id into com_quote;
    insert into public.comments (author_id, thread_id, body, hidden_at) values (ana, hilo, 'Oculto sin reportes', now()) returning id into com_hilo;
    insert into public.comments (author_id, chapter_id, parent_id, body) values (ana, cap, com_capitulo, 'Respuesta reportada') returning id into com_respuesta;
    insert into public.comments (author_id, book_id, body) values (beto, libro, 'Sin reportes') returning id into com_limpio;

    insert into public.reports (reporter_id, comment_id)
    values (r1, com_oculto), (r2, com_oculto), (r3, com_oculto),
           (r1, com_capitulo),
           (r1, com_quote), (r2, com_quote),
           (r2, com_respuesta);
    insert into public.reports (reporter_id, thread_id) values (r1, hilo);

    -- ---------------- Autor ----------------
    perform set_config('role', 'authenticated', true);
    perform set_config('request.jwt.claims', json_build_object('sub', autor, 'role', 'authenticated')::text, true);

    select count(*) into n from public.moderation_queue
      where id in (com_oculto, com_capitulo, com_quote, com_hilo, com_respuesta, com_limpio, hilo);
    casos := array_append(casos, 'autor: la cola tiene los 6 pendientes y no el limpio'); oks := oks || (n = 6); detalles := array_append(detalles, n::text);

    select * into fila from public.moderation_queue where id = com_oculto;
    casos := array_append(casos, 'autor: oculto por 3 reportes, en el libro, con @usuario');
    oks := oks || (fila.kind = 'comment' and fila.is_hidden and fila.report_count = 3 and fila.last_reported_at is not null
      and fila.place = 'book' and fila.book_slug = 'libro-moderacion' and fila.book_title = 'Libro moderado'
      and fila.writer_name = 'Ana Moderada' and fila.writer_username = 'ana_mod' and not fila.is_reply);
    detalles := array_append(detalles, row_to_json(fila)::text);

    select * into fila from public.moderation_queue where id = com_capitulo;
    casos := array_append(casos, 'autor: reportado una vez en un capítulo, visible');
    oks := oks || (not fila.is_hidden and fila.hidden_at is null and fila.report_count = 1 and fila.place = 'chapter'
      and fila.chapter_number = 1 and fila.book_slug = 'libro-moderacion' and fila.writer_username is null and fila.writer_name = 'Beto');
    detalles := array_append(detalles, row_to_json(fila)::text);

    select * into fila from public.moderation_queue where id = com_quote;
    casos := array_append(casos, 'autor: comentario de un Quote con su libro');
    oks := oks || (fila.place = 'quote' and fila.quote_id = cita and fila.report_count = 2 and fila.book_slug = 'libro-moderacion');
    detalles := array_append(detalles, row_to_json(fila)::text);

    select * into fila from public.moderation_queue where id = com_hilo;
    casos := array_append(casos, 'autor: oculto sin reportes, en un hilo, con su tema');
    oks := oks || (fila.is_hidden and fila.report_count = 0 and fila.last_reported_at is null and fila.place = 'thread'
      and fila.thread_id = hilo and fila.thread_topic = 'Tema del hilo' and fila.book_slug = 'libro-moderacion');
    detalles := array_append(detalles, row_to_json(fila)::text);

    select * into fila from public.moderation_queue where id = com_respuesta;
    casos := array_append(casos, 'autor: una respuesta se marca como respuesta');
    oks := oks || (fila.is_reply and fila.place = 'chapter' and fila.report_count = 1);
    detalles := array_append(detalles, row_to_json(fila)::text);

    select * into fila from public.moderation_queue where id = hilo;
    casos := array_append(casos, 'autor: hilo reportado con tema, cuerpo y libro');
    oks := oks || (fila.kind = 'thread' and fila.topic = 'Tema del hilo' and fila.body = 'Cuerpo del hilo' and fila.place = 'book'
      and fila.thread_id = hilo and fila.report_count = 1 and not fila.is_hidden and fila.book_slug = 'libro-moderacion');
    detalles := array_append(detalles, row_to_json(fila)::text);

    -- ---------------- Lector con un comentario propio oculto ----------------
    perform set_config('request.jwt.claims', json_build_object('sub', ana, 'role', 'authenticated')::text, true);

    select count(*) into n from public.moderation_queue;
    casos := array_append(casos, 'lector: la cola está vacía (aunque tenga algo propio oculto)'); oks := oks || (n = 0); detalles := array_append(detalles, n::text);

    begin
      update public.comments set hidden_at = null where id = com_hilo;
      casos := array_append(casos, 'lector: no vuelve a mostrar su comentario oculto'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'lector: no vuelve a mostrar su comentario oculto'); oks := oks || (sqlerrm = 'jf_author_only'); detalles := array_append(detalles, sqlerrm);
    end;

    perform set_config('request.jwt.claims', json_build_object('sub', r1, 'role', 'authenticated')::text, true);
    delete from public.reports where comment_id = com_quote;
    get diagnostics n = row_count;
    casos := array_append(casos, 'lector: no descarta reportes'); oks := oks || (n = 0); detalles := array_append(detalles, n::text);

    update public.comments set hidden_at = null where id = com_oculto;
    get diagnostics n = row_count;
    casos := array_append(casos, 'lector: no vuelve a mostrar lo ajeno'); oks := oks || (n = 0); detalles := array_append(detalles, n::text);

    -- ---------------- Anónimo ----------------
    perform set_config('role', 'anon', true);
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    begin
      select count(*) into n from public.moderation_queue;
      casos := array_append(casos, 'anónimo: sin permiso sobre la cola'); oks := oks || false; detalles := array_append(detalles, n::text);
    exception when insufficient_privilege then
      casos := array_append(casos, 'anónimo: sin permiso sobre la cola'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    -- ---------------- El autor resuelve ----------------
    perform set_config('role', 'authenticated', true);
    perform set_config('request.jwt.claims', json_build_object('sub', autor, 'role', 'authenticated')::text, true);

    delete from public.reports where comment_id = com_capitulo;
    get diagnostics n = row_count;
    casos := array_append(casos, 'autor: descartar borra los reportes'); oks := oks || (n = 1); detalles := array_append(detalles, n::text);
    select count(*) into n from public.moderation_queue where id = com_capitulo;
    casos := array_append(casos, 'autor: lo descartado sale de la cola'); oks := oks || (n = 0); detalles := array_append(detalles, n::text);

    delete from public.reports where comment_id = com_oculto;
    update public.comments set hidden_at = null where id = com_oculto;
    get diagnostics n = row_count;
    casos := array_append(casos, 'autor: vuelve a mostrar lo oculto'); oks := oks || (n = 1); detalles := array_append(detalles, n::text);
    select count(*) into n from public.moderation_queue where id = com_oculto;
    casos := array_append(casos, 'autor: lo vuelto a mostrar sale de la cola'); oks := oks || (n = 0); detalles := array_append(detalles, n::text);

    perform set_config('role', 'anon', true);
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    select count(*) into n from public.comments where id = com_oculto;
    casos := array_append(casos, 'anónimo: vuelve a ver lo vuelto a mostrar'); oks := oks || (n = 1); detalles := array_append(detalles, n::text);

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

select * from pg_temp.moderacion_0009();
