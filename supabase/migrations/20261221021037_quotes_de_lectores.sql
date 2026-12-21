-- 0006 · Quotes de lectores (migración 2)
--
-- Hasta ahora un Quote solo lo creaba el autor desde el Estudio, para el feed. Ahora cada
-- Quote tiene dueño, color y una nota opcional, y se puede ocultar por reportes como un
-- comentario. `feed_position` queda solo para los que el autor destaca en el feed.

-- ---------------------------------------------------------------------------
-- 1. Quotes con dueño, color, nota y ocultado
-- ---------------------------------------------------------------------------

alter table public.quotes
  add column owner_id uuid references public.profiles (id) on delete cascade,
  add column color text not null default 'vino'
    constraint quotes_color_check check (color in ('vino', 'verde-azulado', 'indigo')),
  add column note text
    constraint quotes_note_check check (note is null or char_length(note) between 1 and 280),
  add column hidden_at timestamptz;

comment on column public.quotes.owner_id is 'Quién publicó el Quote.';
comment on column public.quotes.note is 'Comentario opcional de quien publicó el Quote.';
comment on column public.quotes.hidden_at is
  'Oculto por moderación (3 reportes): solo lo ven su dueño y el autor.';

-- Los que ya existían los creó el autor: el dueño del libro o, en un clásico (sin
-- dueño), el autor del sitio.
update public.quotes q
set owner_id = coalesce(
  b.owner_id,
  (select p.id from public.profiles p where p.role = 'author' order by p.created_at limit 1)
)
from public.chapters c
join public.books b on b.id = c.book_id
where c.id = q.chapter_id;

alter table public.quotes
  alter column owner_id set not null,
  alter column feed_position drop not null;

comment on column public.quotes.feed_position is
  'Orden en el feed de los Quotes que el autor destaca (null: Quote de un lector).';

-- Dos personas pueden citar la misma frase; nadie, la misma dos veces.
alter table public.quotes drop constraint quotes_chapter_text_key;
alter table public.quotes
  add constraint quotes_owner_chapter_text_key unique (owner_id, chapter_id, text);

create index quotes_owner_created_idx on public.quotes (owner_id, created_at desc);
create index quotes_hidden_idx on public.quotes (hidden_at) where hidden_at is not null;

-- ---------------------------------------------------------------------------
-- 2. ¿El capítulo contiene el fragmento?
-- ---------------------------------------------------------------------------

-- Un lector cita lo que selecciona en pantalla, y ahí los saltos entre versos llegan como
-- espacios. Por eso los espacios seguidos cuentan como uno en los dos lados. Son los
-- mismos espacios que `\s` de JavaScript, como en `private.count_words`.
create function private.collapse_spaces(value text)
returns text
language sql
immutable
set search_path = ''
as $$
  select btrim(
    regexp_replace(
      value,
      '[\s   -     　﻿]+',
      ' ',
      'g'
    ),
    ' '
  );
$$;

revoke all on function private.collapse_spaces(text) from public;

-- Los textos de un capítulo que se pueden citar, como los compara la app
-- (`quoteAnchors`): los títulos de sección y los separadores no cuentan y, en los libros
-- propios, sin los asteriscos de las marcas.
create function private.quotable_texts(p_blocks jsonb, p_strip_marks boolean)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    array_agg(
      private.collapse_spaces(
        case when p_strip_marks then replace(t.raw, '*', '') else t.raw end
      )
    ),
    '{}'
  )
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
  where t.raw is not null;
$$;

revoke all on function private.quotable_texts(jsonb, boolean) from public;

create function private.fragment_in_texts(p_texts text[], p_fragment text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select exists (
    select 1
    from unnest(p_texts) as t(quotable)
    where position(private.collapse_spaces(p_fragment) in t.quotable) > 0
  );
$$;

revoke all on function private.fragment_in_texts(text[], text) from public;

create or replace function private.fragment_in_blocks(p_blocks jsonb, p_fragment text, p_strip_marks boolean)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select private.fragment_in_texts(private.quotable_texts(p_blocks, p_strip_marks), p_fragment);
$$;

-- Ahora un capítulo puede tener muchos Quotes: su texto se prepara una sola vez y solo se
-- escriben los Quotes que cambian de estado.
create or replace function private.chapters_after_blocks_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  own_book boolean;
  texts text[];
begin
  select b.shelf = 'mine' into own_book from public.books b where b.id = new.book_id;
  texts := private.quotable_texts(new.blocks, coalesce(own_book, false));

  update public.quotes q
    set missing_since = case when checked.here then null else now() end
    from (
      select o.id, private.fragment_in_texts(texts, o.text) as here
      from public.quotes o
      where o.chapter_id = new.id
    ) as checked
    where q.id = checked.id
      and checked.here is distinct from (q.missing_since is null);

  return null;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Destacar Quotes en el feed (Estudio)
-- ---------------------------------------------------------------------------

-- Igual que antes, con dueño. Si el autor ya había publicado ese fragmento como lector,
-- el Quote pasa al feed en vez de rechazarse: es el mismo Quote.
create or replace function private.create_quotes(p_chapter_id uuid, p_texts text[])
returns setof uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  target public.chapters;
  next_position integer;
  raw_fragment text;
  fragment text;
  new_id uuid;
begin
  if uid is null
     or not private.is_author()
     or not exists (
       select 1
       from public.chapters c
       join public.books b on b.id = c.book_id
       where c.id = p_chapter_id
         and b.owner_id = uid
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

    next_position := next_position + 1;
    new_id := null;
    insert into public.quotes as q (owner_id, chapter_id, text, feed_position)
    values (uid, p_chapter_id, fragment, next_position)
    on conflict (owner_id, chapter_id, text) do update
      set feed_position = excluded.feed_position
      where q.feed_position is null
    returning q.id into new_id;
    if new_id is null then
      raise exception using errcode = 'P0001', message = 'jf_duplicate_quote';
    end if;
    return next new_id;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Publicar un Quote (cualquier persona con `@usuario`)
-- ---------------------------------------------------------------------------

-- `security definer` porque nadie inserta en `quotes` directamente: aquí se comprueba
-- todo (sesión, `@usuario`, capítulo publicado, fragmento, color, nota, límites). El autor
-- no tiene límites ni reglas de enlaces, como en los comentarios.
create function private.publish_quote(p_chapter_id uuid, p_text text, p_color text, p_note text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  chapter_blocks jsonb;
  own_book boolean;
  fragment text := private.collapse_spaces(coalesce(p_text, ''));
  clean_note text := nullif(btrim(coalesce(p_note, ''), E' \t\n\r'), '');
  last_minute integer;
  last_hour integer;
  new_id uuid;
begin
  if uid is null then
    raise exception using errcode = 'P0001', message = 'jf_auth_required';
  end if;
  if not exists (select 1 from public.profiles where id = uid and username is not null) then
    raise exception using errcode = 'P0001', message = 'jf_username_required';
  end if;

  -- Un borrador responde lo mismo que un capítulo que no existe.
  select c.blocks, b.shelf = 'mine' into chapter_blocks, own_book
  from public.chapters c
  join public.books b on b.id = c.book_id
  where c.id = p_chapter_id and c.status = 'publicado';
  if not found then
    raise exception using errcode = 'P0001', message = 'jf_target_unavailable';
  end if;

  if char_length(fragment) not between 1 and 280
     or p_color is null
     or p_color not in ('vino', 'verde-azulado', 'indigo') then
    raise exception using errcode = 'P0001', message = 'jf_invalid_quote';
  end if;
  if char_length(clean_note) > 280 then
    raise exception using errcode = 'P0001', message = 'jf_invalid_note';
  end if;
  if not private.fragment_in_blocks(chapter_blocks, fragment, own_book) then
    raise exception using errcode = 'P0001', message = 'jf_fragment_not_found';
  end if;

  if not private.is_author() then
    -- Serializa los Quotes de la misma persona para que el conteo sea exacto.
    perform pg_advisory_xact_lock(hashtextextended('jf_quote:' || uid::text, 0));

    select
      count(*) filter (where created_at > now() - interval '1 minute'),
      count(*)
    into last_minute, last_hour
    from public.quotes
    where owner_id = uid and created_at > now() - interval '1 hour';
    if last_minute >= 5 or last_hour >= 30 then
      raise exception using errcode = 'P0001', message = 'jf_rate_limited';
    end if;

    if clean_note is not null then
      perform private.assert_links_allowed(clean_note);
    end if;
  end if;

  insert into public.quotes (owner_id, chapter_id, text, color, note)
  values (uid, p_chapter_id, fragment, p_color, clean_note)
  on conflict (owner_id, chapter_id, text) do nothing
  returning id into new_id;
  if new_id is null then
    raise exception using errcode = 'P0001', message = 'jf_duplicate_quote';
  end if;
  return new_id;
end;
$$;

revoke all on function private.publish_quote(uuid, text, text, text) from public, anon;
grant execute on function private.publish_quote(uuid, text, text, text) to authenticated;

-- La API solo expone `public`: un envoltorio `security invoker`, como `create_quotes`.
create function public.publish_quote(p_chapter_id uuid, p_text text, p_color text, p_note text default null)
returns uuid
language sql
volatile
set search_path = ''
as $$
  select private.publish_quote(p_chapter_id, p_text, p_color, p_note);
$$;

revoke all on function public.publish_quote(uuid, text, text, text) from public, anon;
grant execute on function public.publish_quote(uuid, text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Permisos y políticas de `quotes`
-- ---------------------------------------------------------------------------

-- Lo oculto solo lo ven su dueño y el autor.
alter policy "quotes: visibles si su capítulo está publicado"
  on public.quotes
  using (
    (
      exists (
        select 1
        from public.chapters c
        where c.id = quotes.chapter_id
          and c.status = 'publicado'
      )
      and (
        hidden_at is null
        or owner_id = (select auth.uid())
        or (select private.is_author())
      )
    )
    or private.can_manage_chapter(chapter_id)
  );

-- Un Quote no se edita: lo único que cambia es `hidden_at`, y solo el autor.
grant update (hidden_at) on table public.quotes to authenticated;

alter policy "quotes: el autor edita"
  on public.quotes
  using ((select private.is_author()))
  with check ((select private.is_author()));
alter policy "quotes: el autor edita" on public.quotes
  rename to "quotes: el autor oculta o vuelve a mostrar";

-- Borran su dueño, quien gestiona el libro y, si es de un lector, el autor (moderación).
-- Un Quote destacado de un libro ajeno solo lo quita quien lo gestiona.
alter policy "quotes: el autor borra"
  on public.quotes
  using (
    owner_id = (select auth.uid())
    or (feed_position is null and (select private.is_author()))
    or private.can_manage_chapter(chapter_id)
  );
alter policy "quotes: el autor borra" on public.quotes
  rename to "quotes: borran su dueño y el autor";

-- ---------------------------------------------------------------------------
-- 6. Reportes de Quotes
-- ---------------------------------------------------------------------------

alter table public.reports
  add column quote_id uuid references public.quotes (id) on delete cascade;

alter table public.reports drop constraint reports_single_target;
alter table public.reports
  add constraint reports_single_target
    check (num_nonnulls(comment_id, thread_id, quote_id) = 1),
  add constraint reports_once_per_quote unique (reporter_id, quote_id);

create index reports_quote_idx on public.reports (quote_id);

grant insert (quote_id) on table public.reports to authenticated;

create or replace function private.reports_before_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  target_owner uuid;
begin
  if new.comment_id is not null then
    select author_id into target_owner from public.comments where id = new.comment_id;
  elsif new.thread_id is not null then
    select opened_by into target_owner from public.threads where id = new.thread_id;
  else
    select owner_id into target_owner from public.quotes where id = new.quote_id;
  end if;

  if target_owner is null then
    raise exception using errcode = 'P0001', message = 'jf_target_unavailable';
  end if;

  if target_owner = (select auth.uid()) then
    raise exception using errcode = 'P0001', message = 'jf_cannot_report_own';
  end if;

  return new;
end;
$$;

create or replace function private.reports_after_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.comment_id is not null then
    if (select count(*) from public.reports where comment_id = new.comment_id) >= 3 then
      update public.comments set hidden_at = now()
      where id = new.comment_id and hidden_at is null;
    end if;
  elsif new.thread_id is not null then
    if (select count(*) from public.reports where thread_id = new.thread_id) >= 3 then
      update public.threads set hidden_at = now()
      where id = new.thread_id and hidden_at is null;
    end if;
  elsif (select count(*) from public.reports where quote_id = new.quote_id) >= 3 then
    update public.quotes set hidden_at = now()
    where id = new.quote_id and hidden_at is null;
  end if;

  return null;
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. La cola de moderación con Quotes
-- ---------------------------------------------------------------------------

-- `create or replace view` conserva los permisos; la columna nueva (`note`) va al final.
create or replace view public.moderation_queue
with (security_invoker = true)
as
with report_totals as (
  select
    comment_id,
    thread_id,
    quote_id,
    count(*)::integer as report_count,
    max(created_at) as last_reported_at
  from public.reports
  group by comment_id, thread_id, quote_id
),
pending_comments as (
  select comment_id as id from public.reports where comment_id is not null
  union
  select id from public.comments where hidden_at is not null
),
pending_threads as (
  select thread_id as id from public.reports where thread_id is not null
  union
  select id from public.threads where hidden_at is not null
),
pending_quotes as (
  select quote_id as id from public.reports where quote_id is not null
  union
  select id from public.quotes where hidden_at is not null
)
select
  'comment'::text as kind,
  c.id,
  c.body,
  null::text as topic,
  c.citation_text,
  (c.parent_id is not null) as is_reply,
  case
    when c.book_id is not null then 'book'
    when c.chapter_id is not null then 'chapter'
    when c.quote_id is not null then 'quote'
    else 'thread'
  end as place,
  p.display_name as writer_name,
  p.username as writer_username,
  c.created_at,
  c.hidden_at,
  (c.hidden_at is not null) as is_hidden,
  coalesce(r.report_count, 0) as report_count,
  r.last_reported_at,
  b.slug as book_slug,
  b.title as book_title,
  ch.number as chapter_number,
  c.quote_id,
  c.thread_id,
  t.topic as thread_topic,
  null::text as note
from pending_comments pc
join public.comments c on c.id = pc.id
join public.profiles p on p.id = c.author_id
left join report_totals r on r.comment_id = c.id
left join public.chapters ch on ch.id = c.chapter_id
left join public.quotes q on q.id = c.quote_id
left join public.chapters qch on qch.id = q.chapter_id
left join public.threads t on t.id = c.thread_id
left join public.books b on b.id = coalesce(c.book_id, ch.book_id, qch.book_id, t.book_id)
where (select private.is_author())

union all

select
  'thread'::text as kind,
  t.id,
  t.body,
  t.topic,
  null::text as citation_text,
  false as is_reply,
  'book' as place,
  p.display_name as writer_name,
  p.username as writer_username,
  t.created_at,
  t.hidden_at,
  (t.hidden_at is not null) as is_hidden,
  coalesce(r.report_count, 0) as report_count,
  r.last_reported_at,
  b.slug as book_slug,
  b.title as book_title,
  null::integer as chapter_number,
  null::uuid as quote_id,
  t.id as thread_id,
  null::text as thread_topic,
  null::text as note
from pending_threads pt
join public.threads t on t.id = pt.id
join public.profiles p on p.id = t.opened_by
left join report_totals r on r.thread_id = t.id
left join public.books b on b.id = t.book_id
where (select private.is_author())

union all

select
  'quote'::text as kind,
  q.id,
  q.text as body,
  null::text as topic,
  null::text as citation_text,
  false as is_reply,
  'chapter' as place,
  p.display_name as writer_name,
  p.username as writer_username,
  q.created_at,
  q.hidden_at,
  (q.hidden_at is not null) as is_hidden,
  coalesce(r.report_count, 0) as report_count,
  r.last_reported_at,
  b.slug as book_slug,
  b.title as book_title,
  ch.number as chapter_number,
  q.id as quote_id,
  null::uuid as thread_id,
  null::text as thread_topic,
  q.note
from pending_quotes pq
join public.quotes q on q.id = pq.id
join public.profiles p on p.id = q.owner_id
join public.chapters ch on ch.id = q.chapter_id
join public.books b on b.id = ch.book_id
left join report_totals r on r.quote_id = q.id
where (select private.is_author());

comment on view public.moderation_queue is
  'Cola de moderación (specs 0009 y 0006): comentarios, hilos y Quotes ocultos o reportados. Solo el autor ve filas.';
