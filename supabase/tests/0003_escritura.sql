-- Pruebas de la escritura de la comunidad (spec 0003, paso 2): comentar y abrir hilos
-- exige el nombre elegido; un lector no escribe a nombre de otro ni cambia lo que no le
-- toca; reacciones y Me gusta de Quotes (cambiar y quitar solo lo propio); el límite por
-- hora; hilos (editar, reportar y borrar solo lo que toca). Al final DESHACE TODO (subtransacción revertida).
-- Cada fila es un caso; `ok` debe ser true.

create or replace function pg_temp.escritura_0003()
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
  libro uuid;
  otro_libro uuid;
  cap uuid;
  com_ana uuid;
  frase uuid;
  hilo_ana uuid;
  hilo_beto uuid;
  n integer;
begin
  begin
    -- ---------------- Preparación (como postgres) ----------------
    insert into auth.users (id, email, raw_user_meta_data)
    values
      (autor, 'autor@prueba.test', '{}'),
      (ana, 'ana@prueba.test', '{}'),
      (beto, 'beto@prueba.test', '{}');

    update public.profiles set role = 'author' where id = autor;
    update public.profiles set created_at = now() - interval '2 days' where id in (autor, ana, beto);

    insert into public.books (slug, shelf, position, title, hook, synopsis, category, cover_color, owner_id)
    values
      ('libro-escritura', 'mine', 97, 'Libro de prueba', 'Gancho', 'Sinopsis', 'Romance', '#8C2F39', autor),
      ('otro-libro-escritura', 'mine', 96, 'Otro libro', 'Gancho', 'Sinopsis', 'Romance', '#8C2F39', autor);
    select id into libro from public.books where slug = 'libro-escritura';
    select id into otro_libro from public.books where slug = 'otro-libro-escritura';

    insert into public.chapters (book_id, number, title, status, published_at, blocks)
    values (libro, 1, 'Publicado', 'publicado', now(), '[]') returning id into cap;

    -- ---------------- Ana, sin nombre elegido ----------------
    perform set_config('role', 'authenticated', true);
    perform set_config('request.jwt.claims', json_build_object('sub', ana, 'role', 'authenticated')::text, true);

    begin
      insert into public.comments (book_id, body) values (libro, 'Sin nombre');
      casos := array_append(casos, 'sin nombre: no comenta'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'sin nombre: no comenta'); oks := oks || (sqlerrm = 'jf_name_required'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      insert into public.threads (book_id, topic, body) values (libro, 'Tema', 'Sin nombre');
      casos := array_append(casos, 'sin nombre: no abre hilos'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'sin nombre: no abre hilos'); oks := oks || (sqlerrm = 'jf_name_required'); detalles := array_append(detalles, sqlerrm);
    end;

    insert into public.reactions (book_id, kind) values (libro, 'Me encantó');
    insert into public.reactions (chapter_id, kind) values (cap, 'Me hizo reír');
    select count(*) into n from public.reactions where user_id = ana;
    casos := array_append(casos, 'sin nombre: sí reacciona (libro y capítulo)'); oks := oks || (n = 2); detalles := array_append(detalles, n::text);

    -- ---------------- Ana elige su nombre ----------------
    update public.profiles set display_name = 'Ana' where id = ana;

    insert into public.comments (book_id, body) values (libro, 'Ya tengo nombre') returning id into com_ana;
    casos := array_append(casos, 'con nombre: comenta'); oks := oks || (com_ana is not null); detalles := array_append(detalles, null);

    insert into public.threads (book_id, topic, body) values (libro, 'Tema', 'Ya con nombre');
    select count(*) into n from public.threads where opened_by = ana;
    casos := array_append(casos, 'con nombre: abre un hilo'); oks := oks || (n = 1); detalles := array_append(detalles, n::text);

    begin
      insert into public.threads (opened_by, book_id, topic, body) values (beto, libro, 'Tema', 'A nombre de Beto');
      casos := array_append(casos, 'lectora: no abre un hilo a nombre de otro'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when insufficient_privilege then
      casos := array_append(casos, 'lectora: no abre un hilo a nombre de otro'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    begin
      update public.comments set hidden_at = now() where id = com_ana;
      casos := array_append(casos, 'lectora: no oculta su comentario'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'lectora: no oculta su comentario'); oks := oks || (sqlerrm = 'jf_author_only'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      update public.comments set book_id = otro_libro where id = com_ana;
      casos := array_append(casos, 'lectora: no cambia el destino'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when insufficient_privilege then
      casos := array_append(casos, 'lectora: no cambia el destino'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    begin
      update public.comments set author_id = beto where id = com_ana;
      casos := array_append(casos, 'lectora: no cambia el dueño'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when insufficient_privilege then
      casos := array_append(casos, 'lectora: no cambia el dueño'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    -- ---------------- Reacciones y Me gusta de Quotes ----------------
    perform set_config('role', 'postgres', true);
    insert into public.reactions (user_id, book_id, kind) values (beto, libro, 'Me hizo reír');
    insert into public.quotes (owner_id, chapter_id, text, feed_position) values (autor, cap, 'Frase', 9101) returning id into frase;
    insert into public.quote_likes (user_id, quote_id) values (beto, frase);
    perform set_config('role', 'authenticated', true);

    update public.reactions set kind = 'Me dejó pensando' where user_id = ana and book_id = libro;
    select count(*) into n from public.reactions where user_id = ana and book_id = libro and kind = 'Me dejó pensando';
    casos := array_append(casos, 'lectora: cambia su reacción'); oks := oks || (n = 1); detalles := array_append(detalles, n::text);

    update public.reactions set kind = 'Me encantó' where user_id = beto;
    get diagnostics n = row_count;
    casos := array_append(casos, 'lectora: no cambia la reacción de otro'); oks := oks || (n = 0); detalles := array_append(detalles, n::text);

    begin
      update public.reactions set book_id = otro_libro where user_id = ana and book_id = libro;
      casos := array_append(casos, 'lectora: no mueve su reacción a otro libro'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when insufficient_privilege then
      casos := array_append(casos, 'lectora: no mueve su reacción a otro libro'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    delete from public.reactions where user_id = beto;
    get diagnostics n = row_count;
    casos := array_append(casos, 'lectora: no quita la reacción de otro'); oks := oks || (n = 0); detalles := array_append(detalles, n::text);

    delete from public.reactions where user_id = ana and chapter_id = cap;
    get diagnostics n = row_count;
    casos := array_append(casos, 'lectora: quita su reacción'); oks := oks || (n = 1); detalles := array_append(detalles, n::text);

    insert into public.quote_likes (quote_id) values (frase);
    select count(*) into n from public.quote_likes where user_id = ana and quote_id = frase;
    casos := array_append(casos, 'lectora: da Me gusta a un Quote'); oks := oks || (n = 1); detalles := array_append(detalles, n::text);

    begin
      insert into public.quote_likes (quote_id) values (frase);
      casos := array_append(casos, 'un Me gusta por Quote'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when unique_violation then
      casos := array_append(casos, 'un Me gusta por Quote'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    delete from public.quote_likes where user_id = beto;
    get diagnostics n = row_count;
    casos := array_append(casos, 'lectora: no quita el Me gusta de otro'); oks := oks || (n = 0); detalles := array_append(detalles, n::text);

    delete from public.quote_likes where user_id = ana and quote_id = frase;
    get diagnostics n = row_count;
    casos := array_append(casos, 'lectora: quita su Me gusta'); oks := oks || (n = 1); detalles := array_append(detalles, n::text);

    -- ---------------- Límite por hora (30) ----------------
    -- 28 publicaciones de hace 10 minutos + el comentario y el hilo de arriba = 30.
    perform set_config('role', 'postgres', true);
    insert into public.comments (author_id, book_id, body, created_at)
    select ana, libro, 'Antiguo ' || i, now() - interval '10 minutes'
    from generate_series(1, 28) as i;

    perform set_config('role', 'authenticated', true);
    begin
      insert into public.comments (book_id, body) values (libro, 'El número 31');
      casos := array_append(casos, 'el 31.º en una hora se rechaza'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'el 31.º en una hora se rechaza'); oks := oks || (sqlerrm = 'jf_rate_limited'); detalles := array_append(detalles, sqlerrm);
    end;

    -- ---------------- Hilos: editar, reportar y borrar ----------------
    -- Después del límite: borrar el hilo de Ana antes cambiaría su cuenta de la hora.
    perform set_config('role', 'postgres', true);
    insert into public.threads (opened_by, book_id, topic, body)
    values (beto, libro, 'De Beto', 'Mensaje') returning id into hilo_beto;
    perform set_config('role', 'authenticated', true);
    select id into hilo_ana from public.threads where opened_by = ana;

    update public.threads set topic = 'Tema editado' where id = hilo_ana;
    select count(*) into n from public.threads where id = hilo_ana and topic = 'Tema editado' and edited_at is not null;
    casos := array_append(casos, 'lectora: edita su hilo y queda marcado'); oks := oks || (n = 1); detalles := array_append(detalles, n::text);

    update public.threads set topic = 'Pisado' where id = hilo_beto;
    get diagnostics n = row_count;
    casos := array_append(casos, 'lectora: no edita el hilo de otro'); oks := oks || (n = 0); detalles := array_append(detalles, n::text);

    begin
      update public.threads set hidden_at = now() where id = hilo_ana;
      casos := array_append(casos, 'lectora: no oculta su hilo'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'lectora: no oculta su hilo'); oks := oks || (sqlerrm = 'jf_author_only'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      insert into public.reports (thread_id) values (hilo_ana);
      casos := array_append(casos, 'lectora: no reporta su hilo'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'lectora: no reporta su hilo'); oks := oks || (sqlerrm = 'jf_cannot_report_own'); detalles := array_append(detalles, sqlerrm);
    end;

    insert into public.reports (thread_id) values (hilo_beto);
    casos := array_append(casos, 'lectora: reporta un hilo ajeno'); oks := oks || true; detalles := array_append(detalles, null);

    begin
      insert into public.reports (thread_id) values (hilo_beto);
      casos := array_append(casos, 'un reporte por hilo'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when unique_violation then
      casos := array_append(casos, 'un reporte por hilo'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    delete from public.threads where id = hilo_beto;
    get diagnostics n = row_count;
    casos := array_append(casos, 'lectora: no borra el hilo de otro'); oks := oks || (n = 0); detalles := array_append(detalles, n::text);

    delete from public.threads where id = hilo_ana;
    get diagnostics n = row_count;
    casos := array_append(casos, 'lectora: borra su hilo'); oks := oks || (n = 1); detalles := array_append(detalles, n::text);

    -- ---------------- El autor está exento ----------------
    perform set_config('request.jwt.claims', json_build_object('sub', autor, 'role', 'authenticated')::text, true);
    insert into public.comments (book_id, body) values (libro, 'Comenta el autor');
    select count(*) into n from public.comments where author_id = autor;
    casos := array_append(casos, 'autor: exento de las reglas de publicación'); oks := oks || (n = 1); detalles := array_append(detalles, n::text);

    delete from public.threads where id = hilo_beto;
    get diagnostics n = row_count;
    casos := array_append(casos, 'autor: borra un hilo ajeno'); oks := oks || (n = 1); detalles := array_append(detalles, n::text);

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

select * from pg_temp.escritura_0003();
