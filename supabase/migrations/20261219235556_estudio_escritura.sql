-- 0004 · Estudio: escribir y publicar (parte 1, bloque 1)
--
-- 1. Separador de escena: `private.count_words` acepta el bloque `scene-break` (0 palabras).
-- 2. Capítulos por dueño: crear, editar, borrar y leer borradores exige ser autor y dueño
--    del libro (o que sea un clásico, que gestiona el autor del sitio). Hasta ahora bastaba
--    el rol `author` (pendiente anotado en la spec 0003).
-- 3. Libros ocultos hasta publicar: un libro propio solo es público cuando tiene un
--    capítulo publicado; su dueño siempre lo ve.
-- 4. `chapter_drafts`: cambios sin publicar de un capítulo publicado, solo para su dueño.
-- 5. Funciones para crear libros y capítulos y para publicar, y la regla de borrado (solo
--    el último capítulo y solo si es borrador).
--
-- Las funciones auxiliares que miran `books` desde las políticas de `chapters` (y al
-- revés) son `security definer`: si una política consultara la otra tabla con RLS, las dos
-- políticas se llamarían entre sí (recursión infinita).

-- ---------------------------------------------------------------------------
-- 1. Separador de escena
-- ---------------------------------------------------------------------------

-- Mismo patrón que la migración conteo_de_palabras, con los espacios Unicode escritos
-- como escapes (\uXXXX) para que el archivo sea ASCII y no se pierdan al copiarlo.
create or replace function private.count_words(blocks jsonb)
returns integer
language plpgsql
immutable
set search_path = ''
as $$
declare
  word_pattern constant text :=
    '[^\t\n\v\f\r \u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]+';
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
      when 'scene-break' then
        null;
      else
        raise exception 'jf_invalid_blocks: tipo de bloque desconocido: %',
          coalesce(block ->> 'kind', 'ninguno');
    end case;
  end loop;

  return total;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Funciones auxiliares de las políticas
-- ---------------------------------------------------------------------------

-- ¿Quien pide es autor y el libro es suyo (o un clásico)?
create function private.can_manage_book(p_book_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_author()
    and exists (
      select 1
      from public.books b
      where b.id = p_book_id
        and (b.owner_id = (select auth.uid()) or b.shelf = 'classics')
    );
$$;

revoke all on function private.can_manage_book(uuid) from public;
grant execute on function private.can_manage_book(uuid) to anon, authenticated;

-- ¿El libro tiene algún capítulo publicado? (sin pasar por RLS de `chapters`)
create function private.book_has_published_chapter(p_book_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.chapters c
    where c.book_id = p_book_id
      and c.status = 'publicado'
  );
$$;

revoke all on function private.book_has_published_chapter(uuid) from public;
grant execute on function private.book_has_published_chapter(uuid) to anon, authenticated;

-- ¿Quien pide puede gestionar el libro de este capítulo?
create function private.can_manage_chapter(p_chapter_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.chapters c
    where c.id = p_chapter_id
      and private.can_manage_book(c.book_id)
  );
$$;

revoke all on function private.can_manage_chapter(uuid) from public;
grant execute on function private.can_manage_chapter(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Políticas de libros y capítulos
-- ---------------------------------------------------------------------------

alter policy "libros: lectura pública"
  on public.books
  using (
    shelf = 'classics'
    or owner_id = (select auth.uid())
    or private.book_has_published_chapter(id)
  );

alter policy "capítulos: publicados para todos, borradores solo el autor"
  on public.chapters
  using (
    status = 'publicado'
    or ((select private.is_author()) and private.can_manage_book(book_id))
  );

alter policy "capítulos: el autor crea"
  on public.chapters
  with check (private.can_manage_book(book_id));

alter policy "capítulos: el autor edita"
  on public.chapters
  using (private.can_manage_book(book_id))
  with check (private.can_manage_book(book_id));

alter policy "capítulos: el autor borra"
  on public.chapters
  using (private.can_manage_book(book_id));

-- Desde la API solo se borra el último capítulo de un libro y solo si es borrador: así no
-- quedan huecos en la numeración que ven los lectores. Si el libro ya no existe, es su
-- borrado en cascada (las acciones de clave foránea corren después de borrar el libro).
create function private.chapters_before_delete()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not private.is_api_user()
     or not exists (select 1 from public.books where id = old.book_id) then
    return old;
  end if;

  if old.status = 'publicado' then
    raise exception using errcode = 'P0001', message = 'jf_chapter_published';
  end if;

  if exists (
    select 1 from public.chapters
    where book_id = old.book_id and number > old.number
  ) then
    raise exception using errcode = 'P0001', message = 'jf_not_last_chapter';
  end if;

  return old;
end;
$$;

create trigger chapters_before_delete
  before delete on public.chapters
  for each row execute function private.chapters_before_delete();

-- ---------------------------------------------------------------------------
-- 4. Cambios sin publicar
-- ---------------------------------------------------------------------------

create table public.chapter_drafts (
  chapter_id uuid primary key references public.chapters (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  blocks jsonb not null check (jsonb_typeof(blocks) = 'array'),
  word_count integer not null generated always as (private.count_words(blocks)) stored,
  updated_at timestamptz not null default now()
);

comment on table public.chapter_drafts is
  'Cambios sin publicar de un capítulo publicado (spec 0004). Solo los lee su dueño.';

create trigger chapter_drafts_set_updated_at
  before update on public.chapter_drafts
  for each row execute function private.set_updated_at();

-- Un borrador se edita en su propia fila de `chapters`; aquí solo van los publicados.
create function private.chapter_drafts_before_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.chapters
    where id = new.chapter_id and status = 'publicado'
  ) then
    raise exception using errcode = 'P0001', message = 'jf_not_published';
  end if;
  return new;
end;
$$;

create trigger chapter_drafts_before_insert
  before insert on public.chapter_drafts
  for each row execute function private.chapter_drafts_before_insert();

alter table public.chapter_drafts enable row level security;

revoke all on table public.chapter_drafts from anon, authenticated;
grant select, delete on table public.chapter_drafts to authenticated;
grant insert (chapter_id, title, blocks) on table public.chapter_drafts to authenticated;
grant update (title, blocks) on table public.chapter_drafts to authenticated;

create policy "cambios sin publicar: el dueño lee"
  on public.chapter_drafts for select
  to authenticated
  using (private.can_manage_chapter(chapter_id));

create policy "cambios sin publicar: el dueño crea"
  on public.chapter_drafts for insert
  to authenticated
  with check (private.can_manage_chapter(chapter_id));

create policy "cambios sin publicar: el dueño edita"
  on public.chapter_drafts for update
  to authenticated
  using (private.can_manage_chapter(chapter_id))
  with check (private.can_manage_chapter(chapter_id));

create policy "cambios sin publicar: el dueño descarta"
  on public.chapter_drafts for delete
  to authenticated
  using (private.can_manage_chapter(chapter_id));

-- ---------------------------------------------------------------------------
-- 5. Crear y publicar
-- ---------------------------------------------------------------------------

-- Slugs y posiciones de TODOS los libros, también los ocultos de otros autores (que RLS
-- no deja ver): si no, se elegiría un slug o una posición ya ocupados.
create function private.free_book_slug(p_base text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  candidate text := p_base;
  n integer := 1;
begin
  while exists (select 1 from public.books where slug = candidate) loop
    n := n + 1;
    candidate := p_base || '-' || n;
  end loop;
  return candidate;
end;
$$;

revoke all on function private.free_book_slug(text) from public;
grant execute on function private.free_book_slug(text) to authenticated;

create function private.next_own_book_position()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(max(position), 0) + 1 from public.books where shelf = 'mine';
$$;

revoke all on function private.next_own_book_position() from public;
grant execute on function private.next_own_book_position() to authenticated;

-- Crea un libro propio a nombre de quien pide, con su capítulo 1 en borrador. Devuelve
-- el slug elegido. Las validaciones de longitud y categoría las repiten los checks.
create function public.create_own_book(
  p_title text,
  p_hook text,
  p_synopsis text,
  p_category text,
  p_cover_color text,
  p_base_slug text
)
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  new_book uuid;
  new_slug text;
begin
  if uid is null then
    raise exception using errcode = 'P0001', message = 'jf_auth_required';
  end if;
  if not private.is_author() then
    raise exception using errcode = 'P0001', message = 'jf_author_only';
  end if;
  if p_base_slug is null
     or char_length(p_base_slug) not between 1 and 60
     or p_base_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then
    raise exception using errcode = 'P0001', message = 'jf_invalid_slug';
  end if;

  new_slug := private.free_book_slug(p_base_slug);

  insert into public.books (slug, shelf, position, title, hook, synopsis, category, cover_color, owner_id)
  values (new_slug, 'mine', private.next_own_book_position(), p_title, p_hook, p_synopsis,
          p_category, p_cover_color, uid)
  returning id into new_book;

  insert into public.chapters (book_id, number, title)
  values (new_book, 1, 'Capítulo 1');

  return new_slug;
end;
$$;

revoke all on function public.create_own_book(text, text, text, text, text, text) from public, anon;
grant execute on function public.create_own_book(text, text, text, text, text, text) to authenticated;

-- Añade un capítulo en borrador al final de un libro propio. Devuelve su número.
create function public.create_own_chapter(p_book_slug text)
returns integer
language plpgsql
volatile
set search_path = ''
as $$
declare
  target_book uuid;
  next_number integer;
begin
  select b.id into target_book
  from public.books b
  where b.slug = p_book_slug
    and b.owner_id = (select auth.uid());

  if target_book is null or not private.can_manage_book(target_book) then
    raise exception using errcode = 'P0001', message = 'jf_target_unavailable';
  end if;

  select coalesce(max(c.number), 0) + 1 into next_number
  from public.chapters c
  where c.book_id = target_book;

  insert into public.chapters (book_id, number, title)
  values (target_book, next_number, 'Capítulo ' || next_number);

  return next_number;
end;
$$;

revoke all on function public.create_own_chapter(text) from public, anon;
grant execute on function public.create_own_chapter(text) to authenticated;

-- Publica un borrador, o los cambios pendientes de un capítulo publicado, en una sola
-- transacción. Un capítulo sin palabras no se publica.
create function public.publish_chapter(p_chapter_id uuid)
returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  current_chapter public.chapters;
  pending public.chapter_drafts;
begin
  if not private.can_manage_chapter(p_chapter_id) then
    raise exception using errcode = 'P0001', message = 'jf_not_owner';
  end if;

  select * into current_chapter from public.chapters where id = p_chapter_id for update;

  if current_chapter.status = 'borrador' then
    if current_chapter.word_count = 0 then
      raise exception using errcode = 'P0001', message = 'jf_empty_chapter';
    end if;
    update public.chapters
      set status = 'publicado', published_at = now()
      where id = p_chapter_id;
    return;
  end if;

  select * into pending from public.chapter_drafts where chapter_id = p_chapter_id for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'jf_no_changes';
  end if;
  if pending.word_count = 0 then
    raise exception using errcode = 'P0001', message = 'jf_empty_chapter';
  end if;

  update public.chapters
    set title = pending.title, blocks = pending.blocks
    where id = p_chapter_id;
  delete from public.chapter_drafts where chapter_id = p_chapter_id;
end;
$$;

revoke all on function public.publish_chapter(uuid) from public, anon;
grant execute on function public.publish_chapter(uuid) to authenticated;
