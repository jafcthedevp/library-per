-- 0006 · Feed Siguiendo: los Quotes de las personas que sigue quien pide.
--
-- Una función y no un embebido de PostgREST: el embebido recorre los Quotes de todo el
-- sitio y descarta los de quien no se sigue. Aquí se toman los más nuevos de cada persona
-- seguida con `quotes_owner_created_idx` y se ordenan solo esos (con 40 000 Quotes y 200
-- personas seguidas, unos 17 ms frente a 115 ms).
--
-- `security invoker`: RLS decide qué Quotes se ven (capítulo publicado, no ocultos).
-- `p_before` y `p_before_id` son el último Quote mostrado (null: la primera página).
create function public.following_quotes(p_limit integer, p_before timestamptz default null, p_before_id uuid default null)
returns setof public.quotes
language sql
stable
set search_path = ''
as $$
  select newest.*
  from public.follows f
  cross join lateral (
    select q.*
    from public.quotes q
    where q.owner_id = f.followee_id
      -- El `<=` es redundante con la comparación de filas, pero es la condición que usa
      -- el índice.
      and q.created_at <= coalesce(p_before, 'infinity')
      and (p_before is null or (q.created_at, q.id) < (p_before, p_before_id))
    order by q.created_at desc, q.id desc
    limit p_limit
  ) as newest
  where f.follower_id = (select auth.uid())
  order by newest.created_at desc, newest.id desc
  limit p_limit;
$$;

revoke all on function public.following_quotes(integer, timestamptz, uuid) from public, anon;
grant execute on function public.following_quotes(integer, timestamptz, uuid) to authenticated;
