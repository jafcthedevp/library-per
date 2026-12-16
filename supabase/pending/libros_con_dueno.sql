-- 0002 · Cada libro propio tiene dueño (preparación para la fase 3, plataforma abierta)
-- Los clásicos no tienen dueño: pertenecen al sitio.

alter table public.books
  add column owner_id uuid references public.profiles (id) on delete restrict;

alter table public.books
  add constraint books_owner_by_shelf check ((shelf = 'mine') = (owner_id is not null));

create index books_owner_idx on public.books (owner_id);

-- Solo quien tiene el rol `author` crea libros (fase 1). Los propios, siempre a su nombre;
-- y solo su dueño los edita o borra.
drop policy "libros: el autor crea" on public.books;
drop policy "libros: el autor edita" on public.books;
drop policy "libros: el autor borra" on public.books;

create policy "libros: el autor crea los suyos o clásicos"
  on public.books for insert
  to authenticated
  with check (
    (select private.is_author())
    and (owner_id = (select auth.uid()) or shelf = 'classics')
  );

create policy "libros: el dueño edita los suyos; el autor, los clásicos"
  on public.books for update
  to authenticated
  using (
    (select private.is_author())
    and (owner_id = (select auth.uid()) or shelf = 'classics')
  )
  with check (
    (select private.is_author())
    and (owner_id = (select auth.uid()) or shelf = 'classics')
  );

create policy "libros: el dueño borra los suyos; el autor, los clásicos"
  on public.books for delete
  to authenticated
  using (
    (select private.is_author())
    and (owner_id = (select auth.uid()) or shelf = 'classics')
  );
