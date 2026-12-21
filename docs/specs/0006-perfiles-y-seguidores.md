# 0006 · Perfiles y seguidores

- **Estado:** Implementada (2026-12-21)
- **Fecha:** 2026-12-16
- **Fase:** 2 · Comunidad
- **Depende de:** 0002 (esquema), 0003 (sesión), 0004 (Quotes del Estudio,
  `fragment_in_blocks`, `missing_since`), 0008 (`@usuario`, registro), 0009 (cola de
  moderación).

## Problema

Los lectores quieren guardar y compartir las frases que los marcaron, y seguir a otras
personas para descubrir lecturas a través de ellas. Hoy solo el autor crea Quotes (desde el
Estudio), la pantalla Citar tiene "Publicar" deshabilitado y no hay perfiles públicos: el
`@usuario` existe desde la spec 0008, pero no lleva a ninguna parte.

## Alcance

**Incluye:**

- Perfil público en `/@usuario` con nombre, `@usuario`, biografía, seguidores, seguidos y
  los Quotes de la persona.
- Editar el perfil: biografía y cambiar el `@usuario` (como mucho una vez cada 30 días).
- Seguir y dejar de seguir (en una dirección, sin aprobación) y las listas de seguidores y
  seguidos.
- Publicar un Quote desde Citar, con su color y una nota opcional; borrar los propios.
- La pestaña **Siguiendo** del feed de Quotes: los Quotes de las personas que sigues.
- Moderar los Quotes de lectores como los comentarios: reportar, ocultar con 3 reportes y
  revisarlos en la cola de moderación (spec 0009).
- Que el nombre de quien escribe un comentario, un hilo o un Quote enlace a su perfil.

**No incluye:**

- El feed **Para ti** y los géneros favoritos (spec 0007, que es quien los usa).
- Notificaciones, mensajes privados, bloquear o silenciar.
- Perfiles privados: en esta fase todos los perfiles son públicos.
- Redirigir un `@usuario` viejo al nuevo tras un cambio (decisión del autor: el enlace
  viejo da 404 y el nombre queda libre).
- Fotos de perfil: se siguen usando las iniciales.
- "Compartir en redes como imagen" (sigue deshabilitado).
- Que los lectores publiquen libros (fase 3).

## Comportamiento

### Perfil (`/@usuario`)

- Next usa las carpetas con `@` para rutas paralelas, así que la ruta real es
  `/perfil/[usuario]` y `next.config.ts` reescribe `/@:usuario` (y sus listas) hacia ella.
  `routes.profile(username)` construye `/@usuario`.
- Cabecera: iniciales, nombre, `@usuario`, biografía (si tiene), "N seguidores" y "N
  seguidos" (enlaces a sus listas) y el botón Seguir / Siguiendo. En el perfil propio, en
  vez del botón, "Editar perfil".
- Contenido: sus Quotes visibles, del más nuevo al más antiguo, de 20 en 20 con "Ver más".
  Cada Quote: el fragmento en su color, libro y capítulo (enlace al fragmento), la nota si
  tiene, la fecha y los Me gusta. El dueño ve "Borrar"; los demás, "Reportar".
- Estado vacío: "Todavía no publicó ningún Quote." (en el propio: "Todavía no publicaste
  ningún Quote. Selecciona una frase mientras lees para citarla.").
- Un `@usuario` que no existe, o una cuenta que aún no eligió el suyo, da 404.

### Seguidores y seguidos

- `/@usuario/seguidores` y `/@usuario/siguiendo`: lista con iniciales, nombre y `@usuario`
  (enlace a su perfil), de la más reciente a la más antigua, de 30 en 30 con "Ver más".
- Vacías: "Todavía nadie sigue a {nombre}." / "{nombre} todavía no sigue a nadie."

### Seguir

- Seguir es inmediato; el botón pasa a "Siguiendo" con `aria-pressed="true"` y el número de
  seguidores se actualiza. Volver a pulsarlo deja de seguir (sin confirmar).
- Sin sesión, "Seguir" es un enlace a entrar que vuelve al perfil (`?siguiente=`).
- Una cuenta sin `@usuario` no puede seguir: va a "Completa tu cuenta" (spec 0008).
- Límite: 100 seguimientos nuevos por hora ("Vas muy rápido. Espera un momento.").

### Editar el perfil (`/cuenta/perfil`)

- **Biografía:** hasta 160 caracteres, con contador; vacía se guarda como sin biografía.
  Las reglas de enlaces de los comentarios aplican (máximo 2; cuentas de menos de 24 horas,
  ninguno).
- **`@usuario`:** se puede cambiar si pasaron 30 días desde que se eligió o cambió por
  última vez. Si no, el campo se muestra deshabilitado con "Podrás cambiarlo el {fecha}.".
  Antes de guardar se avisa: "Los enlaces a @viejo dejarán de funcionar y otra persona
  podrá usar ese nombre." Las reglas son las de 0008, más una lista de nombres reservados.
- El menú de usuario suma "Tu perfil" (a `/@usuario`); "Editar perfil" está en la página
  del perfil propio.

### Publicar un Quote (Citar)

- En Citar, "Publicar en {SITE_NAME}" se habilita con sesión. Sin sesión es un enlace a
  entrar que vuelve a Citar con el mismo fragmento.
- Publica el fragmento, el color elegido y "Tu comentario" como **nota** del Quote (opcional,
  hasta 280 caracteres, con las reglas de enlaces de los comentarios).
- La base comprueba que el fragmento está en el capítulo publicado (como los Quotes del
  Estudio) y que la persona no lo publicó ya: "Ya publicaste este Quote.".
- Límite: 5 por minuto y 30 por hora, como los comentarios.
- Al publicar: "Quote publicado." con un enlace "Ver en tu perfil".
- Un Quote no se edita (si cambia el texto, deja de ser una cita); su dueño lo borra con
  confirmación en línea. El autor también puede borrar cualquiera.
- Si el autor edita el capítulo y el fragmento desaparece, el Quote se queda con el aviso
  de 0004 ("ya no se puede encontrar porque el párrafo original fue editado o eliminado").

### Llegar al fragmento

- Los Quotes del autor siguen enlazando a su ancla del lector (`routes.chapterAtQuote`).
- Los Quotes de lectores enlazan al capítulo con un fragmento de texto del navegador
  (`#:~:text=…`, `routes.chapterAtText`): el navegador baja hasta la frase y la resalta.
  No muestra "Llegaste aquí desde este Quote": esas anclas salen del catálogo en caché, y
  añadir las de cada lector obligaría a invalidar todo el catálogo con cada Quote.

### Feed Siguiendo (`/quotes/siguiendo`)

- Las pestañas del feed pasan a ser **Para ti** (lo de hoy: los Quotes que el autor
  destaca), **Siguiendo** y **Este libro**. Siguiendo es una ruta propia (necesita la
  sesión y no se guarda en caché).
- Muestra los Quotes visibles de las personas que sigues, del más nuevo al más antiguo, de
  20 en 20, con quién lo publicó (enlace a su perfil) y su nota.
- Sin sesión: "Entra para ver los Quotes de las personas que sigues." con el enlace a
  entrar. Sin seguir a nadie: "Todavía no sigues a nadie. Encuentra lectores en los
  comentarios y en los Quotes."
- Los Quotes de lectores no entran en Para ti ni en Este libro (los ordenará la spec 0007).

### Moderación

- "Reportar" en los Quotes ajenos, con la misma confirmación y mensajes que los comentarios
  (spec 0003). Con 3 reportes de personas distintas se ocultan.
- Un Quote oculto desaparece del perfil, de Siguiendo y de su página (`/quotes/[id]` da
  404), salvo para su dueño y el autor.
- La cola de moderación (0009) incluye los Quotes: "Quote de {libro} · Capítulo N" con el
  fragmento y la nota; volver a mostrar, descartar reportes y borrar funcionan igual.

### Nombres que enlazan al perfil

- En comentarios, respuestas, hilos y Quotes, el nombre de quien escribe es un enlace a su
  perfil si tiene `@usuario`; si no (cuentas anteriores a 0008 sin completar), texto.

## Datos

### Migración 1 · Perfiles y seguir

| Tabla                        | Cambio                                                                                                                                                                                                                                                                    |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `profiles`                   | `bio text` (`null` o 1–160 caracteres; el trigger recorta y guarda `null` si queda vacía; reglas de enlaces). `username_changed_at timestamptz`: la pone el trigger al elegir o cambiar el `@usuario` (en el registro y al completar la cuenta también).                  |
| `follows`                    | Nueva: `follower_id`, `followee_id` (→ `profiles`, `on delete cascade`), `created_at`. Clave primaria `(follower_id, followee_id)`; `check (follower_id <> followee_id)`; índices `(followee_id, created_at desc)` y `(follower_id, created_at desc)`.                    |
| `private.reserved_usernames` | Nueva (sin acceso desde la API): `admin`, `administrador`, `soporte`, `ayuda`, `moderacion`, `moderador`, `sistema`, `root`, `oficial`, `staff`, `equipo`, `autor`, y rutas: `libros`, `quotes`, `estudio`, `entrar`, `registro`, `recuperar`, `cuenta`, `perfil`, `api`. |

- `profiles_before_update`: cambiar un `@usuario` ya elegido exige `username_changed_at`
  de hace 30 días o más (`jf_username_recent`); uno reservado da `jf_username_reserved`
  (también en el registro). Las cuentas que ya tienen un nombre reservado lo conservan.
- El nombre del sitio no va en la base (la regla de `SITE_NAME`): lo rechaza
  `validateUsername` en la app, derivado de `SITE_NAME`.
- Permisos: `update (bio)` para `authenticated`. La lectura no cambia: `profiles` ya se
  concede entera a `anon` y `authenticated`, así que `bio` y `username_changed_at` son
  públicas (la segunda es un dato de poco riesgo: la página de editar muestra cuándo se
  podrá cambiar).
- `follows`: RLS de lectura pública; insertar solo `follower_id = auth.uid()`; borrar solo
  el `follower_id`. Trigger: nadie se sigue a sí mismo (`jf_cannot_follow_self`, además del
  `check`), quien sigue debe tener `@usuario` (`jf_username_required`) y el seguido también
  (`jf_target_unavailable`); límite de 100 por hora (`jf_rate_limited`, el código de los
  comentarios). Una biografía de más de 160 caracteres da `jf_invalid_bio`.

### Migración 2 · Quotes de lectores

| Tabla     | Cambio                                                                                                                                                                                                                                                                                                                                                        |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `quotes`  | `owner_id uuid not null` (→ `profiles`, `on delete cascade`; los existentes pasan al dueño del libro o, en los clásicos, al autor), `color text not null default 'vino'` (`vino` \| `verde-azulado` \| `indigo`), `note text` (`null` o 1–280), `hidden_at timestamptz`. `feed_position` pasa a ser opcional: solo la tienen los Quotes que el autor destaca. |
| `quotes`  | La unicidad `(chapter_id, text)` pasa a `(owner_id, chapter_id, text)`: dos personas pueden citar la misma frase, nadie la misma dos veces. Índices `(owner_id, created_at desc)` y parcial `(hidden_at) where hidden_at is not null`.                                                                                                                        |
| `reports` | `quote_id` (→ `quotes`, `on delete cascade`); el `check` de destino único pasa a tres columnas; único `(reporter_id, quote_id)`; índice por `quote_id`. Los triggers de reportes cubren los Quotes (no se reporta lo propio; con 3 se ocultan).                                                                                                               |

- `public.publish_quote(p_chapter_id, p_text, p_color, p_note) returns uuid`
  (`security definer`, solo `authenticated`): sesión con `@usuario`, capítulo publicado,
  fragmento en el texto publicado (`private.fragment_in_blocks`, como `create_quotes`),
  color válido, nota válida (longitud y enlaces), límites 5/min y 30/h, sin repetir
  (`jf_duplicate_quote`). Sin `feed_position`.
- `create_quotes` (Estudio) pone `owner_id = auth.uid()` y sigue dando `feed_position`.
- La migración rellena `owner_id` con un `update`: se aplica con `pnpm db:run` y se
  registra en `schema_migrations` (el MCP rechaza `update`).
- RLS de `quotes`: leer si el capítulo es visible y (`hidden_at is null` o es el dueño o el
  autor); borrar el dueño, quien gestiona el libro (`can_manage_chapter`, como hoy) y, si
  no está destacado, el autor; `update (hidden_at)` solo el autor. Insertar, solo por las
  funciones.
- `public.following_quotes(p_limit, p_before, p_before_id)` (migración 3,
  `quotes_de_seguidos`): las filas del feed Siguiendo (ver "Consultas").
- `moderation_queue` (0009) suma los Quotes: `kind = 'quote'`, `body` = fragmento, nueva
  columna `note`, lugar `chapter`.

### Consultas

- **Perfil** (`profile-queries.ts`, caché como anónimo, etiqueta `profile:<id>`): el
  perfil por `username` con `followers:follows!followee_id(count)` y
  `following:follows!follower_id(count)` embebidos (una petición) y la primera página de
  sus Quotes con keyset `(created_at, id)` sobre `quotes (owner_id, created_at desc)`.
- **Listas:** `follows` por `followee_id` o `follower_id` con el perfil embebido, keyset
  `(created_at, follower_id/followee_id)` con sus índices. PostgREST no expresa la
  comparación de filas, así que el cursor va como `created_at <= x and (created_at < x or
(created_at = x and persona < y))`: el `<=` es redundante, pero es lo que Postgres usa como
  condición del índice (un `or` solo queda como filtro y recorrería desde lo más nuevo).
- **Siguiendo** (`viewer-state`, sin caché): la función `following_quotes` toma los más
  nuevos de cada persona seguida con `quotes (owner_id, created_at desc)` y ordena solo
  esos, con keyset `(created_at, id)`. PostgREST embebe el dueño, el libro y los Me gusta
  sobre su resultado.
- **Quién mira:** si sigue al perfil (una fila por clave primaria) y sus Me gusta, fuera de
  la caché, como `CommunityViewerState`.
- **Caché:** seguir o dejar de seguir invalida `profile:<id>` de los dos (cabecera y
  listas); publicar, borrar, ocultar o volver a mostrar un Quote invalida `profile:<dueño>`
  y `quote:<id>`; cambiar la biografía o el `@usuario` invalida `profile:<id>` (que también
  cubre la entrada del nombre viejo). La búsqueda por `@usuario` lleva además
  `username:<nombre>`, también cuando no existe: elegir o cambiar un `@usuario` (completar
  la cuenta incluido) invalida la del nombre nuevo, que pudo quedar guardada como 404.

### Dominio

- `Reader.username` (`string | null`) para enlazar nombres.
- `PublicProfile` (nombre, iniciales, `@usuario`, biografía, conteos), `FollowEntry`,
  `ReaderQuote` (Quote con dueño, color, nota, fecha y si el fragmento falta) y
  `ModerationItem` con `kind: "quote"`.

## Seguridad

| Tabla     | Leer                                              | Crear                                               | Borrar                 |
| --------- | ------------------------------------------------- | --------------------------------------------------- | ---------------------- |
| `follows` | Todos                                             | Con sesión y `@usuario`, `follower_id = auth.uid()` | Solo quien sigue       |
| `quotes`  | Todos, si el capítulo es visible y no está oculto | Solo por `publish_quote` / `create_quotes`          | El dueño o el autor    |
| `reports` | Solo el autor                                     | Con sesión, a su nombre, sobre lo ajeno             | El autor (al resolver) |

- Toda Server Action valida la entrada (UUIDs, colores, longitudes) y vuelve a leer la
  sesión; la base repite las reglas.
- Las cuentas de prueba o de otros no pueden quedarse con nombres reservados; el autor
  revisa en la cola lo reportado.

## Accesibilidad

- Seguir: `<button aria-pressed>` con texto visible que cambia ("Seguir" / "Siguiendo") y
  nombre accesible "Seguir a {nombre}" / "Siguiendo a {nombre}": contiene siempre el texto
  visible (WCAG 2.5.3).
- Los conteos son enlaces con nombre completo ("120 seguidores").
- Las listas de Quotes y de personas son `<ul>`; cada Quote es un `<article>`.
- "Ver más" mueve el foco al primer elemento nuevo.
- Borrar y reportar confirman en línea con `ConfirmStrip`; si el Quote desaparece, el foco
  va al siguiente, al anterior o al título de la lista.

## Criterios de aceptación

- [x] `/@usuario` muestra el perfil; un `@usuario` inexistente o una cuenta sin él da 404.
- [x] Cambiar el `@usuario` se permite a los 30 días del anterior y no antes; un nombre
      reservado se rechaza (prueba SQL y de la app).
- [x] Nadie puede seguirse a sí mismo ni seguir dos veces a la misma persona.
- [x] Seguir actualiza el botón y el número de seguidores; sin sesión lleva a entrar.
- [x] Un Quote cuyo texto no está en el capítulo publicado es rechazado por la base.
- [x] Dos personas pueden publicar la misma frase; la misma persona no puede repetirla.
- [x] Un Quote publicado aparece en el perfil de su dueño y en Siguiendo de sus seguidores,
      no en el de otros ni en Para ti.
- [x] Un Quote con 3 reportes se oculta y aparece en la cola de moderación.
- [x] Sin sesión, Seguir y Publicar llevan a entrar y no envían nada.
- [x] Los nombres de comentarios, hilos y Quotes enlazan al perfil.
- [x] Las consultas del perfil, las listas y Siguiendo usan índices (`explain analyze`).

## Pruebas

- **Unitarias:** `validateUsername` con reservados y el nombre del sitio, biografía, nota,
  enlaces de los Quotes (ancla o fragmento de texto), textos del perfil y de las listas.
- **Componentes:** botón Seguir (estado, `aria-pressed`, error), editar el perfil (fecha
  del próximo cambio, aviso), publicar desde Citar, lista de Quotes con borrar y reportar,
  Siguiendo (vacío, sin sesión, "Ver más").
- **SQL** (`supabase/tests/0006_*.sql`): reglas de `follows`, cambio del `@usuario`,
  reservados, `publish_quote` (fragmento, repetido, límites, nota), unicidad por dueño,
  reportes y ocultado de Quotes, RLS de Quotes ocultos y la cola con Quotes.
- **`pnpm test:db`:** como anónimo, perfil, listas y Quotes; el anónimo no sigue, no
  publica ni lee Quotes ocultos.
- **E2E (cuando haya Playwright):** publicar un Quote y verlo desde la cuenta de un
  seguidor.

## Orden de implementación

1. **Base de perfiles:** migración 1 con su prueba SQL, tipos, dominio, consultas y
   escrituras de perfiles y `follows`.
2. **Perfil y seguir:** `/@usuario`, listas, botón Seguir, `/cuenta/perfil`, "Tu perfil" en
   el menú y nombres que enlazan.
3. **Base de Quotes de lectores:** migración 2 con su prueba SQL, tipos y datos; la cola de
   moderación con Quotes.
4. **Publicar y ver Quotes:** Citar, Quotes en el perfil, Siguiendo, borrar, reportar y la
   cola con Quotes.

## Preguntas abiertas

- ¿Mostrar en el perfil qué está leyendo la persona? Requiere guardar el progreso de
  lectura (hoy no se guarda).

## Resultado del bloque 1 (2026-12-20)

- Migración `20261221000335_perfiles_y_seguir` aplicada; `supabase/tests/0006_perfiles.sql`
  (27 casos) pasa, igual que el resto de las pruebas SQL.
- `supabase/tests/0008_cuenta.sql`: el caso de completar la cuenta que cambiaba un
  `@usuario` recién elegido ahora espera `jf_username_recent` (antes la 0008 lo bloqueaba
  para siempre).
- App: `validateUsername` rechaza los reservados y el nombre del sitio
  (`siteUsername()`, derivado de `SITE_NAME`); entrar con `@usuario` usa
  `normalizeUsername` (solo la forma), para que una cuenta que ya tenía un nombre reservado
  pueda seguir entrando. `account-actions` traduce `jf_username_reserved` (error del campo)
  y `jf_username_recent`.
- Datos: tipos de dominio (`ProfilePerson`, `PublicProfile`, `FollowEntry`, `FollowPage`,
  `FollowCursor`, `OwnProfileSettings`), reglas puras en `lib/domain/profiles.ts`
  (`normalizeBio`, `nextUsernameChange`, `toFollowPage`), `profile-mappers.ts`,
  `profile-queries.ts`, `profile-writes.ts` y `profiles.ts` (perfil y listas en caché como
  anónimo), con pruebas unitarias y `profile-queries.db.test.ts` como anónimo.
- `followProfile` trata la clave repetida (`23505`) como éxito: seguir a quien ya se sigue
  deja el estado pedido.
- `Reader.username` pasa al bloque 2, junto con los nombres que enlazan (cambia las
  consultas de comentarios e hilos).
- Asesores: seguridad suma un INFO "RLS sin políticas" en `private.reserved_usernames`; se
  acepta: no tiene políticas a propósito (solo la lee `private.is_reserved_username`,
  `security definer`) y está fuera del esquema expuesto. Rendimiento: solo los índices
  nuevos sin usar (`follows` aún no tiene filas).
- `explain` (con `enable_seqscan = off`, la tabla está vacía): la lista de seguidores usa
  `follows_followee_created_idx` con `followee_id` y `created_at <=` como condición del
  índice. Con datos reales se repite con `explain analyze`.

## Resultado del bloque 2 (2026-12-20)

- Rutas: `/@usuario`, `/@usuario/seguidores` y `/@usuario/siguiendo` se reescriben a
  `/perfil/…`. `usePathname` puede dar la ruta interna en el servidor y la pública en el
  navegador, así que la cabecera usa `publicPathname`. `parseNextPath` acepta los perfiles:
  entrar desde uno vuelve a él.
- `features/profile`: cabecera, botón Seguir (optimista, vuelve atrás si falla), listas con
  "Ver más" (Server Action `loadFollowPage`, foco en la primera persona nueva) y
  `/cuenta/perfil` con la biografía y el `@usuario` en dos formularios. "Tu perfil" en el
  menú.
- `Reader.username`: los nombres de comentarios, respuestas e hilos (lista y página) enlazan
  al perfil. Los de los Quotes llegan con el bloque 4, cuando tengan dueño visible.
- Los Quotes del perfil no se muestran todavía, ni siquiera el estado vacío: hasta el
  bloque 3 un Quote no tiene dueño y "Todavía no publicó ningún Quote" sería falso en el
  perfil del autor.
- El cursor de las listas exige el formato exacto de fecha de la base
  (`parseFollowCursor`). En el bloque 1 bastaba `Date.parse`, que acepta texto entre
  paréntesis y podía colarse en el filtro de PostgREST (solo sobre datos públicos).
- Caché: cambiar el nombre público, completar la cuenta y registrarse también refrescan el
  perfil. Un comentario ya en caché puede enlazar unos minutos al `@usuario` viejo (404)
  tras un cambio: se acepta, como el nombre público en 0003.
- Un `@usuario` inexistente muestra la página 404 con `noindex`; la primera visita responde
  con estado `200` y las siguientes con `404` (la limitación de Cache Components aceptada
  en 0002).
- Una cuenta registrada tiene perfil público desde que se crea, aunque aún no confirme el
  correo: el perfil nace en el registro (0008).
- Revisado sin sesión en el servidor de producción local a 1440 y 390 px: sin errores de
  consola ni de hidratación, sin desborde, áreas de 44 px y orden de Tab. Con sesión (seguir,
  "Ver más" con datos y editar el perfil) lo probó el autor.

## Resultado del bloque 3 (2026-12-20)

- Migraciones `20261221021037_quotes_de_lectores` y `20261221021323_quotes_de_seguidos`
  aplicadas. `quotes` estaba vacía: no hubo filas que rellenar.
  `supabase/tests/0006_quotes_de_lectores.sql` (56 casos) pasa, igual que el resto de las
  pruebas SQL.
- **Espacios:** quien lee cita lo que selecciona en pantalla, y ahí los saltos entre versos
  llegan como espacios. `fragment_in_blocks` y `quoteAnchors` cuentan ahora los espacios y
  saltos seguidos como uno; si no, ninguna estrofa de un poema se podría citar.
- **Destacar lo ya publicado:** si el autor marca en el Estudio un fragmento que ya había
  publicado como lector, ese Quote pasa al feed en vez de responder "Ese fragmento ya es un
  Quote" sin que aparezca en la lista del Estudio.
- **Sin trigger para `hidden_at`:** la política de `update` ya es solo del autor, así que un
  lector no cambia ninguna fila; `jf_author_only` nunca se lanzaría. En los comentarios el
  trigger hace falta porque su dueño sí puede editarlos.
- **Borrar:** un Quote destacado de un libro ajeno solo lo quita quien gestiona ese libro
  (regla de 0004); el autor borra los de lectores.
- **Siguiendo con una función** en vez del `in (select …)` previsto: el embebido de
  PostgREST recorría los Quotes de todo el sitio. Medido con datos sintéticos (40 000
  Quotes, 200 personas seguidas, deshechos): 115 ms frente a unos 17 ms.
- El feed, el lector y el Estudio piden solo Quotes con `feed_position`: los de lectores no
  entran en Para ti, en Este libro ni en las anclas.
- Capa de datos lista para el bloque 4 (aún sin pantalla): `publishQuote`, `deleteQuote`
  (también la usa el Estudio), `unhideQuote`, `insertQuoteReport`, `getProfileQuotes` y
  `getFollowingQuotes`. `refreshQuote` refresca la página del Quote, el perfil del dueño y,
  si está destacado, el catálogo.
- Cola de moderación: "Quote de {libro} · Capítulo N" con el fragmento y la nota; el título
  enlaza al capítulo, porque la página de un Quote oculto da 404.
- Asesores: seguridad sin avisos nuevos; rendimiento, solo índices nuevos sin usar
  (`quotes` y `reports` no tienen filas).
- `explain analyze` con los mismos datos sintéticos: los Quotes de un perfil usan
  `quotes_owner_created_idx` con `owner_id` y `created_at <=` como condición.
- **Pendiente para el bloque 4:** una selección que abarca dos párrafos o pasa de 280
  caracteres (Citar la corta con "…") no está tal cual en el capítulo y la base la rechaza:
  Citar debe avisarlo antes de publicar.

## Resultado del bloque 4 (2026-12-21)

Sin migraciones: la base ya estaba lista en el bloque 3.

- **Citar:** el servidor comprueba la frase con la misma regla que la base (`citeSelection`,
  que comparte `fragmentFinder` con las anclas del lector). Si la selección se cortó a los 280
  caracteres o no está en un solo párrafo, dice por qué, enlaza al capítulo y "Publicar"
  queda deshabilitado. El comentario muestra su contador ("12/280"). Al publicar, el foco va a
  "Quote publicado. Ver en tu perfil".
- Sin sesión el botón es "Entra para publicar en {SITE_NAME}" y sin `@usuario`, "Completa tu
  cuenta para publicar"; los dos vuelven a Citar con la misma frase. Para que quepa la más
  larga, `parseNextPath` acepta ahora rutas de hasta 4096 caracteres (antes 512).
- **Perfil:** los Quotes con "Ver más", Me gusta con su número, Comentarios y el menú ⋯
  (Borrar o Reportar). Los ocultos van en una sección aparte, "Ocultos por reportes", que solo
  ven su dueño y el autor: la lista principal está en caché y es igual para todos.
- **Siguiendo** (`/quotes/siguiendo`): distingue sin sesión, sin seguir a nadie y seguir a
  personas sin Quotes ("Las personas que sigues todavía no publicaron ningún Quote.").
- **Comentarios de un Quote:** el oculto lo siguen viendo su dueño y el autor, con un aviso. Al
  cerrar, los de un Quote destacado vuelven al feed y los de un lector, al perfil de quien lo
  publicó.
- **Me gusta:** marcarlo refresca el perfil del dueño, que ahora muestra el número. El feed
  pide solo los Me gusta de los Quotes destacados y las listas, los de los Quotes que muestran.
- `explain`: las consultas nuevas usan índices (`quotes_hidden_idx`, los de `quote_likes` y
  `follows_follower_created_idx`); las tablas están casi vacías.

**Desviaciones:**

- En `/quotes/siguiendo` no está la pestaña "Este libro": filtra por el libro del fragmento
  que se está viendo y ahí no hay uno.
- En el perfil del autor, sus Quotes destacados enlazan a su ancla del lector (como en el
  feed) y no con un fragmento de texto. Borrarlos avisa de que también salen del feed.
- **Estrofas:** el navegador no busca un fragmento de texto que cruza de un verso a otro
  (comprobado en Edge). Un Quote de varios versos abre el capítulo desde el inicio, sin
  resaltar.
- La página de comentarios de un Quote que no existe responde siempre `200` con `noindex` (hay
  que leer la sesión para saber si es uno oculto), como ya se aceptó en 0002 para la primera
  visita.

**Revisado:** sin sesión, en producción local a 1440 y 390 px, sin errores de consola ni
desborde y con el orden de Tab; sin avisos de Next en desarrollo, también con una sesión falsa.
Con sesión lo probó el autor.

**Pendiente:**

- Las pruebas E2E, cuando se instale Playwright.
- Repetir `explain analyze` cuando `quotes`, `quote_likes` y `follows` tengan datos.
- Mostrarle a quien escribió un comentario oculto que está en revisión: la 0009 lo dejaba para
  cuando hubiera perfiles, pero esta spec solo lo hace con los Quotes.

## Decisiones y desviaciones

- La pantalla Citar ya no tiene la pregunta abierta de 0002: la tarjeta va al perfil y al
  feed de los seguidores.
- 2026-12-20 (revisión): el `@usuario` se puede cambiar una vez cada 30 días, sin redirigir
  el viejo (decisión del autor); los Quotes de lectores se moderan como los comentarios;
  "Tu comentario" de Citar es la nota del Quote; los géneros favoritos pasan a la 0007.
- 2026-12-20 (revisión): el `@usuario` ya lo trajo la 0008; esta spec solo añade el cambio
  con su límite y los reservados. Los Quotes de lectores enlazan con un fragmento de texto
  del navegador en vez de un ancla, para no invalidar el catálogo con cada Quote.
