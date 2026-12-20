-- 0009 · Cola de moderación: lo oculto por reportes y lo reportado, en una sola consulta.
-- `security_invoker`: corre con los permisos de quien consulta, así que RLS de cada tabla
-- se aplica tal cual (solo el autor lee reportes y lo oculto ajeno). Además filtra
-- `is_author()`: sin eso, un lector vería sus propios comentarios ocultos.

-- Lo oculto es poco: índices parciales que no encarecen el resto de las escrituras.
create index comments_hidden_idx on public.comments (hidden_at) where hidden_at is not null;
create index threads_hidden_idx on public.threads (hidden_at) where hidden_at is not null;

create view public.moderation_queue
with (security_invoker = true)
as
with report_totals as (
  select
    comment_id,
    thread_id,
    count(*)::integer as report_count,
    max(created_at) as last_reported_at
  from public.reports
  group by comment_id, thread_id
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
  t.topic as thread_topic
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
  null::text as thread_topic
from pending_threads pt
join public.threads t on t.id = pt.id
join public.profiles p on p.id = t.opened_by
left join report_totals r on r.thread_id = t.id
left join public.books b on b.id = t.book_id
where (select private.is_author());

comment on view public.moderation_queue is
  'Cola de moderación (spec 0009): comentarios e hilos ocultos o reportados. Solo el autor ve filas.';

revoke all on table public.moderation_queue from public, anon, authenticated;
grant select on table public.moderation_queue to authenticated;
