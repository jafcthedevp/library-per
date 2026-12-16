-- 0002 · Catálogo: libros, capítulos y Quotes
-- Los valores de los enums y checks reflejan `src/lib/domain/types.ts`.

create type public.shelf as enum ('mine', 'classics');
create type public.book_status as enum ('en-curso', 'completo');
create type public.chapter_status as enum ('publicado', 'borrador');

create table public.books (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  shelf public.shelf not null,
  position integer not null check (position > 0),
  title text not null check (char_length(title) between 1 and 200),
  hook text check (hook is null or char_length(hook) between 1 and 200),
  synopsis text not null check (char_length(synopsis) <= 2000),
  category text not null,
  cover_color text not null check (cover_color ~ '^#[0-9A-Fa-f]{6}$'),
  status public.book_status not null default 'en-curso',
  classic_author_name text check (
    classic_author_name is null or char_length(classic_author_name) between 1 and 120
  ),
  classic_author_born integer,
  classic_author_died integer,
  source_url text,
  source_revision bigint check (source_revision is null or source_revision > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Diferible para poder reordenar el estante dentro de una transacción.
  constraint books_shelf_position_key unique (shelf, position) deferrable initially immediate,
  constraint books_category_by_shelf check (
    (shelf = 'mine' and category in ('Romance', 'Anécdotas', 'Historias'))
    or (shelf = 'classics' and category in ('Narrativa', 'Poesía', 'Crónica'))
  ),
  -- Libros propios: gancho y nada de autor ni fuente.
  -- Clásicos: autor y fuente de Wikisource siempre, sin gancho.
  constraint books_fields_by_shelf check (
    (
      shelf = 'mine'
      and hook is not null
      and num_nulls(
        classic_author_name, classic_author_born, classic_author_died, source_url, source_revision
      ) = 5
    )
    or (
      shelf = 'classics'
      and hook is null
      and num_nonnulls(
        classic_author_name, classic_author_born, classic_author_died, source_url, source_revision
      ) = 5
      and classic_author_born < classic_author_died
      and source_url ~ '^https://es\.wikisource\.org/'
    )
  )
);

create table public.chapters (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books (id) on delete cascade,
  number integer not null check (number between 1 and 9999),
  title text not null check (char_length(title) between 1 and 200),
  status public.chapter_status not null default 'borrador',
  published_at timestamptz,
  blocks jsonb not null default '[]'::jsonb check (jsonb_typeof(blocks) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chapters_book_number_key unique (book_id, number),
  constraint chapters_published_at_by_status check (
    (status = 'publicado') = (published_at is not null)
  )
);

-- El lector y la galería solo consultan capítulos publicados.
create index chapters_published_idx
  on public.chapters (book_id, number)
  where status = 'publicado';

create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references public.chapters (id) on delete cascade,
  text text not null check (char_length(text) between 1 and 280),
  feed_position integer not null check (feed_position > 0),
  created_at timestamptz not null default now(),
  constraint quotes_feed_position_key unique (feed_position) deferrable initially immediate
);

create index quotes_chapter_id_idx on public.quotes (chapter_id);

create trigger books_set_updated_at
  before update on public.books
  for each row execute function private.set_updated_at();

create trigger chapters_set_updated_at
  before update on public.chapters
  for each row execute function private.set_updated_at();

alter table public.books enable row level security;
alter table public.chapters enable row level security;
alter table public.quotes enable row level security;

-- Permisos: todos leen (RLS filtra); solo el autor escribe (RLS lo exige).
revoke all on table public.books, public.chapters, public.quotes from anon, authenticated;
grant select on table public.books, public.chapters, public.quotes to anon, authenticated;
grant insert, update, delete on table public.books, public.chapters, public.quotes to authenticated;

create policy "libros: lectura pública"
  on public.books for select
  to anon, authenticated
  using (true);

create policy "libros: el autor crea"
  on public.books for insert
  to authenticated
  with check ((select private.is_author()));

create policy "libros: el autor edita"
  on public.books for update
  to authenticated
  using ((select private.is_author()))
  with check ((select private.is_author()));

create policy "libros: el autor borra"
  on public.books for delete
  to authenticated
  using ((select private.is_author()));

create policy "capítulos: publicados para todos, borradores solo el autor"
  on public.chapters for select
  to anon, authenticated
  using (status = 'publicado' or (select private.is_author()));

create policy "capítulos: el autor crea"
  on public.chapters for insert
  to authenticated
  with check ((select private.is_author()));

create policy "capítulos: el autor edita"
  on public.chapters for update
  to authenticated
  using ((select private.is_author()))
  with check ((select private.is_author()));

create policy "capítulos: el autor borra"
  on public.chapters for delete
  to authenticated
  using ((select private.is_author()));

create policy "quotes: visibles si su capítulo está publicado"
  on public.quotes for select
  to anon, authenticated
  using (
    (select private.is_author())
    or exists (
      select 1
      from public.chapters c
      where c.id = quotes.chapter_id
        and c.status = 'publicado'
    )
  );

create policy "quotes: el autor crea"
  on public.quotes for insert
  to authenticated
  with check ((select private.is_author()));

create policy "quotes: el autor edita"
  on public.quotes for update
  to authenticated
  using ((select private.is_author()))
  with check ((select private.is_author()));

create policy "quotes: el autor borra"
  on public.quotes for delete
  to authenticated
  using ((select private.is_author()));
