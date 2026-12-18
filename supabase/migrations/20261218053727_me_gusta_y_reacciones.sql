-- 0002 · Me gusta en comentarios y recuento de reacciones de un libro.
--
-- `comment_likes` sigue el patrón de `quote_likes`: un Me gusta por persona y
-- comentario, lectura pública (se cuenta con `comment_likes(count)` embebido) y escritura
-- solo a su nombre. Solo se marca un comentario que quien escribe puede ver (la política
-- lo busca con su RLS) y que no está oculto, ni siquiera por su dueño o el autor.
--
-- `reaction_counts` cuenta las reacciones de un libro en la base (`group by kind`), para
-- no traer filas a la app. Es `security invoker`: respeta la RLS de `reactions`.

create table public.comment_likes (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  comment_id uuid not null references public.comments (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, comment_id)
);

create index comment_likes_comment_idx on public.comment_likes (comment_id);

alter table public.comment_likes enable row level security;

revoke all on table public.comment_likes from anon, authenticated;
grant select on table public.comment_likes to anon, authenticated;
grant insert (comment_id) on table public.comment_likes to authenticated;
grant delete on table public.comment_likes to authenticated;

create policy "me gusta en comentarios: lectura pública"
  on public.comment_likes for select
  to anon, authenticated
  using (true);

create policy "me gusta en comentarios: a su nombre y sobre un comentario visible"
  on public.comment_likes for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.comments c
      where c.id = comment_likes.comment_id
        and c.hidden_at is null
    )
  );

create policy "me gusta en comentarios: el dueño lo quita"
  on public.comment_likes for delete
  to authenticated
  using (user_id = (select auth.uid()));

create function public.reaction_counts(book_slug text)
returns table (kind public.reaction_kind, total bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select r.kind, count(*) as total
  from public.reactions r
  join public.books b on b.id = r.book_id
  where b.slug = book_slug
  group by r.kind;
$$;

revoke all on function public.reaction_counts(text) from public;
grant execute on function public.reaction_counts(text) to anon, authenticated;
