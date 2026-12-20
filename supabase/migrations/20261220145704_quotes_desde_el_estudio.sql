-- Quotes desde el Estudio (spec 0004, parte 2). La fuente de verdad de un Quote es la
-- tabla `quotes` (cierra la pregunta abierta de la spec 0002): guarda su texto y su
-- capítulo, y el lector lo ubica en el párrafo que lo contiene. Si el texto publicado deja
-- de contenerlo, `missing_since` lo marca para avisar.

-- ---------------------------------------------------------------------------
-- 1. Columnas y restricciones
-- ---------------------------------------------------------------------------

alter table public.quotes
  add column missing_since timestamptz;

comment on column public.quotes.missing_since is
  'Desde cuándo el texto publicado del capítulo ya no contiene el fragmento (null: lo contiene).';

-- Un fragmento no se repite en el mismo capítulo.
alter table public.quotes
  add constraint quotes_chapter_text_key unique (chapter_id, text);

-- ---------------------------------------------------------------------------
-- 2. ¿El capítulo contiene el fragmento?
-- ---------------------------------------------------------------------------

-- Texto de un bloque como `blockText` (src/lib/domain/books.ts): los versos se unen con
-- saltos de línea; los títulos de sección y los separadores no cuentan. En los libros
-- propios se compara sin asteriscos: son las marcas de negrita y cursiva, y un Quote se
-- guarda sin ellas. Los clásicos se comparan tal cual (usan `***` para ocultar nombres).
create function private.fragment_in_blocks(p_blocks jsonb, p_fragment text, p_strip_marks boolean)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select exists (
    select 1
    from jsonb_array_elements(p_blocks) as b(block)
    cross join lateral (
      select case b.block ->> 'kind'
        when 'paragraph' then b.block ->> 'text'
        when 'quote' then b.block ->> 'text'
        when 'verse' then (
          select string_agg(line, E'\n' order by ord)
          from jsonb_array_elements_text(b.block -> 'lines') with ordinality as l(line, ord)
        )
      end as raw
    ) as t
    where t.raw is not null
      and position(
        p_fragment in case when p_strip_marks then replace(t.raw, '*', '') else t.raw end
      ) > 0
  );
$$;

revoke all on function private.fragment_in_blocks(jsonb, text, boolean) from public;

-- ---------------------------------------------------------------------------
-- 3. Crear Quotes
-- ---------------------------------------------------------------------------

-- Crea Quotes de un capítulo publicado de un libro propio de quien pide, en el orden
-- recibido y al final del feed. Es `security definer` porque `feed_position` es global
-- (también cuenta Quotes que RLS no deja ver) y porque nadie más puede insertar en
-- `quotes`; por eso comprueba aquí, explícitamente, el rol, el dueño y cada texto.
create function public.create_quotes(p_chapter_id uuid, p_texts text[])
returns setof uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  target public.chapters;
  next_position integer;
  raw_fragment text;
  fragment text;
  new_id uuid;
begin
  if (select auth.uid()) is null
     or not private.is_author()
     or not exists (
       select 1
       from public.chapters c
       join public.books b on b.id = c.book_id
       where c.id = p_chapter_id
         and b.owner_id = (select auth.uid())
     ) then
    raise exception using errcode = 'P0001', message = 'jf_not_owner';
  end if;

  select * into target from public.chapters where id = p_chapter_id;
  if target.status <> 'publicado' then
    raise exception using errcode = 'P0001', message = 'jf_not_published';
  end if;

  if p_texts is null or cardinality(p_texts) = 0 then
    raise exception using errcode = 'P0001', message = 'jf_invalid_quote';
  end if;

  -- Dos creaciones a la vez no deben elegir la misma posición del feed.
  perform pg_advisory_xact_lock(hashtext('public.quotes.feed_position'));
  select coalesce(max(feed_position), 0) into next_position from public.quotes;

  foreach raw_fragment in array p_texts loop
    fragment := btrim(coalesce(raw_fragment, ''), E' \t\n\r');
    if char_length(fragment) not between 1 and 280 then
      raise exception using errcode = 'P0001', message = 'jf_invalid_quote';
    end if;
    if not private.fragment_in_blocks(target.blocks, fragment, true) then
      raise exception using errcode = 'P0001', message = 'jf_fragment_not_found';
    end if;
    if exists (
      select 1 from public.quotes where chapter_id = p_chapter_id and text = fragment
    ) then
      raise exception using errcode = 'P0001', message = 'jf_duplicate_quote';
    end if;

    next_position := next_position + 1;
    insert into public.quotes (chapter_id, text, feed_position)
    values (p_chapter_id, fragment, next_position)
    returning id into new_id;
    return next new_id;
  end loop;
end;
$$;

revoke all on function public.create_quotes(uuid, text[]) from public, anon;
grant execute on function public.create_quotes(uuid, text[]) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Fragmentos que ya no están
-- ---------------------------------------------------------------------------

-- Al cambiar el texto de un capítulo (publicar cambios o una carga por terminal), sus
-- Quotes se vuelven a buscar. `security definer`: quien publica no puede editar `quotes`.
create function private.chapters_after_blocks_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  own_book boolean;
begin
  select b.shelf = 'mine' into own_book from public.books b where b.id = new.book_id;

  update public.quotes q
    set missing_since = case
      when private.fragment_in_blocks(new.blocks, q.text, coalesce(own_book, false)) then null
      else coalesce(q.missing_since, now())
    end
    where q.chapter_id = new.id;

  return null;
end;
$$;

revoke all on function private.chapters_after_blocks_update() from public;

create trigger chapters_after_blocks_update
  after update of blocks on public.chapters
  for each row
  when (old.blocks is distinct from new.blocks)
  execute function private.chapters_after_blocks_update();

-- ---------------------------------------------------------------------------
-- 5. Permisos y políticas por dueño
-- ---------------------------------------------------------------------------

-- Los Quotes solo se crean con `create_quotes` y no se editan.
revoke insert, update on table public.quotes from authenticated;

alter policy "quotes: visibles si su capítulo está publicado"
  on public.quotes
  using (
    exists (
      select 1
      from public.chapters c
      where c.id = quotes.chapter_id
        and c.status = 'publicado'
    )
    or private.can_manage_chapter(chapter_id)
  );

alter policy "quotes: el autor crea"
  on public.quotes
  with check (private.can_manage_chapter(chapter_id));

alter policy "quotes: el autor edita"
  on public.quotes
  using (private.can_manage_chapter(chapter_id))
  with check (private.can_manage_chapter(chapter_id));

alter policy "quotes: el autor borra"
  on public.quotes
  using (private.can_manage_chapter(chapter_id));
