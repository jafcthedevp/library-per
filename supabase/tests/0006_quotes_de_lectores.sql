-- Pruebas de los Quotes de lectores (spec 0006, bloque 3): `publish_quote` (sesión,
-- `@usuario`, capítulo publicado, fragmento, color, nota, repetidos y límites), quién lee,
-- borra y oculta un Quote, reportes, la cola de moderación con Quotes y el feed Siguiendo
-- (`following_quotes`). Al final DESHACE TODO (subtransacción revertida). Cada fila es un
-- caso; `ok` debe ser true.

create or replace function pg_temp.quotes_de_lectores_0006()
returns table (caso text, ok boolean, detalle text)
language plpgsql
as $$
declare
  casos text[] := '{}';
  oks boolean[] := '{}';
  detalles text[] := '{}';

  autor uuid := gen_random_uuid();
  otro_autor uuid := gen_random_uuid();
  ana uuid := gen_random_uuid();
  beto uuid := gen_random_uuid();
  carla uuid := gen_random_uuid();
  nueva uuid := gen_random_uuid();
  sin_usuario uuid := gen_random_uuid();

  texto constant jsonb := '[{"kind":"heading","text":"Título de sección"},{"kind":"paragraph","text":"**Hola** mundo, esta es la primera frase."},{"kind":"verse","lines":["Primer verso","segundo verso"]},{"kind":"paragraph","text":"uno dos tres cuatro cinco seis siete"}]';

  libro uuid;
  clasico uuid;
  cap uuid;
  borrador uuid;
  cap_clasico uuid;
  q_ana uuid;
  q_beto uuid;
  q_nuevo uuid;
  q_destacado uuid;
  cita public.quotes;
  fila public.moderation_queue;
  persona uuid;
  ids uuid[];
  mas uuid[];
  palabra text;
  n integer;
  b boolean;
begin
  begin
    -- ---------------- Preparación (como postgres) ----------------
    insert into auth.users (id, email, raw_user_meta_data)
    values
      (autor, 'autor@prueba.test', '{"username":"escribe_0006","display_name":"Quien escribe"}'),
      (otro_autor, 'otro@prueba.test', '{"username":"otro_0006","display_name":"Otro"}'),
      (ana, 'ana@prueba.test', '{"username":"ana_0006","display_name":"Ana"}'),
      (beto, 'beto@prueba.test', '{"username":"beto_0006","display_name":"Beto"}'),
      (carla, 'carla@prueba.test', '{"username":"carla_0006","display_name":"Carla"}'),
      (nueva, 'nueva@prueba.test', '{"username":"nueva_0006","display_name":"Nueva"}'),
      (sin_usuario, 'sin@prueba.test', '{}');
    update public.profiles set role = 'author' where id in (autor, otro_autor);
    -- Cuentas con más de 24 horas (pueden poner enlaces), salvo `nueva`.
    update public.profiles set created_at = now() - interval '2 days' where id in (ana, beto, carla);

    insert into public.books (slug, shelf, position, title, hook, synopsis, category, cover_color, owner_id)
    values ('libro-quotes-0006', 'mine', 99, 'Libro citado', 'Gancho', 'Sinopsis', 'Romance', '#8C2F39', autor)
    returning id into libro;
    insert into public.chapters (book_id, number, title, status, published_at, blocks)
    values (libro, 1, 'Publicado', 'publicado', now(), texto) returning id into cap;
    insert into public.chapters (book_id, number, title, status, blocks)
    values (libro, 2, 'Borrador', 'borrador', texto) returning id into borrador;

    b := private.fragment_in_blocks('[{"kind":"verse","lines":["Primer verso","segundo verso"]}]', 'Primer verso segundo', false);
    casos := array_append(casos, 'fragmento: los versos también se encuentran unidos con espacios'); oks := oks || b; detalles := array_append(detalles, b::text);

    b := private.fragment_in_blocks(
      jsonb_build_array(jsonb_build_object('kind', 'paragraph', 'text', 'Doña' || chr(160) || 'Paula  dijo')),
      'Doña Paula dijo', false);
    casos := array_append(casos, 'fragmento: los espacios no separables y repetidos cuentan como uno'); oks := oks || b; detalles := array_append(detalles, b::text);

    -- ---------------- Publicar (como Ana) ----------------
    perform set_config('role', 'authenticated', true);
    perform set_config('request.jwt.claims', json_build_object('sub', ana, 'role', 'authenticated')::text, true);

    q_ana := public.publish_quote(cap, '  Hola   mundo ', 'indigo', '  Me encantó.  ');
    select * into cita from public.quotes where id = q_ana;
    casos := array_append(casos, 'lectora: publica un Quote con dueña, color y nota recortada, fuera del feed');
    oks := oks || (cita.owner_id = ana and cita.text = 'Hola mundo' and cita.color = 'indigo' and cita.note = 'Me encantó.'
      and cita.feed_position is null and cita.hidden_at is null and cita.missing_since is null);
    detalles := array_append(detalles, row_to_json(cita)::text);

    begin
      perform public.publish_quote(cap, 'Hola mundo', 'vino', null);
      casos := array_append(casos, 'lectora: no repite el mismo Quote'); oks := oks || false; detalles := array_append(detalles, 'se publicó');
    exception when others then
      casos := array_append(casos, 'lectora: no repite el mismo Quote'); oks := oks || (sqlerrm = 'jf_duplicate_quote'); detalles := array_append(detalles, sqlerrm);
    end;

    q_nuevo := public.publish_quote(cap, 'Primer verso segundo verso', 'vino', '   ');
    select * into cita from public.quotes where id = q_nuevo;
    casos := array_append(casos, 'lectora: cita una estrofa y la nota vacía se guarda como null');
    oks := oks || (cita.text = 'Primer verso segundo verso' and cita.note is null); detalles := array_append(detalles, row_to_json(cita)::text);

    begin
      perform public.publish_quote(cap, 'Esto no está', 'vino', null);
      casos := array_append(casos, 'lectora: un fragmento que no está se rechaza'); oks := oks || false; detalles := array_append(detalles, 'se publicó');
    exception when others then
      casos := array_append(casos, 'lectora: un fragmento que no está se rechaza'); oks := oks || (sqlerrm = 'jf_fragment_not_found'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      perform public.publish_quote(cap, 'Título de sección', 'vino', null);
      casos := array_append(casos, 'lectora: un título de sección no se cita'); oks := oks || false; detalles := array_append(detalles, 'se publicó');
    exception when others then
      casos := array_append(casos, 'lectora: un título de sección no se cita'); oks := oks || (sqlerrm = 'jf_fragment_not_found'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      perform public.publish_quote(borrador, 'Hola mundo', 'vino', null);
      casos := array_append(casos, 'lectora: un borrador responde como si no existiera'); oks := oks || false; detalles := array_append(detalles, 'se publicó');
    exception when others then
      casos := array_append(casos, 'lectora: un borrador responde como si no existiera'); oks := oks || (sqlerrm = 'jf_target_unavailable'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      perform public.publish_quote(gen_random_uuid(), 'Hola mundo', 'vino', null);
      casos := array_append(casos, 'lectora: un capítulo que no existe se rechaza'); oks := oks || false; detalles := array_append(detalles, 'se publicó');
    exception when others then
      casos := array_append(casos, 'lectora: un capítulo que no existe se rechaza'); oks := oks || (sqlerrm = 'jf_target_unavailable'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      perform public.publish_quote(cap, 'primera frase', 'fucsia', null);
      casos := array_append(casos, 'lectora: un color desconocido se rechaza'); oks := oks || false; detalles := array_append(detalles, 'se publicó');
    exception when others then
      casos := array_append(casos, 'lectora: un color desconocido se rechaza'); oks := oks || (sqlerrm = 'jf_invalid_quote'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      perform public.publish_quote(cap, 'primera frase', null, null);
      casos := array_append(casos, 'lectora: sin color se rechaza'); oks := oks || false; detalles := array_append(detalles, 'se publicó');
    exception when others then
      casos := array_append(casos, 'lectora: sin color se rechaza'); oks := oks || (sqlerrm = 'jf_invalid_quote'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      perform public.publish_quote(cap, '   ', 'vino', null);
      casos := array_append(casos, 'lectora: un fragmento vacío se rechaza'); oks := oks || false; detalles := array_append(detalles, 'se publicó');
    exception when others then
      casos := array_append(casos, 'lectora: un fragmento vacío se rechaza'); oks := oks || (sqlerrm = 'jf_invalid_quote'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      perform public.publish_quote(cap, repeat('a', 281), 'vino', null);
      casos := array_append(casos, 'lectora: un fragmento de más de 280 se rechaza'); oks := oks || false; detalles := array_append(detalles, 'se publicó');
    exception when others then
      casos := array_append(casos, 'lectora: un fragmento de más de 280 se rechaza'); oks := oks || (sqlerrm = 'jf_invalid_quote'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      perform public.publish_quote(cap, 'primera frase', 'vino', repeat('a', 281));
      casos := array_append(casos, 'lectora: una nota de más de 280 se rechaza'); oks := oks || false; detalles := array_append(detalles, 'se publicó');
    exception when others then
      casos := array_append(casos, 'lectora: una nota de más de 280 se rechaza'); oks := oks || (sqlerrm = 'jf_invalid_note'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      perform public.publish_quote(cap, 'primera frase', 'vino', 'https://a.pe https://b.pe https://c.pe');
      casos := array_append(casos, 'lectora: más de 2 enlaces en la nota se rechazan'); oks := oks || false; detalles := array_append(detalles, 'se publicó');
    exception when others then
      casos := array_append(casos, 'lectora: más de 2 enlaces en la nota se rechazan'); oks := oks || (sqlerrm = 'jf_too_many_links'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      insert into public.quotes (chapter_id, text) values (cap, 'primera frase');
      casos := array_append(casos, 'lectora: no inserta Quotes directamente'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when insufficient_privilege then
      casos := array_append(casos, 'lectora: no inserta Quotes directamente'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    begin
      update public.quotes set note = 'Cambiada' where id = q_ana;
      casos := array_append(casos, 'lectora: no edita su Quote'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when insufficient_privilege then
      casos := array_append(casos, 'lectora: no edita su Quote'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    -- ---------------- Cuenta nueva, sin @usuario y anónimo ----------------
    perform set_config('request.jwt.claims', json_build_object('sub', nueva, 'role', 'authenticated')::text, true);
    begin
      perform public.publish_quote(cap, 'primera frase', 'vino', 'Mira https://a.pe');
      casos := array_append(casos, 'cuenta nueva: sin enlaces en la nota'); oks := oks || false; detalles := array_append(detalles, 'se publicó');
    exception when others then
      casos := array_append(casos, 'cuenta nueva: sin enlaces en la nota'); oks := oks || (sqlerrm = 'jf_links_new_account'); detalles := array_append(detalles, sqlerrm);
    end;

    perform set_config('request.jwt.claims', json_build_object('sub', sin_usuario, 'role', 'authenticated')::text, true);
    begin
      perform public.publish_quote(cap, 'primera frase', 'vino', null);
      casos := array_append(casos, 'sin @usuario: no publica'); oks := oks || false; detalles := array_append(detalles, 'se publicó');
    exception when others then
      casos := array_append(casos, 'sin @usuario: no publica'); oks := oks || (sqlerrm = 'jf_username_required'); detalles := array_append(detalles, sqlerrm);
    end;

    perform set_config('role', 'anon', true);
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    begin
      perform public.publish_quote(cap, 'primera frase', 'vino', null);
      casos := array_append(casos, 'anónimo: no puede llamar a publish_quote'); oks := oks || false; detalles := array_append(detalles, 'se publicó');
    exception when insufficient_privilege then
      casos := array_append(casos, 'anónimo: no puede llamar a publish_quote'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;
    select count(*) into n from public.quotes where chapter_id = cap;
    casos := array_append(casos, 'anónimo: ve los Quotes de lectores de un capítulo publicado'); oks := oks || (n = 2); detalles := array_append(detalles, n::text);

    -- ---------------- La misma frase, otra persona ----------------
    perform set_config('role', 'authenticated', true);
    perform set_config('request.jwt.claims', json_build_object('sub', beto, 'role', 'authenticated')::text, true);
    q_beto := public.publish_quote(cap, 'Hola mundo', 'vino', null);
    casos := array_append(casos, 'lector: puede citar la misma frase que otra persona'); oks := oks || (q_beto is not null and q_beto <> q_ana); detalles := array_append(detalles, q_beto::text);

    -- ---------------- Límites: 5 por minuto, 30 por hora ----------------
    foreach palabra in array array['uno', 'dos', 'tres', 'cuatro'] loop
      perform public.publish_quote(cap, palabra, 'vino', null);
    end loop;
    begin
      perform public.publish_quote(cap, 'cinco', 'vino', null);
      casos := array_append(casos, 'lector: el sexto en un minuto se rechaza'); oks := oks || false; detalles := array_append(detalles, 'se publicó');
    exception when others then
      casos := array_append(casos, 'lector: el sexto en un minuto se rechaza'); oks := oks || (sqlerrm = 'jf_rate_limited'); detalles := array_append(detalles, sqlerrm);
    end;

    perform set_config('role', 'postgres', true);
    update public.quotes set created_at = now() - interval '10 minutes' where owner_id = beto;
    insert into public.quotes (owner_id, chapter_id, text, created_at)
    select beto, cap, 'relleno ' || i, now() - interval '10 minutes' from generate_series(1, 25) as i;
    perform set_config('role', 'authenticated', true);
    begin
      perform public.publish_quote(cap, 'cinco', 'vino', null);
      casos := array_append(casos, 'lector: el número 31 en una hora se rechaza'); oks := oks || false; detalles := array_append(detalles, 'se publicó');
    exception when others then
      casos := array_append(casos, 'lector: el número 31 en una hora se rechaza'); oks := oks || (sqlerrm = 'jf_rate_limited'); detalles := array_append(detalles, sqlerrm);
    end;

    perform set_config('role', 'postgres', true);
    delete from public.quotes where owner_id = beto and id <> q_beto;
    perform set_config('role', 'authenticated', true);
    q_nuevo := public.publish_quote(cap, 'cinco', 'vino', null);
    casos := array_append(casos, 'lector: por debajo de los límites vuelve a publicar'); oks := oks || (q_nuevo is not null); detalles := array_append(detalles, q_nuevo::text);

    -- ---------------- Borrar ----------------
    delete from public.quotes where id = q_ana;
    get diagnostics n = row_count;
    casos := array_append(casos, 'lector: no borra el Quote de otra persona'); oks := oks || (n = 0); detalles := array_append(detalles, n::text || ' filas');

    delete from public.quotes where id = q_nuevo;
    get diagnostics n = row_count;
    casos := array_append(casos, 'lector: borra el suyo'); oks := oks || (n = 1); detalles := array_append(detalles, n::text || ' filas');

    -- ---------------- El autor destaca (create_quotes) ----------------
    perform set_config('request.jwt.claims', json_build_object('sub', autor, 'role', 'authenticated')::text, true);
    select id into q_nuevo from public.create_quotes(cap, array['Hola mundo']) as id;
    select * into cita from public.quotes where id = q_nuevo;
    casos := array_append(casos, 'autor: destaca a su nombre una frase que ya citaron dos personas');
    oks := oks || (cita.owner_id = autor and cita.feed_position is not null and cita.color = 'vino'); detalles := array_append(detalles, row_to_json(cita)::text);

    q_destacado := public.publish_quote(cap, 'primera frase', 'indigo', 'Con nota');
    select id into q_nuevo from public.create_quotes(cap, array['primera frase']) as id;
    select * into cita from public.quotes where id = q_destacado;
    casos := array_append(casos, 'autor: destacar un Quote que ya había publicado lo pasa al feed sin duplicarlo');
    oks := oks || (q_nuevo = q_destacado and cita.feed_position is not null and cita.color = 'indigo' and cita.note = 'Con nota');
    detalles := array_append(detalles, row_to_json(cita)::text);

    begin
      perform public.create_quotes(cap, array['primera frase']);
      casos := array_append(casos, 'autor: lo ya destacado no se repite'); oks := oks || false; detalles := array_append(detalles, 'se creó');
    exception when others then
      casos := array_append(casos, 'autor: lo ya destacado no se repite'); oks := oks || (sqlerrm = 'jf_duplicate_quote'); detalles := array_append(detalles, sqlerrm);
    end;

    foreach palabra in array array['uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis'] loop
      perform public.publish_quote(cap, palabra, 'vino', null);
    end loop;
    select count(*) into n from public.quotes where owner_id = autor and feed_position is null;
    casos := array_append(casos, 'autor: publica sin límite de frecuencia'); oks := oks || (n = 6); detalles := array_append(detalles, n::text);

    -- ---------------- Clásicos: se comparan tal cual ----------------
    perform set_config('role', 'postgres', true);
    insert into public.books (
      slug, shelf, position, title, synopsis, category, cover_color,
      classic_author_name, classic_author_born, classic_author_died, source_url, source_revision
    )
    values (
      'clasico-quotes-0006', 'classics', 98, 'Clásico citado', 'Sinopsis', 'Narrativa', '#7A4A22',
      'Autor de prueba', 1800, 1850, 'https://es.wikisource.org/wiki/Prueba', 1
    )
    returning id into clasico;
    insert into public.chapters (book_id, number, title, status, published_at, blocks)
    values (clasico, 1, 'Publicado', 'publicado', now(), '[{"kind":"paragraph","text":"Es más mala que la señora de***."}]') returning id into cap_clasico;
    perform set_config('role', 'authenticated', true);
    perform set_config('request.jwt.claims', json_build_object('sub', carla, 'role', 'authenticated')::text, true);
    q_nuevo := public.publish_quote(cap_clasico, 'la señora de***', 'verde-azulado', null);
    select * into cita from public.quotes where id = q_nuevo;
    casos := array_append(casos, 'lectora: cita un clásico con sus asteriscos'); oks := oks || (cita.text = 'la señora de***'); detalles := array_append(detalles, cita.text);

    -- ---------------- Reportar ----------------
    perform set_config('request.jwt.claims', json_build_object('sub', ana, 'role', 'authenticated')::text, true);
    begin
      insert into public.reports (quote_id) values (q_ana);
      casos := array_append(casos, 'lectora: no reporta su Quote'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'lectora: no reporta su Quote'); oks := oks || (sqlerrm = 'jf_cannot_report_own'); detalles := array_append(detalles, sqlerrm);
    end;

    begin
      insert into public.reports (quote_id) values (gen_random_uuid());
      casos := array_append(casos, 'lectora: no reporta un Quote que no existe'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when others then
      casos := array_append(casos, 'lectora: no reporta un Quote que no existe'); oks := oks || (sqlerrm = 'jf_target_unavailable'); detalles := array_append(detalles, sqlerrm);
    end;

    foreach persona in array array[beto, carla] loop
      perform set_config('request.jwt.claims', json_build_object('sub', persona, 'role', 'authenticated')::text, true);
      insert into public.reports (quote_id) values (q_ana);
    end loop;
    begin
      insert into public.reports (quote_id) values (q_ana);
      casos := array_append(casos, 'lectora: no reporta dos veces el mismo Quote'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when unique_violation then
      casos := array_append(casos, 'lectora: no reporta dos veces el mismo Quote'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;
    select count(*) into n from public.quotes where id = q_ana;
    casos := array_append(casos, 'lectora: con 2 reportes sigue visible'); oks := oks || (n = 1); detalles := array_append(detalles, n::text);

    perform set_config('request.jwt.claims', json_build_object('sub', nueva, 'role', 'authenticated')::text, true);
    insert into public.reports (quote_id) values (q_ana);
    select count(*) into n from public.quotes where id = q_ana;
    casos := array_append(casos, 'lectora: con 3 reportes deja de verlo'); oks := oks || (n = 0); detalles := array_append(detalles, n::text);

    update public.quotes set hidden_at = null where id = q_ana;
    get diagnostics n = row_count;
    casos := array_append(casos, 'lectora: no vuelve a mostrar lo ajeno'); oks := oks || (n = 0); detalles := array_append(detalles, n::text || ' filas');

    begin
      insert into public.quote_likes (quote_id) values (q_ana);
      casos := array_append(casos, 'lectora: no da Me gusta a un Quote oculto'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when insufficient_privilege then
      casos := array_append(casos, 'lectora: no da Me gusta a un Quote oculto'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    perform set_config('role', 'anon', true);
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    select count(*) into n from public.quotes where id = q_ana;
    casos := array_append(casos, 'anónimo: no ve el Quote oculto'); oks := oks || (n = 0); detalles := array_append(detalles, n::text);

    perform set_config('role', 'authenticated', true);
    perform set_config('request.jwt.claims', json_build_object('sub', ana, 'role', 'authenticated')::text, true);
    select count(*) into n from public.quotes where id = q_ana;
    casos := array_append(casos, 'dueña: sigue viendo su Quote oculto'); oks := oks || (n = 1); detalles := array_append(detalles, n::text);

    update public.quotes set hidden_at = null where id = q_ana;
    get diagnostics n = row_count;
    casos := array_append(casos, 'dueña: no vuelve a mostrar el suyo'); oks := oks || (n = 0); detalles := array_append(detalles, n::text || ' filas');

    select count(*) into n from public.moderation_queue;
    casos := array_append(casos, 'dueña: la cola está vacía para ella'); oks := oks || (n = 0); detalles := array_append(detalles, n::text);

    -- ---------------- La cola y el autor ----------------
    perform set_config('request.jwt.claims', json_build_object('sub', beto, 'role', 'authenticated')::text, true);
    insert into public.reports (quote_id) values (q_destacado);

    perform set_config('request.jwt.claims', json_build_object('sub', autor, 'role', 'authenticated')::text, true);
    select * into fila from public.moderation_queue where id = q_ana;
    casos := array_append(casos, 'autor: la cola tiene el Quote oculto con su nota y su lugar');
    oks := oks || (fila.kind = 'quote' and fila.body = 'Hola mundo' and fila.note = 'Me encantó.' and fila.is_hidden and fila.report_count = 3
      and fila.place = 'chapter' and fila.chapter_number = 1 and fila.quote_id = q_ana and fila.thread_id is null
      and fila.book_slug = 'libro-quotes-0006' and fila.book_title = 'Libro citado' and fila.writer_username = 'ana_0006' and not fila.is_reply);
    detalles := array_append(detalles, row_to_json(fila)::text);

    select * into fila from public.moderation_queue where id = q_destacado;
    casos := array_append(casos, 'autor: la cola tiene el Quote reportado una vez, visible');
    oks := oks || (fila.kind = 'quote' and not fila.is_hidden and fila.report_count = 1); detalles := array_append(detalles, row_to_json(fila)::text);

    delete from public.reports where quote_id = q_ana;
    update public.quotes set hidden_at = null where id = q_ana;
    get diagnostics n = row_count;
    casos := array_append(casos, 'autor: vuelve a mostrar el Quote'); oks := oks || (n = 1); detalles := array_append(detalles, n::text || ' filas');
    select count(*) into n from public.moderation_queue where id = q_ana;
    casos := array_append(casos, 'autor: al volver a mostrarlo sale de la cola'); oks := oks || (n = 0); detalles := array_append(detalles, n::text);

    begin
      update public.quotes set note = 'Otra' where id = q_ana;
      casos := array_append(casos, 'autor: tampoco edita la nota'); oks := oks || false; detalles := array_append(detalles, 'se guardó');
    exception when insufficient_privilege then
      casos := array_append(casos, 'autor: tampoco edita la nota'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    perform set_config('request.jwt.claims', json_build_object('sub', otro_autor, 'role', 'authenticated')::text, true);
    delete from public.quotes where id = q_destacado;
    get diagnostics n = row_count;
    casos := array_append(casos, 'otro autor: no quita un Quote destacado de un libro ajeno'); oks := oks || (n = 0); detalles := array_append(detalles, n::text || ' filas');

    -- ---------------- Fragmentos que ya no están ----------------
    perform set_config('role', 'postgres', true);
    update public.chapters set blocks = '[{"kind":"paragraph","text":"uno dos tres cuatro cinco seis siete"}]' where id = cap;
    select count(*) into n from public.quotes
      where chapter_id = cap and missing_since is not null and text in ('Hola mundo', 'primera frase', 'Primer verso segundo verso');
    select bool_and(missing_since is null) into b from public.quotes where chapter_id = cap and text in ('uno', 'seis');
    casos := array_append(casos, 'al quitar los párrafos se marcan los Quotes de todas las personas y los demás no');
    oks := oks || (n = 5 and b); detalles := array_append(detalles, format('%s marcados / %s', n, b));

    update public.chapters set blocks = texto where id = cap;
    select count(*) into n from public.quotes where chapter_id = cap and missing_since is not null;
    casos := array_append(casos, 'al restaurarlos dejan de estar marcados'); oks := oks || (n = 0); detalles := array_append(detalles, n::text);

    -- ---------------- Siguiendo ----------------
    perform set_config('role', 'postgres', true);
    insert into public.follows (follower_id, followee_id) values (carla, ana), (carla, beto);
    delete from public.quotes where owner_id in (ana, beto) and id not in (q_ana, q_beto);
    -- Los de Ana y Beto empatan en fecha: decide el id.
    update public.quotes set created_at = now() - interval '1 hour' where id in (q_ana, q_beto);
    insert into public.quotes (owner_id, chapter_id, text, created_at)
    values (ana, cap, 'tres', now() - interval '2 hours') returning id into q_nuevo;
    insert into public.quotes (owner_id, chapter_id, text, hidden_at) values (beto, cap, 'oculto', now());
    insert into public.quotes (owner_id, chapter_id, text) values (beto, borrador, 'en borrador');
    perform set_config('role', 'authenticated', true);
    perform set_config('request.jwt.claims', json_build_object('sub', carla, 'role', 'authenticated')::text, true);

    select array_agg(id) into ids from public.following_quotes(20);
    casos := array_append(casos, 'siguiendo: lo visible de quienes sigue, de lo más nuevo a lo más antiguo');
    oks := oks || (ids = array[greatest(q_ana, q_beto), least(q_ana, q_beto), q_nuevo]); detalles := array_append(detalles, coalesce(ids::text, 'nada'));

    select array_agg(id) into ids from public.following_quotes(1);
    select array_agg(q.id) into mas
    from public.quotes u cross join lateral public.following_quotes(20, u.created_at, u.id) q
    where u.id = ids[1];
    casos := array_append(casos, 'siguiendo: la página siguiente no repite ni se salta los empatados');
    oks := oks || (ids = array[greatest(q_ana, q_beto)] and mas = array[least(q_ana, q_beto), q_nuevo]); detalles := array_append(detalles, format('%s / %s', ids, mas));

    perform set_config('request.jwt.claims', json_build_object('sub', nueva, 'role', 'authenticated')::text, true);
    select count(*) into n from public.following_quotes(20);
    casos := array_append(casos, 'siguiendo: sin seguir a nadie está vacío'); oks := oks || (n = 0); detalles := array_append(detalles, n::text);

    perform set_config('role', 'anon', true);
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    begin
      select count(*) into n from public.following_quotes(20);
      casos := array_append(casos, 'anónimo: no puede llamar a following_quotes'); oks := oks || false; detalles := array_append(detalles, n::text);
    exception when insufficient_privilege then
      casos := array_append(casos, 'anónimo: no puede llamar a following_quotes'); oks := oks || true; detalles := array_append(detalles, sqlerrm);
    end;

    -- ---------------- El autor borra lo de una lectora ----------------
    perform set_config('role', 'authenticated', true);
    perform set_config('request.jwt.claims', json_build_object('sub', autor, 'role', 'authenticated')::text, true);
    delete from public.quotes where id = q_ana;
    get diagnostics n = row_count;
    casos := array_append(casos, 'autor: borra el Quote de una lectora'); oks := oks || (n = 1); detalles := array_append(detalles, n::text || ' filas');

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

select * from pg_temp.quotes_de_lectores_0006();
