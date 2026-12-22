-- 0007 · Feed Para ti (bloque 1): géneros favoritos, "No me interesa", cuentas
-- silenciadas y la función que ordena Para ti y Este libro. Las tres tablas son privadas:
-- solo su dueño las lee y escribe (`profiles` es público y no sirve para guardar gustos).

-- ---------------------------------------------------------------------------
-- 1. Géneros favoritos
-- ---------------------------------------------------------------------------

-- Las mismas categorías que permite `books_category_by_shelf`.
create function private.is_valid_favorite_categories(p_categories text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_categories is not null
    and cardinality(p_categories) <= 3
    and p_categories <@ array['Romance', 'Anécdotas', 'Historias', 'Narrativa', 'Poesía', 'Crónica']
    and cardinality(p_categories) = (select count(distinct c) from unnest(p_categories) as c);
$$;

revoke all on function private.is_valid_favorite_categories(text[]) from public;
grant execute on function private.is_valid_favorite_categories(text[]) to authenticated;

create table public.reader_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  favorite_categories text[] not null default '{}'
    constraint reader_preferences_favorite_categories_valid
    check (private.is_valid_favorite_categories(favorite_categories)),
  updated_at timestamptz not null default now()
);

comment on table public.reader_preferences is
  'Gustos privados del lector para Para ti (spec 0007): solo los lee y escribe su dueño.';

alter table public.reader_preferences enable row level security;

revoke all on table public.reader_preferences from anon, authenticated;
-- `anon` lee (sin política, RLS no le devuelve nada) porque `feed_for_you` la consulta
-- también sin sesión. Lo mismo en las otras dos tablas.
grant select on table public.reader_preferences to anon;
grant select, insert on table public.reader_preferences to authenticated;
-- `upsert` de PostgREST actualiza todas las columnas enviadas (ver `telefono_con_upsert`).
grant update (user_id, favorite_categories) on table public.reader_preferences to authenticated;

create policy "preferencias: el dueño lee"
  on public.reader_preferences for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "preferencias: el dueño crea"
  on public.reader_preferences for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "preferencias: el dueño cambia"
  on public.reader_preferences for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create trigger reader_preferences_set_updated_at
  before update on public.reader_preferences
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- 2. "No me interesa"
-- ---------------------------------------------------------------------------

create table public.quote_dismissals (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  quote_id uuid not null references public.quotes (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint quote_dismissals_pkey primary key (user_id, quote_id)
);

comment on table public.quote_dismissals is
  'Quotes que el lector no quiere ver en Para ti ni en Este libro (spec 0007). Privada.';

-- Borrar un Quote borra sus marcas: la clave foránea necesita su índice.
create index quote_dismissals_quote_idx on public.quote_dismissals (quote_id);

alter table public.quote_dismissals enable row level security;

revoke all on table public.quote_dismissals from anon, authenticated;
grant select on table public.quote_dismissals to anon;
grant select, delete on table public.quote_dismissals to authenticated;
grant insert (quote_id) on table public.quote_dismissals to authenticated;

create policy "no me interesa: el dueño lee"
  on public.quote_dismissals for select
  to authenticated
  using (user_id = (select auth.uid()));

-- Solo sobre un Quote que puede ver (la subconsulta respeta la política de `quotes`).
create policy "no me interesa: a su nombre y sobre un Quote visible"
  on public.quote_dismissals for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.quotes q where q.id = quote_id)
  );

create policy "no me interesa: el dueño lo quita"
  on public.quote_dismissals for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- 3. Cuentas silenciadas
-- ---------------------------------------------------------------------------

create table public.muted_accounts (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  muted_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint muted_accounts_pkey primary key (user_id, muted_id),
  constraint muted_accounts_not_self check (user_id <> muted_id)
);

comment on table public.muted_accounts is
  'Cuentas cuyos Quotes el lector no quiere ver en sus feeds (spec 0007). Privada: quien es silenciado no lo sabe.';

-- Borrar una cuenta silenciada borra la marca; y la lista de Editar perfil, la más nueva primero.
create index muted_accounts_muted_idx on public.muted_accounts (muted_id);
create index muted_accounts_user_created_idx on public.muted_accounts (user_id, created_at desc);

alter table public.muted_accounts enable row level security;

revoke all on table public.muted_accounts from anon, authenticated;
grant select on table public.muted_accounts to anon;
grant select, delete on table public.muted_accounts to authenticated;
grant insert (muted_id) on table public.muted_accounts to authenticated;

create policy "silenciar: el dueño lee"
  on public.muted_accounts for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "silenciar: a su nombre"
  on public.muted_accounts for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "silenciar: el dueño deja de silenciar"
  on public.muted_accounts for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- 4. Para ti y Este libro
-- ---------------------------------------------------------------------------

-- Ordena Para ti (o Este libro, con `p_book_id`) para quien pide. Pesos y reglas en la
-- spec 0007; cambiarlos es una migración revisada.
--
-- `security invoker`: RLS decide qué Quotes se ven (capítulo publicado) y deja leer solo
-- las preferencias, marcas y silenciadas propias. Los ocultos se filtran aquí, porque la
-- política de `quotes` se los deja ver al autor y a su dueño.
--
-- Paginación: `p_exclude` son los Quotes ya mostrados en la visita. La puntuación cambia
-- con el tiempo y con cada Me gusta, así que un cursor por puntuación repetiría o saltaría.
create function public.feed_for_you(
  p_limit integer,
  p_exclude uuid[] default '{}',
  p_book_id uuid default null
)
returns table (quote_id uuid, score double precision, reason text, reason_detail text)
language plpgsql
stable
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if p_limit is null or p_limit < 1 or p_limit > 50 then
    raise exception using errcode = 'P0001', message = 'jf_invalid_limit';
  end if;
  if p_exclude is null or cardinality(p_exclude) > 400 then
    raise exception using errcode = 'P0001', message = 'jf_too_many_seen';
  end if;

  return query
  with
  -- Lo que hizo quien pide (vacío sin sesión).
  liked as (
    select ql.quote_id from public.quote_likes ql where ql.user_id = uid
  ),
  followed as (
    select f.followee_id from public.follows f where f.follower_id = uid
  ),
  muted as (
    select m.muted_id from public.muted_accounts m where m.user_id = uid
  ),
  dismissed as (
    select d.quote_id from public.quote_dismissals d where d.user_id = uid
  ),
  favorites as (
    select unnest(p.favorite_categories) as category
    from public.reader_preferences p
    where p.user_id = uid
  ),
  -- Me gusta y reacciones por libro: las señales positivas de afinidad.
  touched as (
    select c.book_id
    from liked l
    join public.quotes q on q.id = l.quote_id
    join public.chapters c on c.id = q.chapter_id
    union all
    select coalesce(r.book_id, c.book_id)
    from public.reactions r
    left join public.chapters c on c.id = r.chapter_id
    where r.user_id = uid
  ),
  touched_categories as (
    select b.category, count(*)::double precision as n
    from touched t
    join public.books b on b.id = t.book_id
    group by b.category
  ),
  dismissed_categories as (
    select b.category, count(*)::double precision as n
    from dismissed d
    join public.quotes q on q.id = d.quote_id
    join public.chapters c on c.id = q.chapter_id
    join public.books b on b.id = c.book_id
    group by b.category
  ),
  history as (
    select coalesce(sum(n), 0) as total from touched_categories
  ),
  touched_books as (
    select distinct t.book_id from touched t
  ),
  -- Quotes con Me gusta de alguien que sigue quien pide.
  liked_by_followed as (
    select distinct ql.quote_id
    from followed fo
    join public.quote_likes ql on ql.user_id = fo.followee_id
  ),
  -- Quotes que quien pide puede recibir.
  eligible as (
    select q.id, q.owner_id, q.created_at, q.feed_position, c.book_id, b.category
    from public.quotes q
    join public.chapters c on c.id = q.chapter_id
    join public.books b on b.id = c.book_id
    where q.hidden_at is null
      -- La política deja al dueño del libro ver los Quotes de sus borradores.
      and c.status = 'publicado'
      and (p_book_id is null or c.book_id = p_book_id)
      -- Sin fragmento solo en Este libro, donde se muestra con su aviso.
      and (p_book_id is not null or q.missing_since is null)
      -- Los destacados del Estudio no cuentan como propios (son el feed del sitio).
      and (uid is null or q.owner_id <> uid or q.feed_position is not null)
      and q.id <> all (p_exclude)
      and q.id not in (select d.quote_id from dismissed d)
      and q.owner_id not in (select m.muted_id from muted m)
  ),
  -- Contar todos y unir después es más barato que filtrar antes por `eligible`.
  like_counts as (
    select ql.quote_id, count(*)::double precision as n
    from public.quote_likes ql
    group by ql.quote_id
  ),
  -- Los 500 más nuevos de 30 días, los 200 con más Me gusta y los destacados (en Este
  -- libro, dentro del libro): así el cálculo queda acotado.
  candidate_ids as (
    (
      select e.id from eligible e
      where e.created_at > now() - interval '30 days'
      order by e.created_at desc
      limit 500
    )
    union
    (
      select e.id from eligible e
      left join like_counts lc on lc.quote_id = e.id
      order by coalesce(lc.n, 0) desc, e.created_at desc
      limit 200
    )
    union
    select e.id from eligible e where e.feed_position is not null
  ),
  raw as (
    select
      e.id,
      e.owner_id,
      e.book_id,
      e.category,
      l.quote_id is not null as is_liked,
      e.feed_position is not null as is_featured,
      fo.followee_id is not null as follows_owner,
      lf.quote_id is not null as liked_by_followed,
      -- En `double precision`: la potencia con `numeric` es mucho más lenta.
      coalesce(lc.n, 0)
        / power(extract(epoch from now() - e.created_at)::double precision / 3600 + 2, 1.5) as heat,
      extract(epoch from now() - e.created_at)::double precision / 3600 as hours,
      tb.book_id is not null as touched_book,
      coalesce(tc.n, 0) as category_hits,
      coalesce(dc.n, 0) as category_dismissals,
      fa.category is not null as favorite_category
    from candidate_ids ci
    join eligible e on e.id = ci.id
    left join liked l on l.quote_id = e.id
    left join followed fo on fo.followee_id = e.owner_id
    left join liked_by_followed lf on lf.quote_id = e.id
    left join touched_books tb on tb.book_id = e.book_id
    left join favorites fa on fa.category = e.category
    left join like_counts lc on lc.quote_id = e.id
    left join touched_categories tc on tc.category = e.category
    left join dismissed_categories dc on dc.category = e.category
  ),
  signals as (
    select
      r.*,
      case
        when h.total > 0 then least(
          1,
          greatest(0, (r.category_hits - r.category_dismissals) / h.total)
            + case when r.touched_book then 0.2 else 0 end
        )
        when r.favorite_category then 1
        else 0
      end as affinity,
      case when r.follows_owner then 1 when r.liked_by_followed then 0.5 else 0 end as network,
      coalesce(r.heat / nullif(max(r.heat) over (), 0), 0) as popularity,
      case
        when r.hours < 24 then 1
        else greatest(0, 1 - (r.hours - 24) / 144)
      end as novelty
    from raw r
    cross join history h
  ),
  scored as (
    select
      s.*,
      0.40 * s.affinity as c_affinity,
      0.30 * s.network as c_network,
      0.20 * s.popularity as c_popularity,
      0.10 * s.novelty as c_novelty,
      case when s.is_featured then 0.25 else 0 end as c_featured
    from signals s
  ),
  ranked as (
    select
      sc.*,
      sc.c_affinity + sc.c_network + sc.c_popularity + sc.c_novelty + sc.c_featured as total,
      row_number() over (
        partition by sc.owner_id
        order by sc.is_liked,
          sc.c_affinity + sc.c_network + sc.c_popularity + sc.c_novelty + sc.c_featured desc,
          sc.id
      ) as owner_rank,
      row_number() over (
        partition by sc.book_id
        order by sc.is_liked,
          sc.c_affinity + sc.c_network + sc.c_popularity + sc.c_novelty + sc.c_featured desc,
          sc.id
      ) as book_rank
    from scored sc
  ),
  page as (
    select
      rk.*,
      -- Variedad: hasta 2 por dueño y 2 por libro (en Este libro solo por dueño); si no
      -- llena la página, siguen los demás. Los que ya tienen Me gusta, al final.
      not (rk.owner_rank <= 2 and (p_book_id is not null or rk.book_rank <= 2)) as overflow
    from ranked rk
    order by rk.is_liked, overflow, rk.total desc, rk.id
    limit p_limit
  )
  select
    pg.id,
    pg.total::double precision,
    reasons.reason,
    reasons.reason_detail
  from page pg
  cross join lateral (
    select
      case
        when pg.c_network > 0
          and pg.c_network >= greatest(pg.c_affinity, pg.c_featured, pg.c_popularity, pg.c_novelty)
          then case when pg.follows_owner then 'following' else 'liked_by' end
        when pg.c_affinity > 0
          and pg.c_affinity >= greatest(pg.c_featured, pg.c_popularity, pg.c_novelty)
          then 'category'
        when pg.c_featured > 0 and pg.c_featured >= greatest(pg.c_popularity, pg.c_novelty)
          then 'featured'
        when pg.c_popularity > 0 and pg.c_popularity >= pg.c_novelty then 'popular'
        when pg.c_novelty > 0 then 'new'
        else 'discover'
      end as reason
  ) as picked
  cross join lateral (
    select
      picked.reason,
      case picked.reason
        when 'following' then (select p.username from public.profiles p where p.id = pg.owner_id)
        -- La persona seguida que le dio Me gusta más recientemente.
        when 'liked_by' then (
          select p.username
          from public.quote_likes ql
          join public.profiles p on p.id = ql.user_id
          where ql.quote_id = pg.id and ql.user_id in (select fo.followee_id from followed fo)
          order by ql.created_at desc
          limit 1
        )
        when 'category' then pg.category
        else null
      end as reason_detail
  ) as reasons
  order by pg.is_liked, pg.overflow, pg.total desc, pg.id;
end;
$$;

revoke all on function public.feed_for_you(integer, uuid[], uuid) from public;
grant execute on function public.feed_for_you(integer, uuid[], uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. Siguiendo sin las cuentas silenciadas
-- ---------------------------------------------------------------------------

create or replace function public.following_quotes(p_limit integer, p_before timestamptz default null, p_before_id uuid default null)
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
    and not exists (
      select 1 from public.muted_accounts m
      where m.user_id = f.follower_id and m.muted_id = f.followee_id
    )
  order by newest.created_at desc, newest.id desc
  limit p_limit;
$$;
