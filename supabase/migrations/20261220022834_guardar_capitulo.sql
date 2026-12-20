-- Guardado automático del Estudio (spec 0004, bloque 3). Un borrador se guarda en su fila
-- de `chapters`; un capítulo publicado, en `chapter_drafts` (cambios sin publicar), para
-- que los lectores sigan viendo la versión publicada.
--
-- Concurrencia optimista: quien guarda envía el `updated_at` que vio (de la fila que
-- edita: el borrador, los cambios pendientes o, si aún no los hay, el capítulo publicado).
-- Si otra pestaña guardó, publicó o descartó antes, no coincide y se rechaza con
-- `jf_stale_chapter`: nunca se pisa un texto en silencio. El bloqueo de la fila del
-- capítulo (`for update`) ordena dos guardados simultáneos del mismo capítulo.
--
-- Es una función y no dos escrituras directas porque el destino depende del estado que
-- tiene el capítulo EN LA BASE, y "crear los cambios pendientes solo si el publicado no
-- cambió" no se puede expresar con una sola petición de PostgREST.

create function public.save_chapter(
  p_chapter_id uuid,
  p_title text,
  p_blocks jsonb,
  p_expected_updated_at timestamptz
)
returns timestamptz
language plpgsql
volatile
set search_path = ''
as $$
declare
  current_chapter public.chapters;
  pending public.chapter_drafts;
  saved_at timestamptz;
begin
  if not private.can_manage_chapter(p_chapter_id) then
    raise exception using errcode = 'P0001', message = 'jf_not_owner';
  end if;

  select * into current_chapter from public.chapters where id = p_chapter_id for update;

  if current_chapter.status = 'borrador' then
    if current_chapter.updated_at is distinct from p_expected_updated_at then
      raise exception using errcode = 'P0001', message = 'jf_stale_chapter';
    end if;
    update public.chapters
      set title = p_title, blocks = p_blocks
      where id = p_chapter_id
      returning updated_at into saved_at;
    return saved_at;
  end if;

  select * into pending from public.chapter_drafts where chapter_id = p_chapter_id for update;

  if found then
    if pending.updated_at is distinct from p_expected_updated_at then
      raise exception using errcode = 'P0001', message = 'jf_stale_chapter';
    end if;
    update public.chapter_drafts
      set title = p_title, blocks = p_blocks
      where chapter_id = p_chapter_id
      returning updated_at into saved_at;
    return saved_at;
  end if;

  if current_chapter.updated_at is distinct from p_expected_updated_at then
    raise exception using errcode = 'P0001', message = 'jf_stale_chapter';
  end if;
  insert into public.chapter_drafts (chapter_id, title, blocks)
  values (p_chapter_id, p_title, p_blocks)
  returning updated_at into saved_at;
  return saved_at;
end;
$$;

revoke all on function public.save_chapter(uuid, text, jsonb, timestamptz) from public, anon;
grant execute on function public.save_chapter(uuid, text, jsonb, timestamptz) to authenticated;
