# 0004 · Estudio de escritura

- **Estado:** Implementada. Parte 1 (escribir y publicar) aprobada el 2026-12-19 y
  terminada (bloques 1 a 4 probados por el autor); parte 2 (Quotes y formato) aprobada y
  terminada el 2026-12-20 (bloques 5 a 7 probados por el autor). El asistente Claude queda
  fuera (ver "Asistente Claude: más adelante")
- **Fecha:** 2026-12-15 (detallada el 2026-12-19)
- **Depende de:** 0002, 0003

## Problema

El autor necesita crear sus libros, escribir y publicar capítulos desde la web, y decidir
qué fragmentos se vuelven Quotes. Hoy el Estudio solo muestra lo que
se cargó por terminal (spec 0003, paso 3) y todas sus acciones están deshabilitadas.

## Alcance

La spec se implementa en dos partes:

**Parte 1 · Escribir y publicar** (detallada aquí): crear libros y capítulos, editor de
texto con guardado automático, cambios pendientes en los capítulos publicados, publicar,
descartar cambios y borrar el último capítulo si es borrador.

**Parte 2 · Quotes y formato** (se detalla y aprueba después, antes de empezarla): crear
Quotes desde el Estudio (el autor marca los fragmentos) y negrita y cursiva.

**No incluye:** colaboración en tiempo real, historial de versiones, despublicar un
capítulo, borrar libros o cambiar su slug (se hace en el SQL Editor), la cola de
moderación (spec aparte) ni el **asistente Claude** (ver "Asistente Claude: más adelante").

## Decisiones (parte 1)

| Pregunta                                 | Decisión                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ¿Qué editor?                             | **Texto simple** (decidido el 2026-12-19): un `<textarea>` donde cada línea no vacía es un párrafo. Es accesible sin trabajo extra (lectores de pantalla, dictado, corrector del navegador) y no añade dependencias. "Diálogo" inserta la raya (`— `) al inicio de la línea; "Separador de escena" inserta una línea `* * *`. Negrita y cursiva siguen deshabilitadas hasta la parte 2: cambian el formato que guardan la base y el lector.   |
| ¿Cómo se guarda el texto?                | Como hoy, en `chapters.blocks`. Funciones puras `textToBlocks` y `blocksToText` (`studio-model.ts`) pasan de texto a bloques y al revés: una línea `* * *` es un bloque nuevo `{ kind: "scene-break" }` y el resto, párrafos (espacios de los extremos recortados).                                                                                                                                                                           |
| ¿Y un capítulo con otros bloques?        | Si un capítulo tiene títulos, estrofas, Quotes o párrafos con saltos de línea (cargados por terminal), `blocksToText` no puede representarlo sin perder datos: el Estudio lo muestra como hoy, **sin editor**, con el aviso "Este capítulo tiene bloques que el editor aún no admite". Nunca se reescribe a medias.                                                                                                                           |
| ¿Asistente Claude?                       | **Más adelante** (decidido el 2026-12-19). El autor escribe con su suscripción de Claude fuera del sitio y pega el texto en el editor. La barra de Claude sobre la selección y el panel del asistente se quedan como en la maqueta, deshabilitados con "Disponible pronto". El sitio no llama a la API de Anthropic ni necesita su clave.                                                                                                     |
| ¿Texto pegado desde Claude u otro sitio? | Se pega tal cual en el editor y cada línea no vacía es un párrafo (las líneas en blanco entre párrafos se ignoran). Las líneas que solo tienen un separador habitual (`* * *`, `***`, `---`, `___`) se guardan como separador de escena. Si quedan marcas de Markdown (`**`, `*`, `_`, `#` al inicio de línea), el editor avisa "El texto tiene marcas de formato que el lector mostrará tal cual" sin cambiarlo: el autor decide qué quitar. |
| ¿Qué ven los lectores mientras escribes? | **Cambios pendientes** (decidido el 2026-12-19). Un borrador se edita en su fila de `chapters` (ya es privado). Un capítulo **publicado** se edita en una tabla aparte, `chapter_drafts`, que solo lee y escribe su autor; los lectores siguen viendo la versión publicada hasta pulsar "Publicar cambios". No sirve una columna en `chapters`: RLS filtra filas, no columnas, y los lectores pueden leer la fila publicada.                  |
| ¿Cuándo se guarda?                       | 1 s después de la última tecla, con "Guardando…", "Guardado" o "No se pudo guardar · Reintentar". Al salir con cambios sin guardar, el navegador pregunta (`beforeunload`).                                                                                                                                                                                                                                                                   |
| ¿Dos pestañas a la vez?                  | Concurrencia optimista: cada guardado envía el `updated_at` que vio y la escritura filtra por él. Si afecta a 0 filas, el editor deja de guardar y muestra "Este capítulo cambió en otra pestaña. Recarga para ver la última versión." Nunca se pisa un texto en silencio.                                                                                                                                                                    |
| ¿Un libro nuevo se ve en la galería?     | **No hasta publicar su primer capítulo** (decidido el 2026-12-19). Lo hace cumplir RLS: la política de lectura de `books` pasa a ser "clásico, o tiene un capítulo publicado, o es tuyo". Así tampoco se filtra el título por la API.                                                                                                                                                                                                         |
| ¿Cómo se crea un libro?                  | Formulario en `/estudio/nuevo`: título (1–120), gancho (1–200), sinopsis (1–2000), categoría (Romance, Anécdotas, Historias) y color de portada de una paleta fija. Lo guarda la función `create_own_book` (abajo), que asigna dueño, posición y slug. Al crearlo, abre su primer capítulo.                                                                                                                                                   |
| ¿Slug?                                   | Lo propone el servidor a partir del título (`slugify`: minúsculas, sin tildes, guiones; pura y con pruebas). Si está ocupado, la base añade `-2`, `-3`… No se puede cambiar desde la app: es la URL pública.                                                                                                                                                                                                                                  |
| ¿Color de portada?                       | Una paleta de 6 colores con nombre (`cover-palette.ts`), todos con contraste ≥ 4,5:1 frente al texto blanco de la portada (lo comprueba una prueba). Se elige con botones de opción (`radio`) con su nombre accesible. Un color libre podría dejar el título ilegible.                                                                                                                                                                        |
| ¿Cómo se crea un capítulo?               | "+ Nuevo capítulo" crea un borrador con el número siguiente, título "Capítulo N" y sin texto, y lo abre. El título se edita en el propio editor.                                                                                                                                                                                                                                                                                              |
| Publicar                                 | "Publicar capítulo" (borrador) o "Publicar cambios" (publicado con cambios pendientes), con confirmación en línea (`ConfirmStrip`). Primero termina el guardado pendiente. Un capítulo vacío no se publica (botón deshabilitado con el motivo a la vista). Lo hace la función `publish_chapter`, en una transacción. Después, `updateTag` del catálogo: galería, ficha y lector lo muestran sin redeploy.                                     |
| Descartar cambios                        | En un publicado con cambios pendientes: "Descartar cambios" con confirmación; borra la fila de `chapter_drafts` y el editor vuelve a la versión publicada.                                                                                                                                                                                                                                                                                    |
| Borrar                                   | Solo el **último** capítulo y solo si es borrador ("Borrar capítulo", con confirmación). Así no quedan huecos en la numeración que ven los lectores. Los libros no se borran desde la app.                                                                                                                                                                                                                                                    |
| ¿Varios autores?                         | Esta migración limita ya las políticas de `chapters` al dueño del libro (o a los clásicos), como las de `books`. Cierra el pendiente anotado en la spec 0003 y en la hoja de ruta.                                                                                                                                                                                                                                                            |

## Comportamiento

### Crear un libro

- "+ Nuevo libro" (barra lateral del Estudio) y "Crear un libro" (estado vacío) dejan de
  estar deshabilitados y llevan a `/estudio/nuevo`.
- El formulario valida en el cliente para avisar antes (mismos límites que el servidor,
  contados como `char_length`), pero la Server Action vuelve a validar todo.
- Errores junto a cada campo (`aria-describedby`, `aria-invalid`) y un resumen con
  `role="alert"`; el foco va al primer campo con error.
- Al crear: redirección a `/estudio/<slug>/1` (se crea con su capítulo 1 en borrador).
- Mientras no tenga capítulos publicados, la barra lateral marca el libro "Sin publicar".

### Editor

- Arriba: el título del capítulo como campo de texto con estilo de título (etiqueta
  "Título del capítulo"), guardado igual que el texto.
- Barra "Formato": "Diálogo" y "Separador de escena" activos; "Negrita" y "Cursiva"
  deshabilitados ("Disponible pronto") hasta la parte 2. Los botones insertan en la
  posición del cursor y devuelven el foco al texto.
- El recuento de palabras y minutos se actualiza mientras se escribe (`countWords` sobre
  los bloques, la misma regla que la base).
- Estado del guardado en una región `aria-live="polite"`. "Reintentar" vuelve a enviar lo
  último escrito.
- Cabecera: "Borrador", "Publicado" o "Publicado · cambios sin publicar"; "Vista previa"
  solo con algo publicado.
- La barra de Claude sobre la selección y el asistente siguen deshabilitados ("Disponible
  pronto"); "Fragmentos para Quotes" llega en la parte 2.

### Mensajes de error

| Error                               | Mensaje                                                                     |
| ----------------------------------- | --------------------------------------------------------------------------- |
| Conflicto de `updated_at` (0 filas) | "Este capítulo cambió en otra pestaña. Recarga para ver la última versión." |
| `jf_empty_chapter`                  | "Escribe algo antes de publicar."                                           |
| `jf_not_owner`, `42501`             | "No puedes hacer esto."                                                     |
| Sesión rechazada o sin rol de autor | "Tu sesión terminó. Entra de nuevo."                                        |
| `jf_invalid_blocks`, validación     | El mensaje de la validación (p. ej. "El texto supera 200 000 caracteres."). |
| Cualquier otro (red, 5xx)           | "No se pudo guardar · Reintentar" (guardado) o "No pudimos publicar…".      |

## Datos

### Dominio

- `ChapterBlock` gana `{ kind: "scene-break" }`. El lector lo muestra como un separador
  centrado (`<hr>` con estilo), cuenta 0 palabras, no se puede citar ni convertir en
  Quote. `parseChapterBlocks`, `blockText`, `isQuotable` y `countWords` lo conocen.
- `StudioChapter` gana `pending: { title: string; blocks: readonly ChapterBlock[];
updatedAt: string } | null` (cambios sin publicar) y el `updatedAt` de la fila.
- `OwnBook` en el Estudio sabe si tiene algo publicado (se deriva de sus capítulos).

### Migración `estudio_escritura`

- `private.count_words` acepta `scene-break` (0 palabras). Hoy ningún capítulo lo usa, así
  que no hace falta recalcular `word_count`.
- Tabla `chapter_drafts`:
  - `chapter_id uuid primary key references chapters on delete cascade`,
    `title text not null check (char_length between 1 and 200)`,
    `blocks jsonb not null check (jsonb_typeof = 'array')`,
    `word_count integer generated always as (private.count_words(blocks)) stored`,
    `updated_at timestamptz not null default now()` (trigger `set_updated_at`).
  - RLS: select, insert, update y delete solo si `is_author()` y el capítulo es de un
    libro cuyo `owner_id = auth.uid()`. Sin permisos para `anon`.
  - Un trigger rechaza crear un borrador de cambios de un capítulo que no está publicado
    (`jf_not_published`): los borradores se editan en su fila.
- Políticas de `chapters`: lectura `status = 'publicado' or (is_author() and el libro es
suyo o es un clásico)`; crear, editar y borrar con la misma condición de dueño.
- Política de lectura de `books`: `shelf = 'classics' or owner_id = auth.uid() or exists
(capítulo publicado del libro)`. El índice parcial `chapters_published_idx` cubre el
  `exists`. Se revisa con `explain analyze` como anónimo (la galería).
- Funciones (`security invoker`: RLS y los permisos se aplican igual que en una escritura
  directa; `set search_path = ''`):
  - `create_own_book(title, hook, synopsis, category, cover_color, base_slug)` → `slug`.
    Inserta con `owner_id = auth.uid()`, `shelf = 'mine'`, posición siguiente del estante,
    el primer slug libre (`base_slug`, `base_slug-2`…) y su capítulo 1 en borrador
    ("Capítulo 1"), en una transacción.
  - `create_own_chapter(book_slug)` → `number`: borrador con el número siguiente.
  - `publish_chapter(chapter_id)`: si es borrador, lo publica (`published_at = now()`);
    si es publicado con cambios pendientes, copia título y bloques y borra el borrador de
    cambios. Rechaza un capítulo sin bloques (`jf_empty_chapter`).
  - Descartar cambios y borrar el último borrador son escrituras directas (`delete`) con
    RLS; "último" lo comprueba un trigger `before delete` (`jf_not_last_chapter`).
- Se regenera `database.types.ts` y se ejecutan los asesores (`get_advisors`).

### Consultas y escrituras

- `queryStudioChapter` embebe además `pending:chapter_drafts(title, blocks, updated_at)`
  del capítulo pedido y su `updated_at`. Sigue siendo una petición.
- Escrituras en `src/lib/data/studio-writes.ts` (reciben el cliente, probadas contra la
  base): `createOwnBook`, `createOwnChapter`, `saveChapter` (función `save_chapter`:
  fila de `chapters` o `chapter_drafts` según el estado, comprobando el `updated_at`;
  devuelve el nuevo), `publishChapter`, `discardChapterChanges`, `deleteLastChapter`.
- Server Actions en `src/features/studio/studio-actions.ts`. Cada una: vuelve a leer la
  sesión y exige rol de autor, valida la entrada (`identifiers.ts`, `studio-model.ts`),
  escribe con `createActionClient()`, traduce el error y refresca lo necesario
  (`refresh()` del Estudio; `updateTag(CATALOG_TAG)` solo al publicar).
- Límite del texto: 200 000 caracteres por capítulo, validado en el servidor.

## Seguridad

- Las barreras del Estudio de la spec 0003 siguen (proxy, layout, rol en cada acción, RLS).
- Nada del Estudio entra en `'use cache'`.
- `chapter_drafts` nunca es legible para `anon` ni para un lector (sin permiso de tabla y
  RLS por dueño); lo comprueban las pruebas SQL.
- El slug, la posición y el dueño los pone la base; el formulario no puede enviarlos.

## Accesibilidad

- Campos con `<label>` visible; errores con `aria-describedby` y foco al primero.
- La paleta de portada es un grupo de `radio` con nombre ("Color de portada: Vino").
- El estado del guardado se anuncia sin robar el foco (`aria-live="polite"`).
- Confirmaciones en línea con el foco en "Cancelar" (`ConfirmStrip`); tras publicar,
  descartar o borrar, el foco va a un destino lógico (el estado nuevo, o el capítulo
  anterior al borrar).
- Áreas táctiles ≥ 44 px y revisión a 1440 px y 390 px.

## Criterios de aceptación (parte 1)

- [x] El autor crea un libro desde el Estudio y no aparece en la galería ni en su ficha
      (404) hasta publicar su primer capítulo.
- [x] Un cambio en el editor se guarda solo en ≤ 2 s y el indicador refleja el estado real.
- [x] Editar un capítulo publicado no cambia lo que ven los lectores hasta "Publicar
      cambios".
- [x] Un lector o un anónimo no puede leer `chapter_drafts` ni los borradores por la API.
- [x] Publicar un capítulo lo hace visible en el lector y en la galería sin redeploy
      (revalidación por etiqueta de caché).
- [x] Un guardado desde una pestaña vieja no pisa el texto más reciente.
- [x] Un autor no puede leer ni escribir capítulos de libros de otro autor.

## Pruebas

- **Unitarias:** `textToBlocks`/`blocksToText` (ida y vuelta, líneas vacías, espacios,
  separador, capítulo no editable), `slugify` (tildes, ñ, signos, vacío, largo),
  validación del libro y del capítulo, contraste de la paleta, `scene-break` en
  `parseChapterBlocks`/`countWords`/`blockText`, traducción de errores y el estado del
  guardado automático (reloj simulado: espera, guardando, guardado, error, reintento,
  conflicto).
- **Componentes:** formulario de libro (errores y foco), editor (inserciones, indicador,
  conflicto, capítulo no editable), publicar, descartar y borrar con confirmación y foco.
  Server Actions como límite simulado.
- **SQL** (`supabase/tests/0004_estudio.sql`): libro oculto hasta publicar (anónimo,
  lector y dueño), `chapter_drafts` privado, dueño de capítulos (otro autor no lee
  borradores ni escribe), `create_own_book` (slug libre, posición, capítulo 1),
  `publish_chapter` (borrador, cambios pendientes, vacío), borrar solo el último
  borrador, `scene-break` en `count_words`.
- **`pnpm test:db`:** las consultas del Estudio y la galería como anónimo (sin libros
  ocultos ni `chapter_drafts`).
- **Manual** (autor): crear un libro, escribir, recargar, publicar, ver en la galería,
  editar lo publicado, publicar cambios y descartar, en desarrollo y en producción local.

## Orden de implementación (parte 1)

Cada bloque termina con `pnpm check`, `pnpm build`, la revisión de consultas y sus commits:

1. **Base y dominio:** migración `estudio_escritura` con sus pruebas SQL, tipos
   regenerados, `scene-break` en el dominio y el lector, `textToBlocks`/`blocksToText`,
   `slugify`, paleta y validaciones.
2. **Crear libros y capítulos:** `/estudio/nuevo`, "+ Nuevo capítulo", botones activos,
   "Sin publicar" en la barra lateral.
3. **Editor con guardado automático:** borradores y cambios pendientes, concurrencia,
   Diálogo y Separador de escena.
4. **Publicar, descartar y borrar:** confirmaciones, caché del catálogo y foco.

### Resultado del bloque 1

- **Migración `estudio_escritura`** (`20261219235556`), con lo descrito en "Migración
  `estudio_escritura`". Las funciones auxiliares que cruzan `books` y `chapters` desde las
  políticas (`can_manage_book`, `book_has_published_chapter`, `can_manage_chapter`) y las
  que buscan slug y posición entre todos los libros (`free_book_slug`,
  `next_own_book_position`) son `security definer` en el esquema `private`, que la API no
  expone: con RLS, las políticas de las dos tablas se llamarían entre sí.
- **Cómo se aplicó:** el MCP de Supabase rechaza la migración porque sus funciones
  contienen `update` y `delete`. Se probó primero dentro de una transacción revertida (la
  migración más todas las pruebas SQL) y luego se aplicó con `pnpm db:run` en una sola
  transacción que también la registra en `supabase_migrations.schema_migrations`, igual
  que `apply_migration`. `list_migrations` la muestra.
- **Patrón de palabras:** se escribe con escapes `\uXXXX` en vez de los espacios Unicode
  literales, para que el archivo sea ASCII y no se pierdan al copiarlo (pasó al
  redactarla). Las 15 pruebas de `0002_conteo_de_palabras.sql` confirman que cuenta igual.
- **Prueba SQL ajustada:** `0002_me_gusta_y_reacciones.sql` creaba libros propios sin
  capítulos; con la regla nueva el anónimo ya no los ve. Sus libros de prueba ganan un
  capítulo publicado (la prueba es del recuento de reacciones, no de la visibilidad).
- **Dominio:** bloque `scene-break` en `types.ts`, `parseChapterBlocks`, `blockText`,
  `isQuotable`, `countWords`, el lector (`<hr>`) y la vista del Estudio.
  `characterCount` pasó de `comment-model.ts` a `src/lib/domain/text.ts` (la usan los
  comentarios y el Estudio).
- **Modelos del Estudio:** `chapter-text-model.ts` (`textToBlocks`, `blocksToText`,
  `hasFormattingMarks`, `validateChapterTitle`, `validateChapterText`),
  `new-book-model.ts` (`validateNewBook`, `readNewBookInput`, `slugify`) y
  `cover-palette.ts` (vino, terracota, ocre, verde bosque, azul noche y ciruela; todos
  con contraste ≥ 5:1 frente al blanco). Los usan los bloques 2 y 3.
- **Pruebas:** `pnpm check` 579 pruebas; `pnpm build` sin errores; `db:test`
  `0004_estudio.sql` 38/38 y el resto sin cambios (159 casos); `test:db` 42.
  `explain analyze` de la galería como anónimo con la política nueva: 0,07 ms, con el
  índice parcial de capítulos publicados. Asesores: sin avisos nuevos.

### Resultado del bloque 2

- **Crear un libro:** `/estudio/nuevo` con `NewBookForm`.
  - Valida en el navegador con `validateNewBook` antes de enviar.
  - Errores junto a cada campo, más un aviso "Revisa los campos marcados." (o el error
    de la base) con `role="alert"`. El foco va al primer campo con error o al aviso.
  - La Server Action `createBook` vuelve a validar, exige el rol de autor
    (`readAuthorSession`: sesión y `queryIsAuthor`, una consulta) y llama a
    `create_own_book` con el slug de `slugify`. Lleva a `/estudio/<slug>/1`.
- **Nuevo capítulo:** `NewChapterButton` en la barra lateral, con la Server Action
  `createChapter` (`create_own_chapter`). Lleva al capítulo nuevo y muestra el error si
  falla.
- **Botones activos:** "+ Nuevo libro" y "Crear un libro" (estado vacío) son enlaces a
  `/estudio/nuevo`. El estado vacío ya no habla de cargar por terminal.
- **Desviación de la maqueta:** "Mis libros" muestra el **título** de cada libro y debajo
  "Libro 01 · Romance" (`ownBookDetails`), con "· Sin publicar" mientras no tenga nada
  publicado. La maqueta solo muestra "Libro I · Romance", y con varios libros de la misma
  categoría no se distinguían.
- **Cabecera común** `StudioHeader` para el estado vacío, el libro nuevo y el capítulo.
- **Datos:** `studio-writes.ts` (`createOwnBook`, `createOwnChapter`; comprueban la
  forma de lo que devuelve la base) y `queryIsAuthor`. Errores traducidos en
  `studio-errors.ts` (`studioErrorMessage`, con pruebas); los desconocidos se registran
  solo con su código.
- **Caché:** crear no invalida el catálogo: un libro nuevo está oculto y el Estudio no
  usa caché.
- **Pruebas:** `pnpm check` 598 pruebas; `pnpm build` sin errores (`/estudio/nuevo` ◐);
  `test:db` 45 (como anónimo, las funciones de crear responden 42501: existen con esos
  argumentos y no escriben). En el servidor de producción local, `/estudio/nuevo` da 404
  a un anónimo.
- **Prueba manual:** hecha por el autor el 2026-12-19 (crear un libro, ver que no aparece
  en la galería, crear un segundo capítulo). La página del capítulo sigue mostrando el
  texto sin editor hasta el bloque 3.

### Resultado del bloque 3

- **Migración `guardar_capitulo`** (`20261220022834`): función `save_chapter(chapter_id,
title, blocks, expected_updated_at)` → nuevo `updated_at`, `security invoker`. Bloquea
  la fila del capítulo (`for update`); si es borrador, actualiza su fila; si está
  publicado, actualiza sus cambios sin publicar o los crea. En cada caso compara la
  versión que vio el editor (la del borrador, la de los cambios o, si aún no los hay, la
  del publicado) y, si no coincide, rechaza con `jf_stale_chapter` sin escribir. Se
  aplicó como la del bloque 1 (`pnpm db:run` en una transacción que la registra).
- **Desviación:** la spec preveía dos escrituras directas filtradas por `updated_at`. Se
  cambió por una función porque el destino depende del estado del capítulo en la base (no
  del que diga el navegador) y "crear los cambios sin publicar solo si el publicado no
  cambió" no cabe en una petición de PostgREST.
- **Datos:** `queryStudioChapter` embebe `id`, `updated_at` y
  `pending:chapter_drafts(title, blocks, updated_at)` en la misma petición;
  `PendingChapterChanges` en `types.ts`; `isTimestamp` valida la versión; `saveChapter` y
  `chapterBlocksToJson` en `studio-writes.ts`. Como anónimo, la consulta del editor
  responde 42501 (no puede ni pedir `chapter_drafts`); en la app solo la llama un autor.
- **Editor** (`chapter-editor.tsx`, cliente; la lógica en `chapter-editor-model.ts` y
  `chapter-text-model.ts`): campos "Título del capítulo" y "Texto del capítulo" con
  etiqueta visible; "Diálogo" y "Separador de escena" insertan en el cursor y devuelven
  el foco; recuento de palabras en vivo; aviso de marcas de formato (descrito en el
  campo); errores de título vacío o texto largo junto al campo, sin enviar.
- **Guardado:** 1 s tras la última tecla, un guardado a la vez (lo escrito mientras tanto
  va en el siguiente, con la versión nueva). Indicador en `role="status"`: "Guardado",
  "Sin guardar" (estado añadido para el segundo de espera y para campos con error),
  "Guardando…", "No se pudo guardar." con "Reintentar", o el mensaje de conflicto. Con
  conflicto, los campos pasan a solo lectura (el texto se puede copiar) y no se guarda
  más. `beforeunload` con cambios sin guardar; al ir a otro capítulo, lo que esperaba se
  guarda antes de salir.
- **Server Action `autosaveChapter`:** valida la entrada entera (`readSaveChapterInput`),
  exige rol de autor, guarda y hace `refresh()` para que la cabecera ("Publicado ·
  cambios sin publicar"), la barra lateral y la página que guarda el navegador para
  volver atrás no queden viejas. No toca la caché del catálogo (nada público cambia).
- **Capítulo no editable:** aviso "Este capítulo tiene bloques que el editor aún no
  admite." y el texto como antes, sin editor.
- **Pruebas:** `pnpm check` 672; `pnpm db:test` todos los archivos (nuevo
  `0004_guardar_capitulo.sql`, 15 casos: borrador, publicado sin y con cambios, versión
  vieja en cada caso, tras publicar, bloques inválidos, título vacío, otro autor, lector
  y anónimo); `pnpm test:db` 46; `pnpm build` sin errores. Asesores: solo los avisos de
  antes.
- **Prueba manual:** hecha por el autor el 2026-12-19 (escribir, recargar, editar un
  capítulo publicado sin que cambie el lector, dos pestañas). Sigue pendiente la revisión
  a 1440 px y 390 px (el MCP de Playwright no conecta).

### Resultado del bloque 4

- **Migración `publicar_con_version`** (`20261220025022`): `publish_chapter(chapter_id,
expected_updated_at default null)` ahora devuelve la versión nueva de la fila y, si
  recibe una versión, rechaza con `jf_stale_chapter` la que no coincide (sin cambios
  guardados de un publicado también es conflicto). Sin versión publica como antes. Cambia
  el tipo de lo que devuelve, así que se reemplazó la función (`drop` + `create`), con
  `pnpm db:run` en una transacción que la registra.
- **Publicar = guardar y publicar:** "Publicar capítulo" / "Publicar cambios" envía lo
  que muestra el editor (aunque falte el último guardado automático). La acción lo guarda
  con `save_chapter` (comprueba la versión) y publica exactamente esa versión: otra
  pestaña no puede colar su texto entre medias. Después `updateTag(CATALOG_TAG)` y
  `refresh()`. Si guardó pero no publicó, el editor adopta la versión guardada y muestra
  el motivo.
- **Descartar:** comprueba que la versión de los cambios es la que vio el editor, borra la
  fila de `chapter_drafts` y devuelve título, texto y versión publicados; el editor vuelve
  a ellos sin recargar.
- **Borrar:** solo el último borrador y nunca el capítulo 1 (decisión nueva: el libro se
  quedaría sin capítulos y sin forma de añadir uno desde la app). La acción comprueba la
  versión, borra filtrando `status = 'borrador'` y `number > 1` (el trigger exige además
  que sea el último) y devuelve el número anterior; el cliente lo abre con
  `router.replace`, para que "atrás" no lleve al capítulo borrado.
- **Cliente:** el estado del capítulo pasó a `ChapterDraftProvider` (contexto), que
  comparten el editor y `ChapterActions` en la cabecera, como en la maqueta. Mientras una
  acción corre, el guardado automático espera (estado `busy`: "Publicando…",
  "Descartando…", "Borrando…") y los campos quedan en solo lectura. Confirmación en línea
  (`ConfirmStrip`, foco en "Cancelar"); al cancelar, el foco vuelve al botón; al terminar,
  va al aviso del resultado (`role="status"` o `role="alert"`). Un capítulo vacío o con
  campos inválidos no se publica y el motivo se ve junto al botón.
- **Desviación:** un capítulo que el editor no admite (cargado por terminal) no muestra
  acciones: se publica por terminal, igual que se cargó.
- **Datos:** `queryChapterVersion` (estado, número y versión, con los cambios embebidos) y
  `queryChapterText`; `publishChapter`, `discardChapterChanges`, `deleteLastChapter` en
  `studio-writes.ts`.
- **Pruebas:** `pnpm check` 713; `pnpm db:test` todos (nuevo `0004_publicar.sql`, 8
  casos); `pnpm test:db` 52 (como anónimo, publicar, descartar y borrar responden 42501);
  `pnpm build` sin errores. Asesores: solo los avisos de antes.
- **Prueba manual:** hecha por el autor el 2026-12-19 (publicar un borrador y verlo en la
  galería, publicar y descartar cambios, borrar el último borrador). Sigue pendiente la
  revisión a 1440 px y 390 px (el MCP de Playwright no conecta).

## Parte 2 · Quotes y formato

Detallada el 2026-12-19 (decisiones del autor en la tabla) y aprobada el 2026-12-20.

### Decisiones (parte 2)

| Pregunta                                | Decisión                                                                                                                                                                                                                                                                                                                                                                        |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ¿Dónde vive el texto de un Quote?       | **En la tabla `quotes`** (decidido el 2026-12-19). Cierra la pregunta abierta de la spec 0002: el bloque `quote` deja de producirse (hoy no hay ninguno en la base) y el capítulo sigue siendo editable. El Quote guarda su texto y su capítulo; el lector resalta el párrafo que lo contiene.                                                                                  |
| ¿Y si el autor edita ese párrafo?       | El Quote **dice que ya no se encuentra** (decidido el 2026-12-19): "No encontramos este fragmento: el párrafo original se editó o se eliminó." en el feed, en sus comentarios y en el Estudio, y "Leer este capítulo" lleva al inicio del capítulo. Lo marca la base (`quotes.missing_since`) al cambiar el texto publicado. Si el párrafo vuelve a contenerlo, deja de avisar. |
| ¿Qué puede ser un Quote?                | **Lista y selección** (decidido el 2026-12-19): los párrafos de hasta 280 caracteres del capítulo publicado (la lista de la maqueta) y "Usar la selección", que añade el fragmento seleccionado en el editor (hasta 280 caracteres, dentro de un solo párrafo).                                                                                                                 |
| ¿Cuándo se eligen?                      | **Solo en capítulos publicados** (decidido el 2026-12-19) y sobre el texto que ven los lectores: con cambios sin publicar, la lista sale de la versión publicada y una selección que solo está en los cambios se rechaza ("Ese fragmento aún no está publicado."). En un borrador el panel lo explica y no ofrece nada.                                                         |
| ¿Dónde aparecen en el feed?             | Al final (`feed_position` siguiente al mayor), en el orden del capítulo. Los asigna la base.                                                                                                                                                                                                                                                                                    |
| ¿Se pueden quitar?                      | Sí: "Quitar" en la lista de Quotes del capítulo, con confirmación ("Se borran sus Me gusta y comentarios.", la base los borra en cascada). No se editan: se quita y se crea otro.                                                                                                                                                                                               |
| ¿Cómo se guardan negrita y cursiva?     | **Marcas dentro del texto, solo en libros propios** (decidido el 2026-12-19): `**negrita**` y `*cursiva*` (`***ambas***`). Los clásicos se muestran tal cual: usan `***` para ocultar nombres ("la señora de***").                                                                                                                                                              |
| ¿Qué cuenta como marca?                 | Una marca abre si la sigue un carácter que no es espacio y cierra si la precede uno, dentro del mismo párrafo. Una marca sin pareja se muestra tal cual. Función pura `parseInlineMarks` (con pruebas) que usan el lector, el editor y los Quotes.                                                                                                                              |
| ¿Y los Quotes, las citas y el recuento? | Los Quotes y la lista de fragmentos usan el texto **sin asteriscos** (como compara la base, ver "Resultado del bloque 5"). Citar ya copia el texto que ve el lector. El recuento de palabras no cambia de regla (tramos sin espacios): `**hola**` sigue siendo una palabra.                                                                                                     |

### Comportamiento (parte 2)

**Formato en el editor**

- "Negrita" y "Cursiva" dejan de estar deshabilitados: rodean la selección con `**` o `*`
  (sin tomar los espacios de los extremos); si ya está rodeada por esa marca, la quitan;
  sin selección, insertan la pareja y dejan el cursor en medio. Devuelven el foco al
  texto.
- El aviso de marcas de formato sigue para lo que el lector no interpreta (`__`,
  `_cursiva_`, `#` al inicio de línea); `**` y `*` con pareja ya no avisan.
- El lector de un libro propio muestra `<strong>` y `<em>`; el de un clásico, el texto tal
  cual.

**Panel "Fragmentos para Quotes" (Estudio)**

- **Borrador:** "Los Quotes se eligen cuando el capítulo está publicado."
- **Publicado:** la lista de párrafos de hasta 280 caracteres de la versión publicada (sin
  los que ya son Quotes), con casillas. "Usar la selección" añade a la lista, marcado, el
  fragmento seleccionado en el editor (deshabilitado sin selección válida, con el motivo a
  la vista). "Crear Quotes seleccionados" (con el número) crea exactamente los marcados,
  en una transacción; después, `updateTag` del catálogo (el feed los muestra al momento).
- **Quotes de este capítulo:** su texto, el aviso si el fragmento ya no se encuentra y
  "Quitar" con confirmación en línea (foco en "Cancelar"; al quitar, el foco va al aviso).

**Lector y feed**

- El lector pone un ancla `quote-<id>` en el párrafo que contiene cada Quote encontrado y
  lo resalta al llegar desde el feed ("Llegaste aquí desde este Quote"), como hoy.
- Un Quote no encontrado muestra el aviso en el feed y en sus comentarios; su enlace va al
  capítulo sin ancla.

### Mensajes de error (parte 2)

| Error                   | Mensaje                                                   |
| ----------------------- | --------------------------------------------------------- |
| `jf_not_published`      | "Los Quotes se eligen cuando el capítulo está publicado." |
| `jf_fragment_not_found` | "Ese fragmento aún no está publicado."                    |
| `jf_duplicate_quote`    | "Ese fragmento ya es un Quote."                           |
| `jf_invalid_quote`      | "Un Quote admite de 1 a 280 caracteres."                  |
| `jf_not_owner`, `42501` | "No puedes hacer esto."                                   |

### Datos (parte 2)

- Migración `quotes_desde_el_estudio`:
  - `quotes.missing_since timestamptz` (null: el fragmento está en el capítulo publicado)
    y `unique (chapter_id, text)` (un fragmento no se repite en el mismo capítulo).
  - `private.fragment_in_blocks(blocks, fragment, strip_marks)`: ¿algún párrafo, estrofa o
    bloque `quote` contiene el fragmento? Con `strip_marks` (libros propios) compara sin
    asteriscos.
  - `create_quotes(chapter_id, texts text[])` → ids, `security definer` con las
    comprobaciones explícitas: dueño (`jf_not_owner`), capítulo publicado
    (`jf_not_published`), cada texto recortado de 1 a 280 (`jf_invalid_quote`), presente
    en lo publicado (`jf_fragment_not_found`), sin repetir (`jf_duplicate_quote`);
    `feed_position` consecutivas tras la mayor.
  - Trigger `after update of blocks` en `chapters` (publicar cambios o carga por
    terminal): recalcula `missing_since` de sus Quotes (`security definer`).
  - Políticas de `quotes` por dueño, como las de `chapters`: lectura si el capítulo está
    publicado o es tuyo; borrar si es tuyo. Se retira el permiso de insertar y editar
    directamente: se crea solo con la función.
- `QuoteContext` gana `fragmentMissing`; `queryPublishedChapter` embebe los Quotes
  encontrados del capítulo (`id`, `text`) en la misma petición; el Estudio lee los del
  capítulo con `missing_since`.
- Escrituras: `createQuotes`, `deleteQuote` (RLS) en `studio-writes.ts`; Server Actions
  con rol de autor, validación y `updateTag(CATALOG_TAG)`.

### Criterios de aceptación (parte 2)

- [x] "Crear Quotes seleccionados" crea exactamente los fragmentos marcados y aparecen en
      el feed sin redeploy.
- [x] Desde el feed, "Leer este capítulo" llega al párrafo resaltado.
- [x] Editar y publicar el párrafo de un Quote hace que el feed avise que ya no se
      encuentra; no se puede crear un Quote de un borrador ni de cambios sin publicar.
- [x] Negrita y cursiva se ven en el lector de un libro propio; un clásico con `***` se ve
      igual que antes.
- [x] Otro autor no puede crear ni quitar Quotes de un libro ajeno (lo cubren las pruebas
      SQL de `0004_quotes.sql`: hoy solo hay un autor).

### Pruebas (parte 2)

- **Unitarias:** `parseInlineMarks` (parejas, anidadas, sin pareja,
  espacios, `***` de los clásicos), la inserción de marcas, el aviso de formato, los
  candidatos a Quote y la ubicación de cada Quote en los bloques.
- **Componentes:** botones de formato, panel de fragmentos (lista, selección, crear,
  quitar con confirmación y foco), aviso en el feed, ancla en el lector.
- **SQL** (`0004_quotes.sql`): `create_quotes` (cada error, posiciones, dueño, lector,
  anónimo), `missing_since` al editar y al restaurar el párrafo, políticas por dueño.
- **`pnpm test:db`:** el feed y el lector como anónimo con el campo nuevo.

### Orden de implementación (parte 2)

5. **Base:** migración con sus pruebas SQL, tipos, `fragmentMissing` y el embebido del
   lector.
6. **Negrita y cursiva:** `parseInlineMarks`, lector, botones del editor y aviso.
7. **Quotes desde el Estudio:** panel, acciones, ancla en el lector y aviso en el feed.

### Resultado del bloque 5

- **Migración `quotes_desde_el_estudio`** (`20261220145704`): `missing_since`,
  `unique (chapter_id, text)`, `private.fragment_in_blocks`, `create_quotes`, el trigger
  `chapters_after_blocks_update` y las políticas por dueño, como en "Datos". Se aplicó con
  `pnpm db:run` en una transacción que la registra (el trigger hace `update`, que el MCP
  rechaza).
- **Migración extra `crear_quotes_fuera_de_la_api`** (`20261220145742`): el asesor de
  seguridad avisó `authenticated_security_definer_function_executable` por
  `public.create_quotes`. La función `security definer` pasó a `private` y en `public`
  queda un envoltorio `security invoker` que la llama (solo `authenticated` puede
  ejecutarlo). Después, solo queda el aviso de antes (protección de contraseñas filtradas).
- **Regla de los asteriscos:** en un libro propio la base compara sin **ningún** asterisco
  (`replace(texto, '*', '')`) y no limpia el fragmento que recibe; por eso el texto de un
  Quote de un libro propio no lleva asteriscos, tengan pareja o no. El bloque 7 arma los
  candidatos y la selección con esa misma regla (quitar solo las marcas con pareja no
  basta: quedarían los asteriscos sueltos). Solo el dueño crea Quotes y un libro con dueño siempre es
  propio, así que `create_quotes` compara siempre sin asteriscos; el trigger decide por el
  estante.
- **Datos:** tipos regenerados (`quotes.missing_since`, `create_quotes`). `QuoteContext`
  gana `fragmentMissing`. `queryPublishedChapter` devuelve `PublishedChapterContext`: el
  capítulo con sus Quotes encontrados (`ChapterQuote`: `id`, `text`), en el orden del feed
  y en la misma petición (filtro y orden embebidos en `current.quotes`; PostgREST rechaza
  con `PGRST108` una ruta que no está en el `select`, así que no se ignora en silencio).
  El índice de `unique (chapter_id, text)` cubre la búsqueda por capítulo.
- **Pruebas:** `0004_quotes.sql` (22 casos) y las demás pruebas SQL, todas en verde también
  en el ensayo previo a aplicar; `pnpm check` 714; `pnpm test:db` 53 (los Quotes del
  lector coinciden con los del feed de ese capítulo). Hoy no hay Quotes en la base: la
  comprobación con datos reales del embebido llega con los primeros Quotes del bloque 7.
  `pnpm build` sin errores. Asesores: solo el aviso de antes.

### Resultado del bloque 6

- **`parseInlineMarks`** (`src/lib/domain/inline-marks.ts`): segmentos de texto, negrita
  y cursiva. Una tanda de 1 a 3 asteriscos abre si la sigue algo que no es espacio y
  cierra si la precede; cierra la marca abierta más cercana (`**a *b***` es negrita con
  cursiva dentro). Lo que queda sin pareja, y las tandas de 4 o más, se muestra tal cual.
  No sigue todas las reglas de CommonMark (por ejemplo, `*a **b*` deja `*a *` literal y
  pone en cursiva la `b`): son casos raros y el resultado nunca pierde texto.
- **Lector:** `ChapterContent` recibe `formatted` (`shelf === "mine"`) y pinta `<strong>`
  y `<em>` con `InlineText`; un clásico se ve exactamente como antes (sus `***` de
  nombres ocultos formarían parejas si se interpretaran). Citar no cambia: copia el texto
  seleccionado, que ya no tiene las marcas.
- **Editor:** "Negrita" y "Cursiva" usan `toggleInlineMark`: trabajan línea por línea
  (una marca no cruza párrafos), sin los espacios de los extremos, reconocen las marcas
  dentro o fuera de la selección y combinan las dos (`***`). Si todas las líneas tienen ya
  la marca, la quitan; si no, la añaden donde falta. Lo seleccionado sigue seleccionado y
  el foco vuelve al texto. En conflicto o con una acción en curso se deshabilitan como
  "Diálogo".
- **Aviso de formato:** solo por `__`, `_cursiva_` y `#` al inicio de línea; `**` y `*` ya
  no avisan (tampoco los sueltos: se ven tal cual, como cualquier carácter).
- **Sin cambio:** la vista de solo lectura de un capítulo que el editor no admite sigue
  mostrando el texto fuente, como el editor.
- **Pruebas:** unitarias de `parseInlineMarks` (9) y `toggleInlineMark` (11), el aviso de
  formato, el lector (propio y clásico) y los botones del editor; `pnpm check` 739.

### Resultado del bloque 7

- **Panel "Fragmentos para Quotes"** (`QuotePanel`, lógica en `quote-picker-model.ts`):
  - En un borrador solo dice "Los Quotes se eligen cuando el capítulo está publicado."
  - En un publicado lista los párrafos y estrofas de la versión publicada (la fila del
    capítulo; los cambios sin publicar van aparte) de hasta 280 caracteres, sin
    asteriscos, sin repetir y sin los que ya son Quotes. Si no queda ninguno, lo dice.
  - "Usar la selección" lee la selección del editor desde `ChapterDraftProvider` (el
    editor la comunica con `onSelect`). Está deshabilitado con el motivo a la vista: sin
    selección, si cruza párrafos o si pasa de 280. El fragmento se añade marcado al final
    de la lista; si ya es Quote, lo avisa. Un capítulo que el editor no admite no tiene
    selección: solo ofrece la lista.
  - "Crear Quotes seleccionados (N)" envía lo marcado en el orden de la lista; al crear,
    vacía la selección y el foco va al aviso ("Se crearon N Quotes. Ya están en el
    feed."); si falla, conserva lo marcado y muestra el error.
  - "Quotes de este capítulo": todos, también los perdidos (con el aviso), en el orden
    del feed. "Quitar" abre la confirmación en línea con el foco en "Cancelar"; cancelar
    devuelve el foco al botón; al quitar, el foco va al aviso.
- **Acciones:** `createChapterQuotes` y `removeChapterQuote` validan la entrada
  (`readCreateQuotesInput`: de 1 a 50 textos, normalizados como compara la base y sin
  repetir; `readQuoteRef`), exigen el rol de autor y, si escriben, hacen
  `updateTag(CATALOG_TAG)` y `refresh()`. Un `23505` al crear (otra pestaña creó el
  mismo Quote a la vez) se explica como "Ese fragmento ya es un Quote.". Quitar un Quote
  que ya no existe dice "Este Quote ya no existe." y refresca la lista.
- **Datos:** `BOOK_WITH_STUDIO_CHAPTER` embebe los Quotes del capítulo (`id`, `text`,
  `missing_since`) en el orden del feed, en la misma petición; `createQuotes` (RPC) y
  `deleteQuote` (RLS) en `studio-writes.ts`.
- **Lector:** `quoteAnchors` ubica cada Quote en el primer párrafo, estrofa o bloque
  `quote` que lo contiene, con la regla de la base (sin asteriscos en los libros propios).
  El párrafo lleva un ancla vacía por Quote (`quote-<id>`, puede haber varias) y se
  resalta con `:has(:target)`, con "Llegaste aquí desde este Quote".
- **Feed y comentarios:** `FeedItem` lleva `fragmentMissing`; un Quote perdido muestra
  "No encontramos este fragmento: el párrafo original se editó o se eliminó." y
  "Leer este capítulo" y "Compartir" llevan al capítulo sin ancla (`quoteReadHref`). La
  hoja de comentarios del Quote muestra el mismo aviso (`contextNotice`).
- **Pruebas:** unitarias del modelo del panel (19), `quoteAnchors`, `quoteReadHref` y los
  mensajes nuevos; componentes del panel (con y sin editor), del lector, del feed y de la
  hoja de comentarios; `pnpm test:db` 55 (el anónimo no puede crear ni quitar Quotes);
  `pnpm check` 783; `pnpm build` sin errores.
- **Prueba manual:** el autor creó Quotes, los vio en el feed, llegó al párrafo resaltado,
  editó y publicó el párrafo para ver el aviso y quitó uno; con ella quedó comprobado con
  datos reales el embebido de Quotes del lector. La revisión automatizada a 1440 px y
  390 px sigue pendiente (el MCP de Playwright no conecta).

## Asistente Claude: más adelante

Sin fecha y fuera de esta spec. Mientras tanto la maqueta conserva sus piezas
deshabilitadas ("Disponible pronto"): la barra "Claude sobre la selección" (Reescribir,
Continuar desde aquí, Más emotivo, Convertir en Quote) y el panel "Asistente Claude"
(Continuar la escena, Ideas de giro, Mejorar diálogo, Ortografía y ritmo y la petición
libre). Si se retoma, necesitará su propia spec con estas condiciones: llamadas solo desde
el servidor con la clave en una variable de entorno del servidor, rol de autor y límite de
uso en cada llamada, el texto solo se envía cuando el autor pulsa una acción, y una
propuesta nunca se inserta sin que el autor la acepte.

## Decisiones y desviaciones

- 2026-12-19: editor de texto simple, cambios pendientes para lo publicado y libros
  ocultos hasta publicar (decisiones del autor).
- 2026-12-19: el asistente Claude queda para más adelante; el autor escribe con su
  suscripción de Claude y pega el texto (decisión del autor). La parte 2 queda en Quotes y
  formato.
- 2026-12-20: parte 2 terminada; la spec queda implementada.
