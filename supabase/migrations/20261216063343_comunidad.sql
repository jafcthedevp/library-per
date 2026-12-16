-- 0002 · Comunidad: hilos, comentarios, reportes, reacciones y Me gusta
-- Las reglas contra el spam viven aquí (triggers) para que nadie se las salte
-- llamando a la API directamente. Los errores usan mensajes `jf_*` que la app traduce.

create type public.reaction_kind as enum ('Me encantó', 'Me hizo reír', 'Me dejó pensando');

-- ---------------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------------

create table public.threads (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books (id) on delete cascade,
  opened_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  topic text not null check (char_length(topic) <= 120 and topic ~ '\S'),
  body text not null check (char_length(body) <= 1000 and body ~ '\S'),
  edited_at timestamptz,
  hidden_at timestamptz,
  created_at timestamptz not null default now()
);

create index threads_book_created_idx on public.threads (book_id, created_at desc);
create index threads_opened_by_created_idx on public.threads (opened_by, created_at);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  book_id uuid references public.books (id) on delete cascade,
  chapter_id uuid references public.chapters (id) on delete cascade,
  quote_id uuid references public.quotes (id) on delete cascade,
  thread_id uuid references public.threads (id) on delete cascade,
  parent_id uuid references public.comments (id) on delete cascade,
  body text not null check (char_length(body) <= 1000 and body ~ '\S'),
  citation_text text check (citation_text is null or char_length(citation_text) between 1 and 280),
  citation_chapter_id uuid references public.chapters (id) on delete cascade,
  pinned boolean not null default false,
  edited_at timestamptz,
  hidden_at timestamptz,
  created_at timestamptz not null default now(),
  constraint comments_single_target check (
    num_nonnulls(book_id, chapter_id, quote_id, thread_id) = 1
  ),
  constraint comments_citation_pair check (
    (citation_text is null) = (citation_chapter_id is null)
  )
);

create index comments_book_created_idx on public.comments (book_id, created_at);
create index comments_chapter_created_idx on public.comments (chapter_id, created_at);
create index comments_quote_created_idx on public.comments (quote_id, created_at);
create index comments_thread_created_idx on public.comments (thread_id, created_at);
create index comments_parent_idx on public.comments (parent_id);
create index comments_author_created_idx on public.comments (author_id, created_at);
create index comments_citation_chapter_idx on public.comments (citation_chapter_id);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  comment_id uuid references public.comments (id) on delete cascade,
  thread_id uuid references public.threads (id) on delete cascade,
  reason text check (reason is null or char_length(reason) <= 500),
  created_at timestamptz not null default now(),
  constraint reports_single_target check (num_nonnulls(comment_id, thread_id) = 1),
  constraint reports_once_per_comment unique (reporter_id, comment_id),
  constraint reports_once_per_thread unique (reporter_id, thread_id)
);

create index reports_comment_idx on public.reports (comment_id);
create index reports_thread_idx on public.reports (thread_id);

create table public.reactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  book_id uuid references public.books (id) on delete cascade,
  chapter_id uuid references public.chapters (id) on delete cascade,
  kind public.reaction_kind not null,
  created_at timestamptz not null default now(),
  constraint reactions_single_target check (num_nonnulls(book_id, chapter_id) = 1),
  constraint reactions_once_per_book unique (user_id, book_id),
  constraint reactions_once_per_chapter unique (user_id, chapter_id)
);

create index reactions_book_kind_idx on public.reactions (book_id, kind);
create index reactions_chapter_kind_idx on public.reactions (chapter_id, kind);

create table public.quote_likes (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  quote_id uuid not null references public.quotes (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, quote_id)
);

create index quote_likes_quote_idx on public.quote_likes (quote_id);

-- ---------------------------------------------------------------------------
-- Reglas contra el spam (ver spec 0002, "Comentarios al instante y spam")
-- ---------------------------------------------------------------------------

create function private.normalize_text(value text)
returns text
language sql
immutable
set search_path = ''
as $$
  select lower(regexp_replace(btrim(value), '\s+', ' ', 'g'));
$$;

create function private.count_links(value text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select regexp_count(value, '(https?://|www\.)', 1, 'i');
$$;

-- Máximo 2 enlaces; cuentas con menos de 24 horas, ninguno.
create function private.assert_links_allowed(content text)
returns void
language plpgsql
stable
set search_path = ''
as $$
declare
  links integer := private.count_links(content);
begin
  if links > 2 then
    raise exception using errcode = 'P0001', message = 'jf_too_many_links';
  end if;

  if links > 0 and exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and created_at > now() - interval '24 hours'
  ) then
    raise exception using errcode = 'P0001', message = 'jf_links_new_account';
  end if;
end;
$$;

-- Frecuencia (5/min, 30/h, comentarios e hilos juntos) y texto repetido en 24 h.
create function private.assert_posting_allowed(content text)
returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  normalized text := private.normalize_text(content);
  last_minute integer;
  last_hour integer;
begin
  if uid is null then
    raise exception using errcode = 'P0001', message = 'jf_auth_required';
  end if;

  -- Serializa las publicaciones del mismo usuario para que el conteo sea exacto.
  perform pg_advisory_xact_lock(hashtextextended('jf_post:' || uid::text, 0));

  select
    count(*) filter (where created_at > now() - interval '1 minute'),
    count(*)
  into last_minute, last_hour
  from (
    select created_at from public.comments
    where author_id = uid and created_at > now() - interval '1 hour'
    union all
    select created_at from public.threads
    where opened_by = uid and created_at > now() - interval '1 hour'
  ) recent;

  if last_minute >= 5 or last_hour >= 30 then
    raise exception using errcode = 'P0001', message = 'jf_rate_limited';
  end if;

  if exists (
    select 1 from public.comments
    where author_id = uid
      and created_at > now() - interval '24 hours'
      and private.normalize_text(body) = normalized
  ) or exists (
    select 1 from public.threads
    where opened_by = uid
      and created_at > now() - interval '24 hours'
      and private.normalize_text(body) = normalized
  ) then
    raise exception using errcode = 'P0001', message = 'jf_duplicate';
  end if;

  perform private.assert_links_allowed(content);
end;
$$;

-- ---------------------------------------------------------------------------
-- Triggers de comentarios
-- ---------------------------------------------------------------------------

-- Corre con los permisos de quien publica: RLS oculta borradores y contenido oculto,
-- así que un destino que el usuario no puede ver se rechaza.
create function private.comments_before_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  target_book uuid;
  citation_book uuid;
  parent_row public.comments;
begin
  if new.book_id is not null then
    select b.id into target_book from public.books b where b.id = new.book_id;
  elsif new.chapter_id is not null then
    select c.book_id into target_book from public.chapters c where c.id = new.chapter_id;
  elsif new.quote_id is not null then
    select c.book_id into target_book
    from public.quotes q
    join public.chapters c on c.id = q.chapter_id
    where q.id = new.quote_id;
  else
    select t.book_id into target_book from public.threads t where t.id = new.thread_id;
  end if;

  if target_book is null then
    raise exception using errcode = 'P0001', message = 'jf_target_unavailable';
  end if;

  if new.parent_id is not null then
    select * into parent_row from public.comments where id = new.parent_id;

    if not found then
      raise exception using errcode = 'P0001', message = 'jf_target_unavailable';
    end if;

    if parent_row.parent_id is not null then
      raise exception using errcode = 'P0001', message = 'jf_reply_depth';
    end if;

    if (parent_row.book_id, parent_row.chapter_id, parent_row.quote_id, parent_row.thread_id)
       is distinct from (new.book_id, new.chapter_id, new.quote_id, new.thread_id) then
      raise exception using errcode = 'P0001', message = 'jf_reply_target_mismatch';
    end if;
  end if;

  if new.citation_chapter_id is not null then
    select c.book_id into citation_book from public.chapters c where c.id = new.citation_chapter_id;

    if citation_book is distinct from target_book then
      raise exception using errcode = 'P0001', message = 'jf_citation_mismatch';
    end if;
  end if;

  if private.is_api_user() and not private.is_author() then
    perform private.assert_posting_allowed(new.body);
  end if;

  return new;
end;
$$;

create function private.comments_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not private.is_api_user() then
    return new;
  end if;

  if new.body is distinct from old.body then
    if old.author_id is distinct from (select auth.uid()) then
      raise exception using errcode = 'P0001', message = 'jf_not_owner';
    end if;

    if not private.is_author() then
      perform private.assert_links_allowed(new.body);
    end if;

    new.edited_at := now();
  end if;

  if (new.pinned is distinct from old.pinned or new.hidden_at is distinct from old.hidden_at)
     and not private.is_author() then
    raise exception using errcode = 'P0001', message = 'jf_author_only';
  end if;

  return new;
end;
$$;

create trigger comments_before_insert
  before insert on public.comments
  for each row execute function private.comments_before_insert();

create trigger comments_before_update
  before update on public.comments
  for each row execute function private.comments_before_update();

-- ---------------------------------------------------------------------------
-- Triggers de hilos
-- ---------------------------------------------------------------------------

create function private.threads_before_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.is_api_user() and not private.is_author() then
    perform private.assert_posting_allowed(new.body);
    perform private.assert_links_allowed(new.topic);
  end if;

  return new;
end;
$$;

create function private.threads_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not private.is_api_user() then
    return new;
  end if;

  if new.topic is distinct from old.topic or new.body is distinct from old.body then
    if old.opened_by is distinct from (select auth.uid()) then
      raise exception using errcode = 'P0001', message = 'jf_not_owner';
    end if;

    if not private.is_author() then
      perform private.assert_links_allowed(new.topic || ' ' || new.body);
    end if;

    new.edited_at := now();
  end if;

  if new.hidden_at is distinct from old.hidden_at and not private.is_author() then
    raise exception using errcode = 'P0001', message = 'jf_author_only';
  end if;

  return new;
end;
$$;

create trigger threads_before_insert
  before insert on public.threads
  for each row execute function private.threads_before_insert();

create trigger threads_before_update
  before update on public.threads
  for each row execute function private.threads_before_update();

-- ---------------------------------------------------------------------------
-- Reportes: no se reporta lo propio; con 3 reportes distintos se oculta
-- ---------------------------------------------------------------------------

create function private.reports_before_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  target_owner uuid;
begin
  if new.comment_id is not null then
    select author_id into target_owner from public.comments where id = new.comment_id;
  else
    select opened_by into target_owner from public.threads where id = new.thread_id;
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

-- `security definer`: los lectores no pueden leer reportes ni escribir `hidden_at`.
create function private.reports_after_insert()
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
  elsif (select count(*) from public.reports where thread_id = new.thread_id) >= 3 then
    update public.threads set hidden_at = now()
    where id = new.thread_id and hidden_at is null;
  end if;

  return null;
end;
$$;

revoke all on function private.reports_after_insert() from public;

create trigger reports_before_insert
  before insert on public.reports
  for each row execute function private.reports_before_insert();

create trigger reports_after_insert
  after insert on public.reports
  for each row execute function private.reports_after_insert();

-- ---------------------------------------------------------------------------
-- RLS y permisos por columna
-- ---------------------------------------------------------------------------

alter table public.threads enable row level security;
alter table public.comments enable row level security;
alter table public.reports enable row level security;
alter table public.reactions enable row level security;
alter table public.quote_likes enable row level security;

revoke all on table
  public.threads, public.comments, public.reports, public.reactions, public.quote_likes
from anon, authenticated;

grant select on table public.threads, public.comments, public.reactions, public.quote_likes
  to anon, authenticated;
grant select, delete on table public.reports to authenticated;
grant delete on table public.threads, public.comments, public.reactions, public.quote_likes
  to authenticated;

-- Lo que el cliente puede enviar; el resto lo pone la base (dueño, fechas, fijado, oculto).
grant insert (book_id, topic, body) on table public.threads to authenticated;
grant update (topic, body, hidden_at) on table public.threads to authenticated;
grant insert (book_id, chapter_id, quote_id, thread_id, parent_id, body, citation_text, citation_chapter_id)
  on table public.comments to authenticated;
grant update (body, pinned, hidden_at) on table public.comments to authenticated;
grant insert (comment_id, thread_id, reason) on table public.reports to authenticated;
grant insert (book_id, chapter_id, kind) on table public.reactions to authenticated;
grant update (kind) on table public.reactions to authenticated;
grant insert (quote_id) on table public.quote_likes to authenticated;

-- Hilos
create policy "hilos: visibles salvo ocultos; el dueño y el autor siempre"
  on public.threads for select
  to anon, authenticated
  using (
    hidden_at is null
    or opened_by = (select auth.uid())
    or (select private.is_author())
  );

create policy "hilos: un usuario con sesión abre a su nombre"
  on public.threads for insert
  to authenticated
  with check (opened_by = (select auth.uid()));

create policy "hilos: el dueño edita; el autor oculta"
  on public.threads for update
  to authenticated
  using (opened_by = (select auth.uid()) or (select private.is_author()))
  with check (opened_by = (select auth.uid()) or (select private.is_author()));

create policy "hilos: el dueño o el autor borran"
  on public.threads for delete
  to authenticated
  using (opened_by = (select auth.uid()) or (select private.is_author()));

-- Comentarios
create policy "comentarios: visibles salvo ocultos; el dueño y el autor siempre"
  on public.comments for select
  to anon, authenticated
  using (
    hidden_at is null
    or author_id = (select auth.uid())
    or (select private.is_author())
  );

create policy "comentarios: un usuario con sesión comenta a su nombre"
  on public.comments for insert
  to authenticated
  with check (author_id = (select auth.uid()));

create policy "comentarios: el dueño edita; el autor fija u oculta"
  on public.comments for update
  to authenticated
  using (author_id = (select auth.uid()) or (select private.is_author()))
  with check (author_id = (select auth.uid()) or (select private.is_author()));

create policy "comentarios: el dueño o el autor borran"
  on public.comments for delete
  to authenticated
  using (author_id = (select auth.uid()) or (select private.is_author()));

-- Reportes
create policy "reportes: solo el autor los lee"
  on public.reports for select
  to authenticated
  using ((select private.is_author()));

create policy "reportes: un usuario con sesión reporta a su nombre"
  on public.reports for insert
  to authenticated
  with check (reporter_id = (select auth.uid()));

create policy "reportes: el autor los borra al resolver"
  on public.reports for delete
  to authenticated
  using ((select private.is_author()));

-- Reacciones
create policy "reacciones: lectura pública"
  on public.reactions for select
  to anon, authenticated
  using (true);

create policy "reacciones: a su nombre y sobre contenido publicado"
  on public.reactions for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and (
      chapter_id is null
      or exists (
        select 1 from public.chapters c
        where c.id = reactions.chapter_id and c.status = 'publicado'
      )
    )
  );

create policy "reacciones: el dueño cambia la suya"
  on public.reactions for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "reacciones: el dueño quita la suya"
  on public.reactions for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- Me gusta en Quotes
create policy "me gusta: lectura pública"
  on public.quote_likes for select
  to anon, authenticated
  using (true);

create policy "me gusta: a su nombre y sobre un Quote visible"
  on public.quote_likes for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.quotes q where q.id = quote_likes.quote_id)
  );

create policy "me gusta: el dueño lo quita"
  on public.quote_likes for delete
  to authenticated
  using (user_id = (select auth.uid()));
