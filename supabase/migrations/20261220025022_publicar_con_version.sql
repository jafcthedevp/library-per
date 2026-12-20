-- Publicar desde el editor (spec 0004, bloque 4). `publish_chapter` pasa a comprobar,
-- si se le da, la versión que acaba de guardar el editor (la del borrador o la de los
-- cambios sin publicar) y a devolver la versión nueva de la fila del capítulo. Así otra
-- pestaña no puede colar su texto entre el último guardado y la publicación, y el editor
-- sigue guardando con la versión correcta sin otra consulta.
--
-- Cambia el tipo de lo que devuelve, así que se reemplaza la función. Sin versión
-- (`null`) publica sin comprobarla, como antes.

drop function public.publish_chapter(uuid);

create function public.publish_chapter(
  p_chapter_id uuid,
  p_expected_updated_at timestamptz default null
)
returns timestamptz
language plpgsql
volatile
set search_path = ''
as $$
declare
  current_chapter public.chapters;
  pending public.chapter_drafts;
  published_at_version timestamptz;
begin
  if not private.can_manage_chapter(p_chapter_id) then
    raise exception using errcode = 'P0001', message = 'jf_not_owner';
  end if;

  select * into current_chapter from public.chapters where id = p_chapter_id for update;

  if current_chapter.status = 'borrador' then
    if p_expected_updated_at is not null
       and current_chapter.updated_at is distinct from p_expected_updated_at then
      raise exception using errcode = 'P0001', message = 'jf_stale_chapter';
    end if;
    if current_chapter.word_count = 0 then
      raise exception using errcode = 'P0001', message = 'jf_empty_chapter';
    end if;
    update public.chapters
      set status = 'publicado', published_at = now()
      where id = p_chapter_id
      returning updated_at into published_at_version;
    return published_at_version;
  end if;

  select * into pending from public.chapter_drafts where chapter_id = p_chapter_id for update;
  if not found then
    if p_expected_updated_at is not null then
      raise exception using errcode = 'P0001', message = 'jf_stale_chapter';
    end if;
    raise exception using errcode = 'P0001', message = 'jf_no_changes';
  end if;
  if p_expected_updated_at is not null
     and pending.updated_at is distinct from p_expected_updated_at then
    raise exception using errcode = 'P0001', message = 'jf_stale_chapter';
  end if;
  if pending.word_count = 0 then
    raise exception using errcode = 'P0001', message = 'jf_empty_chapter';
  end if;

  update public.chapters
    set title = pending.title, blocks = pending.blocks
    where id = p_chapter_id
    returning updated_at into published_at_version;
  delete from public.chapter_drafts where chapter_id = p_chapter_id;
  return published_at_version;
end;
$$;

revoke all on function public.publish_chapter(uuid, timestamptz) from public, anon;
grant execute on function public.publish_chapter(uuid, timestamptz) to authenticated;
