-- 0002 · Recuento de palabras de cada capítulo, calculado por la base.
-- La ficha del libro muestra los minutos de lectura sin descargar el texto de los
-- capítulos: le basta con `chapters.word_count`.
--
-- `private.count_words` aplica la MISMA regla que `countWords` del dominio
-- (src/lib/domain/books.ts): una palabra es un tramo sin espacios en blanco, con los
-- mismos espacios que `\s` de JavaScript (incluidos el no separable, los de U+2000 a
-- U+200A, el ideográfico y el BOM). Los versos de una estrofa cuentan por separado,
-- igual que unidos con saltos de línea. Las pruebas de los dos lados usan los mismos
-- casos (books.test.ts y supabase/tests/0002_conteo_de_palabras.sql).
--
-- Un bloque que el dominio rechazaría (tipo desconocido, sin texto) también lo rechaza
-- la base: así no se guarda un capítulo que la app no podría mostrar.
--
-- Si la regla cambia, la columna NO se recalcula sola: la migración que la cambie debe
-- volver a escribir los capítulos para que `word_count` se actualice.

create function private.count_words(blocks jsonb)
returns integer
language plpgsql
immutable
set search_path = ''
as $$
declare
  word_pattern constant text :=
    '[^\t\n\v\f\r    -     　﻿]+';
  block jsonb;
  line jsonb;
  total integer := 0;
begin
  if pg_catalog.jsonb_typeof(blocks) is distinct from 'array' then
    raise exception 'jf_invalid_blocks: se esperaba una lista de bloques';
  end if;

  for block in select value from pg_catalog.jsonb_array_elements(blocks) loop
    case block ->> 'kind'
      when 'paragraph', 'heading', 'quote' then
        if pg_catalog.jsonb_typeof(block -> 'text') is distinct from 'string' then
          raise exception 'jf_invalid_blocks: un bloque % sin texto', block ->> 'kind';
        end if;
        total := total + pg_catalog.regexp_count(block ->> 'text', word_pattern);
      when 'verse' then
        if pg_catalog.jsonb_typeof(block -> 'lines') is distinct from 'array' then
          raise exception 'jf_invalid_blocks: una estrofa sin versos';
        end if;
        for line in select value from pg_catalog.jsonb_array_elements(block -> 'lines') loop
          if pg_catalog.jsonb_typeof(line) is distinct from 'string' then
            raise exception 'jf_invalid_blocks: un verso que no es texto';
          end if;
          total := total + pg_catalog.regexp_count(line #>> '{}', word_pattern);
        end loop;
      else
        raise exception 'jf_invalid_blocks: tipo de bloque desconocido: %',
          coalesce(block ->> 'kind', 'ninguno');
    end case;
  end loop;

  return total;
end;
$$;

-- Solo la usa la columna generada: la calcula quien escribe el capítulo (el autor).
revoke all on function private.count_words(jsonb) from public;
grant execute on function private.count_words(jsonb) to authenticated;

alter table public.chapters
  add column word_count integer not null
  generated always as (private.count_words(blocks)) stored;
