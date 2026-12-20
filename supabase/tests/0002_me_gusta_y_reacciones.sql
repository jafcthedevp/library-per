-- Pruebas de `comment_likes` y `reaction_counts` (spec 0002, "Comunidad (paso 3)").
-- Crea usuarios y datos de prueba, actúa como anónimo y como lectores, y al final
-- DESHACE TODO (subtransacción revertida): no deja datos en la base.
-- Cada fila es un caso; `ok` debe ser true.

create or replace function pg_temp.me_gusta_y_reacciones_0002()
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

  libro uuid;
  otro_libro uuid;
  com_visible uuid;
  com_oculto uuid;
  n integer;
  txt text;
  es_definer boolean;
  config text[];
  volatilidad "char";
begin
  begin
    -- ---------------- Preparación (como postgres) ----------------
    insert into auth.users (id, email, raw_user_meta_data)
    values
      (autor, 'mg-autor@prueba.test', '{"display_name":"Autor Prueba"}'),
      (r1, 'mg-r1@prueba.test', '{}'),
      (r2, 'mg-r2@prueba.test', '{}');
    update public.profiles set role = 'author' where id = autor;

    insert into public.books (slug, shelf, position, title, hook, synopsis, category, cover_color, owner_id)
    values ('libro-prueba-mg', 'mine', 97, 'Libro de prueba', 'Gancho', 'Sinopsis', 'Romance', '#8C2F39', autor)
    returning id into libro;
    insert into public.books (slug, shelf, position, title, hook, synopsis, category, cover_color, owner_id)
    values ('otro-libro-prueba-mg', 'mine', 96, 'Otro libro', 'Gancho', 'Sinopsis', 'Historias', '#2F5D62', autor)
    returning id into otro_libro;
    -- Un libro propio solo es público con algún capítulo publicado (spec 0004).
    insert into public.chapters (book_id, number, title, status, published_at, blocks)
    values
      (libro, 1, 'Publicado', 'publicado', now(), '[]'),
      (otro_libro, 1, 'Publicado', 'publicado', now(), '[]');

    insert into public.comments (author_id, book_id, body)
    values (r1, libro, 'Comentario visible') returning id into com_visible;
    insert into public.comments (author_id, book_id, body, hidden_at)
    values (r1, libro, 'Comentario oculto', now()) returning id into com_oculto;

    insert into public.reactions (user_id, book_id, kind)
    values
      (r1, libro, 'Me encantó'),
      (r2, libro, 'Me encantó'),
      (autor, libro, 'Me hizo reír'),
      (r1, otro_libro, 'Me dejó pensando');

    -- ---------------- La función ----------------
    select p.prosecdef, p.proconfig, p.provolatile
    into es_definer, config, volatilidad
    from pg_proc p
    where p.oid = 'public.reaction_counts(text)'::regprocedure;
    casos := array_append(casos, 'reaction_counts: security invoker, stable y search_path vacío');
    oks := oks || (es_definer = false and volatilidad = 's' and config = array['search_path=""']);
    detalles := array_append(detalles, format('definer=%s volatilidad=%s config=%s', es_definer, volatilidad, config));

    -- ---------------- Anónimo ----------------
    perform set_config('role', 'anon', true);
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);

    select string_agg(format('%s=%s', rc.kind, rc.total), ', ' order by rc.kind)
    into txt
    from public.reaction_counts('libro-prueba-mg') rc;
    casos := array_append(casos, 'anónimo: cuenta las reacciones solo de ese libro');
    oks := oks || (txt = 'Me encantó=2, Me hizo reír=1');
    detalles := array_append(detalles, txt);

    select count(*) into n from public.reaction_counts('no-existe');
    casos := array_append(casos, 'anónimo: un libro inexistente no tiene reacciones');
    oks := oks || (n = 0); detalles := array_append(detalles, n::text);

    begin
      insert into public.comment_likes (comment_id) values (com_visible);
      casos := array_append(casos, 'anónimo: no da Me gusta'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'anónimo: no da Me gusta'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    -- ---------------- Lector r2 ----------------
    perform set_config('role', 'authenticated', true);
    perform set_config('request.jwt.claims', json_build_object('sub', r2, 'role', 'authenticated')::text, true);

    insert into public.comment_likes (comment_id) values (com_visible);
    select count(*) into n from public.comment_likes where comment_id = com_visible and user_id = r2;
    casos := array_append(casos, 'lector: da Me gusta a su nombre');
    oks := oks || (n = 1); detalles := array_append(detalles, n::text);

    begin
      insert into public.comment_likes (comment_id) values (com_visible);
      casos := array_append(casos, 'lector: un solo Me gusta por comentario'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when unique_violation then
      casos := array_append(casos, 'lector: un solo Me gusta por comentario'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    begin
      insert into public.comment_likes (user_id, comment_id) values (r1, com_visible);
      casos := array_append(casos, 'lector: no da Me gusta a nombre de otro'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when insufficient_privilege then
      casos := array_append(casos, 'lector: no da Me gusta a nombre de otro'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    begin
      insert into public.comment_likes (comment_id) values (com_oculto);
      casos := array_append(casos, 'lector: no da Me gusta a un comentario oculto'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when insufficient_privilege then
      casos := array_append(casos, 'lector: no da Me gusta a un comentario oculto'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    -- ---------------- Lector r1 (dueño del comentario oculto) ----------------
    perform set_config('request.jwt.claims', json_build_object('sub', r1, 'role', 'authenticated')::text, true);

    begin
      insert into public.comment_likes (comment_id) values (com_oculto);
      casos := array_append(casos, 'dueño: tampoco marca su comentario oculto'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when insufficient_privilege then
      casos := array_append(casos, 'dueño: tampoco marca su comentario oculto'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    insert into public.comment_likes (comment_id) values (com_visible);

    delete from public.comment_likes where comment_id = com_visible and user_id = r2;
    get diagnostics n = row_count;
    casos := array_append(casos, 'lector: no quita el Me gusta de otro');
    oks := oks || (n = 0); detalles := array_append(detalles, n::text || ' filas');

    -- ---------------- Anónimo: conteo público ----------------
    perform set_config('role', 'anon', true);
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);

    select count(*) into n from public.comment_likes where comment_id = com_visible;
    casos := array_append(casos, 'anónimo: ve el número de Me gusta');
    oks := oks || (n = 2); detalles := array_append(detalles, n::text);

    -- ---------------- r2 quita el suyo ----------------
    perform set_config('role', 'authenticated', true);
    perform set_config('request.jwt.claims', json_build_object('sub', r2, 'role', 'authenticated')::text, true);

    delete from public.comment_likes where comment_id = com_visible and user_id = r2;
    get diagnostics n = row_count;
    casos := array_append(casos, 'lector: quita su Me gusta');
    oks := oks || (n = 1); detalles := array_append(detalles, n::text || ' filas');

    -- ---------------- Cascada (como postgres) ----------------
    perform set_config('role', 'postgres', true);
    delete from public.comments where id = com_visible;
    select count(*) into n from public.comment_likes where comment_id = com_visible;
    casos := array_append(casos, 'borrar el comentario borra sus Me gusta');
    oks := oks || (n = 0); detalles := array_append(detalles, n::text);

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

select * from pg_temp.me_gusta_y_reacciones_0002();
