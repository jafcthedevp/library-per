# 0002 · Modelo de datos en Supabase

- **Estado:** En curso (aprobada el 2026-12-16)
- **Fecha:** 2026-12-16
- **Depende de:** 0003 (roles para las políticas RLS)

## Problema

Hoy los datos salen de `src/lib/data/fixtures.ts`. Hay que guardarlos en Supabase
(Postgres) sin cambiar la UI: solo cambia la implementación de `src/lib/data/catalog.ts`,
que mantiene sus firmas.

## Alcance

**Incluye:** tablas, restricciones, índices, políticas RLS, el mapeo a los tipos del
dominio, la persistencia de comentarios, reacciones, Me gusta, hilos y citas, y la carga
de los clásicos desde Wikisource.

**No incluye:** el Estudio (0004) ni el inicio de sesión en sí (0003).

## Decisiones

| Pregunta                      | Decisión                                                                                                                                                    |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ¿Moderación de comentarios?   | **Se publican al instante.** No hay revisión previa; hay barreras contra el spam (ver abajo) y el autor puede borrar cualquier comentario o hilo.           |
| ¿Se pueden editar?            | **Sí, solo su dueño**, y queda marcado como "editado". Al borrar un comentario se borran sus respuestas.                                                    |
| ¿Qué es un hilo?              | **Un tema aparte, abierto en el contexto de un libro.** Tiene título y mensaje inicial, pertenece siempre a un libro, y sus respuestas son comentarios.     |
| ¿De dónde salen los clásicos? | **De Wikisource en español** (dominio público). Se importan con un script, se revisan en git y se cargan en la base; el sitio nunca lee Wikisource en vivo. |

## Esquema

Todas las tablas: `id uuid primary key default gen_random_uuid()`, `created_at timestamptz not null default now()` y **RLS activado**.

| Tabla         | Columnas clave                                                                                                                                                                                                                                                             | Restricciones e índices                                                                                                                                                                                                                                                                                                               |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `profiles`    | `id` (= `auth.users.id`), `display_name`, `initials`, `role` (`reader` \| `author`)                                                                                                                                                                                        | `role` con valor por defecto `reader`                                                                                                                                                                                                                                                                                                 |
| `books`       | `owner_id` (solo libros propios), `slug`, `shelf` (`mine` \| `classics`), `position`, `title`, `hook`, `synopsis`, `category`, `cover_color`, `status`, `updated_at`, `classic_author_name`, `classic_author_born`, `classic_author_died`, `source_url`, `source_revision` | `unique(slug)`; `unique(shelf, position)`; `check (cover_color ~ '^#[0-9A-Fa-f]{6}$')`; `check` de categoría válida por estante; `check` de que los campos de autor y de fuente existen **solo y siempre** en clásicos; `check` de que `owner_id` existe solo y siempre en libros propios; índices `(shelf, position)` y `(owner_id)` |
| `chapters`    | `book_id`, `number`, `title`, `status` (`publicado` \| `borrador`), `published_at`, `blocks jsonb`                                                                                                                                                                         | `unique(book_id, number)`; índice parcial `(book_id, number) where status = 'publicado'`                                                                                                                                                                                                                                              |
| `quotes`      | `chapter_id`, `text`, `feed_position`                                                                                                                                                                                                                                      | `check (char_length(text) between 1 and 280)`; índice `(feed_position)` y `(chapter_id)`                                                                                                                                                                                                                                              |
| `threads`     | `book_id`, `opened_by`, `topic`, `body`, `edited_at`, `hidden_at`                                                                                                                                                                                                          | `book_id not null`; `check (char_length(topic) between 1 and 120)`; `check (char_length(body) between 1 and 1000)`; índices `(book_id, created_at desc)` y `(opened_by, created_at)` (límite de frecuencia)                                                                                                                           |
| `comments`    | `author_id`, `book_id`, `chapter_id`, `quote_id`, `thread_id`, `parent_id`, `body`, `citation_text`, `citation_chapter_id`, `pinned`, `edited_at`, `hidden_at`                                                                                                             | `check` de que se apunta **exactamente a uno** de `book_id`/`chapter_id`/`quote_id`/`thread_id`; `check (char_length(body) between 1 and 1000)`; índices por cada destino + `created_at`, por `parent_id` y `(author_id, created_at)` (límite de frecuencia)                                                                          |
| `reports`     | `reporter_id`, `comment_id`, `thread_id`, `reason`                                                                                                                                                                                                                         | `check` de que se apunta exactamente a uno de `comment_id`/`thread_id`; únicos parciales `(reporter_id, comment_id)` y `(reporter_id, thread_id)`; índices por destino                                                                                                                                                                |
| `reactions`   | `user_id`, `book_id`, `chapter_id`, `kind`                                                                                                                                                                                                                                 | Una reacción por usuario y destino: índices únicos parciales `(user_id, book_id)` y `(user_id, chapter_id)`; índice por destino para contar                                                                                                                                                                                           |
| `quote_likes` | `user_id`, `quote_id`                                                                                                                                                                                                                                                      | clave primaria `(user_id, quote_id)`; índice `(quote_id)`                                                                                                                                                                                                                                                                             |

Reglas que un `check` no puede expresar, aplicadas con un trigger `before insert`:

- Una respuesta (`parent_id` no nulo) apunta al mismo destino que su padre, y el padre no
  es a su vez una respuesta (un solo nivel, como en la maqueta).
- `citation_chapter_id` pertenece al mismo libro que el destino del comentario.

Y con un trigger `before update` en `comments` y `threads`:

- Si cambia el texto (`body` o `topic`), solo puede hacerlo su dueño, y el trigger pone
  `edited_at = now()`. El cliente nunca envía `edited_at`.
- Solo el autor puede cambiar `pinned` o `hidden_at`.
- Ninguna otra columna se puede cambiar (destino, dueño, cita, fechas de creación).

Los conteos (reacciones, respuestas de un hilo, Me gusta) se calculan con `count` en la
base de datos o con una vista; nunca se traen todas las filas para contarlas en JavaScript.

## Hilos

- Un hilo se abre desde la página de un libro: título (máx. 120) + mensaje inicial (máx. 1000).
- Sus respuestas son filas de `comments` con `thread_id`; reutilizan Me gusta, Responder y
  el borrado del autor.
- La lista muestra los hilos del libro del más nuevo al más antiguo, con quién lo abrió y el
  número de respuestas (una sola consulta con conteo embebido).
- Dominio: `CommentTarget` gana `{ kind: "thread"; threadId: string }` y `Thread` gana
  `body` y `createdAt`.

## Comentarios al instante y spam

No hay revisión previa. Las reglas viven **en la base de datos** (triggers `before insert`
y `before update`), no solo en la Server Action: un usuario con sesión podría llamar a la
API de Supabase directamente con su token y saltarse el código de Next. La Server Action
valida lo mismo antes, para responder rápido, y traduce el error de la base a un mensaje.
Cuentan juntos comentarios e hilos. El autor y los procesos con la clave secreta están
exentos.

| Barrera                  | Regla                                                                                                                                                        | Qué ve el usuario                       |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------- |
| Sesión                   | Solo usuarios con sesión escriben (RLS, `author_id = auth.uid()`).                                                                                           | Botón "Entrar para comentar".           |
| Longitud                 | 1–1000 caracteres, en la Server Action **y** en la base (`check`).                                                                                           | Error junto a la caja.                  |
| Frecuencia por usuario   | Máximo **5 por minuto** y **30 por hora** por usuario.                                                                                                       | "Vas muy rápido. Espera un momento."    |
| Repetición               | El mismo usuario no puede publicar el mismo texto (sin distinguir mayúsculas ni espacios) dos veces en 24 horas.                                             | "Ya publicaste este comentario."        |
| Enlaces                  | Máximo 2 enlaces por comentario; las cuentas con menos de 24 horas no pueden publicar enlaces.                                                               | Error explicando la regla.              |
| Reportes de los lectores | Cualquier lector puede reportar un comentario o hilo una vez. Con **3 reportes de usuarios distintos** se oculta (`hidden_at`) hasta que el autor lo revise. | "Comentario oculto mientras se revisa." |
| Autor                    | Puede borrar cualquier comentario o hilo, y volver a mostrar uno oculto.                                                                                     | —                                       |

- Al editar se aplican las reglas de longitud y enlaces. La de frecuencia no, porque editar
  no crea comentarios nuevos.
- Al borrar un comentario se borran sus respuestas (`on delete cascade`).
- Un comentario editado muestra "· editado" junto a la fecha, con la hora de la edición
  en el atributo `title` y en `<time dateTime>`. No se guarda el historial de versiones.
- Los umbrales (5/min, 30/h, 24 h, 2 enlaces, 3 reportes) viven como constantes en
  `src/features/comments/comment-model.ts`, con pruebas; si el spam crece se ajustan ahí.

**Fuera de alcance por ahora:** detección automática con Claude (clasificar cada
comentario al publicarlo). Se puede añadir más adelante sin cambiar el esquema, usando
`hidden_at`.

## Carga de los clásicos (Wikisource)

1. **Dominio público verificado.** En Perú los derechos duran la vida del autor + 70 años
   (D. Leg. 822). Los clásicos de la maqueta cumplen: Garcilaso († 1616), Matto de Turner
   († 1909), Palma († 1919), Valdelomar († 1919), Vallejo († 1938) y Eguren († 1942).
   Cualquier clásico nuevo se comprueba antes de importarlo.
2. **Describir la obra.** `content/classics/<slug>.manifest.json`: datos del libro, página
   de Wikisource y cómo se divide en capítulos (`index-links`: un capítulo por enlace del
   índice; `split`: se corta una página por sus títulos o líneas en negrita).
3. **Importar.** `pnpm classics:import <slug>` usa la API de MediaWiki (peticiones en serie,
   pausa de 1,5 s, `maxlag` y reintentos que respetan `Retry-After`), convierte el HTML en
   bloques (`paragraph` para prosa, `verse` para poemas —en `.poem` o en texto
   preformateado—, `heading` para las secciones de un capítulo, como el "II" de una
   tradición) y guarda la URL y la revisión exacta de cada página. Ningún título se
   descarta en silencio: el que repite el del capítulo se omite y el resto pasa a ser
   sección. Falla si un capítulo queda vacío, si un enlace apunta a una página que no
   existe o si una exclusión o corrección de título del manifiesto ya no coincide con
   nada, en lugar de cargar una obra incompleta.
4. **Revisar.** El resultado se guarda en `content/classics/<slug>.json`, versionado en git:
   cortes de capítulo, títulos (los nombres propios en títulos que venían en mayúsculas),
   erratas.
5. **Cargar.** `pnpm classics:sql <slug>` valida el JSON contra los tipos del dominio y
   genera un único `insert` (libro + capítulos publicados) en `content/classics/sql/`
   (ignorado por git). Se ejecuta con `pnpm db:run content/classics/sql/<slug>.sql` (o en
   el SQL Editor). Nunca desde la app ni con la clave secreta.
6. **Atribuir.** La página del libro muestra "Texto: Wikisource" con enlace a la fuente.

Variable opcional `WIKISOURCE_USER_AGENT` (ver `.env.example`): Wikimedia pide un
User-Agent con datos de contacto y limita más a los clientes anónimos.

### Estado por obra

| Obra                 | Capítulos                                                                                                                          | Estado                                                                                                                            |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| El caballero Carmelo | 6 (secciones I–VI), 3.546 palabras                                                                                                 | **Cargada** en Supabase                                                                                                           |
| Los heraldos negros  | 64 páginas = los 69 poemas ("Nostalgias imperiales" I–IV y "Terceto autóctono" I–III son una página con secciones), 8.274 palabras | **Cargada** en Supabase. Tildes de los títulos corregidas en el manifiesto                                                        |
| Tradiciones peruanas | Primera serie, 15 tradiciones, 31.198 palabras                                                                                     | **Cargada** en Supabase                                                                                                           |
| Comentarios reales   | Antología de Wikisource: proemio + 30 capítulos, 30.133 palabras                                                                   | **Cargada** en Supabase                                                                                                           |
| Aves sin nido        | Proemio + dos partes                                                                                                               | **Bloqueada:** en Wikisource faltan los capítulos XXVI–XXXII de la segunda parte (solo tienen título) y el XXIV figura como "XIV" |
| Simbólicas (Eguren)  | —                                                                                                                                  | **No está en Wikisource** (solo poemas sueltos de Eguren)                                                                         |

Erratas de la fuente que se conservan (se corrigen en Wikisource y se reimporta, no a mano
en el JSON): "su dulce sueño 8 de justo" en El caballero Carmelo III; "desde 18 40" en
"Predestinación" (Tradiciones); "Estás evufermo" en el poema "¿…?" de Los heraldos negros.

Cada carga se verifica comparando la huella de los bloques en la base
(`md5(string_agg(blocks::text, '|' order by number))`) con la que imprime
`pnpm classics:sql`, calculada desde el JSON revisado.

## Herramientas de base de datos

| Comando                       | Qué hace                                                                                                                                                                    |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm db:run <archivo.sql>`   | Envía el archivo tal cual en una sola conexión. Si una sentencia falla, se descarta el resto y la transacción abierta se revierte. Imprime las filas de la última sentencia |
| `pnpm db:test [archivo.sql…]` | Ejecuta las pruebas de `supabase/tests/` (todas por defecto) y falla si algún caso tiene `ok = false`                                                                       |

Usan `SUPABASE_DB_URL` de `.env.local`: la cadena del **Session pooler** (panel de Supabase →
Connect), con la contraseña de la base. Esa contraseña da control total, así que vive solo en
`.env.local` y nunca en una variable `NEXT_PUBLIC_*` ni en la app. Conexión única con TLS.

Por qué existen: el MCP de Supabase recibe el SQL como texto dentro de la llamada (no lee
archivos), así que no sirve para cargas grandes, y rechaza `update`/`delete` cuando la sesión
no puede pedir confirmación.

Contrato de las pruebas SQL: cada archivo deshace todo lo que crea y su última sentencia
devuelve una fila por caso con `caso` (texto), `ok` (booleano) y `detalle` (texto o nulo).

## Políticas RLS

| Tabla                      | Leer                                                                               | Crear                                                 | Editar / borrar                                                                |
| -------------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------ |
| `books`                    | Todos                                                                              | Autor: los suyos (`owner_id = auth.uid()`) o clásicos | Libros propios: su dueño (con rol autor); clásicos: el autor                   |
| `chapters`                 | Todos si `status = 'publicado'`; autor todos                                       | Autor                                                 | Autor                                                                          |
| `quotes`                   | Todos si su capítulo está publicado                                                | Autor                                                 | Autor                                                                          |
| `threads`                  | Todos si `hidden_at is null`; el dueño y el autor siempre                          | Usuario con sesión, `opened_by = auth.uid()`          | Editar: el dueño; borrar: el dueño o el autor; ocultar o mostrar: autor        |
| `comments`                 | Todos si `hidden_at is null` (de contenido publicado); el dueño y el autor siempre | Usuario con sesión, `author_id = auth.uid()`          | Editar: el dueño; borrar: el dueño o el autor; fijar, ocultar o mostrar: autor |
| `reports`                  | Solo el autor                                                                      | Usuario con sesión, `reporter_id = auth.uid()`        | Borrar: autor (al resolver)                                                    |
| `reactions`, `quote_likes` | Todos (agregados)                                                                  | Usuario con sesión, `user_id = auth.uid()`            | Solo el dueño                                                                  |
| `profiles`                 | Todos (`display_name`, `initials`)                                                 | Trigger al registrarse                                | El dueño, sin cambiar `role`                                                   |

El rol de autor se comprueba con una función `is_author()` `security definer` y `stable`
que lee `profiles.role`; cambiar `role` solo es posible desde una migración o el panel.

El ocultado automático lo hace un trigger `after insert` en `reports` (`security definer`):
cuando el destino suma 3 reportes de usuarios distintos, pone `hidden_at = now()`. Los
lectores no pueden escribir `hidden_at` directamente.

## Mapeo al dominio

- Generar tipos con `generate_typescript_types` y guardarlos en `src/lib/data/database.types.ts`.
- `catalog.ts` mapea las filas a `Book`, `Chapter`, `Comment`… y valida `blocks` (jsonb) antes de devolverlo.
- Las funciones mantienen sus firmas actuales; `getComments(target)` y `getThreads(bookSlug)` filtran en la consulta.
- `ClassicBook` gana `source: { url: string; revision: number }`.
- `Comment` y `Thread` ganan `editedAt: IsoDate | null`. Los ocultos no llegan a los
  lectores (los filtra RLS), así que el dominio público no necesita `hiddenAt`.

## Avance

| Paso                                                                      | Estado                                                                                                                                                            |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Migraciones aplicadas (`supabase/migrations/`)                            | Hecho: perfiles y roles, catálogo, comunidad                                                                                                                      |
| `get_advisors`                                                            | Seguridad: sin avisos. Rendimiento: solo "índice sin usar" (INFO), esperado mientras la app no lea de Supabase                                                    |
| Tipos generados (`database.types.ts`) y prueba de contrato con el dominio | Hecho (`database-contract.test.ts`)                                                                                                                               |
| Pruebas SQL de reglas (`supabase/tests/0002_reglas.sql`)                  | Hecho: 46 de 46 casos pasan con `pnpm db:test` (incluye las reglas de dueño de los libros propios; se deshacen solas)                                             |
| Libros con dueño (`owner_id`)                                             | Hecho (migración `20261216220901_libros_con_dueno`)                                                                                                               |
| Datos iniciales (libros propios y clásicos)                               | Clásicos: 4 de 4 importables cargados (ver "Estado por obra"). Libros propios: pendientes (necesitan el texto real y la cuenta del autor de 0003 para `owner_id`) |
| `catalog.ts` lee de Supabase                                              | Pendiente (necesita datos y el cliente de 0003)                                                                                                                   |

Notas de implementación:

- Las funciones auxiliares viven en el esquema `private`, que la API no expone.
- Los permisos son por columna: un lector solo puede enviar las columnas que le tocan
  (por ejemplo, nunca `author_id`, `pinned`, `hidden_at` ni `edited_at`).
- Los errores de las reglas llegan como mensajes `jf_*` (`jf_rate_limited`, `jf_duplicate`,
  `jf_too_many_links`, `jf_links_new_account`, `jf_reply_depth`, `jf_not_owner`…) para que
  la app los traduzca.
- Los comentarios de un capítulo que vuelve a borrador siguen siendo legibles por la API
  (solo su texto, no el del capítulo). Se acepta para no añadir un join a cada lectura.

## Criterios de aceptación

- [ ] Un usuario anónimo no puede leer un capítulo en borrador (probado contra la base con la clave publicable).
- [ ] Un lector no puede crear un comentario ni un hilo a nombre de otro, ni modificar un libro.
- [ ] Un comentario vacío o de más de 1000 caracteres es rechazado por la base, no solo por la UI.
- [ ] Un comentario que apunta a dos destinos, o una respuesta a una respuesta, es rechazado por la base.
- [ ] El sexto comentario de un usuario en un minuto, o el 31.º en una hora, es rechazado con un mensaje claro.
- [ ] El mismo texto del mismo usuario dentro de 24 horas es rechazado; un texto con 3 enlaces también.
- [ ] Una cuenta con menos de 24 horas no puede publicar enlaces.
- [ ] Con 3 reportes de usuarios distintos el comentario se oculta a los lectores; el mismo usuario no puede reportar dos veces.
- [ ] El dueño puede editar su comentario y queda marcado "editado"; nadie más puede cambiar su texto.
- [ ] Un lector no puede cambiar `pinned`, `hidden_at`, `edited_at`, el destino ni el dueño de un comentario.
- [ ] Un hilo siempre pertenece a un libro y su lista muestra el número correcto de respuestas.
- [ ] Un lector no puede tener dos reacciones en el mismo libro.
- [ ] El autor puede borrar cualquier comentario; un lector solo los suyos.
- [ ] Un clásico sin `source_url` es rechazado por la base; la página del libro enlaza a su fuente.
- [ ] Las consultas de la galería, el libro, el lector y el feed hacen una sola petición cada una (sin N+1).
- [x] `get_advisors` de seguridad no devuelve avisos; el de rendimiento solo "índice sin usar" (se revisa con datos reales).
- [ ] Las pruebas de `catalog.test.ts` pasan contra la base de datos de pruebas.

## Preguntas abiertas

Ninguna. La tarjeta de "Publicar en {SITE_NAME}" (pantalla Citar) va al perfil de quien la
publica y al feed de sus seguidores: se define en 0006 (fase 2). En el MVP el botón sigue
deshabilitado.

## Preparación para la plataforma abierta (fase 3)

- Cada libro propio tiene dueño (`owner_id`) desde ya; los clásicos pertenecen al sitio.
- En la fase 3, la moderación (fijar, ocultar, borrar comentarios e hilos) pasará a ser del
  dueño del libro, y la edición de clásicos a un rol de administración separado de `author`.
