-- Pruebas de las reglas de la spec 0002 (RLS, checks y triggers) contra la base real.
-- Crea usuarios y datos de prueba, actúa como anónimo, lector y autor, y al final
-- DESHACE TODO (subtransacción revertida): no deja datos en la base.
-- Ejecutar como `postgres` (SQL Editor o MCP). Cada fila es un caso; `ok` debe ser true.

create or replace function pg_temp.reglas_0002()
returns table (caso text, ok boolean, detalle text)
language plpgsql
as $$
declare
  casos text[] := '{}';
  oks boolean[] := '{}';
  detalles text[] := '{}';

  autor uuid := gen_random_uuid();
  r1 uuid := gen_random_uuid();
  r2 uuid := gen_random_uuid();
  r3 uuid := gen_random_uuid();
  r4 uuid := gen_random_uuid();
  r5 uuid := gen_random_uuid();
  nuevo uuid := gen_random_uuid();
  otro_autor uuid := gen_random_uuid();

  libro uuid;
  cap_pub uuid;
  cap_borr uuid;
  quote_pub uuid;
  quote_borr uuid;
  com_r1 uuid;
  resp_r2 uuid;
  hilo uuid;
  n integer;
  txt text;
  editado timestamptz;
begin
  begin
    -- ---------------- Preparación (como postgres) ----------------
    insert into auth.users (id, email, raw_user_meta_data)
    values
      (autor, 'autor@prueba.test', '{"display_name":"Jflores Autor"}'),
      (r1, 'r1@prueba.test', '{}'),
      (r2, 'r2@prueba.test', '{}'),
      (r3, 'r3@prueba.test', '{}'),
      (r4, 'r4@prueba.test', '{}'),
      (r5, 'r5@prueba.test', '{}'),
      (nuevo, 'nuevo@prueba.test', '{}'),
      (otro_autor, 'otro-autor@prueba.test', '{}');

    update public.profiles set role = 'author' where id in (autor, otro_autor);
    -- Cuentas con más de 24 horas (pueden publicar enlaces), salvo `nuevo`.
    update public.profiles set created_at = now() - interval '2 days' where id <> nuevo;
    -- Comentar exige el nombre elegido (spec 0003, paso 2).
    update public.profiles set name_chosen = true
      where id in (autor, r1, r2, r3, r4, r5, nuevo, otro_autor);

    -- El registro ignora los metadatos (spec 0003): el nombre se pone después.
    update public.profiles set display_name = 'Jflores Autor' where id = autor;
    select initials into txt from public.profiles where id = autor;
    casos := array_append(casos, 'perfil: iniciales a partir del nombre'); oks := oks || (txt = 'JA'); detalles := array_append(detalles, txt);

    insert into public.books (slug, shelf, position, title, hook, synopsis, category, cover_color, owner_id)
    values ('libro-prueba', 'mine', 99, 'Libro de prueba', 'Gancho', 'Sinopsis', 'Romance', '#8C2F39', autor)
    returning id into libro;

    -- Libro propio sin dueño: la base lo rechaza.
    begin
      insert into public.books (slug, shelf, position, title, hook, synopsis, category, cover_color)
      values ('propio-sin-dueno', 'mine', 98, 'Sin dueño', 'Gancho', 'S', 'Romance', '#8C2F39');
      casos := array_append(casos, 'libro propio sin dueño rechazado'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when check_violation then
      casos := array_append(casos, 'libro propio sin dueño rechazado'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    insert into public.chapters (book_id, number, title, status, published_at, blocks)
    values (libro, 1, 'Publicado', 'publicado', now(), '[]') returning id into cap_pub;
    insert into public.chapters (book_id, number, title, status, blocks)
    values (libro, 2, 'Borrador', 'borrador', '[]') returning id into cap_borr;

    insert into public.quotes (owner_id, chapter_id, text, feed_position) values (autor, cap_pub, 'Visible', 9001) returning id into quote_pub;
    insert into public.quotes (owner_id, chapter_id, text, feed_position) values (autor, cap_borr, 'Oculto', 9002) returning id into quote_borr;

    -- Clásico sin fuente: la base lo rechaza.
    begin
      insert into public.books (slug, shelf, position, title, synopsis, category, cover_color,
        classic_author_name, classic_author_born, classic_author_died)
      values ('clasico-sin-fuente', 'classics', 99, 'Clásico', 'S', 'Narrativa', '#2F5D62', 'Autor', 1833, 1919);
      casos := array_append(casos, 'clásico sin fuente rechazado'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when check_violation then
      casos := array_append(casos, 'clásico sin fuente rechazado'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    -- ---------------- Anónimo ----------------
    perform set_config('role', 'anon', true);
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);

    select count(*) into n from public.chapters where book_id = libro;
    casos := array_append(casos, 'anónimo: no ve capítulos en borrador'); oks := oks || (n = 1); detalles := array_append(detalles, n::text);

    select count(*) into n from public.quotes where id in (quote_pub, quote_borr);
    casos := array_append(casos, 'anónimo: no ve Quotes de borradores'); oks := oks || (n = 1); detalles := array_append(detalles, n::text);

    begin
      insert into public.comments (book_id, body) values (libro, 'Hola');
      casos := array_append(casos, 'anónimo: no puede comentar'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'anónimo: no puede comentar'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    -- ---------------- Lector r1 ----------------
    perform set_config('role', 'authenticated', true);
    perform set_config('request.jwt.claims', json_build_object('sub', r1, 'role', 'authenticated')::text, true);

    select count(*) into n from public.chapters where book_id = libro;
    casos := array_append(casos, 'lector: no ve capítulos en borrador'); oks := oks || (n = 1); detalles := array_append(detalles, n::text);

    begin
      update public.books set title = 'Hackeado' where id = libro;
      get diagnostics n = row_count;
      casos := array_append(casos, 'lector: no puede modificar un libro'); oks := oks || (n = 0); detalles := array_append(detalles, n::text || ' filas');
    exception when others then
      casos := array_append(casos, 'lector: no puede modificar un libro'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    begin
      insert into public.comments (author_id, book_id, body) values (r2, libro, 'Suplantación');
      casos := array_append(casos, 'lector: no comenta a nombre de otro'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'lector: no comenta a nombre de otro'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    begin
      update public.profiles set role = 'author' where id = r1;
      casos := array_append(casos, 'lector: no se asigna el rol de autor'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'lector: no se asigna el rol de autor'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    begin
      insert into public.comments (book_id, body) values (libro, '   ');
      casos := array_append(casos, 'comentario vacío rechazado'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when check_violation then
      casos := array_append(casos, 'comentario vacío rechazado'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    begin
      insert into public.comments (book_id, body) values (libro, repeat('a', 1001));
      casos := array_append(casos, 'comentario de 1001 caracteres rechazado'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when check_violation then
      casos := array_append(casos, 'comentario de 1001 caracteres rechazado'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    begin
      insert into public.comments (book_id, chapter_id, body) values (libro, cap_pub, 'Dos destinos');
      casos := array_append(casos, 'comentario con dos destinos rechazado'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when check_violation then
      casos := array_append(casos, 'comentario con dos destinos rechazado'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    begin
      insert into public.comments (chapter_id, body) values (cap_borr, 'En un borrador');
      casos := array_append(casos, 'lector: no comenta un capítulo en borrador'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'lector: no comenta un capítulo en borrador'); oks := oks || (sqlerrm = 'jf_target_unavailable'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      insert into public.reactions (chapter_id, kind) values (cap_borr, 'Me encantó');
      casos := array_append(casos, 'lector: no reacciona a un borrador'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'lector: no reacciona a un borrador'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    insert into public.comments (book_id, body) values (libro, 'Comentario de r1') returning id into com_r1;

    insert into public.reactions (book_id, kind) values (libro, 'Me encantó');
    begin
      insert into public.reactions (book_id, kind) values (libro, 'Me hizo reír');
      casos := array_append(casos, 'una sola reacción por libro'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when unique_violation then
      casos := array_append(casos, 'una sola reacción por libro'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    -- Editar el propio: queda marcado.
    update public.comments set body = 'Comentario de r1 (corregido)' where id = com_r1;
    select edited_at into editado from public.comments where id = com_r1;
    casos := array_append(casos, 'el dueño edita y queda marcado'); oks := oks || (editado is not null); detalles := array_append(detalles, coalesce(editado::text, 'null'));

    begin
      update public.comments set pinned = true where id = com_r1;
      casos := array_append(casos, 'lector: no fija comentarios'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'lector: no fija comentarios'); oks := oks || (sqlerrm = 'jf_author_only'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      update public.comments set edited_at = null where id = com_r1;
      casos := array_append(casos, 'lector: no escribe edited_at'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when insufficient_privilege then
      casos := array_append(casos, 'lector: no escribe edited_at'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    begin
      insert into public.reports (comment_id) values (com_r1);
      casos := array_append(casos, 'no se reporta lo propio'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'no se reporta lo propio'); oks := oks || (sqlerrm = 'jf_cannot_report_own'); detalles := array_append(detalles, sqlerrm);
    end;

    -- ---------------- Lector r2: respuestas, repetidos, enlaces, editar ajeno ----------------
    perform set_config('request.jwt.claims', json_build_object('sub', r2, 'role', 'authenticated')::text, true);

    insert into public.comments (book_id, parent_id, body) values (libro, com_r1, 'Respuesta de r2') returning id into resp_r2;

    begin
      insert into public.comments (book_id, parent_id, body) values (libro, resp_r2, 'Respuesta a respuesta');
      casos := array_append(casos, 'respuesta a una respuesta rechazada'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'respuesta a una respuesta rechazada'); oks := oks || (sqlerrm = 'jf_reply_depth'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      insert into public.comments (chapter_id, parent_id, body) values (cap_pub, com_r1, 'Otro destino');
      casos := array_append(casos, 'respuesta con destino distinto al padre rechazada'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'respuesta con destino distinto al padre rechazada'); oks := oks || (sqlerrm = 'jf_reply_target_mismatch'); detalles := array_append(detalles, sqlerrm);
    end;

    insert into public.comments (book_id, body) values (libro, 'Hola mundo');
    begin
      insert into public.comments (book_id, body) values (libro, '  hola   MUNDO ');
      casos := array_append(casos, 'texto repetido en 24 h rechazado'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'texto repetido en 24 h rechazado'); oks := oks || (sqlerrm = 'jf_duplicate'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      insert into public.comments (book_id, body) values (libro, 'https://a.pe https://b.pe www.c.pe');
      casos := array_append(casos, 'tres enlaces rechazados'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'tres enlaces rechazados'); oks := oks || (sqlerrm = 'jf_too_many_links'); detalles := array_append(detalles, sqlerrm);
    end;

    insert into public.comments (book_id, body) values (libro, 'Mira https://es.wikisource.org');
    casos := array_append(casos, 'cuenta antigua publica un enlace'); oks := oks || true; detalles := array_append(detalles, 'ok');

    update public.comments set body = 'Editado por otro' where id = com_r1;
    get diagnostics n = row_count;
    casos := array_append(casos, 'lector: no edita comentarios ajenos'); oks := oks || (n = 0); detalles := array_append(detalles, n::text || ' filas');

    delete from public.comments where id = com_r1;
    get diagnostics n = row_count;
    casos := array_append(casos, 'lector: no borra comentarios ajenos'); oks := oks || (n = 0); detalles := array_append(detalles, n::text || ' filas');

    insert into public.reports (comment_id, reason) values (com_r1, 'spam');
    begin
      insert into public.reports (comment_id) values (com_r1);
      casos := array_append(casos, 'un solo reporte por usuario'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when unique_violation then
      casos := array_append(casos, 'un solo reporte por usuario'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    -- ---------------- Cuenta nueva: sin enlaces ----------------
    perform set_config('request.jwt.claims', json_build_object('sub', nuevo, 'role', 'authenticated')::text, true);
    begin
      insert into public.comments (book_id, body) values (libro, 'Visita https://spam.example');
      casos := array_append(casos, 'cuenta nueva no publica enlaces'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'cuenta nueva no publica enlaces'); oks := oks || (sqlerrm = 'jf_links_new_account'); detalles := array_append(detalles, sqlerrm);
    end;

    -- ---------------- Frecuencia: r5 ----------------
    perform set_config('request.jwt.claims', json_build_object('sub', r5, 'role', 'authenticated')::text, true);
    for i in 1..5 loop
      insert into public.comments (book_id, body) values (libro, 'Comentario número ' || i);
    end loop;
    begin
      insert into public.comments (book_id, body) values (libro, 'Comentario número 6');
      casos := array_append(casos, 'sexto comentario en un minuto rechazado'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'sexto comentario en un minuto rechazado'); oks := oks || (sqlerrm = 'jf_rate_limited'); detalles := array_append(detalles, sqlerrm);
    end;
    begin
      insert into public.threads (book_id, topic, body) values (libro, 'Tema', 'Un hilo cuenta igual');
      casos := array_append(casos, 'los hilos cuentan en el límite'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'los hilos cuentan en el límite'); oks := oks || (sqlerrm = 'jf_rate_limited'); detalles := array_append(detalles, sqlerrm);
    end;

    -- ---------------- Hilos: r3 abre, r4 responde ----------------
    perform set_config('request.jwt.claims', json_build_object('sub', r3, 'role', 'authenticated')::text, true);
    insert into public.threads (book_id, topic, body) values (libro, '¿Qué les pareció el final?', 'Abro el tema') returning id into hilo;
    insert into public.reports (comment_id) values (com_r1);

    perform set_config('request.jwt.claims', json_build_object('sub', r4, 'role', 'authenticated')::text, true);
    insert into public.comments (thread_id, body) values (hilo, 'Me encantó el final');
    select count(*) into n from public.comments where thread_id = hilo;
    casos := array_append(casos, 'las respuestas del hilo se cuentan'); oks := oks || (n = 1); detalles := array_append(detalles, n::text);

    -- Tercer reporte distinto: se oculta.
    insert into public.reports (comment_id) values (com_r1);
    select count(*) into n from public.comments where id = com_r1;
    casos := array_append(casos, '3 reportes ocultan el comentario a otros lectores'); oks := oks || (n = 0); detalles := array_append(detalles, n::text);

    select count(*) into n from public.reports;
    casos := array_append(casos, 'lector: no lee reportes'); oks := oks || (n = 0); detalles := array_append(detalles, n::text);

    perform set_config('role', 'anon', true);
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    select count(*) into n from public.comments where id = com_r1;
    casos := array_append(casos, 'anónimo: no ve el comentario oculto'); oks := oks || (n = 0); detalles := array_append(detalles, n::text);

    perform set_config('role', 'authenticated', true);
    perform set_config('request.jwt.claims', json_build_object('sub', r1, 'role', 'authenticated')::text, true);
    select count(*) into n from public.comments where id = com_r1;
    casos := array_append(casos, 'el dueño sigue viendo su comentario oculto'); oks := oks || (n = 1); detalles := array_append(detalles, n::text);

    -- ---------------- Otro autor: no toca libros propios ajenos ----------------
    perform set_config('request.jwt.claims', json_build_object('sub', otro_autor, 'role', 'authenticated')::text, true);

    update public.books set title = 'Ajeno' where id = libro;
    get diagnostics n = row_count;
    casos := array_append(casos, 'otro autor: no edita un libro propio ajeno'); oks := oks || (n = 0); detalles := array_append(detalles, n::text || ' filas');

    delete from public.books where id = libro;
    get diagnostics n = row_count;
    casos := array_append(casos, 'otro autor: no borra un libro propio ajeno'); oks := oks || (n = 0); detalles := array_append(detalles, n::text || ' filas');

    -- ---------------- Autor ----------------
    perform set_config('request.jwt.claims', json_build_object('sub', autor, 'role', 'authenticated')::text, true);

    select count(*) into n from public.chapters where book_id = libro;
    casos := array_append(casos, 'autor: ve los borradores'); oks := oks || (n = 2); detalles := array_append(detalles, n::text);

    begin
      insert into public.books (slug, shelf, position, title, hook, synopsis, category, cover_color, owner_id)
      values ('a-nombre-de-otro', 'mine', 97, 'Suplantado', 'Gancho', 'S', 'Romance', '#8C2F39', otro_autor);
      casos := array_append(casos, 'autor: no crea libros a nombre de otro'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when insufficient_privilege then
      casos := array_append(casos, 'autor: no crea libros a nombre de otro'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    insert into public.books (slug, shelf, position, title, hook, synopsis, category, cover_color, owner_id)
    values ('a-su-nombre', 'mine', 96, 'Propio', 'Gancho', 'S', 'Romance', '#8C2F39', autor);
    get diagnostics n = row_count;
    casos := array_append(casos, 'autor: crea libros a su nombre'); oks := oks || (n = 1); detalles := array_append(detalles, n::text || ' filas');

    update public.books set title = 'Libro de prueba editado' where id = libro;
    get diagnostics n = row_count;
    casos := array_append(casos, 'autor: edita su libro'); oks := oks || (n = 1); detalles := array_append(detalles, n::text || ' filas');

    select count(*) into n from public.reports where comment_id = com_r1;
    casos := array_append(casos, 'autor: lee los reportes'); oks := oks || (n = 3); detalles := array_append(detalles, n::text);

    begin
      update public.comments set body = 'El autor reescribe' where id = com_r1;
      casos := array_append(casos, 'autor: no cambia el texto de otro'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'autor: no cambia el texto de otro'); oks := oks || (sqlerrm = 'jf_not_owner'); detalles := array_append(detalles, sqlerrm);
    end;

    update public.comments set pinned = true, hidden_at = null where id = com_r1;
    get diagnostics n = row_count;
    casos := array_append(casos, 'autor: fija y vuelve a mostrar'); oks := oks || (n = 1); detalles := array_append(detalles, n::text || ' filas');

    delete from public.comments where id = com_r1;
    select count(*) into n from public.comments where id = resp_r2;
    casos := array_append(casos, 'autor borra: las respuestas se borran en cascada'); oks := oks || (n = 0); detalles := array_append(detalles, n::text);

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

select * from pg_temp.reglas_0002();
