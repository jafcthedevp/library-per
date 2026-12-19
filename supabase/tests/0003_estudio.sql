-- Pruebas del Estudio con borradores (spec 0003, paso 3). Repite en SQL la consulta que
-- hace el Estudio (libros del dueño unidos a sus capítulos, sin filtrar por estado) y
-- comprueba que solo el autor recibe los borradores: el anónimo y el lector, aunque
-- pidan lo mismo directamente a la API, solo ven lo publicado.
-- Al final DESHACE TODO (subtransacción revertida). Cada fila es un caso; `ok` debe ser true.

create or replace function pg_temp.estudio_0003()
returns table (caso text, ok boolean, detalle text)
language plpgsql
as $$
declare
  casos text[] := '{}';
  oks boolean[] := '{}';
  detalles text[] := '{}';

  autor uuid := gen_random_uuid();
  lector uuid := gen_random_uuid();
  otro_autor uuid := gen_random_uuid();

  libro uuid;
  cap_borr uuid;
  n integer;
  m integer;
begin
  begin
    -- ---------------- Preparación (como postgres) ----------------
    insert into auth.users (id, email, raw_user_meta_data)
    values
      (autor, 'autor@prueba.test', '{}'),
      (lector, 'lector@prueba.test', '{}'),
      (otro_autor, 'otro-autor@prueba.test', '{}');
    update public.profiles set role = 'author' where id in (autor, otro_autor);

    insert into public.books (slug, shelf, position, title, hook, synopsis, category, cover_color, owner_id)
    values ('estudio-prueba', 'mine', 99, 'Libro del Estudio', 'Gancho', 'Sinopsis', 'Romance', '#8C2F39', autor)
    returning id into libro;
    insert into public.books (slug, shelf, position, title, hook, synopsis, category, cover_color, owner_id)
    values ('estudio-ajeno', 'mine', 98, 'Libro ajeno', 'Gancho', 'Sinopsis', 'Romance', '#8C2F39', otro_autor);

    insert into public.chapters (book_id, number, title, status, published_at, blocks)
    values (libro, 1, 'Publicado', 'publicado', now(), '[]');
    insert into public.chapters (book_id, number, title, status, blocks)
    values (libro, 2, 'Borrador', 'borrador', '[{"kind":"paragraph","text":"Secreto"}]')
    returning id into cap_borr;

    -- ---------------- Anónimo ----------------
    perform set_config('role', 'anon', true);
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);

    select count(c.id), count(c.id) filter (where c.status = 'borrador') into n, m
      from public.books b join public.chapters c on c.book_id = b.id
      where b.owner_id = autor;
    casos := array_append(casos, 'anónimo: la consulta del Estudio no trae borradores'); oks := oks || (n = 1 and m = 0); detalles := array_append(detalles, format('%s capítulos, %s borradores', n, m));

    select count(*) into n from public.chapters where id = cap_borr and blocks::text like '%Secreto%';
    casos := array_append(casos, 'anónimo: no lee el texto de un borrador'); oks := oks || (n = 0); detalles := array_append(detalles, n::text);

    -- ---------------- Lector ----------------
    perform set_config('role', 'authenticated', true);
    perform set_config('request.jwt.claims', json_build_object('sub', lector, 'role', 'authenticated')::text, true);

    select count(c.id), count(c.id) filter (where c.status = 'borrador') into n, m
      from public.books b join public.chapters c on c.book_id = b.id
      where b.owner_id = autor;
    casos := array_append(casos, 'lector: la consulta del Estudio no trae borradores'); oks := oks || (n = 1 and m = 0); detalles := array_append(detalles, format('%s capítulos, %s borradores', n, m));

    select count(*) into n from public.chapters where id = cap_borr and blocks::text like '%Secreto%';
    casos := array_append(casos, 'lector: no lee el texto de un borrador'); oks := oks || (n = 0); detalles := array_append(detalles, n::text);

    -- ---------------- Autor ----------------
    perform set_config('request.jwt.claims', json_build_object('sub', autor, 'role', 'authenticated')::text, true);

    select count(c.id), count(c.id) filter (where c.status = 'borrador') into n, m
      from public.books b join public.chapters c on c.book_id = b.id
      where b.owner_id = autor;
    casos := array_append(casos, 'autor: la consulta del Estudio trae publicados y borradores'); oks := oks || (n = 2 and m = 1); detalles := array_append(detalles, format('%s capítulos, %s borradores', n, m));

    select count(*) into n from public.chapters where id = cap_borr and blocks::text like '%Secreto%';
    casos := array_append(casos, 'autor: lee el texto de su borrador'); oks := oks || (n = 1); detalles := array_append(detalles, n::text);

    select count(*) into n from public.books where owner_id = autor;
    casos := array_append(casos, 'autor: el filtro por dueño deja fuera los libros de otro autor'); oks := oks || (n = 1); detalles := array_append(detalles, n::text || ' libros');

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

select * from pg_temp.estudio_0003();
