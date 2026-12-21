# 0009 · Cola de moderación

- **Estado:** Implementada (2026-12-20)
- **Fecha:** 2026-12-20
- **Depende de:** 0002 (reportes, `hidden_at` y ocultado automático), 0003 (sesión, rol de
  autor, borrar comentarios e hilos), 0004 (Estudio).

## Problema

Los lectores reportan comentarios e hilos, y con 3 reportes de personas distintas la base
los oculta (spec 0002). Pero el autor no tiene dónde verlos: lo ocultado desaparece de las
listas públicas y los reportes solo se leen en el SQL Editor (spec 0003, "Moderación del
autor"). Un comentario injustamente ocultado se queda oculto para siempre, y uno con 1 o 2
reportes pasa desapercibido hasta que llega el tercero.

## Alcance

**Incluye:**

- Una pantalla del Estudio, `/estudio/moderacion`, con dos secciones: **Ocultos** primero
  (lo que ocultaron los reportes) y **Reportados** después (visibles, con 1 o 2 reportes).
- Para cada elemento: qué es (comentario, respuesta o hilo), su texto, quién lo escribió,
  dónde está (libro, capítulo, Quote o hilo, con enlace), cuándo se escribió, cuántos
  reportes tiene y cuándo llegó el último.
- Acciones: **Volver a mostrar** (solo ocultos: quita `hidden_at` y descarta sus
  reportes), **Descartar reportes** (solo reportados: los borra y el elemento sigue
  visible) y **Borrar** (los dos: borra el comentario o hilo con sus respuestas).
- Un enlace "Moderación" en la cabecera del Estudio con el número de elementos pendientes.
- Una vista `moderation_queue` (`security_invoker`) que arma la cola en una sola consulta.

**No incluye:**

- Motivos del reporte: la interfaz de reportar no los pide (spec 0003), así que no hay qué
  mostrar. La columna `reports.reason` sigue disponible.
- Avisar al autor por correo o en el sitio cuando llega un reporte.
- Mostrarle a quien escribió un comentario oculto que está "oculto mientras se revisa": hoy
  lo oculto no aparece en las listas públicas para nadie (se leen con caché como anónimo).
  La spec 0006 lo hizo solo para los Quotes; para los comentarios sigue pendiente.
- Ocultar a mano desde la pantalla, sin reportes (el autor ya puede borrar desde la lista).
- Saber quién reportó: la pantalla solo muestra el número.
- La moderación por dueño del libro (fase 3): por ahora la cola es del rol `author`.

## Comportamiento

### Entrada

- La cabecera del Estudio (`StudioHeader`, en el capítulo y en el estado vacío) muestra el
  enlace "Moderación" y, si hay pendientes, su número: "Moderación · 3". El número cuenta
  ocultos y reportados.
- `/estudio/moderacion` vive bajo el layout del Estudio: solo el autor llega (`proxy.ts`,
  el layout y RLS, como el resto del Estudio). Tiene un enlace "Volver al Estudio".

### La pantalla

- Título "Moderación". Debajo, dos secciones con su número:
  - **Ocultos (N)**: ordenados por número de reportes y luego por el último reporte, el
    más reciente primero (los que ya no tienen reportes, al final). Texto de ayuda: "Se ocultaron con 3 reportes. Nadie más los ve hasta que decidas."
  - **Reportados (N)**: con 1 o 2 reportes, aún visibles; ordenados por número de reportes
    y luego por el último reporte.
- Si una sección está vacía no se muestra. Si las dos lo están: "No hay nada que revisar."
- Cada elemento es una tarjeta con:
  - Tipo y lugar: "Comentario en _El título_ · Capítulo 3", "Respuesta en _El título_",
    "Comentario en un Quote de _El título_", "Comentario en el hilo «Tema» de _El título_",
    "Hilo en _El título_". El lugar es un enlace a donde vive (`routes.chapterComments`,
    `routes.quoteComments`, `routes.thread` o `routes.book`); si está oculto, la tarjeta
    lo advierte: "Oculto: no aparece en esa página".
  - Nombre público y `@usuario` de quien lo escribió (o solo el nombre si no tiene
    `@usuario`).
  - El texto completo (un hilo muestra tema y cuerpo; un comentario con cita muestra la
    cita encima, como en la lista).
  - "Escrito el …" y "3 reportes · el último el 20 dic 2026, 10:00" (con
    `<time dateTime>`, en la hora de Lima).
  - Acciones a la derecha (abajo en móvil).
- La cola muestra como máximo 50 elementos (ocultos primero). Si hay más, al final: "Hay
  más elementos. Resuelve estos para ver los siguientes."

### Acciones

| Acción             | Dónde      | Qué hace                                                                                                | Mensaje al terminar             |
| ------------------ | ---------- | ------------------------------------------------------------------------------------------------------- | ------------------------------- |
| Volver a mostrar   | Ocultos    | Borra sus reportes y luego pone `hidden_at = null`. Vuelve a aparecer en su lista pública.              | "Volvió a mostrarse."           |
| Descartar reportes | Reportados | Borra sus reportes. El elemento no cambia.                                                              | "Reportes descartados."         |
| Borrar             | Las dos    | Pide confirmar en línea ("¿Borrar este comentario? También se borran sus respuestas.") y lo borra todo. | "Comentario borrado." / "Hilo…" |

- Al terminar, la tarjeta sale de la lista, el mensaje se anuncia (`role="status"`) y el
  número de la sección y de la cabecera se actualiza.
- **Volver a mostrar** borra los reportes primero: si el segundo paso fallara, el elemento
  sigue oculto (y en la cola, que lista todo lo oculto aunque ya no tenga reportes) y se
  puede repetir. Al revés, quedaría visible con 3 reportes viejos.
- Los reportes descartados se borran de verdad: quien reportó puede volver a reportar si
  lo vuelve a ver mal (la regla "una vez por persona" es sobre reportes vigentes).
- Si el elemento ya no existe (lo borró su dueño mientras tanto) o ya se resolvió en otra
  pestaña: "Ya no está pendiente." y la tarjeta sale de la lista.
- Cada acción invalida la caché pública del lugar (`commentsTag` del destino; `threadsTag`
  del libro si es un hilo o un comentario de hilo), como al borrar desde la lista.

## Datos

### Vista `public.moderation_queue`

`security_invoker = true`: corre con los permisos de quien consulta, así que RLS de
`reports`, `comments`, `threads`, `books`, `chapters` y `profiles` se aplica tal cual.
Además filtra `(select private.is_author())`: un lector con sesión no ve nada (sin el
filtro vería sus propios comentarios ocultos, con 0 reportes).

Una fila por elemento pendiente: lo que tiene reportes **o** está oculto.

| Columna            | Tipo          | De dónde                                                               |
| ------------------ | ------------- | ---------------------------------------------------------------------- |
| `kind`             | `text`        | `'comment'` o `'thread'`                                               |
| `id`               | `uuid`        | `comments.id` o `threads.id`                                           |
| `body`             | `text`        | el texto                                                               |
| `topic`            | `text`        | tema del hilo (`null` en comentarios)                                  |
| `citation_text`    | `text`        | cita del comentario (`null` si no tiene o es un hilo)                  |
| `is_reply`         | `boolean`     | `parent_id is not null` (`false` en hilos)                             |
| `writer_name`      | `text`        | `profiles.display_name`                                                |
| `writer_username`  | `text`        | `profiles.username`                                                    |
| `created_at`       | `timestamptz` | del elemento                                                           |
| `hidden_at`        | `timestamptz` | del elemento                                                           |
| `report_count`     | `integer`     | `count(reports)` del destino                                           |
| `last_reported_at` | `timestamptz` | `max(reports.created_at)`; `null` si está oculto sin reportes          |
| `book_slug`        | `text`        | libro del lugar (directo, por el capítulo, por el Quote o por el hilo) |
| `book_title`       | `text`        | ídem                                                                   |
| `chapter_number`   | `integer`     | si el comentario es de un capítulo                                     |
| `quote_id`         | `uuid`        | si es de un Quote                                                      |
| `thread_id`        | `uuid`        | hilo del comentario, o el propio hilo                                  |
| `thread_topic`     | `text`        | tema del hilo del comentario                                           |

- `revoke all ... from anon, authenticated, public`; `grant select ... to authenticated`.
  Los tipos generados la incluyen en `Views`; `src/lib/data/moderation-mappers.ts` la
  convierte en una unión discriminada del dominio (`ModerationItem`: `comment` | `thread`,
  con su `ModerationPlace`) y rechaza filas incoherentes (p. ej. un comentario sin lugar).
- Los reportes se agregan con `group by comment_id` / `thread_id` (índices
  `reports_comment_idx` y `reports_thread_idx`). Lo oculto se busca con índices parciales
  nuevos `comments (hidden_at) where hidden_at is not null` y lo mismo en `threads`:
  pequeños (solo lo oculto) y sin costo para el resto de las escrituras.
- El plan se revisa con `explain analyze` como autor tras aplicar la migración.

### Consultas (`src/lib/data/moderation-queries.ts`, con la sesión, sin caché)

- `queryModerationQueue(client)`: `select` de las columnas de la tabla (sin `*`), orden
  `is_hidden desc` (la vista lo expone para ordenar: PostgREST no ordena por expresiones),
  luego `report_count desc`, `last_reported_at desc nulls last` (desempate por `id`),
  `limit 51` para saber si hay más.
- `queryModerationCount(client)`: `select("id", { count: "exact" }).limit(0)`.
- Expuestas en `src/lib/data/moderation.ts` (`getModerationQueue`, `getModerationCount`),
  como `studio.ts`.

### Escrituras

- `dismissReports(client, target)` (`moderation-writes.ts`): `delete` en `reports` por
  `comment_id` o `thread_id` (política "reportes: el autor los borra al resolver").
  Devuelve cuántos borró.
- `unhideComment` (`community-writes.ts`) y `unhideThread` (`thread-writes.ts`):
  `update({ hidden_at: null })` solo si estaba oculto, y devuelven el destino o el libro
  para invalidar la caché (como fijar o borrar); `missing` si no existe o ya estaba
  visible. Lo valida el trigger (`jf_author_only` para quien no es autor).
- Borrar reutiliza las escrituras de 0003: `deleteComment` (`community-writes.ts`) y
  `deleteThread` (`thread-writes.ts`).
- Sin funciones nuevas en la API: las tres acciones ya están permitidas al autor por RLS y
  los triggers.

### Dominio (`src/lib/domain/types.ts`)

- `ModerationItem`, `ModerationPlace` (`book` | `chapter` | `quote` | `thread`) y
  `ModerationQueue` (`hidden`, `reported`, `hasMore`) y `ModerationTarget`. La separación
  en secciones (`splitModerationQueue`), el límite y la lectura del destino de una acción
  (`parseModerationTarget`) van en `src/lib/domain/moderation.ts`; los textos
  ("Comentario en…", "3 reportes"), en `src/features/moderation/moderation-model.ts`.
  Los dos con pruebas.

## Seguridad

- Tres barreras como el resto del Estudio: `proxy.ts` (404 a quien no es autor), el layout
  y la base (la vista filtra `is_author()`, RLS de cada tabla).
- Las Server Actions (`src/features/moderation/moderation-actions.ts`) validan el destino
  del formulario (`kind` ∈ {`comment`, `thread`} y un UUID) con `parseModerationTarget`,
  comprueban la sesión y el rol con `getViewer()` antes de escribir, y nunca confían en la sección de la
  que viene la acción: "Volver a mostrar" en algo visible solo borra sus reportes.
- `anon` no tiene `select` sobre la vista; `authenticated` sin rol de autor recibe 0 filas
  (prueba SQL y `pnpm test:db`).

## Accesibilidad

- Encabezados: `h1` "Moderación"; `h2` por sección con su número; cada tarjeta es un
  `<article>` con un `h3` (tipo y lugar) que la nombra (`aria-labelledby`).
- Los botones dicen qué hacen sobre qué: nombre accesible "Volver a mostrar el comentario
  de Ana" (el texto visible es "Volver a mostrar"). El nombre siempre empieza por el texto
  visible (WCAG 2.5.3): "Descartar reportes del hilo de Beto".
- Borrar confirma en línea con `ConfirmStrip` (foco a "Cancelar"; Escape cancela).
- Cuando una tarjeta sale, el foco va al `h3` de la siguiente de su sección (o de la
  anterior, si era la última); si la sección se queda vacía, al `h2` de la otra sección;
  si no queda nada, al mensaje "No hay nada que revisar." (con `tabIndex={-1}`).
- El enlace "Moderación · 3" tiene nombre accesible "Moderación, 3 pendientes".
- Áreas táctiles de 44 px y contraste AA; en móvil las acciones van debajo del texto.

## Criterios de aceptación

- [x] Un comentario oculto por 3 reportes aparece en "Ocultos" con su texto, autor, lugar y
      número de reportes.
- [x] Un comentario con 1 o 2 reportes aparece en "Reportados" y sigue visible en su lista.
- [x] Un hilo oculto o reportado aparece con su tema y su cuerpo.
- [x] "Volver a mostrar" lo devuelve a su lista pública y lo saca de la cola; sus reportes
      ya no existen.
- [x] "Descartar reportes" lo saca de la cola sin cambiar nada más.
- [x] "Borrar" lo borra con sus respuestas, tras confirmar.
- [x] Un lector con sesión y un anónimo no leen la cola (prueba SQL y `pnpm test:db`).
- [x] Un lector no puede volver a mostrar algo oculto ni descartar reportes (prueba SQL).
- [x] La cabecera del Estudio muestra el número de pendientes.
- [x] Sin pendientes, la pantalla dice "No hay nada que revisar.".
- [x] El foco nunca se pierde al resolver un elemento.

## Pruebas

- **Unitarias:** `moderation-model.ts` (secciones, orden, textos del lugar y de los
  reportes) y `moderation-mappers.ts` (filas válidas, lugar incoherente, tipos
  desconocidos).
- **Componentes:** la cola (secciones, vacío, "hay más"), cada acción (mensaje, la tarjeta
  sale, foco a la siguiente, a la otra sección o al vacío), confirmar borrar y su error.
- **SQL** (`supabase/tests/0009_moderacion.sql`): la vista como autor (ocultos,
  reportados, oculto sin reportes, lugar de cada tipo), como lector (0 filas, incluso con
  un comentario propio oculto) y como anónimo (sin permiso); volver a mostrar y descartar
  como autor y rechazados como lector.
- **`pnpm test:db`:** el anónimo no lee la vista ni borra reportes.
- **Manual (autor):** necesita reportes de otras cuentas (el autor no puede reportarse);
  se preparan en el SQL Editor con `pnpm db:run` y un archivo que se deshace solo, o con
  dos cuentas de prueba.

## Preparación para la fase 3

La vista filtra por `is_author()`. Cuando cada dueño modere lo de sus libros, el filtro
pasará a `books.owner_id = auth.uid()` (como `private.can_manage_chapter` en 0004), junto
con las políticas de `comments`, `threads` y `reports`.

## Orden de implementación

1. **Base:** migración (vista e índices parciales) con su prueba SQL, tipos, dominio,
   mappers, consultas y escrituras con `pnpm test:db`.
2. **Pantalla y acciones:** `/estudio/moderacion`, tarjetas, acciones, foco y el enlace
   con el número en la cabecera del Estudio.

### Resultado del bloque 1

- **Migración `cola_de_moderacion`** (`20261220211402`): la vista `moderation_queue`
  (`security_invoker`, filtra `is_author()`; `select` solo para `authenticated`) y los
  índices parciales `comments_hidden_idx` y `threads_hidden_idx`. Se ensayó con su prueba
  en una transacción revertida antes de aplicarla con el MCP. `explain analyze` como
  autor: menos de 1 ms; con tablas tan pequeñas Postgres las lee enteras.
- **Tipos:** `moderation_queue` en `Views` de `database.types.ts` (todas sus columnas
  pueden ser `null` según los tipos generados; `toModerationItem` exige lo que la vista
  garantiza y rechaza filas incoherentes).
- **Código:** tipos del dominio, `src/lib/domain/moderation.ts`, `moderation-mappers.ts`,
  `moderation-queries.ts`, `moderation-writes.ts`, `moderation.ts` (sesión, sin caché) y
  `unhideComment` / `unhideThread`. Aún no los usa ninguna pantalla: los usa el bloque 2.
- **Pruebas:** `0009_moderacion.sql` (17 casos) y las demás pruebas SQL en verde;
  `pnpm check` 856; `pnpm test:db` 67 (el anónimo no lee ni cuenta la cola, ni descarta
  reportes, ni vuelve a mostrar). Asesores: los avisos de antes y los dos índices nuevos
  "sin usar" (no hay nada oculto todavía).

### Resultado del bloque 2

- **Pantalla `/estudio/moderacion`** (`ModerationQueueView`): secciones "Ocultos" y
  "Reportados" con su número, tarjetas con el lugar enlazado, el aviso de oculto, quién y
  cuándo, la cita o el tema, el texto y los reportes; "No hay nada que revisar." y el aviso
  de que hay más.
- **Acciones** (`moderateItem`, `moderation-actions.ts`): valida la petición
  (`readModerationRequest`), exige el rol de autor con `readAuthorSession` (como el
  Estudio; tres operaciones nuevas con su mensaje en `studio-errors.ts`), escribe con la
  sesión, invalida la caché del lugar si cambió algo público y termina con `refresh()`.
  La tarjeta sale en cuanto responde; cuando llega la cola nueva del servidor, manda esa
  (si el elemento sigue pendiente, vuelve a aparecer).
- **Cabecera del Estudio:** "Moderación · N" en el capítulo y en el estado vacío
  (`StudioModerationLink`, con `Suspense`: mientras llega el número, el enlace sin él; si
  la base falla, se registra y el enlace sigue sin número). `StudioHeader` tiene un hueco
  `nav` para él.
- **Pruebas:** modelo (petición, títulos y enlaces de cada lugar, quién, reportes,
  acciones y sus nombres, preguntas, mensajes, foco y el enlace), componentes de la cola
  (contenido, vacío, hay más, cada acción con su mensaje y su foco, cancelar el borrado,
  ya no pendiente, error, la cola nueva del servidor) y del enlace. `pnpm check` 892;
  `pnpm build` sin errores (`/estudio/moderacion` dinámica).
- **Prueba manual:** el autor la hizo con reportes de prueba (4 cuentas
  `@moderacion.test` creadas en el SQL Editor, con 2 ocultos y 3 reportados en
  _Tradiciones peruanas_, porque su libro aún no tiene capítulos publicados; se borran
  con las cuentas).
- **Pendiente:** la revisión sistemática a 1440 px y 390 px con teclado (el MCP de
  Playwright no conecta) y las pruebas E2E cuando se instale Playwright.

## Decisiones y desviaciones

- 2026-12-20: cola con ocultos y reportados, en ese orden; acciones volver a mostrar,
  descartar reportes y borrar (decisiones del autor).
- 2026-12-20: una vista `security_invoker` en vez de una función: RLS sigue mandando, la
  consulta es una sola y los tipos se generan solos. Volver a mostrar son dos escrituras
  (borrar reportes y luego `hidden_at`) en ese orden para que un fallo a medias deje el
  elemento oculto y en la cola, nunca visible con reportes viejos.
- 2026-12-20 (bloque 1): los ocultos se ordenan como los reportados (número de reportes y
  luego el último), no solo por el último reporte: es un único orden en la consulta y casi
  todos los ocultos tienen 3 reportes, así que en la práctica manda el último.
- 2026-12-20 (bloque 1): el conteo usa un GET con `limit(0)` y no `head: true`: la
  respuesta HEAD no tiene cuerpo y un error llegaba sin código (lo detectó
  `pnpm test:db`).
- 2026-12-20 (bloque 1): volver a mostrar vive junto a fijar y borrar
  (`community-writes.ts`, `thread-writes.ts`) para reutilizar cómo leen el destino que hay
  que invalidar.
- 2026-12-20 (bloque 2): fechas exactas ("el último el 20 dic 2026, 10:00") en vez de
  relativas ("hace 2 horas"): no dependen del reloj al renderizar y salen iguales en el
  servidor y en el cliente.
- 2026-12-20 (bloque 2): si la tarjeta resuelta era la última de su sección pero quedan
  otras antes, el foco va a la anterior (la spec solo preveía la siguiente o la otra
  sección).
- 2026-12-20 (bloque 2): los botones dicen "Descartar reportes del…" y no "Descartar los
  reportes del…", para que el nombre accesible contenga el texto visible (WCAG 2.5.3).
