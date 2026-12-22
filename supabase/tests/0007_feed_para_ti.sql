-- Pruebas de Para ti (spec 0007, bloque 1): `feed_for_you` (orden, motivos, exclusiones,
-- variedad con relleno, Me gusta al final, paginación con `p_exclude` y Este libro), el
-- filtro de silenciadas en `following_quotes` y RLS de `reader_preferences`,
-- `quote_dismissals` y `muted_accounts`. Al final DESHACE TODO (subtransacción revertida).
-- Cada fila es un caso; `ok` debe ser true.
--
-- La base puede tener Quotes reales: las comprobaciones de orden miran solo los de prueba.

create or replace function pg_temp.feed_para_ti_0007()
returns table (caso text, ok boolean, detalle text)
language plpgsql
as $$
declare
  casos text[] := '{}';
  oks boolean[] := '{}';
  detalles text[] := '{}';

  autor uuid := gen_random_uuid();
  ana uuid := gen_random_uuid();
  beto uuid := gen_random_uuid();
  carla uuid := gen_random_uuid();
  dani uuid := gen_random_uuid();
  eva uuid := gen_random_uuid();
  lector uuid := gen_random_uuid();
  nueva uuid := gen_random_uuid();
  rita uuid := gen_random_uuid();

  texto constant jsonb := '[{"kind":"paragraph","text":"uno dos tres"}]';

  r1 uuid; r2 uuid; a1 uuid; h1 uuid;
  cap_r1 uuid; cap_r1_borrador uuid; cap_r2 uuid; cap_a1 uuid; cap_h1 uuid;

  q_r1a uuid; q_r1b uuid; q_r2a uuid; q_r2b uuid; q_liked uuid;
  q_a1 uuid; q_a2 uuid; q_h1 uuid; q_h2 uuid; q_destacado uuid; q_nuevo uuid;
  q_oculto uuid; q_sin_fragmento uuid; q_borrador uuid; q_propio uuid; q_descartado uuid; q_eva uuid;

  prueba uuid[];
  excluidos uuid[];
  ids uuid[];
  mas uuid[];
  vistos uuid[];
  pagina uuid[];
  motivo text;
  detalle_motivo text;
  antes double precision;
  despues double precision;
  n integer;
  total integer;
begin
  begin
    -- ---------------- Preparación (como postgres) ----------------
    insert into auth.users (id, email, raw_user_meta_data)
    values
      (autor, 'autor@prueba.test', '{"username":"escribe_0007","display_name":"Quien escribe"}'),
      (ana, 'ana@prueba.test', '{"username":"ana_0007","display_name":"Ana"}'),
      (beto, 'beto@prueba.test', '{"username":"beto_0007","display_name":"Beto"}'),
      (carla, 'carla@prueba.test', '{"username":"carla_0007","display_name":"Carla"}'),
      (dani, 'dani@prueba.test', '{"username":"dani_0007","display_name":"Dani"}'),
      (eva, 'eva@prueba.test', '{"username":"eva_0007","display_name":"Eva"}'),
      (lector, 'lector@prueba.test', '{"username":"lector_0007","display_name":"Lector"}'),
      (nueva, 'nueva@prueba.test', '{"username":"nueva_0007","display_name":"Nueva"}'),
      (rita, 'rita@prueba.test', '{"username":"rita_0007","display_name":"Rita"}');
    update public.profiles set role = 'author' where id = autor;

    insert into public.books (slug, shelf, position, title, hook, synopsis, category, cover_color, owner_id)
    values ('romance-uno-0007', 'mine', 91, 'Romance uno', 'Gancho', 'Sinopsis', 'Romance', '#8C2F39', autor)
    returning id into r1;
    insert into public.books (slug, shelf, position, title, hook, synopsis, category, cover_color, owner_id)
    values ('romance-dos-0007', 'mine', 92, 'Romance dos', 'Gancho', 'Sinopsis', 'Romance', '#8C2F39', autor)
    returning id into r2;
    insert into public.books (slug, shelf, position, title, hook, synopsis, category, cover_color, owner_id)
    values ('anecdotas-0007', 'mine', 93, 'Anécdotas', 'Gancho', 'Sinopsis', 'Anécdotas', '#8C2F39', autor)
    returning id into a1;
    insert into public.books (slug, shelf, position, title, hook, synopsis, category, cover_color, owner_id)
    values ('historias-0007', 'mine', 94, 'Historias', 'Gancho', 'Sinopsis', 'Historias', '#8C2F39', autor)
    returning id into h1;

    insert into public.chapters (book_id, number, title, status, published_at, blocks)
    values (r1, 1, 'Uno', 'publicado', now(), texto) returning id into cap_r1;
    insert into public.chapters (book_id, number, title, status, blocks)
    values (r1, 2, 'Borrador', 'borrador', texto) returning id into cap_r1_borrador;
    insert into public.chapters (book_id, number, title, status, published_at, blocks)
    values (r2, 1, 'Uno', 'publicado', now(), texto) returning id into cap_r2;
    insert into public.chapters (book_id, number, title, status, published_at, blocks)
    values (a1, 1, 'Uno', 'publicado', now(), texto) returning id into cap_a1;
    insert into public.chapters (book_id, number, title, status, published_at, blocks)
    values (h1, 1, 'Uno', 'publicado', now(), texto) returning id into cap_h1;

    -- Todos con más de 7 días (novedad 0), salvo `q_nuevo`.
    insert into public.quotes (owner_id, chapter_id, text, created_at) values (ana, cap_r1, 'r1a', now() - interval '10 days') returning id into q_r1a;
    insert into public.quotes (owner_id, chapter_id, text, created_at) values (beto, cap_r1, 'r1b', now() - interval '11 days') returning id into q_r1b;
    insert into public.quotes (owner_id, chapter_id, text, created_at) values (carla, cap_r2, 'r2a', now() - interval '12 days') returning id into q_r2a;
    insert into public.quotes (owner_id, chapter_id, text, created_at) values (dani, cap_r2, 'r2b', now() - interval '13 days') returning id into q_r2b;
    insert into public.quotes (owner_id, chapter_id, text, created_at) values (ana, cap_r1, 'liked', now() - interval '9 days') returning id into q_liked;
    insert into public.quotes (owner_id, chapter_id, text, created_at) values (carla, cap_a1, 'a1', now() - interval '14 days') returning id into q_a1;
    insert into public.quotes (owner_id, chapter_id, text, created_at) values (dani, cap_a1, 'a2', now() - interval '15 days') returning id into q_a2;
    insert into public.quotes (owner_id, chapter_id, text, created_at) values (beto, cap_h1, 'h1', now() - interval '16 days') returning id into q_h1;
    insert into public.quotes (owner_id, chapter_id, text, created_at) values (ana, cap_h1, 'h2', now() - interval '17 days') returning id into q_h2;
    insert into public.quotes (owner_id, chapter_id, text, created_at, feed_position) values (autor, cap_h1, 'destacado', now() - interval '20 days', 9001) returning id into q_destacado;
    insert into public.quotes (owner_id, chapter_id, text, created_at) values (ana, cap_a1, 'nuevo', now() - interval '1 hour') returning id into q_nuevo;
    insert into public.quotes (owner_id, chapter_id, text, created_at, hidden_at) values (beto, cap_a1, 'oculto', now() - interval '5 days', now()) returning id into q_oculto;
    insert into public.quotes (owner_id, chapter_id, text, created_at, missing_since) values (carla, cap_r2, 'sin fragmento', now() - interval '5 days', now()) returning id into q_sin_fragmento;
    insert into public.quotes (owner_id, chapter_id, text, created_at) values (ana, cap_r1_borrador, 'borrador', now() - interval '5 days') returning id into q_borrador;
    insert into public.quotes (owner_id, chapter_id, text, created_at) values (lector, cap_a1, 'propio', now() - interval '5 days') returning id into q_propio;
    insert into public.quotes (owner_id, chapter_id, text, created_at) values (dani, cap_h1, 'descartado', now() - interval '5 days') returning id into q_descartado;
    insert into public.quotes (owner_id, chapter_id, text, created_at) values (eva, cap_a1, 'eva', now() - interval '5 days') returning id into q_eva;

    prueba := array[q_r1a, q_r1b, q_r2a, q_r2b, q_liked, q_a1, q_a2, q_h1, q_h2, q_destacado, q_nuevo,
      q_oculto, q_sin_fragmento, q_borrador, q_propio, q_descartado, q_eva];
    excluidos := array[q_oculto, q_sin_fragmento, q_borrador, q_propio, q_descartado, q_eva];

    -- Señales: el lector dio Me gusta a un Quote de Romance, sigue a Beto y a Eva (silenciada)
    -- y descartó uno; a Beto le gustó `q_a1`; a Dani (a quien no sigue) le gustó `q_h2`.
    insert into public.quote_likes (user_id, quote_id) values (lector, q_liked), (beto, q_a1), (dani, q_h2);
    insert into public.follows (follower_id, followee_id) values (lector, beto), (lector, eva);
    insert into public.muted_accounts (user_id, muted_id) values (lector, eva);
    insert into public.quote_dismissals (user_id, quote_id) values (lector, q_descartado);
    insert into public.reader_preferences (user_id, favorite_categories) values (nueva, '{Anécdotas}');
    insert into public.reactions (user_id, chapter_id, kind) values (rita, cap_a1, 'Me encantó');

    -- ---------------- Para ti del lector ----------------
    perform set_config('role', 'authenticated', true);
    perform set_config('request.jwt.claims', json_build_object('sub', lector, 'role', 'authenticated')::text, true);

    select array_agg(f.quote_id order by f.ord) into ids
    from public.feed_for_you(50) with ordinality as f (quote_id, score, reason, reason_detail, ord)
    where f.quote_id = any (prueba);

    casos := array_append(casos, 'lector: primero lo de Romance (su Me gusta), empezando por el de quien sigue');
    oks := oks || (ids[1] = q_r1b and ids[1:4] @> array[q_r1a, q_r2a, q_r2b]); detalles := array_append(detalles, ids::text);

    casos := array_append(casos, 'lector: no todo es Romance (variedad)');
    oks := oks || (ids && array[q_a1, q_h1, q_destacado]); detalles := array_append(detalles, ids::text);

    casos := array_append(casos, 'lector: el Quote con su Me gusta va al final');
    oks := oks || (ids[cardinality(ids)] = q_liked); detalles := array_append(detalles, ids::text);

    casos := array_append(casos, 'lector: nunca propios, ocultos, sin fragmento, de borradores, descartados ni silenciados');
    oks := oks || not (ids && excluidos); detalles := array_append(detalles, ids::text);

    casos := array_append(casos, 'lector: la variedad no deja la página corta (salen los 11 posibles)');
    oks := oks || (cardinality(ids) = 11); detalles := array_append(detalles, cardinality(ids)::text);

    -- Ana tiene 4 (`q_h2` es su tercero sin Me gusta) y Anécdotas 3 (`q_a2` es el tercero):
    -- van después de los que respetan el límite de 2.
    casos := array_append(casos, 'lector: el tercero de un dueño o de un libro va después de los que caben');
    oks := oks || (array_position(ids, q_h2) > array_position(ids, q_nuevo)
      and array_position(ids, q_a2) > array_position(ids, q_nuevo)
      and array_position(ids, q_destacado) < array_position(ids, q_h2));
    detalles := array_append(detalles, ids::text);

    select f.reason, f.reason_detail into motivo, detalle_motivo from public.feed_for_you(50) f where f.quote_id = q_r1b;
    casos := array_append(casos, 'motivo: afinidad pesa más que seguir (0.40 > 0.30)');
    oks := oks || (motivo = 'category' and detalle_motivo = 'Romance'); detalles := array_append(detalles, motivo || ' ' || coalesce(detalle_motivo, 'null'));

    select f.reason, f.reason_detail into motivo, detalle_motivo from public.feed_for_you(50) f where f.quote_id = q_h1;
    casos := array_append(casos, 'motivo: sigue a su dueño');
    oks := oks || (motivo = 'following' and detalle_motivo = 'beto_0007'); detalles := array_append(detalles, motivo || ' ' || coalesce(detalle_motivo, 'null'));

    select f.reason, f.reason_detail into motivo, detalle_motivo from public.feed_for_you(50) f where f.quote_id = q_a1;
    casos := array_append(casos, 'motivo: le gustó a alguien que sigue');
    oks := oks || (motivo = 'liked_by' and detalle_motivo = 'beto_0007'); detalles := array_append(detalles, motivo || ' ' || coalesce(detalle_motivo, 'null'));

    select f.reason, f.reason_detail into motivo, detalle_motivo from public.feed_for_you(50) f where f.quote_id = q_h2;
    casos := array_append(casos, 'motivo: el Me gusta de alguien que no sigue no lo nombra');
    oks := oks || (motivo = 'popular' and detalle_motivo is null); detalles := array_append(detalles, motivo || ' ' || coalesce(detalle_motivo, 'null'));

    select f.reason, f.reason_detail into motivo, detalle_motivo from public.feed_for_you(50) f where f.quote_id = q_destacado;
    casos := array_append(casos, 'motivo: destacado por el autor');
    oks := oks || (motivo = 'featured' and detalle_motivo is null); detalles := array_append(detalles, motivo || ' ' || coalesce(detalle_motivo, 'null'));

    select f.reason into motivo from public.feed_for_you(50) f where f.quote_id = q_nuevo;
    casos := array_append(casos, 'motivo: nuevo (menos de 24 h)');
    oks := oks || (motivo = 'new'); detalles := array_append(detalles, motivo);

    select f.reason into motivo from public.feed_for_you(50) f where f.quote_id = q_a2;
    casos := array_append(casos, 'motivo: sin ninguna señal, para descubrir');
    oks := oks || (motivo = 'discover'); detalles := array_append(detalles, motivo);

    -- "No me interesa" en Romance baja la afinidad de Romance.
    select f.score into antes from public.feed_for_you(50) f where f.quote_id = q_r2a;
    insert into public.quote_dismissals (quote_id) values (q_r2b);
    select f.score into despues from public.feed_for_you(50) f where f.quote_id = q_r2a;
    select count(*) into n from public.feed_for_you(50) f where f.quote_id = q_r2b;
    casos := array_append(casos, 'no me interesa: el Quote sale y su categoría baja');
    oks := oks || (despues < antes and n = 0); detalles := array_append(detalles, format('%s → %s, %s filas', antes, despues, n));
    delete from public.quote_dismissals where quote_id = q_r2b;
    select count(*) into n from public.feed_for_you(50) f where f.quote_id = q_r2b;
    casos := array_append(casos, 'no me interesa: deshacerlo lo devuelve');
    oks := oks || (n = 1); detalles := array_append(detalles, n::text);

    -- Paginación: de 3 en 3 con lo ya visto, sin repetir y hasta el final.
    vistos := '{}';
    loop
      select coalesce(array_agg(f.quote_id), '{}') into pagina from public.feed_for_you(3, vistos) f;
      exit when cardinality(pagina) = 0 or cardinality(vistos) > 400;
      vistos := vistos || pagina;
    end loop;
    select count(*) into total from public.feed_for_you(50);
    casos := array_append(casos, 'paginación: las páginas siguientes no repiten y llegan a todos');
    oks := oks || (cardinality(vistos) = total and cardinality(vistos) = (select count(distinct v) from unnest(vistos) v));
    detalles := array_append(detalles, format('%s vistos, %s en total', cardinality(vistos), total));

    -- Este libro.
    select array_agg(f.quote_id order by f.quote_id) into ids from public.feed_for_you(50, '{}', r2) f;
    casos := array_append(casos, 'este libro: todos los del libro, incluido el que perdió su fragmento');
    oks := oks || (ids = (select array_agg(x order by x) from unnest(array[q_r2a, q_r2b, q_sin_fragmento]) x)); detalles := array_append(detalles, ids::text);

    select array_agg(f.quote_id) into ids from public.feed_for_you(50, '{}', a1) f;
    casos := array_append(casos, 'este libro: sin ocultos, propios ni silenciados');
    oks := oks || (ids @> array[q_a1, q_a2, q_nuevo] and not (ids && array[q_oculto, q_propio, q_eva])); detalles := array_append(detalles, ids::text);

    -- Siguiendo sin silenciadas.
    select array_agg(q.id) into ids from public.following_quotes(50) q;
    casos := array_append(casos, 'siguiendo: sin los Quotes de una cuenta silenciada');
    oks := oks || (ids @> array[q_r1b, q_h1] and not (ids && array[q_eva])); detalles := array_append(detalles, ids::text);

    -- ---------------- Validación ----------------
    begin
      perform public.feed_for_you(0);
      casos := array_append(casos, 'validación: el tamaño de página va de 1 a 50'); oks := oks || false; detalles := array_append(detalles, 'aceptó 0');
    exception when others then
      casos := array_append(casos, 'validación: el tamaño de página va de 1 a 50'); oks := oks || (sqlerrm = 'jf_invalid_limit'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      perform public.feed_for_you(51);
      casos := array_append(casos, 'validación: más de 50 por página se rechaza'); oks := oks || false; detalles := array_append(detalles, 'aceptó 51');
    exception when others then
      casos := array_append(casos, 'validación: más de 50 por página se rechaza'); oks := oks || (sqlerrm = 'jf_invalid_limit'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      perform public.feed_for_you(20, array(select gen_random_uuid() from generate_series(1, 401)));
      casos := array_append(casos, 'validación: hasta 400 Quotes ya vistos'); oks := oks || false; detalles := array_append(detalles, 'aceptó 401');
    exception when others then
      casos := array_append(casos, 'validación: hasta 400 Quotes ya vistos'); oks := oks || (sqlerrm = 'jf_too_many_seen'); detalles := array_append(detalles, sqlerrm);
    end;

    -- ---------------- Arranque en frío ----------------
    perform set_config('request.jwt.claims', json_build_object('sub', nueva, 'role', 'authenticated')::text, true);
    select array_agg(f.quote_id order by f.ord) into ids
    from public.feed_for_you(50) with ordinality as f (quote_id, score, reason, reason_detail, ord)
    where f.quote_id = any (prueba);
    select f.reason, f.reason_detail into motivo, detalle_motivo from public.feed_for_you(50) f where f.quote_id = ids[1];
    casos := array_append(casos, 'sin historial: su género favorito primero');
    oks := oks || (array[q_a1, q_a2, q_nuevo] @> ids[1:2] and motivo = 'category' and detalle_motivo = 'Anécdotas');
    detalles := array_append(detalles, ids::text || ' ' || coalesce(motivo, 'null'));

    perform set_config('request.jwt.claims', json_build_object('sub', rita, 'role', 'authenticated')::text, true);
    select array_agg(f.quote_id order by f.ord) into ids
    from public.feed_for_you(50) with ordinality as f (quote_id, score, reason, reason_detail, ord)
    where f.quote_id = any (prueba);
    casos := array_append(casos, 'reacción a un capítulo: su categoría primero');
    oks := oks || (array[q_a1, q_a2, q_nuevo] @> ids[1:2]); detalles := array_append(detalles, ids::text);

    -- ---------------- El autor ----------------
    perform set_config('request.jwt.claims', json_build_object('sub', autor, 'role', 'authenticated')::text, true);
    select array_agg(f.quote_id) into ids from public.feed_for_you(50) f where f.quote_id = any (prueba);
    casos := array_append(casos, 'autor: ve sus destacados, pero no lo de borradores ni lo oculto');
    oks := oks || (q_destacado = any (ids) and not (ids && array[q_borrador, q_oculto])); detalles := array_append(detalles, ids::text);

    -- ---------------- Sin sesión ----------------
    perform set_config('role', 'anon', true);
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    select array_agg(f.quote_id order by f.ord) into ids
    from public.feed_for_you(50) with ordinality as f (quote_id, score, reason, reason_detail, ord)
    where f.quote_id = any (prueba);
    select array_agg(f.quote_id order by f.ord) into mas
    from public.feed_for_you(50) with ordinality as f (quote_id, score, reason, reason_detail, ord)
    where f.quote_id = any (prueba);
    casos := array_append(casos, 'anónimo: el mismo orden para todos, y un destacado sobre uno de lector sin señales');
    oks := oks || (ids = mas and array_position(ids, q_destacado) < array_position(ids, q_r2a)); detalles := array_append(detalles, ids::text);

    select count(*) into n from public.feed_for_you(50) f
    where f.quote_id = any (prueba) and f.reason not in ('featured', 'popular', 'new', 'discover');
    casos := array_append(casos, 'anónimo: solo motivos destacado, popular, nuevo o descubrir');
    oks := oks || (n = 0); detalles := array_append(detalles, n::text);

    select (select count(*) from public.reader_preferences) + (select count(*) from public.muted_accounts)
      + (select count(*) from public.quote_dismissals) into n;
    casos := array_append(casos, 'anónimo: no ve preferencias, silenciadas ni descartes');
    oks := oks || (n = 0); detalles := array_append(detalles, n::text);

    begin
      insert into public.muted_accounts (user_id, muted_id) values (lector, eva);
      casos := array_append(casos, 'anónimo: no escribe en las tablas privadas'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when insufficient_privilege then
      casos := array_append(casos, 'anónimo: no escribe en las tablas privadas'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;



    -- ---------------- Privacidad entre lectores ----------------
    perform set_config('role', 'authenticated', true);
    perform set_config('request.jwt.claims', json_build_object('sub', ana, 'role', 'authenticated')::text, true);
    select (select count(*) from public.reader_preferences) + (select count(*) from public.muted_accounts)
      + (select count(*) from public.quote_dismissals) into n;
    casos := array_append(casos, 'otra lectora: no ve preferencias, silenciadas ni descartes ajenos');
    oks := oks || (n = 0); detalles := array_append(detalles, n::text);

    delete from public.muted_accounts where user_id = lector;
    get diagnostics n = row_count;
    casos := array_append(casos, 'otra lectora: no quita lo que silenció otro');
    oks := oks || (n = 0); detalles := array_append(detalles, n::text);

    -- ---------------- Escrituras del lector ----------------
    perform set_config('request.jwt.claims', json_build_object('sub', lector, 'role', 'authenticated')::text, true);
    insert into public.reader_preferences (user_id, favorite_categories) values (lector, '{Poesía,Romance}')
    on conflict (user_id) do update set favorite_categories = excluded.favorite_categories;
    insert into public.reader_preferences (user_id, favorite_categories) values (lector, '{Crónica}')
    on conflict (user_id) do update set user_id = excluded.user_id, favorite_categories = excluded.favorite_categories;
    select count(*) into n from public.reader_preferences where favorite_categories = '{Crónica}';
    casos := array_append(casos, 'lector: guarda y reemplaza sus géneros');
    oks := oks || (n = 1); detalles := array_append(detalles, n::text);

    begin
      update public.reader_preferences set favorite_categories = '{Poesía,Fantasía}';
      casos := array_append(casos, 'géneros: solo categorías válidas'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when check_violation then
      casos := array_append(casos, 'géneros: solo categorías válidas'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    begin
      update public.reader_preferences set favorite_categories = '{Poesía,Romance,Crónica,Narrativa}';
      casos := array_append(casos, 'géneros: hasta 3'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when check_violation then
      casos := array_append(casos, 'géneros: hasta 3'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    begin
      update public.reader_preferences set favorite_categories = '{Poesía,Poesía}';
      casos := array_append(casos, 'géneros: sin repetir'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when check_violation then
      casos := array_append(casos, 'géneros: sin repetir'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    begin
      insert into public.muted_accounts (muted_id) values (lector);
      casos := array_append(casos, 'silenciar: no a uno mismo'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when check_violation then
      casos := array_append(casos, 'silenciar: no a uno mismo'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    begin
      insert into public.quote_dismissals (quote_id) values (q_oculto);
      casos := array_append(casos, 'no me interesa: solo sobre un Quote visible'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when insufficient_privilege then
      casos := array_append(casos, 'no me interesa: solo sobre un Quote visible'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    delete from public.muted_accounts where muted_id = eva;
    select count(*) into n from public.feed_for_you(50) f where f.quote_id = q_eva;
    select count(*) into total from public.following_quotes(50) q where q.id = q_eva;
    casos := array_append(casos, 'dejar de silenciar: sus Quotes vuelven a Para ti y a Siguiendo');
    oks := oks || (n = 1 and total = 1); detalles := array_append(detalles, format('%s / %s', n, total));

    perform set_config('role', 'postgres', true);
    raise exception 'jf_fin_de_pruebas';
  exception when others then
    if sqlerrm <> 'jf_fin_de_pruebas' then
      casos := array_append(casos, 'error inesperado (las pruebas se detuvieron)');
      oks := oks || false;
      detalles := array_append(detalles, sqlerrm);
    end if;
  end;

  return query
    select c, o, d
    from unnest(casos, oks, detalles) as t (c, o, d);
end;
$$;

select * from pg_temp.feed_para_ti_0007();
