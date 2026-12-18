-- Pruebas de `private.count_words` y de la columna `chapters.word_count` (spec 0002).
-- Los casos de recuento son los mismos que los de `countWords` en
-- src/lib/domain/books.test.ts: las dos reglas deben dar siempre el mismo número.
-- Al final DESHACE TODO (subtransacción revertida): no deja datos en la base.
-- Ejecutar como `postgres` (`pnpm db:test`). Cada fila es un caso; `ok` debe ser true.

create or replace function pg_temp.conteo_de_palabras_0002()
returns table (caso text, ok boolean, detalle text)
language plpgsql
as $$
declare
  casos text[] := '{}';
  oks boolean[] := '{}';
  detalles text[] := '{}';

  recuento record;
  invalido record;
  n integer;
  libro uuid;
  capitulo uuid;
begin
  -- ---------------- Recuentos (mismos casos que books.test.ts) ----------------
  for recuento in
    select *
    from (
      values
        (
          'mezcla de bloques, ignorando espacios extra',
          '[{"kind":"paragraph","text":"  una  dos\ntres "},{"kind":"quote","quoteId":"q","text":"cuatro"},{"kind":"verse","lines":["cinco seis","siete"]},{"kind":"heading","text":"ocho"}]'::jsonb,
          8
        ),
        ('solo espacios', '[{"kind":"paragraph","text":"   "}]'::jsonb, 0),
        ('sin bloques', '[]'::jsonb, 0),
        (
          'espacios Unicode (no separable, U+2003, ideográfico, BOM)',
          '[{"kind":"paragraph","text":"uno dos tres　cuatro﻿cinco"}]'::jsonb,
          5
        ),
        ('la puntuación no separa', '[{"kind":"paragraph","text":"¡Hola!—dijo él."}]'::jsonb, 2),
        ('el espacio de ancho cero no separa', '[{"kind":"paragraph","text":"uno​dos"}]'::jsonb, 1)
    ) as t (nombre, bloques, esperado)
  loop
    n := private.count_words(recuento.bloques);
    casos := array_append(casos, 'recuento: ' || recuento.nombre);
    oks := array_append(oks, n = recuento.esperado);
    detalles := array_append(detalles, n::text || ' (esperado ' || recuento.esperado::text || ')');
  end loop;

  -- ---------------- Bloques que el dominio rechaza ----------------
  for invalido in
    select *
    from (
      values
        ('tipo de bloque desconocido', '[{"kind":"poema","text":"uno"}]'::jsonb),
        ('párrafo sin texto', '[{"kind":"paragraph"}]'::jsonb),
        ('estrofa sin lista de versos', '[{"kind":"verse","lines":"uno"}]'::jsonb),
        ('verso que no es texto', '[{"kind":"verse","lines":[1]}]'::jsonb),
        ('bloques que no son una lista', '{"kind":"paragraph","text":"uno"}'::jsonb)
    ) as t (nombre, bloques)
  loop
    begin
      n := private.count_words(invalido.bloques);
      casos := array_append(casos, 'rechaza: ' || invalido.nombre);
      oks := array_append(oks, false);
      detalles := array_append(detalles, 'no lanzó error, contó ' || n::text);
    exception when others then
      casos := array_append(casos, 'rechaza: ' || invalido.nombre);
      oks := array_append(oks, sqlerrm like 'jf_invalid_blocks:%');
      detalles := array_append(detalles, sqlerrm);
    end;
  end loop;

  -- ---------------- Columna generada ----------------
  begin
    insert into public.books (
      slug, shelf, position, title, synopsis, category, cover_color,
      classic_author_name, classic_author_born, classic_author_died, source_url, source_revision
    )
    values (
      'prueba-conteo', 'classics', 99, 'Prueba de conteo', 'Sinopsis', 'Narrativa', '#7A4A22',
      'Autor de prueba', 1800, 1850, 'https://es.wikisource.org/wiki/Prueba', 1
    )
    returning id into libro;

    insert into public.chapters (book_id, number, title, blocks)
    values (libro, 1, 'Uno', '[{"kind":"paragraph","text":"tres palabras aquí"}]')
    returning id, word_count into capitulo, n;
    casos := array_append(casos, 'columna: se calcula al crear el capítulo');
    oks := array_append(oks, n = 3);
    detalles := array_append(detalles, n::text);

    update public.chapters
    set blocks = '[{"kind":"verse","lines":["una dos","tres cuatro cinco"]}]'
    where id = capitulo
    returning word_count into n;
    casos := array_append(casos, 'columna: se recalcula al cambiar el texto');
    oks := array_append(oks, n = 5);
    detalles := array_append(detalles, n::text);

    begin
      insert into public.chapters (book_id, number, title, blocks)
      values (libro, 2, 'Dos', '[{"kind":"imagen"}]');
      casos := array_append(casos, 'columna: un capítulo con bloques inválidos no se guarda');
      oks := array_append(oks, false);
      detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'columna: un capítulo con bloques inválidos no se guarda');
      oks := array_append(oks, sqlerrm like 'jf_invalid_blocks:%');
      detalles := array_append(detalles, sqlerrm);
    end;

    begin
      update public.chapters set word_count = 1 where id = capitulo;
      casos := array_append(casos, 'columna: no se puede escribir a mano');
      oks := array_append(oks, false);
      detalles := array_append(detalles, 'se escribió');
    exception when others then
      casos := array_append(casos, 'columna: no se puede escribir a mano');
      oks := array_append(oks, sqlstate = '428C9'); -- generated_always
      detalles := array_append(detalles, sqlerrm);
    end;

    raise exception 'jf_fin_de_pruebas';
  exception when others then
    if sqlerrm <> 'jf_fin_de_pruebas' then
      casos := array_append(casos, 'error inesperado (las pruebas se detuvieron)');
      oks := array_append(oks, false);
      detalles := array_append(detalles, sqlerrm);
    end if;
  end;

  return query
    select c, o, d
    from unnest(casos, oks, detalles) as t (c, o, d);
end;
$$;

select * from pg_temp.conteo_de_palabras_0002();
