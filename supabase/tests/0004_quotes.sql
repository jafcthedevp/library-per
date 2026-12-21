-- Pruebas de los Quotes desde el Estudio (spec 0004, parte 2): `create_quotes` (solo el
-- dueño, solo capítulos publicados, cada texto presente en lo publicado y sin repetir, al
-- final del feed), `missing_since` al editar y al restaurar el párrafo, permisos y
-- políticas por dueño.
-- Al final DESHACE TODO (subtransacción revertida). Cada fila es un caso; `ok` debe ser true.

create or replace function pg_temp.quotes_0004()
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

  texto constant jsonb := '[{"kind":"paragraph","text":"**Hola** mundo, esta es la primera frase."},{"kind":"scene-break"},{"kind":"paragraph","text":"Segundo párrafo con *cursiva* dentro."}]';
  sin_hola constant jsonb := '[{"kind":"paragraph","text":"Adiós mundo, esta es la primera frase."},{"kind":"paragraph","text":"Segundo párrafo con *cursiva* dentro."}]';

  libro_slug text;
  cap uuid;
  version timestamptz;
  ids uuid[];
  q_hola uuid;
  pos_antes integer;
  posiciones integer[];
  txt text;
  n integer;
  b boolean;
begin
  begin
    -- ---------------- Preparación (como postgres) ----------------
    insert into auth.users (id, email, raw_user_meta_data)
    values
      (autor, 'autor@prueba.test', '{}'),
      (otro_autor, 'otro-autor@prueba.test', '{}'),
      (lector, 'lector@prueba.test', '{}');
    update public.profiles set role = 'author' where id in (autor, otro_autor);

    b := private.fragment_in_blocks('[{"kind":"paragraph","text":"Es más mala que la señora de***."}]', 'la señora de***', false);
    casos := array_append(casos, 'fragment_in_blocks: un clásico se compara tal cual (con ***)'); oks := oks || b; detalles := array_append(detalles, b::text);

    b := private.fragment_in_blocks('[{"kind":"verse","lines":["Primer verso","segundo verso"]}]', E'Primer verso\nsegundo', false);
    casos := array_append(casos, 'fragment_in_blocks: los versos se unen con saltos de línea'); oks := oks || b; detalles := array_append(detalles, b::text);

    b := private.fragment_in_blocks('[{"kind":"heading","text":"Capítulo"}]', 'Capítulo', false);
    casos := array_append(casos, 'fragment_in_blocks: un título de sección no cuenta'); oks := oks || (not b); detalles := array_append(detalles, b::text);

    perform set_config('role', 'authenticated', true);
    perform set_config('request.jwt.claims', json_build_object('sub', autor, 'role', 'authenticated')::text, true);

    libro_slug := public.create_own_book('Libro de prueba', 'Gancho', 'Sinopsis', 'Romance', '#8C2F39', 'zz-quotes-prueba');
    select c.id, c.updated_at into cap, version
    from public.chapters c join public.books bk on bk.id = c.book_id
    where bk.slug = libro_slug and c.number = 1;
    version := public.save_chapter(cap, 'Capítulo 1', texto, version);

    -- ---------------- Solo capítulos publicados ----------------
    begin
      perform public.create_quotes(cap, array['Hola mundo']);
      casos := array_append(casos, 'autor: no crea Quotes de un borrador'); oks := oks || false; detalles := array_append(detalles, 'se crearon');
    exception when others then
      casos := array_append(casos, 'autor: no crea Quotes de un borrador'); oks := oks || (sqlerrm = 'jf_not_published'); detalles := array_append(detalles, sqlerrm);
    end;

    version := public.publish_chapter(cap, version);

    -- ---------------- Crear ----------------
    perform set_config('role', 'postgres', true);
    select coalesce(max(feed_position), 0) into pos_antes from public.quotes;
    perform set_config('role', 'authenticated', true);

    select array_agg(id) into ids from public.create_quotes(cap, array['  Hola mundo ']) as id;
    q_hola := ids[1];
    select text into txt from public.quotes where id = q_hola;
    casos := array_append(casos, 'autor: crea un Quote sin marcas ni espacios de los extremos'); oks := oks || (cardinality(ids) = 1 and txt = 'Hola mundo'); detalles := array_append(detalles, coalesce(txt, 'nada'));

    select array_agg(id) into ids from public.create_quotes(cap, array['Segundo párrafo con cursiva dentro.', 'esta es la primera frase']) as id;
    perform set_config('role', 'postgres', true);
    select array_agg(q.feed_position order by u.ord) into posiciones
    from unnest(array[q_hola] || ids) with ordinality as u(id, ord)
    join public.quotes q on q.id = u.id;
    perform set_config('role', 'authenticated', true);
    casos := array_append(casos, 'autor: los Quotes van al final del feed, en el orden recibido'); oks := oks || (posiciones = array[pos_antes + 1, pos_antes + 2, pos_antes + 3]); detalles := array_append(detalles, posiciones::text);

    begin
      perform public.create_quotes(cap, array['Hola mundo']);
      casos := array_append(casos, 'autor: un fragmento no se repite en el capítulo'); oks := oks || false; detalles := array_append(detalles, 'se creó');
    exception when others then
      casos := array_append(casos, 'autor: un fragmento no se repite en el capítulo'); oks := oks || (sqlerrm = 'jf_duplicate_quote'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      perform public.create_quotes(cap, array['primera frase', 'primera frase']);
      casos := array_append(casos, 'autor: tampoco repetido en la misma petición (y no crea ninguno)'); oks := oks || false; detalles := array_append(detalles, 'se crearon');
    exception when others then
      select count(*) into n from public.quotes where chapter_id = cap and text = 'primera frase';
      casos := array_append(casos, 'autor: tampoco repetido en la misma petición (y no crea ninguno)'); oks := oks || (sqlerrm = 'jf_duplicate_quote' and n = 0); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      perform public.create_quotes(cap, array['Esto no está en el capítulo']);
      casos := array_append(casos, 'autor: un fragmento que no está en el capítulo se rechaza'); oks := oks || false; detalles := array_append(detalles, 'se creó');
    exception when others then
      casos := array_append(casos, 'autor: un fragmento que no está en el capítulo se rechaza'); oks := oks || (sqlerrm = 'jf_fragment_not_found'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      perform public.create_quotes(cap, array[repeat('a', 281)]);
      casos := array_append(casos, 'autor: un Quote de más de 280 caracteres se rechaza'); oks := oks || false; detalles := array_append(detalles, 'se creó');
    exception when others then
      casos := array_append(casos, 'autor: un Quote de más de 280 caracteres se rechaza'); oks := oks || (sqlerrm = 'jf_invalid_quote'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      perform public.create_quotes(cap, array['   ']);
      casos := array_append(casos, 'autor: un Quote vacío se rechaza'); oks := oks || false; detalles := array_append(detalles, 'se creó');
    exception when others then
      casos := array_append(casos, 'autor: un Quote vacío se rechaza'); oks := oks || (sqlerrm = 'jf_invalid_quote'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      perform public.create_quotes(cap, '{}');
      casos := array_append(casos, 'autor: una lista vacía se rechaza'); oks := oks || false; detalles := array_append(detalles, 'se creó');
    exception when others then
      casos := array_append(casos, 'autor: una lista vacía se rechaza'); oks := oks || (sqlerrm = 'jf_invalid_quote'); detalles := array_append(detalles, sqlerrm);
    end;

    -- Un fragmento que solo está en los cambios sin publicar no vale.
    version := public.save_chapter(cap, 'Capítulo 1', sin_hola, version);
    begin
      perform public.create_quotes(cap, array['Adiós mundo']);
      casos := array_append(casos, 'autor: un fragmento de los cambios sin publicar se rechaza'); oks := oks || false; detalles := array_append(detalles, 'se creó');
    exception when others then
      casos := array_append(casos, 'autor: un fragmento de los cambios sin publicar se rechaza'); oks := oks || (sqlerrm = 'jf_fragment_not_found'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      insert into public.quotes (owner_id, chapter_id, text, feed_position) values (autor, cap, 'Directo', 999999);
      casos := array_append(casos, 'autor: no inserta Quotes directamente'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when insufficient_privilege then
      casos := array_append(casos, 'autor: no inserta Quotes directamente'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    -- ---------------- Fragmentos que ya no están ----------------
    version := public.publish_chapter(cap, version);
    select (missing_since is not null) into b from public.quotes where id = q_hola;
    select count(*) into n from public.quotes where chapter_id = cap and missing_since is null;
    casos := array_append(casos, 'autor: al publicar sin el párrafo, su Quote queda marcado y los demás no'); oks := oks || (b and n = 2); detalles := array_append(detalles, format('%s / %s encontrados', b, n));

    version := public.save_chapter(cap, 'Capítulo 1', texto, version);
    version := public.publish_chapter(cap, version);
    select (missing_since is null) into b from public.quotes where id = q_hola;
    casos := array_append(casos, 'autor: al restaurar el párrafo, el Quote deja de estar marcado'); oks := oks || b; detalles := array_append(detalles, b::text);

    -- ---------------- Nadie más ----------------
    perform set_config('request.jwt.claims', json_build_object('sub', otro_autor, 'role', 'authenticated')::text, true);
    begin
      perform public.create_quotes(cap, array['primera frase']);
      casos := array_append(casos, 'otro autor: no crea Quotes de un libro ajeno'); oks := oks || false; detalles := array_append(detalles, 'se creó');
    exception when others then
      casos := array_append(casos, 'otro autor: no crea Quotes de un libro ajeno'); oks := oks || (sqlerrm = 'jf_not_owner'); detalles := array_append(detalles, sqlerrm);
    end;

    delete from public.quotes where id = q_hola;
    get diagnostics n = row_count;
    casos := array_append(casos, 'otro autor: no quita Quotes de un libro ajeno'); oks := oks || (n = 0); detalles := array_append(detalles, n::text || ' filas');

    perform set_config('request.jwt.claims', json_build_object('sub', lector, 'role', 'authenticated')::text, true);
    begin
      perform public.create_quotes(cap, array['primera frase']);
      casos := array_append(casos, 'lector: no crea Quotes'); oks := oks || false; detalles := array_append(detalles, 'se creó');
    exception when others then
      casos := array_append(casos, 'lector: no crea Quotes'); oks := oks || (sqlerrm = 'jf_not_owner'); detalles := array_append(detalles, sqlerrm);
    end;

    perform set_config('role', 'anon', true);
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    select count(*) into n from public.quotes where chapter_id = cap;
    casos := array_append(casos, 'anónimo: ve los Quotes de un capítulo publicado'); oks := oks || (n = 3); detalles := array_append(detalles, n::text);

    begin
      perform public.create_quotes(cap, array['primera frase']);
      casos := array_append(casos, 'anónimo: no puede llamar a create_quotes'); oks := oks || false; detalles := array_append(detalles, 'se creó');
    exception when insufficient_privilege then
      casos := array_append(casos, 'anónimo: no puede llamar a create_quotes'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    -- ---------------- Quitar (dueño) ----------------
    perform set_config('role', 'authenticated', true);
    perform set_config('request.jwt.claims', json_build_object('sub', autor, 'role', 'authenticated')::text, true);
    delete from public.quotes where id = q_hola;
    get diagnostics n = row_count;
    casos := array_append(casos, 'autor: quita un Quote de su libro'); oks := oks || (n = 1); detalles := array_append(detalles, n::text || ' filas');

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

select * from pg_temp.quotes_0004();
