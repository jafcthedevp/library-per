# 0002 · Modelo de datos en Supabase

- **Estado:** En curso (aprobada el 2026-12-16)
- **Fecha:** 2026-12-16
- **Depende de:** 0001 (pantallas). Los roles y `is_author()` se definen aquí; la escritura
  con sesión (comentar, reaccionar, Me gusta) la habilita 0003.

## Problema

Los datos salían de `src/lib/data/fixtures.ts` (datos de maqueta). Había que guardarlos en
Supabase (Postgres) cambiando lo mínimo la UI: `src/lib/data/catalog.ts` sigue siendo la
única puerta a los datos. Solo cambian los tipos que hacen falta para no descargar texto de
más (ver "Lectura desde Supabase").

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

| Tabla           | Columnas clave                                                                                                                                                                                                                                                             | Restricciones e índices                                                                                                                                                                                                                                                                                                               |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `profiles`      | `id` (= `auth.users.id`), `display_name`, `initials`, `role` (`reader` \| `author`)                                                                                                                                                                                        | `role` con valor por defecto `reader`                                                                                                                                                                                                                                                                                                 |
| `books`         | `owner_id` (solo libros propios), `slug`, `shelf` (`mine` \| `classics`), `position`, `title`, `hook`, `synopsis`, `category`, `cover_color`, `status`, `updated_at`, `classic_author_name`, `classic_author_born`, `classic_author_died`, `source_url`, `source_revision` | `unique(slug)`; `unique(shelf, position)`; `check (cover_color ~ '^#[0-9A-Fa-f]{6}$')`; `check` de categoría válida por estante; `check` de que los campos de autor y de fuente existen **solo y siempre** en clásicos; `check` de que `owner_id` existe solo y siempre en libros propios; índices `(shelf, position)` y `(owner_id)` |
| `chapters`      | `book_id`, `number`, `title`, `status` (`publicado` \| `borrador`), `published_at`, `blocks jsonb`                                                                                                                                                                         | `unique(book_id, number)`; índice parcial `(book_id, number) where status = 'publicado'`                                                                                                                                                                                                                                              |
| `quotes`        | `chapter_id`, `text`, `feed_position`                                                                                                                                                                                                                                      | `check (char_length(text) between 1 and 280)`; índice `(feed_position)` y `(chapter_id)`                                                                                                                                                                                                                                              |
| `threads`       | `book_id`, `opened_by`, `topic`, `body`, `edited_at`, `hidden_at`                                                                                                                                                                                                          | `book_id not null`; `check (char_length(topic) between 1 and 120)`; `check (char_length(body) between 1 and 1000)`; índices `(book_id, created_at desc)` y `(opened_by, created_at)` (límite de frecuencia)                                                                                                                           |
| `comments`      | `author_id`, `book_id`, `chapter_id`, `quote_id`, `thread_id`, `parent_id`, `body`, `citation_text`, `citation_chapter_id`, `pinned`, `edited_at`, `hidden_at`                                                                                                             | `check` de que se apunta **exactamente a uno** de `book_id`/`chapter_id`/`quote_id`/`thread_id`; `check (char_length(body) between 1 and 1000)`; índices por cada destino + `created_at`, por `parent_id` y `(author_id, created_at)` (límite de frecuencia)                                                                          |
| `reports`       | `reporter_id`, `comment_id`, `thread_id`, `reason`                                                                                                                                                                                                                         | `check` de que se apunta exactamente a uno de `comment_id`/`thread_id`; únicos parciales `(reporter_id, comment_id)` y `(reporter_id, thread_id)`; índices por destino                                                                                                                                                                |
| `reactions`     | `user_id`, `book_id`, `chapter_id`, `kind`                                                                                                                                                                                                                                 | `check` de que se apunta exactamente a uno de `book_id`/`chapter_id`; una reacción por usuario y destino: `unique (user_id, book_id)` y `unique (user_id, chapter_id)`; índices `(book_id, kind)` y `(chapter_id, kind)` para contar                                                                                                  |
| `quote_likes`   | `user_id`, `quote_id`                                                                                                                                                                                                                                                      | clave primaria `(user_id, quote_id)`; índice `(quote_id)`                                                                                                                                                                                                                                                                             |
| `comment_likes` | `user_id`, `comment_id`                                                                                                                                                                                                                                                    | clave primaria `(user_id, comment_id)`; índice `(comment_id)`                                                                                                                                                                                                                                                                         |

`chapters.blocks` es un arreglo de `ChapterBlock` (`src/lib/domain/types.ts`): `paragraph`
(prosa), `heading` (sección dentro del capítulo), `verse` (estrofa, con sus líneas) y
`quote` (fragmento que también se publicó como Quote, con `quoteId` y `text`). El bloque
`quote` repite `quotes.text` y su `quoteId` no tiene clave foránea (ver "Preguntas
abiertas").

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

| Tabla                                       | Leer                                                                               | Crear                                                 | Editar / borrar                                                                |
| ------------------------------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------ |
| `books`                                     | Todos                                                                              | Autor: los suyos (`owner_id = auth.uid()`) o clásicos | Libros propios: su dueño (con rol autor); clásicos: el autor                   |
| `chapters`                                  | Todos si `status = 'publicado'`; autor todos                                       | Autor                                                 | Autor                                                                          |
| `quotes`                                    | Todos si su capítulo está publicado                                                | Autor                                                 | Autor                                                                          |
| `threads`                                   | Todos si `hidden_at is null`; el dueño y el autor siempre                          | Usuario con sesión, `opened_by = auth.uid()`          | Editar: el dueño; borrar: el dueño o el autor; ocultar o mostrar: autor        |
| `comments`                                  | Todos si `hidden_at is null` (de contenido publicado); el dueño y el autor siempre | Usuario con sesión, `author_id = auth.uid()`          | Editar: el dueño; borrar: el dueño o el autor; fijar, ocultar o mostrar: autor |
| `reports`                                   | Solo el autor                                                                      | Usuario con sesión, `reporter_id = auth.uid()`        | Borrar: autor (al resolver)                                                    |
| `reactions`, `quote_likes`, `comment_likes` | Todos (agregados)                                                                  | Usuario con sesión, `user_id = auth.uid()`            | Solo el dueño                                                                  |
| `profiles`                                  | Todos (`display_name`, `initials`)                                                 | Trigger al registrarse                                | El dueño, sin cambiar `role`                                                   |

El rol de autor se comprueba con una función `is_author()` `security definer` y `stable`
que lee `profiles.role`; cambiar `role` solo es posible desde una migración o el panel.

El ocultado automático lo hace un trigger `after insert` en `reports` (`security definer`):
cuando el destino suma 3 reportes de usuarios distintos, pone `hidden_at = now()`. Los
lectores no pueden escribir `hidden_at` directamente.

## Lectura desde Supabase

> **Estado de esta sección:** Aprobada (2026-12-17).

La app deja de leer `fixtures.ts`. `catalog.ts` sigue siendo la única puerta a los datos y
consulta Supabase como **anónimo** con la clave publicable: todo lo que se lee aquí es
público y lo limita RLS. La lectura con sesión (borradores, Estudio) llega con 0003.

### Tipos del dominio

- `ChapterSummary { number, title, status, wordCount }` y `Chapter extends ChapterSummary { blocks }`.
  Un libro lleva la lista de sus capítulos **sin texto**; el texto se pide capítulo a capítulo.
- `BookInfo` = datos del libro sin capítulos (`OwnBookInfo | ClassicBookInfo`) y
  `Book = BookInfo & { chapters: readonly ChapterSummary[] }`.
- `ClassicBook` gana `source: { url: string; revision: number }`; la página del libro
  muestra "Texto: Wikisource" con enlace a la revisión importada.
- `QuoteContext.book` pasa a `BookInfo`: el feed no necesita la lista de capítulos.
- Comentarios (paso 3): ver "Comunidad (paso 3)". Los ocultos no llegan a los lectores
  (los filtra RLS), así que el dominio no necesita `hiddenAt`.

### Recuento de palabras en la base

`chapters.word_count integer generated always as (private.count_words(blocks)) stored`
(migración `20261218015259_conteo_de_palabras`). La función es `immutable` y aplica la
misma regla que `countWords` del dominio: una palabra es un tramo sin espacios en blanco,
con los mismos espacios que `\s` de JavaScript (incluidos el no separable, los de U+2000
a U+200A, el ideográfico y el BOM); los versos cuentan como si se unieran con saltos de
línea. Así la ficha del libro calcula los minutos de lectura sin descargar el texto.

- Un bloque que el dominio rechazaría (tipo desconocido, sin texto, versos que no son
  texto) también lo rechaza la base con `jf_invalid_blocks`: no se guarda un capítulo que
  la app no podría mostrar.
- La columna no se escribe a mano y no se recalcula sola si la regla cambia: la
  migración que la cambie vuelve a escribir los capítulos.
- `supabase/tests/0002_conteo_de_palabras.sql` usa los mismos casos que `books.test.ts`.
  Al aplicar la migración se comparó `word_count` con `countWords` de los textos de
  `content/classics/` en los 116 capítulos cargados: 0 diferencias. La comparación
  permanente contra la base llega con `pnpm test:db` (paso 2).

### Consultas

Una petición por función (sin N+1), solo las columnas que se usan, filtradas y ordenadas
en la base. Cada fila se valida y se convierte al dominio (`catalog-mappers.ts`, funciones
puras); una fila inválida lanza un error con su ruta, nunca se descarta en silencio.

| Función                            | La usa                                  | Consulta                                                                                            | Índice                            |
| ---------------------------------- | --------------------------------------- | --------------------------------------------------------------------------------------------------- | --------------------------------- |
| `getShelfBooks(shelf)`             | Galería                                 | `books` del estante + `chapters(number, title, status, word_count)`, por `position`                 | `(shelf, position)`               |
| `getAllBooks()`                    | `generateStaticParams`                  | Igual, sin filtro de estante                                                                        | —                                 |
| `getBookBySlug(slug)`              | Ficha del libro                         | Un libro + la lista de capítulos                                                                    | `unique(slug)`                    |
| `getPublishedChapter(slug, n)`     | Lector, Citar, comentarios del capítulo | Un libro + la lista de capítulos + `blocks` **solo** del capítulo `n` (embebido con alias y filtro) | `unique(slug)`, parcial publicado |
| `getQuoteFeed()`                   | Feed                                    | `quotes` + su capítulo (número, título) + su libro (`BookInfo`), por `feed_position`                | `(feed_position)`                 |
| `getQuoteById(id)`                 | Comentarios de un Quote                 | Igual, un `id`                                                                                      | clave primaria                    |
| `getComments(target)` (paso 3)     | Ficha, capítulo, Quote                  | Ver "Comunidad (paso 3)"                                                                            | por destino + `created_at`        |
| `getThreads(bookSlug)` (paso 3)    | Ficha y hojas de comentarios            | Ver "Comunidad (paso 3)"                                                                            | `(book_id, created_at desc)`      |
| `getReactionCounts(slug)` (paso 3) | Ficha                                   | Ver "Comunidad (paso 3)"                                                                            | `(book_id, kind)`                 |

Los parámetros de URL se validan antes de consultar (slug con el formato de la base, id de
Quote como UUID, `src/lib/domain/identifiers.ts`): un valor inválido muestra la página
"no existe" sin llegar a Supabase.

**Código de estado de una URL inexistente.** Con Cache Components, una URL que no se
prerenderizó envía primero el armazón de la página con `200`; si luego la página llama a
`notFound()`, Next ya no puede cambiar el estado: muestra la página "no existe" y añade
`<meta name="robots" content="noindex">` (guía `streaming.md`, "Status codes"). Las URLs
prerenderizadas, incluido el parámetro de relleno, sí responden `404`. Se acepta: el
usuario ve la página correcta y los buscadores no la indexan. La alternativa
(`dynamicParams = false`) dejaría fuera los libros cargados después del build.

### Caché

Cada función usa `'use cache'` con `cacheLife` explícito y `cacheTag`:

- Catálogo (libros, capítulos, Quotes): `cacheLife('hours')`, etiqueta `catalog`. Publicar
  en el Estudio (0004) la invalida con `updateTag`. Un cambio que entra directo a la base
  (`pnpm db:run`, SQL Editor) no avisa a la app: se ve al revalidar (máximo 1 hora) o al
  ejecutar `pnpm cache:refresh`.
- **El build reutiliza la caché de datos.** Next guarda las respuestas de Supabase en
  `.next/cache/fetch-cache`, que se conserva entre builds (y entre despliegues si la
  plataforma restaura `.next/cache`). Un build hecho antes de que venza una entrada usa
  los datos guardados, no los de la base (se comprobó el 2026-12-18: un build tres
  minutos después de borrar datos de prueba aún los mostraba). Para un build con datos
  frescos se borra `.next/cache/fetch-cache` antes de `pnpm build`.
- Comunidad (paso 3): `cacheLife('minutes')` (se revalida cada minuto), etiquetas por
  destino (ver "Comunidad (paso 3)"); cada escritura (0003) las invalidará con
  `updateTag` para que quien escribe vea su comentario al instante.

### Refrescar el catálogo a mano (`pnpm cache:refresh`)

Para ver al momento lo cargado por terminal, sin esperar la hora:

- **Ruta** `POST /api/cache/refresh` (Route Handler). Llama a
  `revalidateTag("catalog", { expire: 0 })`: la siguiente visita consulta Supabase en vez de
  servir la copia vieja. Solo refresca la etiqueta `catalog`; no acepta otras.
- **Protección:** cabecera `Authorization: Bearer <CACHE_REFRESH_SECRET>`, comparada en
  tiempo constante. Sin secreto configurado la ruta responde 404 (queda apagada); con un
  secreto incorrecto o ausente responde 401 y no refresca nada. El secreto vive en
  `.env.local` (mínimo 32 caracteres, nunca `NEXT_PUBLIC_*`) y se documenta vacío en
  `.env.example`.
- **Comando** `pnpm cache:refresh [--url <origen>]`: lee `.env.local`, llama a la ruta y
  muestra el resultado. Por defecto apunta al servidor de desarrollo
  (`http://localhost:3000`); `--url` sirve para producción, donde solo funciona si el
  secreto también está configurado ahí.
- La validación de los argumentos, del secreto y de la cabecera son funciones puras con
  pruebas.

### Cliente y configuración

- `src/lib/data/supabase.ts` crea el cliente anónimo con `NEXT_PUBLIC_SUPABASE_URL` y
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (validadas; sin sesión ni cookies). Rechaza una
  clave secreta (`sb_secret_…`) o una antigua con rol distinto de `anon`: saltarían RLS.
- `catalog-queries.ts` hace las consultas (reciben el cliente, sin caché: se prueban contra
  la base) y `catalog.ts` las envuelve con `'use cache'`; `catalog.ts` importa
  `server-only`.
- Si una consulta falla, la página falla (límite de error de Next); nunca se muestra un
  estante vacío por un error de red.

### Rutas sin datos

Con Cache Components, `generateStaticParams` debe devolver al menos un parámetro. Si una
lista está vacía (hoy: Quotes y libros propios), se devuelve un **parámetro de relleno**
que no supera la validación de la URL y responde 404, como indica la guía de Next
(`empty-generate-static-params`). Lo resuelve una función pura con pruebas
(`placeholder-params.ts`: `_sin-datos` para slugs e ids, `0` para capítulos).

**Estudio hasta la spec 0003.** `getStudioChapter` leía como anónimo, igual que el lector:
solo libros propios y capítulos publicados. Desde la spec 0003 (paso 3) lee con la sesión
del autor y sin caché (`src/lib/data/studio.ts`), borradores incluidos. Sin libros propios
el autor ve un estado vacío (y quien no es autor, el 404 de `proxy.ts`).

### Pruebas

- Unitarias: los mapeos de filas al dominio (casos válidos, bordes y errores) y el
  parámetro de relleno.
- Contra la base: `pnpm test:db` ejecuta `*.db.test.ts` como anónimo (solo lectura):
  catálogo real (comparado con los textos de `content/classics/`), una petición por
  consulta (cuenta las llamadas a `fetch`) y `word_count` igual a `countWords`. Necesita
  las variables públicas de Supabase y falla si faltan; nunca ve `SUPABASE_DB_URL`. No forma parte de `pnpm check`, que
  debe poder correr sin red; se ejecuta antes de cada commit que toque `src/lib/data`.

### Comunidad (paso 3)

> **Estado de esta subsección:** Aprobada (2026-12-18).

Solo lectura: comentarios, lista de hilos y recuento de reacciones salen de Supabase. Nadie
puede escribir hasta 0003 (no hay sesión), así que hoy la base no tiene comentarios, hilos
ni reacciones y el sitio muestra los estados vacíos. `fixtures.ts` se eliminó: las pruebas
de componentes usan los constructores de datos de `src/test/builders.ts`.

**Dominio** (`types.ts`):

- `Comment` gana `editedAt: IsoDate | null` y `likeCount: number` (Me gusta del comentario).
- `CitedFragment` pasa a `{ text; source: { bookNumber; chapterNumber } | null }`: la fuente
  es `null` cuando el capítulo citado volvió a borrador (RLS lo oculta al lector). Se
  muestra la cita sin la línea "Libro · Cap.", en lugar de romper la página.
- `Thread` no cambia: el cuerpo, la fecha, `editedAt` y el destino `{ kind: "thread" }`
  llegan con la página del hilo en 0003, cuando se puedan abrir hilos. Hoy la lista solo
  muestra tema, quién lo abrió y respuestas.
- `getThreads` recibe el slug del libro (los hilos son del libro, también en las hojas de
  comentarios de un capítulo o un Quote).

**Consultas** (una petición cada una, `community-queries.ts` + `community-mappers.ts` con pruebas):

| Función                   | Consulta                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `getComments(target)`     | Comentarios raíz (`parent_id is null`) del destino: libro por slug, capítulo por slug + número, Quote por id (embebido `!inner` filtrado). Autor (`profiles`: id, nombre, iniciales, rol), cita (capítulo citado → número + posición del libro), `comment_likes(count)` y respuestas embebidas (cada una con su autor y su `comment_likes(count)`) (de la más antigua a la más nueva). Orden: fijados primero, luego del más nuevo al más antiguo; se piden 51 y se muestran 50 |
| `getThreads(bookSlug)`    | Hilos del libro + quien lo abrió + `comments(count)` (RLS ya descuenta los ocultos), del más nuevo al más antiguo; se piden 51 y se muestran 50                                                                                                                                                                                                                                                                                                                                 |
| `getReactionCounts(slug)` | `rpc("reaction_counts", { book_slug })`: nueva función `public.reaction_counts(book_slug text) returns table (kind reaction_kind, total bigint)`, `stable`, `security invoker`, `set search_path = ''`; cuenta en la base con `group by kind`. Las clases sin reacciones valen 0; una clase desconocida es un error                                                                                                                                                             |

Si hay más de 50, la lista lo dice ("Se muestran los 50 comentarios más recientes."), sin
botón de "ver más" hasta que el volumen lo pida. Un comentario oculto se lleva sus
respuestas, porque solo se piden respuestas de comentarios raíz visibles.

**Caché:** `cacheLife('minutes')` y una etiqueta por destino, construida por una función
pura con pruebas (`cache-tags.ts`): `comments:book:<slug>`, `comments:chapter:<slug>:<n>`,
`comments:quote:<id>`, `threads:<slug>` y `reactions:<slug>`. Las escrituras de 0003 las
invalidan con `updateTag`.

**UI:**

- "· editado" junto a la fecha, con la hora de edición en `title` y en `<time dateTime>`.
- Estados vacíos: "Todavía no hay comentarios." y "Todavía no hay hilos." (sin invitar a
  una acción que aún no existe).
- **Escribir queda deshabilitado hasta 0003** (`disabled` + `title="Disponible pronto"`):
  la caja de comentario, Responder, Me gusta y las reacciones. Hoy guardan en el navegador
  y se pierden al recargar; junto a comentarios reales eso fingiría que se publicó. Las
  reacciones muestran su número real.

**Pruebas:**

- Unitarias: mapeos (comentario con y sin cita, fuente oculta, respuestas, editado, rol de
  autor; filas inválidas), recuento de reacciones, etiquetas y el corte de 50.
- SQL (`supabase/tests/`): `reaction_counts` como anónimo con reacciones de prueba (se
  deshacen solas), solo de ese libro; `comment_likes`: el anónimo no marca, el lector
  marca una vez a su nombre, no a nombre de otro ni un comentario oculto, y solo quita
  el suyo.
- `pnpm test:db` (`community-queries.db.test.ts`): las tres consultas contra la API real
  con un libro, un capítulo y destinos inexistentes: una petición cada una, sin errores
  de relación (PostgREST falla si un embebido no existe), y lo que llega cumple el orden
  (fijados primero, raíces de la más nueva a la más antigua, respuestas al revés) y el
  límite de 50, haya o no comentarios.
- **Verificación con datos reales (una vez):** la API no puede ver datos de una
  transacción sin confirmar, y sin datos no se distingue si un embebido trae las
  respuestas o el padre. Se cargan datos de prueba con `pnpm db:run` (un lector de prueba,
  comentarios con respuesta, cita, fijado, editado y oculto; un hilo con respuestas; una
  reacción y un Me gusta), se ejecuta `pnpm test:db` con un archivo de verificación y se borran (al
  borrar el usuario de prueba se borra todo en cascada).
  **Hecho el 2026-12-18:** 3 usuarios de prueba, 11 comentarios, 2 hilos, 3 Me gusta y
  3 reacciones en Tradiciones peruanas. Las 4 pruebas de verificación y las 11 de
  `pnpm test:db` pasaron: `comments!parent_id` trae las respuestas (no el padre); orden
  fijado → más nuevo → más antiguo; respuestas de la más antigua a la más nueva; cita con
  libro y capítulo; "editado" en raíz y respuesta; rol de autor; Me gusta por comentario;
  el comentario oculto y su respuesta, la respuesta oculta de un hilo y el hilo oculto no
  llegan; los comentarios del capítulo no se mezclan con los del libro; reacciones 2/1/0.
  La página del libro y las hojas de comentarios del servidor de producción local los
  mostraron. Después se borraron: 0 usuarios, perfiles, comentarios, hilos, Me gusta y
  reacciones de prueba.

**Me gusta en comentarios.** El esquema solo tenía `quote_likes`, pero la UI (y los hilos,
que "reutilizan Me gusta") lo piden también en comentarios. La migración
`me_gusta_y_reacciones` crea `comment_likes` con el mismo patrón que `quote_likes`:

- Clave primaria `(user_id, comment_id)` (un Me gusta por persona) e índice `(comment_id)`
  para contar; `user_id` por defecto `auth.uid()`; ambos con `on delete cascade` (al
  borrar un comentario o una cuenta se van sus Me gusta).
- RLS: leer, todos; crear, usuario con sesión a su nombre y sobre un comentario que puede
  ver (uno oculto no se puede marcar); borrar, solo el dueño. Permisos por columna: el
  cliente solo envía `comment_id`. No se edita.
- La misma migración crea `public.reaction_counts`.

### Orden de implementación

1. Tipos del dominio + migración `word_count`.
2. Catálogo: libros, capítulos y Quotes desde Supabase (y estados vacíos de 0001), con
   `pnpm cache:refresh`.
3. Comunidad: comentarios, hilos y reacciones desde Supabase (solo lectura; escribir
   llega con 0003, que da la sesión).

## Avance

| Paso                                                                      | Estado                                                                                                                                                            |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Migraciones aplicadas (`supabase/migrations/`)                            | Hecho: perfiles y roles, catálogo, comunidad, libros con dueño, recuento de palabras, Me gusta en comentarios y recuento de reacciones                            |
| `get_advisors`                                                            | Seguridad: sin avisos. Rendimiento: solo "índice sin usar" (INFO), esperado mientras la base no tenga comentarios ni reacciones                                   |
| Tipos generados (`database.types.ts`) y prueba de contrato con el dominio | Hecho (`database-contract.test.ts`)                                                                                                                               |
| Pruebas SQL (`supabase/tests/`)                                           | Hecho: reglas 46 de 46, recuento de palabras 15 de 15 y Me gusta/reacciones 13 de 13 con `pnpm db:test` (se deshacen solas)                                       |
| Libros con dueño (`owner_id`)                                             | Hecho (migración `20261216220901_libros_con_dueno`)                                                                                                               |
| Datos iniciales (libros propios y clásicos)                               | Clásicos: 4 de 4 importables cargados (ver "Estado por obra"). Libros propios: pendientes (necesitan el texto real y la cuenta del autor de 0003 para `owner_id`) |
| `catalog.ts` lee de Supabase                                              | Hecho: pasos 1, 2 y 3 (tipos, `word_count`, catálogo, `cache:refresh`, `test:db`, comunidad en solo lectura). La escritura llega con 0003                         |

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

Marcados los que ya están probados: las reglas con `pnpm db:test` (`supabase/tests/`, como
`anon`, lector y autor), las consultas con `pnpm test:db` y la UI con `pnpm test:run`.
Entre paréntesis, lo que aún falta probar.

- [x] Un usuario anónimo no puede leer un capítulo en borrador ni sus Quotes. (Por la API con la clave publicable aún no se puede probar: la base no tiene borradores y el anónimo no puede crearlos; se añadirá a `pnpm test:db` con el primer borrador real o con la sesión de 0003.)
- [ ] Un lector no puede crear un comentario ni un hilo a nombre de otro, ni modificar un libro. (Probado: comentario y libro; falta: hilo.)
- [x] Un comentario vacío o de más de 1000 caracteres es rechazado por la base, no solo por la UI.
- [x] Un comentario que apunta a dos destinos, o una respuesta a una respuesta, es rechazado por la base.
- [ ] El sexto comentario de un usuario en un minuto, o el 31.º en una hora, es rechazado con un mensaje claro. (Probado: el sexto en un minuto; falta: el 31.º en una hora y el mensaje en la UI.)
- [x] El mismo texto del mismo usuario dentro de 24 horas es rechazado; un texto con 3 enlaces también.
- [x] Una cuenta con menos de 24 horas no puede publicar enlaces.
- [x] Con 3 reportes de usuarios distintos el comentario se oculta a los lectores; el mismo usuario no puede reportar dos veces.
- [x] El dueño puede editar su comentario y queda marcado "editado"; nadie más puede cambiar su texto.
- [ ] Un lector no puede cambiar `pinned`, `hidden_at`, `edited_at`, el destino ni el dueño de un comentario. (Probado: `pinned` y `edited_at`; falta: `hidden_at`, destino y dueño.)
- [x] Un hilo siempre pertenece a un libro y su lista muestra el número correcto de respuestas (sin contar las ocultas; verificado con datos reales y `thread-list.test.tsx`).
- [x] Los comentarios de un libro, un capítulo o un Quote llegan con autor, cita, Me gusta y respuestas en una sola petición, en el orden de la spec y sin los ocultos (`pnpm test:db` y la verificación con datos reales).
- [x] Un Me gusta por persona y comentario, solo a su nombre y nunca sobre un comentario oculto; solo el dueño lo quita (`pnpm db:test`).
- [x] Mientras no haya sesión, comentar, responder, dar Me gusta y reaccionar están deshabilitados y muestran los números reales (`community-panel.test.tsx`, `comment-list.test.tsx`).
- [x] Un lector no puede tener dos reacciones en el mismo libro.
- [x] El autor puede borrar cualquier comentario (y con él sus respuestas); un lector no borra los ajenos.
- [x] Un clásico sin `source_url` es rechazado por la base; la página del libro enlaza a la revisión importada (`book-hero.test.tsx`).
- [x] Un libro propio siempre tiene dueño; solo su dueño lo edita o borra y nadie crea libros a nombre de otro.
- [x] Las consultas de la galería, el libro, el lector y el feed hacen una sola petición cada una (sin N+1; `pnpm test:db` cuenta las peticiones).
- [x] `word_count` coincide con `countWords` en todos los capítulos cargados (`pnpm test:db`).
- [x] Sin libros propios ni Quotes, la galería y el feed muestran su estado vacío y el build pasa (parámetro de relleno → 404).
- [x] `get_advisors` de seguridad no devuelve avisos; el de rendimiento solo "índice sin usar" (se revisa con datos reales).
- [x] Las pruebas `*.db.test.ts` pasan contra Supabase como anónimo (`pnpm test:db`).
- [ ] Un libro cargado con `pnpm db:run` aparece en la galería justo después de `pnpm cache:refresh`; sin el secreto correcto la ruta responde 401 (o 404 si no hay secreto configurado) y no refresca nada. (Probado: 401/404, la llamada a `revalidateTag` y el comando contra el servidor de producción local; falta verlo con la primera carga real de un libro.)

## Preguntas abiertas

- **Bloque `quote` y tabla `quotes`:** el texto de un Quote vive en los dos sitios y nada
  garantiza que `quoteId` exista ni que los textos coincidan. Hay que decidir una sola
  fuente de verdad antes del Estudio (0004), que crea Quotes, y de los Quotes de lectores
  (0006), que no pueden escribir en los bloques del capítulo.

La tarjeta de "Publicar en {SITE_NAME}" (pantalla Citar) va al perfil de quien la publica y
al feed de sus seguidores: se define en 0006 (fase 2). En el MVP el botón sigue
deshabilitado.

## Preparación para la plataforma abierta (fase 3)

- Cada libro propio tiene dueño (`owner_id`) desde ya; los clásicos pertenecen al sitio.
- En la fase 3, la moderación (fijar, ocultar, borrar comentarios e hilos) pasará a ser del
  dueño del libro, y la edición de clásicos a un rol de administración separado de `author`.
