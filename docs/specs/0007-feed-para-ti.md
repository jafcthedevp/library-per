# 0007 · Feed Para ti

- **Estado:** Implementada
- **Fecha:** 2026-12-16 (revisada el 2026-12-22, después de la 0006)
- **Fase:** 2 · Comunidad (después del MVP)
- **Depende de:** 0005 (Quotes del autor y feed), 0006 (perfiles, seguidores y Quotes de lectores), 0009 (moderación)

## Problema

Hoy Para ti muestra solo los Quotes que el autor destaca en el Estudio, en el mismo orden
para todos. Con los Quotes de lectores (0006) eso ya no alcanza: un orden fijo o
cronológico se llena de lo que no interesa. Para ti debe mostrar a cada lector los
fragmentos que probablemente le gusten, según sus gustos y las personas que sigue, sin
encerrarlo en lo mismo de siempre, y el lector debe poder corregirlo.

## Alcance

**Incluye:**

- Para ti con Quotes del autor y de lectores, ordenados por una puntuación explicable
  calculada en Postgres, de 20 en 20.
- El motivo de cada Quote ("Porque sigues a @ana", "Destacado por el autor"…).
- Este libro con su propia consulta (hoy filtra solo lo ya cargado).
- **No me interesa** y **No ver Quotes de @usuario** (silenciar) en el menú ⋯ de cada
  Quote ajeno, junto a "Reportar".
- Géneros favoritos (hasta 3), en "Editar perfil" y con una invitación en Para ti.

**No incluye:**

- Registrar qué Quotes vio cada persona (impresiones) ni contar vistas: se decidió no
  hacerlo por ahora. Se retoma cuando haya Quotes suficientes para que repetir sea un
  problema.
- Bloquear cuentas (impedir que te sigan o comenten): sería una spec propia.
- Aprendizaje automático ni embeddings (ver "Evolución").
- Rastreo fuera del sitio ni datos de terceros.

## Comportamiento

### Para ti

- Sigue siendo el feed a pantalla completa de la 0005: un Quote a la vez, se avanza con
  "Siguiente", deslizando o con el teclado.
- Carga 20 Quotes; cuando quedan 3 por ver pide los 20 siguientes. Si ya no hay más,
  muestra el final: "Ya viste todos los Quotes por ahora", con enlaces a Siguiendo y a
  los libros. Deja de dar la vuelta al principio como hoy.
- Los Quotes de lectores muestran, además del fragmento y el libro, el `@usuario` de su
  dueño (enlace al perfil) y su nota si la tiene. Los del autor se ven como hoy.
- Cada Quote muestra en pequeño su motivo (ver "Motivos").
- Sin sesión: no se personaliza. Se ordena por destacado, popularidad y novedad, y es el
  mismo para todos (con caché, como hoy).
- Con sesión y sin señales (sin Me gusta, reacciones, seguidos ni géneros): arriba del
  primer Quote aparece la invitación "Elige hasta 3 géneros para afinar Para ti", que
  lleva a "Editar perfil". Se puede cerrar y no vuelve a salir en esa visita.
- Los Quotes que ya tienen tu Me gusta no se quitan: van al final, después de todos los
  demás. Así Para ti no se vacía mientras haya pocos Quotes.
- Nunca aparecen tus propios Quotes, los ocultos por moderación, los marcados con "No me
  interesa", los de cuentas silenciadas ni los que perdieron su fragmento (el párrafo se
  editó o se eliminó). Los destacados del Estudio no cuentan como propios: el autor
  también los ve en su Para ti.

### Este libro

- Se ancla al libro del Quote que estabas viendo, como hoy, pero pide sus propios Quotes
  a la base, de 20 en 20, con el mismo orden, los mismos candidatos (dentro del libro) y
  las mismas exclusiones que Para ti, salvo los que perdieron su fragmento, que aquí sí
  aparecen con su aviso, porque el lector pidió ese libro.
- No muestra el motivo (todos son del mismo libro).

### Siguiendo

- Sin cambios, salvo que tampoco muestra Quotes de cuentas silenciadas.

### Corregir el feed (menú ⋯)

En un Quote ajeno, el menú ⋯ ofrece:

1. **No me interesa:** el Quote se reemplaza por "No verás este Quote. Deshacer" y el foco
   pasa a esa franja. No vuelve a salir en Para ti ni en Este libro, y su categoría baja un
   poco en tu afinidad.
2. **No ver Quotes de @ana:** pide confirmación ("¿No ver Quotes de @ana? Puedes deshacerlo
   en Editar perfil"). Al confirmar, desaparecen todos sus Quotes de Para ti, Este libro y
   Siguiendo, y el foco pasa al siguiente Quote (o al título si no queda ninguno). Ana no se
   entera, y su perfil sigue visible si entras a él.
3. **Reportar:** sin cambios (0009).

Sin sesión no hay menú, como en las tarjetas de Quotes de lectores. Un Quote del autor
(destacado) también se puede marcar con "No me interesa", pero no silenciar; el autor no
ve "Reportar" (modera desde la cola de la spec 0009).

### Editar perfil

- **Géneros favoritos:** las 6 categorías como casillas; al marcar 3 las demás se
  deshabilitan. Se guardan con "Guardar géneros". Vaciarlas es válido.
- **Cuentas silenciadas:** lista con "Dejar de silenciar" en cada una. Vacía: "No has
  silenciado a nadie".

## Motivos

Cada Quote de Para ti trae un motivo: el de la señal que más aportó a su puntuación.

| Motivo      | Texto                  | Cuándo                                                 |
| ----------- | ---------------------- | ------------------------------------------------------ |
| `following` | Porque sigues a @ana   | Sigues a su dueño                                      |
| `liked_by`  | Le gustó a @luis       | Le gustó a alguien que sigues (el más reciente)        |
| `category`  | Porque te gusta Poesía | Afinidad con la categoría (por historial o favoritos)  |
| `featured`  | Destacado por el autor | Está entre los destacados del Estudio                  |
| `popular`   | Popular esta semana    | Lo que más aporta es la popularidad                    |
| `new`       | Nuevo                  | Lo que más aporta es la novedad                        |
| `discover`  | Para descubrir         | Ninguna señal aporta (viejo, sin Me gusta ni afinidad) |

Sin sesión solo pueden salir `featured`, `popular`, `new` y `discover`. El motivo nunca
nombra a alguien que no sigues. Si dos señales aportan lo mismo, gana la primera de la
tabla.

## Algoritmo (versión 1)

Para cada Quote candidato:

```
puntuación = 0.40 · afinidad + 0.30 · red + 0.20 · popularidad + 0.10 · novedad + 0.25 · destacado
```

| Señal           | Cómo se calcula                                                                                                                                                                                                                                                 |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Afinidad**    | (Me gusta + reacciones a la categoría − "No me interesa" en la categoría) / total de Me gusta y reacciones, entre 0 y 1; + 0.2 si ya interactuaste con ese libro (máximo 1). Sin historial: 1 si la categoría está entre tus favoritas, 0 si no. Sin sesión: 0. |
| **Red**         | 1 si sigues a quien lo publicó; 0.5 si le gustó a alguien que sigues; 0 si no.                                                                                                                                                                                  |
| **Popularidad** | `likes / (horas + 2)^1.5`, dividido por el máximo entre los candidatos (0 si ninguno tiene Me gusta).                                                                                                                                                           |
| **Novedad**     | 1 si tiene menos de 24 h; baja linealmente hasta 0 a los 7 días.                                                                                                                                                                                                |
| **Destacado**   | 1 si el autor lo destacó (`feed_position` no nulo), 0 si no. Mientras haya pocos Quotes, los destacados salen casi siempre arriba.                                                                                                                              |

Reglas después de puntuar:

- **Variedad:** como máximo 2 Quotes del mismo dueño y 2 del mismo libro por página. Si
  con esa regla no se llenan los 20, se completa con los siguientes mejor puntuados sin
  la regla (con un solo autor y pocos libros, la regla sola dejaría páginas casi vacías).
  En Este libro solo cuenta el límite por dueño.
- **Con Me gusta al final:** los Quotes con tu Me gusta se ordenan después de todos los
  demás, entre ellos por puntuación.
- **Candidatos:** los 500 más recientes de los últimos 30 días, más los 200 con más Me
  gusta (aunque sea 0, para que un sitio pequeño no se quede sin Quotes viejos), más todos
  los destacados. En Este libro, la misma regla dentro del libro (puntuar los ~5 500
  Quotes de un libro grande tardaba 400 ms).

Los pesos viven en una sola función SQL (`feed_for_you`) y en esta spec; cambiarlos es
una migración revisada, no un ajuste escondido.

### Paginación

La puntuación cambia con el tiempo y con cada Me gusta, así que un cursor "puntuación +
id" saltaría o repetiría Quotes entre páginas. En su lugar, cada página manda los ids ya
mostrados en esa visita (`p_exclude`) y la función recalcula y los excluye. Se aceptan
hasta 400 ids (20 páginas); al llegar al tope se muestra el final del feed.

## Datos

### Tablas nuevas (todas privadas: solo su dueño las lee y escribe)

| Tabla                | Columnas                                                                | Restricciones                                                                      |
| -------------------- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `reader_preferences` | `user_id` (pk → `profiles`), `favorite_categories text[]`, `updated_at` | Hasta 3 categorías, sin repetir, cada una válida (las mismas que `books.category`) |
| `quote_dismissals`   | `user_id`, `quote_id` (→ `quotes`, se borra con el Quote), `created_at` | pk `(user_id, quote_id)`                                                           |
| `muted_accounts`     | `user_id`, `muted_id` (→ `profiles`), `created_at`                      | pk `(user_id, muted_id)`; `user_id <> muted_id`                                    |

Los géneros no van en `profiles`, como decía el borrador, porque `profiles` es de lectura
pública: cualquiera vería los gustos de otro.

RLS: `select`, `insert`, `update` (solo `reader_preferences`) y `delete` con
`user_id = (select auth.uid())`, solo para `authenticated`. `anon` tiene permiso de
`select` pero ninguna política, así que RLS no le devuelve nada: lo necesita porque
`feed_for_you` lee esas tablas también sin sesión. No puede escribir.

### Funciones

- `public.feed_for_you(p_limit int, p_exclude uuid[] default '{}', p_book_id uuid default null)`
  con `security invoker` y `stable`, para `anon` y `authenticated`. Devuelve `quote_id`,
  `score`, `reason` (`text`, uno de los motivos) y `reason_detail` (`@usuario` o la
  categoría, si aplica). Con `p_book_id` es Este libro.
  - Filtra `hidden_at is null` por su cuenta: la política de `quotes` deja ver los ocultos
    al autor y a su dueño, y en el feed no deben salir.
  - Filtra `chapters.status = 'publicado'`: la política deja al dueño del libro ver los
    Quotes de sus borradores.
  - Valida `p_limit` entre 1 y 50 y `p_exclude` hasta 400 ids.
- `public.following_quotes`: añade la exclusión de cuentas silenciadas.

### Capa de datos

- `feed-queries.ts`: `queryForYou` (llama a `feed_for_you` con un Quote de más para saber
  si hay otra página y pide las columnas en una segunda petición, respetando el orden),
  `queryOwnFavoriteCategories` y `queryMutedAccounts`. `feed-mappers.ts` convierte las
  filas y `feed-writes.ts` guarda géneros, "No me interesa" y silenciadas.
- `catalog.ts`: Para ti sin sesión (con caché, etiqueta del catálogo, `cacheLife("minutes")`).
- `viewer-state.ts`: Para ti y Este libro con sesión, preferencias, cuentas silenciadas.
- Server Actions con sesión y validación en el servidor.
- El motivo llega como unión discriminada del dominio (`FeedReason`) y su texto sale de una
  función pura.

### Índices

Los que ya existen cubren las señales del lector: `quote_likes_pkey (user_id, quote_id)`,
`reactions_once_per_book/chapter (user_id, …)`, `follows_follower_created_idx`. Nuevos:
`quote_dismissals_quote_idx` y `muted_accounts_muted_idx` (las claves foráneas, para
borrar en cascada) y `muted_accounts_user_created_idx` (la lista de Editar perfil).

`quotes (created_at desc)` **no se crea**: medido con 10 000 Quotes, 300 cuentas, unos
30 000 Me gusta y 6 000 seguimientos (en una transacción que se deshace), la función
recorre todos los Quotes elegibles igual y el índice no cambió el tiempo.

Medidas en la base (`clock_timestamp`, sin la red), tras dos ajustes que el plan señaló
(las horas en `double precision`, porque la potencia con `numeric` es lenta, y uniones en
vez de subconsultas por fila):

| Petición                             | Tiempo   |
| ------------------------------------ | -------- |
| Para ti, primera página, con sesión  | 67–78 ms |
| Para ti, sin sesión                  | 68–73 ms |
| Este libro (libro con ~5 500 Quotes) | 47–51 ms |

Lo que más pesa es leer los 10 000 Quotes con su política RLS (~25 ms) y contar los Me
gusta (~15 ms). Si con datos reales pasa de 150 ms, el siguiente paso es un contador de Me
gusta por Quote mantenido con triggers.

## Seguridad y privacidad

- El cálculo usa solo lo que el usuario hizo dentro del sitio.
- Géneros favoritos, "No me interesa" y cuentas silenciadas son privados (RLS por dueño).
  Quien silencias no lo sabe.
- La función devuelve solo el resultado y el motivo; el motivo nunca nombra a alguien que
  no sigues.
- **Límite conocido:** `quote_likes`, `reactions` y `follows` ya son de lectura pública por
  la API (las 0005 y 0006 los abrieron para contar). Cualquiera con la clave publicable
  puede consultar a qué Quotes dio Me gusta una cuenta. Esta spec no lo cambia; hacerlos
  privados (y contar con funciones) queda como pendiente aparte.
- Toda escritura nueva comprueba la sesión, valida la entrada (uuid, categorías válidas,
  no silenciarse a uno mismo) y deja que RLS la confirme.

## Accesibilidad

- El motivo es texto visible, no solo un icono.
- El menú ⋯ mantiene el patrón actual; las opciones nuevas son `menuitem` con nombre
  completo ("No ver Quotes de @ana").
- "No me interesa" y silenciar mueven el foco a un destino lógico (franja de Deshacer,
  siguiente Quote o título).
- Las casillas de géneros van en un `fieldset` con `legend` y un texto de ayuda
  ("Hasta 3") asociado con `aria-describedby`. Las deshabilitadas siguen siendo legibles.
- La carga de la página siguiente se anuncia con una región `aria-live` discreta.

## Bloques de implementación

1. **Datos:** migración (tablas, RLS, `feed_for_you`, cambio en `following_quotes`), pruebas
   SQL, tipos generados, tipos del dominio, consultas, escrituras y modelo de motivos.
2. **Para ti y Este libro:** página con sesión dentro de `<Suspense>`, paginación, final del
   feed, motivos y formato de los Quotes de lectores.
3. **Corregir el feed:** "No me interesa" y silenciar en el menú ⋯, lista de silenciadas en
   Editar perfil.
4. **Géneros favoritos y cierre:** formulario en Editar perfil, invitación en Para ti,
   medición con 10 000 Quotes, revisión en navegador y cierre de la spec.

## Criterios de aceptación

- [x] Con un usuario que solo dio Me gusta a Poesía, los primeros Quotes de Para ti son mayoritariamente de Poesía, pero no todos.
- [x] Nunca aparecen Quotes propios, ocultos, marcados con "No me interesa", de cuentas silenciadas ni sin fragmento.
- [x] Los Quotes con Me gusta del usuario aparecen solo después de todos los demás.
- [x] Con candidatos suficientes, no hay más de 2 Quotes del mismo dueño ni del mismo libro por página; con pocos, la página se completa igual.
- [x] Un usuario sin historial con géneros favoritos ve esos géneros primero.
- [x] A igualdad de lo demás, un Quote destacado queda por encima de uno de lector.
- [x] Cada Quote trae el motivo de la señal que más pesó, y nunca nombra a alguien que el usuario no sigue.
- [x] Sin sesión, Para ti es igual para todos y solo usa los motivos destacado, popular, nuevo y para descubrir.
- [x] Pedir las páginas siguientes con los ids ya vistos nunca repite un Quote.
- [x] Este libro trae Quotes del libro ancla desde la base, no solo los ya cargados.
- [x] Silenciar a una cuenta quita sus Quotes de Para ti, Este libro y Siguiendo; dejar de silenciarla los devuelve.
- [x] Nadie puede leer ni escribir los géneros, "No me interesa" ni silenciadas de otra cuenta (probado en SQL como anónimo y como otro lector).
- [x] Una página tarda menos de 150 ms en la base con 10 000 Quotes de prueba.

## Pruebas

- SQL (`supabase/tests/`): escenarios con usuarios y señales conocidas (orden, motivos,
  exclusiones, variedad con relleno, paginación con `p_exclude`, Este libro) y RLS de las
  tablas nuevas.
- Unitarias: texto de cada motivo, validación de géneros, armado de `p_exclude` y fusión de
  páginas.
- Integración: feed con paginación y final, invitación de géneros, menú ⋯ con No me interesa
  y silenciar (foco y Deshacer), formulario de géneros y lista de silenciadas.
- Contra la base (`pnpm test:db`): Para ti anónimo.
- E2E: pendiente mientras Playwright no esté instalado; lo cubre la revisión en navegador.

## Evolución

1. Impresiones (qué vio cada cuenta) para no repetir y para medir Para ti frente a Siguiendo.
2. Precalcular contadores o afinidad si hace falta por rendimiento.
3. Embeddings del texto (pgvector en Supabase) para recomendar por similitud de contenido.
4. Señal de lectura (capítulos leídos), cuando se guarde el progreso.

## Decisiones y desviaciones

- Revisión del 2026-12-22, decidido con el autor:
  - Los destacados del Estudio se mezclan con los de lectores, con ventaja (+0.25) y el
    motivo "Destacado por el autor".
  - Sin impresiones por ahora; los Quotes con Me gusta van al final en vez de excluirse.
  - "No me interesa" y silenciar viven en el menú ⋯, junto a "Reportar".
  - Géneros en Editar perfil más una invitación en Para ti; se guardan en una tabla
    privada, no en `profiles`.
- Paginación por ids ya mostrados en vez de cursor por puntuación (ver "Paginación").
- La regla de variedad se relaja si no llena la página.
- Bloque 1 (migración `20261222204857_feed_para_ti.sql`):
  - Motivo nuevo `discover` ("Para descubrir") para los Quotes sin ninguna señal; sin él,
    un Quote viejo y sin Me gusta no tenía un motivo verdadero.
  - Los destacados del Estudio no cuentan como propios, para que el autor siga viendo su
    feed.
  - Este libro usa el mismo tope de candidatos que Para ti (ver "Índices").
  - Asesores: sin avisos nuevos de seguridad; "índice sin usar" en
    `muted_accounts_muted_idx` se acepta mientras la tabla esté vacía.
- Bloque 2:
  - Este libro empieza por el Quote que se estaba viendo y pide el resto sin él; al volver
    a Para ti se sigue en el mismo Quote.
  - El contador muestra "Fragmento N" mientras hay más y "Fragmento N de M" al final.
  - Lo que llega del servidor solo inicia el feed: el refresco que sigue a un Me gusta no
    reordena lo que se está leyendo. Los Me gusta de cada página llegan con ella y los
    guardados se recuerdan en el cliente.
  - El Me gusta del feed deja de esperar una promesa aparte: la página ya trae a quién
    mira y sus Me gusta (con sesión, la página es dinámica de todos modos).
  - Se quitan `getFeedLikesViewerState` y `queryOwnFeedLikes` (Me gusta solo en
    destacados), que dejaron de usarse.
- Bloque 3:
  - El menú ⋯ es el quinto botón del carril ("Más"); el carril sube de 300 a 240 px para
    que quepa sobre el título del libro en móvil (desviación de la maqueta).
  - "No me interesa" deja la franja "No verás este Quote. Deshacer" en el lugar del Quote
    hasta pasar al siguiente; si la base lo rechaza, el Quote vuelve con el aviso.
  - Al silenciar se quitan de lo ya cargado (Para ti y Este libro) todos los Quotes de esa
    cuenta; si no queda ninguno cargado y la base tiene más, se pide la página siguiente.
  - La lista de silenciadas muestra las 50 más recientes (como las demás listas de la
    comunidad) y avisa si hay más. "Dejar de silenciar" la quita al instante y lleva el
    foco a la persona vecina o al título.
  - Pruebas: React 19 agrupa las transiciones asíncronas, así que una promesa que queda
    sin resolver al terminar una prueba retiene a las de la siguiente; cada prueba
    resuelve las suyas.
- Bloque 4:
  - La invitación sale solo en la primera página de Para ti. Si algún Quote llegó por un
    motivo propio (seguir, Me gusta de un seguido, género) ya hay señales; si no, se
    pregunta a la base con cuatro consultas de una fila en paralelo (Me gusta, reacción,
    seguido, géneros), todas por índices que empiezan por el id del lector.
  - Cerrarla vale mientras la pestaña siga abierta (`sessionStorage`); la invitación
    lleva a `/cuenta/perfil#generos` y al cerrarla el foco pasa al Quote.
  - Los géneros se guardan aparte de la biografía, con su propio botón; al marcar 3 las
    demás casillas se deshabilitan y vaciarlas es válido.
  - Medición final con 10 000 Quotes, 300 cuentas, 30 000 Me gusta, 6000 seguidos y
    3000 reacciones: Para ti con sesión 79–88 ms por página, Este libro 50 ms y anónimo
    67 ms.
  - Pendiente: la revisión en navegador con sesión (menú ⋯, invitación, géneros y
    silenciadas) la hace el autor; el navegador de revisión automática solo entra sin
    sesión. Sigue pendiente Playwright.
