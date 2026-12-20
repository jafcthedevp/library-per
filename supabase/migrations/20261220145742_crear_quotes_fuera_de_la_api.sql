-- El asesor de seguridad de Supabase avisa de que `public.create_quotes` es `security
-- definer` y está en el esquema que expone la API. Se mueve esa función (con todas sus
-- comprobaciones: rol, dueño, capítulo publicado y cada texto) al esquema `private`, que
-- la API no expone, y la API llama a un envoltorio `security invoker` con el mismo nombre.
-- Es el mismo patrón que `free_book_slug` y `next_own_book_position` (spec 0004).

alter function public.create_quotes(uuid, text[]) set schema private;

create function public.create_quotes(p_chapter_id uuid, p_texts text[])
returns setof uuid
language sql
volatile
set search_path = ''
as $$
  select private.create_quotes(p_chapter_id, p_texts);
$$;

revoke all on function public.create_quotes(uuid, text[]) from public, anon;
grant execute on function public.create_quotes(uuid, text[]) to authenticated;
