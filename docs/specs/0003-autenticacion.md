# 0003 · Autenticación y roles

- **Estado:** Aprobada (2026-12-18). Pasos 1, 2 y 3 implementados (los hilos y el Estudio con borradores, a falta de la prueba manual)
- **Fecha:** 2026-12-15 (detallada el 2026-12-18)
- **Depende de:** 0002

## Problema

Para comentar, reaccionar, dar Me gusta o abrir hilos, el lector necesita una cuenta. El
Estudio y los borradores deben quedar reservados al autor. Hoy todo eso está deshabilitado
(spec 0002, paso 3) y el Estudio solo existe en desarrollo (condición sobre `NODE_ENV`).

## Alcance

**Incluye:** entrar y salir con Supabase Auth (código por correo), nombre público, menú de
usuario, roles `reader` y `author`, protección del Estudio, y después la escritura de la
comunidad y la lectura de borradores en el Estudio (ver "Orden de implementación").

**No incluye:** contraseñas (las trae la spec 0008), proveedores sociales (fase posterior), pagos, suscripciones,
perfiles públicos (0006) ni publicar citas como tarjeta (0006).

## Decisiones

| Pregunta                     | Decisión                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ¿Cómo se entra?              | **Código de 6 dígitos por correo** (OTP de Supabase), escrito en la misma pestaña. Sin contraseña. Se prefiere al enlace mágico porque los antivirus de correo abren los enlaces y gastan su único uso, porque no exige configurar URLs de retorno y porque la persona no cambia de pestaña (vuelve sola a donde estaba).                                                                                                                                                                                                                                                                |
| ¿Registro aparte?            | No. El mismo formulario crea la cuenta la primera vez (`shouldCreateUser: true`): así no se revela si un correo ya tiene cuenta.                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ¿Nombre público?             | Se elige justo después del primer ingreso ("¿Cómo quieres que te vean?") y se puede cambiar desde el menú. **Nunca se deriva del correo**: hoy el trigger de registro usa la parte anterior a la `@` si falta el nombre, y los perfiles son públicos. Se corrige en la migración de este paso.                                                                                                                                                                                                                                                                                           |
| ¿Quién envía los correos?    | Supabase Auth a través de **Resend por SMTP** (decidido el 2026-12-18). El servidor incluido de Supabase no sirve: solo envía a los miembros del equipo y **no deja editar las plantillas**, y la suya por defecto manda un enlace, no el código. Por ahora sin dominio propio: remitente `onboarding@resend.dev`, que Resend solo entrega al correo de la cuenta de Resend (el del autor). Para abrir el registro a lectores hay que verificar un dominio en Resend y cambiar el remitente. La clave de Resend vive solo en el panel de Supabase; la app no envía correos ni la conoce. |
| ¿Cómo se lee la sesión?      | `@supabase/ssr` con cookies HTTP-only. `getClaims()` en el servidor (verifica la firma del JWT; si el proyecto usa claves simétricas, pregunta al servidor de Auth). Nunca `getSession()` para decidir acceso.                                                                                                                                                                                                                                                                                                                                                                           |
| ¿Quién refresca la sesión?   | `src/proxy.ts` (en Next 16 `middleware.ts` pasó a llamarse `proxy.ts`). Solo refresca cookies; no decide permisos, salvo el 404 del Estudio (abajo).                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ¿Cómo responde `/estudio`?   | **404 de verdad** a quien no es autor, sin revelar que existe. Con Cache Components una página que lee cookies transmite primero el armazón con `200` (lo mismo que pasa con las URLs inexistentes, spec 0002), así que el 404 lo da `proxy.ts` antes de renderizar. El layout del Estudio repite la comprobación y RLS es la tercera barrera.                                                                                                                                                                                                                                           |
| ¿Cómo se asigna el autor?    | Solo desde la base (`pnpm db:run` o el panel). La app nunca puede asignar ni cambiar `role`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ¿Adónde se vuelve al entrar? | A la página desde la que se pidió entrar (`/entrar?siguiente=/ruta`). `siguiente` se valida con una lista de rutas internas; cualquier otro valor vuelve a la galería.                                                                                                                                                                                                                                                                                                                                                                                                                   |

## Comportamiento

### Entrar (`/entrar`)

1. **Correo.** Campo "Correo" y botón "Enviarme un código". La Server Action valida el
   formato y llama a `signInWithOtp`. Si va bien, pasa al paso 2 mostrando "Te enviamos un
   código a ana@…" (el correo solo vive en el estado del formulario; nunca en la URL).
2. **Código.** Campo "Código de 6 dígitos" (`inputMode="numeric"`,
   `autoComplete="one-time-code"`) y botón "Entrar". La Server Action llama a `verifyOtp`.
   Si va bien: a "Elige tu nombre" si aún no lo eligió; si no, a `siguiente`.
3. "Usar otro correo" vuelve al paso 1. "Reenviar código" queda deshabilitado los 60 s que
   Supabase exige entre envíos, con la cuenta atrás visible y anunciada sin interrumpir.

Errores (junto al campo, con `aria-invalid` y `role="alert"`):

| Causa                                    | Mensaje                                                                                        |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Correo mal escrito                       | "Revisa el correo: falta algo."                                                                |
| Código incorrecto o vencido              | "El código no es válido o ya venció. Pide uno nuevo."                                          |
| Demasiados envíos (`429`)                | "Ya enviamos varios códigos. Espera un momento antes de pedir otro."                           |
| Correo no autorizado (sin SMTP propio)   | "Por ahora el acceso está limitado. Vuelve pronto."                                            |
| Cualquier otro error de Auth o de la red | "No pudimos completar el acceso. Inténtalo de nuevo." (el detalle va al registro del servidor) |

Una persona con sesión que abre `/entrar` va directo a `siguiente`.

### Nombre público (`/cuenta/nombre`)

- Campo "Nombre público" (1–40 caracteres, sin solo espacios), con la explicación "Así
  aparecerás en los comentarios". Guardar lleva a `siguiente`.
- Hasta elegirlo, el perfil se llama "Lector" y no se puede escribir en la comunidad (lo
  comprueban las Server Actions del paso 2).
- Las iniciales las calcula la base a partir del nombre; el cliente ya no puede enviarlas.

### Menú de usuario (cabecera)

- Sin sesión: enlace "Entrar" a `/entrar?siguiente=<página actual>`.
- Con sesión: botón con avatar e iniciales que abre un menú (`aria-expanded`, Escape cierra
  y devuelve el foco): nombre, "Cambiar nombre", "Estudio" (solo el autor) y "Salir".
- Se lee en un límite `<Suspense>` (con Cache Components leer cookies fuera de uno es un
  error de build) con un marcador del mismo tamaño, para que la cabecera no salte.
- "Salir" cierra la sesión en este dispositivo y deja a la persona en la misma página.

### Escribir sin sesión

Mientras se implementa el paso 2, comentar, reaccionar y dar Me gusta siguen deshabilitados.
Con el paso 2, sin sesión esos controles se convierten en el enlace "Entra para comentar"
(o para reaccionar) a `/entrar?siguiente=<página actual>`, y no envían nada.

## Datos

**Dominio** (`types.ts`):

```ts
export type Viewer =
  | { kind: "anonymous" }
  | {
      kind: "member";
      id: string;
      displayName: string;
      initials: string;
      isAuthor: boolean;
      /** false hasta que elige su nombre público. */
      hasChosenName: boolean;
    };
```

Nunca lleva el correo: lo que llega al cliente es el nombre y las iniciales.

**Migración `nombre_publico`:**

- `handle_new_user` ya no usa el correo **ni los metadatos** del registro (los escribe el
  cliente y no se validan): todo perfil nace como "Lector" y el nombre se elige después.
- `profiles.name_chosen boolean not null default false`.
- Trigger `before update` en `profiles`: si cambia `display_name`, normaliza los espacios,
  exige de 1 a 40 caracteres (`jf_invalid_name`), recalcula `initials` y pone
  `name_chosen = true`. Se retira el permiso de escribir `initials` desde la API (queda
  `update (display_name)`). El formulario aplica la misma regla, contando caracteres como
  `char_length` (puntos de código), para avisar antes de enviar.
- Hoy no hay perfiles en la base, así que no hace falta corregir datos.

**Lectura de la sesión** (`src/lib/auth/`, `server-only`):

- `createSessionClient()` para Server Components: lee cookies y **no escribe** (los Server
  Components no pueden poner cookies; las refresca `proxy.ts`). No recibe `setAll`: si
  alguna vez necesitara escribir, `@supabase/ssr` deja un aviso en el registro del servidor,
  y ese aviso señala un fallo de `proxy.ts` (mejor que un `setAll` vacío que lo callaría).
  Espera a `io()` antes de crear el cliente: con una sesión guardada, Supabase lee la hora
  al crearlo, y con `partialPrefetching` Next también prepara páginas por adelantado con las
  cookies disponibles, donde leer la hora es un error ("unstable value `Date.now()`"). Así,
  además, nada de la sesión entra en una página precargada.
- `createActionClient()` para Server Actions y Route Handlers: lee y escribe cookies.
- `getViewer()`: llama a `getClaims()` y, con sesión, lee el perfil propio (id, nombre,
  iniciales, rol, `name_chosen`) en una petición; devuelve `Viewer`. Sin cookie de sesión no
  hay ninguna petición. Un token rechazado (4xx) es una persona anónima; un fallo de red o de
  Auth (estado 0 o 5xx) es un error. Sin perfil (cuenta borrada con el token aún vivo) es
  anónima.
- **Desviación:** `getViewer()` usa `cache` de React (se lee una vez por petición) y no
  `'use cache: private'`. Con `'use cache: private'` el navegador guarda el resultado hasta
  5 minutos en las páginas precargadas, y tras "Salir" o cambiar el nombre otra página podía
  seguir mostrando la sesión anterior; `updateTag` o `revalidatePath` lo evitarían, pero
  también vaciarían la caché del catálogo.
- `readSessionUserId()` vive aparte (`session-user.ts`, sin `server-only` ni
  `next/headers`) porque también lo usa `proxy.ts`.
- El catálogo y la comunidad siguen leyéndose como anónimo y en caché: son públicos. Lo
  propio de cada persona (su reacción, sus Me gusta) llega en el paso 2, fuera de la caché
  compartida.

**Variables:** ninguna nueva en la app (usa `NEXT_PUBLIC_SUPABASE_URL` y la clave
publicable). Las credenciales SMTP viven en el panel de Supabase, nunca en el repositorio.

## Seguridad

- Tres barreras para el Estudio: `proxy.ts` (404 antes de renderizar), el layout del
  Estudio (vuelve a comprobar con `getViewer()`) y RLS con `is_author()`.
- Toda Server Action vuelve a leer la sesión y el rol; nunca confía en lo que mande el
  cliente ni solo en `proxy.ts` (la guía de Next advierte que un cambio de matcher puede
  dejar una acción sin cubrir).
- `siguiente`: función pura `parseNextPath` con pruebas. Acepta solo rutas que empiezan
  por una sola `/`, sin esquema, sin `//` ni `\`, sin caracteres de control, de hasta 512
  caracteres y cuyo primer segmento está en la lista (`libros`, `quotes`, `cuenta`,
  `estudio` o la raíz). Lo demás devuelve `/`.
- Nada personal en claves ni etiquetas de caché (la guía de Next avisa que se guardan en
  texto plano): se usa el id de usuario, nunca el correo.
- El correo no aparece en URLs, registros ni respuestas, salvo en el aviso "Te enviamos un
  código a…" que ve la propia persona.
- Plantillas del correo (panel de Supabase, "Confirm sign up" para la primera vez y "Magic link or OTP" para las siguientes): solo el código (`{{ .Token }}`) y una línea, sin
  enlaces ni datos del usuario, como recomienda Supabase para no caer en spam. Validez del
  código: 1 hora o menos.

## Accesibilidad

- Cada formulario con `<label>` visible, errores asociados con `aria-describedby` y el foco
  en el primer campo con error. Al pasar al paso 2, el foco va al campo del código.
- La cuenta atrás de "Reenviar código" se anuncia con `aria-live="polite"` solo al llegar a
  cero, no cada segundo.
- El menú de usuario es un botón que despliega enlaces (patrón de divulgación con
  `aria-expanded` y `aria-controls`), no un `role="menu"` con flechas: son enlaces de
  navegación y un botón, y así funcionan con Tab como el resto de la página. Escape lo
  cierra y devuelve el foco al botón; un clic fuera o salir con Tab también lo cierran.
- Áreas táctiles de 44 px.

## Resultado del paso 1

- `src/proxy.ts` responde el 404 reescribiendo a `/_no-encontrado` (una carpeta con `_` es
  privada, así que no hay ruta y Next devuelve su página 404 con estado 404). Probado en el
  servidor de producción local: `/estudio` y `/estudio/x/1` sin sesión dan 404 con la
  página "Esta página no existe"; `/`, `/entrar` y un libro dan 200.
- El matcher deja fuera `/api/`, `_next/static`, `_next/image` y las imágenes; las Server
  Actions pasan porque van por POST a su página.
- Las redirecciones que dependen de la sesión dentro de la página (`/cuenta/nombre` sin
  sesión → `/entrar`; `/entrar` con sesión → `siguiente`) se transmiten dentro del límite de
  Suspense: Next las hace con `<meta http-equiv="refresh">` y en el navegador, no con un
  `307`. Se acepta: son páginas sin índice y no exponen nada.
- Con la zona de la cuenta en la cabecera, la galería y las páginas de libro llevan una
  parte dinámica: su respuesta sale con `Cache-Control: private, no-store`, aunque el
  armazón sigue prerenderizado y el catálogo sigue en caché.
- Asesores de Supabase tras la migración: seguridad sin avisos; rendimiento solo los
  "índice sin usar" ya aceptados en 0002.
- **Estudio sin libros propios (añadido el 2026-12-18):** el autor ve un estado vacío en vez
  del 404 que dejaba la spec 0002; así el 404 solo significa "no eres autor" y se puede
  comprobar que el autor abre `/estudio`. `studioEntry` elige el primer libro propio con
  capítulos.
- Pendiente: la prueba manual con el correo del autor (entrar, elegir nombre, volver,
  salir, `/estudio` como lector y como autor). Sin SMTP propio solo los miembros del equipo
  del proyecto reciben el código.

## Paso 2 · Escritura de la comunidad

> **Estado de esta sección:** Aprobada (2026-12-19). Bloques 1 a 5 implementados.

La base ya tiene casi todo desde 0002: tablas, RLS, permisos por columna, límites de
frecuencia, repetición, enlaces, reportes y ocultado automático. Este paso añade las Server
Actions, la UI que las usa y lo propio de cada persona.

### Decisiones

| Pregunta                                    | Decisión                                                                                                                                                                                                                                                                                                                                                   |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ¿Quién comprueba el nombre elegido?         | **La base, además de la Server Action.** Migración `escribir_con_nombre`: `assert_posting_allowed` rechaza con `jf_name_required` si `name_chosen` es falso. Si no, cualquiera con sesión publicaría como "Lector" llamando a la API directamente. Solo afecta a comentarios e hilos (Me gusta y reacciones no muestran el nombre).                        |
| ¿Cómo llega lo propio de cada persona?      | Las listas públicas siguen en caché como anónimo. Aparte, sin caché y dentro de `<Suspense>`, `getOwnReaction`, `getOwnCommentLikes` y `getOwnQuoteLikes` leen con la sesión su reacción y sus Me gusta (una consulta cada una, en paralelo, por clave primaria o índice único). Qué comentarios son suyos se sabe comparando `author.id` con `viewer.id`. |
| ¿Cómo ve quien escribe su cambio?           | Cada acción llama a `updateTag` con la etiqueta del destino (`cache-tags.ts`). La página se vuelve a renderizar con datos frescos en la misma respuesta. Me gusta y reacciones cambian antes, con `useOptimistic`, y se revierten si la acción falla.                                                                                                      |
| ¿De dónde sale la etiqueta que se invalida? | **De la fila afectada, nunca del cliente.** Editar, borrar y dar Me gusta devuelven la fila con su destino (`.select()` con embebidos) y la etiqueta se calcula de ahí. Si afecta a 0 filas (RLS lo negó o ya no existe), la acción responde "Ya no está disponible o no puedes cambiarlo".                                                                |
| ¿Cómo se resuelve el destino al comentar?   | El formulario envía el destino visible (slug + número de capítulo, id de Quote o de hilo). La acción lo valida (`identifiers.ts`) y busca su id en una consulta. El trigger de la base vuelve a comprobar que es visible.                                                                                                                                  |
| Reacciones                                  | Una por persona y destino. Pulsar otra la cambia; pulsar la marcada la quita (`aria-pressed`). La acción lee la suya y hace `update`, `insert` o `delete`. Si dos clics compiten y el `insert` choca con el único (`23505`), se repite como `update`.                                                                                                      |
| Hilos                                       | Página propia `/libros/[slug]/hilos/[id]`: tema, mensaje, quién lo abrió, fecha, "editado", respuestas (comentarios con `thread_id`) y caja para responder. "Abrir un hilo nuevo" despliega un formulario en la lista (Tema, máx. 120; Mensaje, máx. 1000) y al publicar lleva a la página del hilo.                                                       |
| Moderación del autor                        | El autor puede **borrar** cualquier comentario o hilo y **fijar o desfijar** comentarios desde la propia lista. La revisión de lo ocultado por reportes (volver a mostrar o borrar) necesita leer con la sesión del autor una cola aparte: va a la spec 0009 (pantalla del Estudio). Mientras tanto se hace en el SQL Editor.                              |
| Reportar                                    | Confirmación sin motivo ("¿Reportar este comentario? Se ocultará si varias personas lo reportan.") y luego "Gracias. Lo revisaremos". Repetir el reporte (`23505`) muestra "Ya lo reportaste". No se reporta lo propio: la opción no aparece.                                                                                                              |
| Citar al comentar                           | "Comentar" en la barra de selección del lector lleva la frase a la hoja de comentarios del capítulo (`?cita=`, normalizada y recortada a 280 como en Citar). La caja la muestra con "Quitar cita" y se guarda como `citation_text` y `citation_chapter_id`.                                                                                                |

### Comportamiento

- **Sin sesión:** la caja se convierte en el enlace "Entra para comentar". Reacciones y Me
  gusta siguen mostrando su número, pero son enlaces a `/entrar?siguiente=<página>`, con
  "entra para…" en el nombre accesible. Responder y el menú ⋯ no aparecen.
- **Con sesión sin nombre elegido:** la caja muestra "Elige tu nombre para comentar"
  (enlace a `/cuenta/nombre?siguiente=<página>`). Me gusta y reacciones sí funcionan.
- **Caja de comentario:** campo de varias líneas que crece hasta 5. El contador aparece
  desde 900 caracteres. Enviar valida en el servidor y, si va bien, vacía la caja y deja el
  foco en ella. Los errores van junto a la caja (`role="alert"`).
- **Responder:** abre una caja bajo el comentario raíz, con el foco en ella. Las
  respuestas no tienen Responder ni Me gusta propios, como en la maqueta (la base solo
  admite un nivel). Escape o "Cancelar" cierran la caja y devuelven el foco a
  "Responder". Al publicar, la caja se cierra, el hilo se abre para ver la respuesta y el
  foco vuelve a "Responder".
- **Menú ⋯ de cada comentario** (patrón de divulgación, como el menú de usuario):
  - Propio: "Editar" (el texto pasa a una caja con Guardar y Cancelar) y "Borrar".
  - Ajeno: "Reportar".
  - Autor: también "Borrar" y "Fijar" o "Desfijar".
  - Borrar y Reportar piden confirmar en línea, bajo el comentario ("También se borran
    sus respuestas" si las hay), con el foco en "Cancelar". Después de borrar, el foco
    pasa al comentario siguiente; si no hay, a la lista (o, en una respuesta, a su
    comentario raíz).
- **Panel de la ficha del libro:** gana Me gusta, Responder y el menú ⋯, que hoy solo
  muestra la hoja móvil. Es una desviación de la maqueta: sin ellos los comentarios del
  libro no se podrían responder, editar ni borrar en ningún sitio.
- **Me gusta de los Quotes** (feed): se guarda en `quote_likes`. El feed no muestra el
  número, así que no hay que invalidar ninguna caché.
- **Reacciones del capítulo** (lector): se guardan con `chapter_id`. Hoy viven en el
  estado del navegador. Siguen sin número, como en la maqueta.

### Errores de la base → mensajes

Función pura `communityErrorMessage` (`src/features/comments/community-errors.ts`, con
pruebas). Lee `code` y `message` de PostgREST; el detalle desconocido va al registro del
servidor (código y estado, nunca el texto ni el correo).

| Error                                                                 | Mensaje                                                           |
| --------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `jf_rate_limited`                                                     | "Vas muy rápido. Espera un momento."                              |
| `jf_duplicate`                                                        | "Ya publicaste este comentario."                                  |
| `jf_too_many_links`                                                   | "Máximo 2 enlaces por comentario."                                |
| `jf_links_new_account`                                                | "Las cuentas nuevas pueden publicar enlaces después de 24 horas." |
| `jf_name_required`                                                    | "Elige tu nombre público antes de comentar."                      |
| `jf_auth_required` o sesión rechazada                                 | "Tu sesión terminó. Entra de nuevo."                              |
| `jf_target_unavailable`, `jf_reply_depth`, `jf_reply_target_mismatch` | "Este contenido ya no está disponible."                           |
| `jf_not_owner`, `jf_author_only`, `jf_cannot_report_own`, `42501`     | "No puedes hacer esto."                                           |
| `23505` al reportar                                                   | "Ya lo reportaste."                                               |
| Cualquier otro                                                        | "No pudimos guardar el cambio. Inténtalo de nuevo."               |

### Datos

- **Dominio:**
  - `ReactionTarget`: `{ kind: "book"; bookSlug }` o `{ kind: "chapter"; bookSlug; chapterNumber }`.
  - Con los hilos (bloque 5): `CommentTarget` gana `{ kind: "thread"; bookSlug; threadId }`
    y se añade `ThreadDetail` (`Thread` + `body`, `createdAt` y `editedAt`; ver
    "Resultado del bloque 5").
- **Consultas nuevas:**
  - `getThread(slug, id)`: hilo + quien lo abrió, en caché con `threads:<slug>`.
  - `getComments({ kind: "thread" })`: la consulta de 0002 con otro filtro, etiqueta
    `comments:thread:<id>`.
  - Lo propio de cada persona (`src/lib/data/viewer-state.ts`, sin caché, cliente con
    sesión; las consultas en `viewer-queries.ts`). Sin sesión no hay ninguna petición.
    Devuelven listas de ids, no `Set`, para pasarlas tal cual a los componentes de cliente.
    - `getOwnReaction(target)`: por `(user_id, book_id | chapter_id)` (índice único) y el
      slug del libro, o slug y número del capítulo.
    - `getOwnCommentLikes(target)`: `comment_likes` del usuario (clave primaria) unidos a
      los comentarios del destino con el mismo filtro que `queryComments`. Incluye las
      respuestas y deja fuera los ocultos (RLS).
    - `getOwnQuoteLikes()`: todos los `quote_likes` del usuario (clave primaria).
- **Escrituras:** todas en Server Actions (`src/features/comments/community-actions.ts`,
  `src/features/book/reaction-actions.ts` y `src/features/quotes/quote-actions.ts`), con
  `createActionClient()`. Cada una:
  1. Vuelve a leer la sesión (`getClaims`) y el perfil.
  2. Valida la entrada.
  3. Escribe con la sesión, para que RLS y los triggers apliquen.
  4. Traduce el error.
  5. Llama a `updateTag`.

  Nunca usan la clave secreta.

- **Validación:** `validateCommentBody` pasa a contar puntos de código, como `char_length`
  de la base (hoy cuenta unidades UTF-16 y rechaza de más con emojis). Se añaden
  `validateThreadTopic` (1–120) y la lectura del destino desde el formulario
  (`parseCommentTarget`), las dos con pruebas.
- **Página del hilo:** `generateStaticParams` con el parámetro de relleno (los hilos los
  crean los lectores después del build).

### Pruebas

- **Unitarias:** traducción de errores, validación (cuerpo con emojis, tema), lectura del
  destino desde `FormData` (válido, slug o UUID mal formado, campos de más) y los cambios
  optimistas (Me gusta y reacciones: marcar, cambiar, quitar, revertir).
- **Componentes** (Server Actions como límite simulado):
  - Caja: sin sesión, sin nombre, error, éxito con foco.
  - Responder: foco y Escape.
  - Menú ⋯: según dueño, ajeno o autor.
  - Editar.
  - Borrar con confirmación en línea y destino del foco.
  - Me gusta y reacciones: optimista y revertido.
  - Formulario de hilo nuevo.
- **SQL** (`supabase/tests/0003_escritura.sql`):
  - Sin nombre elegido no se comenta ni se abre un hilo; con nombre sí.
  - Un lector no abre un hilo a nombre de otro (cierra el criterio pendiente de 0002).
  - Un lector no cambia `hidden_at`, el destino ni el dueño de un comentario.
  - El 31.º comentario en una hora se rechaza.
- **`pnpm test:db`:** `getThread` y los comentarios de un hilo como anónimo, una petición
  cada una.
- **Manual** con la cuenta del autor (la única que recibe correos sin dominio propio):
  - Comentar, responder, citar, editar, borrar, fijar, Me gusta, reaccionar, y abrir y
    responder un hilo, en desarrollo y en el servidor de producción local.
  - Lo propio de un lector (límites, nombre sin elegir, reportar) solo se prueba en SQL
    hasta verificar un dominio en Resend: el autor está exento de los límites y no puede
    reportarse a sí mismo.

### Resultado del bloque 1

- Migración `20261219141502_escribir_con_nombre` aplicada. `pnpm db:test`: escritura 11 de
  11 (fallaba sin la migración), reglas 46 de 46 y nombre público 11 de 11. Las pruebas de
  0002 marcan ahora el nombre elegido de sus lectores de prueba.
- Asesores: rendimiento, solo los "índice sin usar" ya aceptados. Seguridad: aparece
  "Leaked Password Protection Disabled". No aplica: el sitio no usa contraseñas (solo
  código por correo).
- `pnpm test:db` comprueba como anónimo que las tres consultas propias son válidas y
  hacen una petición cada una. **Verificación con datos reales (una vez, 2026-12-19):** dos
  usuarios de prueba con reacciones al libro y al capítulo 1 y Me gusta en comentarios
  del libro, de una respuesta, de los capítulos 1 y 2 y de uno oculto. Cada consulta
  devolvió solo lo de su usuario y su destino, sin el oculto. Después se borraron: 0
  usuarios, comentarios, Me gusta y reacciones de prueba.
- `formText` pasó de `features/auth` a `src/lib/form-data.ts`: también la usan las
  acciones de la comunidad.
- La validación del destino (`isValidCommentTarget`, `isValidReactionTarget`,
  `isChapterNumber`) vive en `lib/domain/identifiers.ts`. La usan `catalog.ts`,
  `viewer-state.ts` y `parseCommentTarget`. El número de capítulo queda limitado a 1–9999,
  como en la URL.
- `validateThreadTopic` llegó con los hilos (bloque 5), en `comment-model.ts`.

### Resultado del bloque 2

- **Escrituras en `src/lib/data/community-writes.ts`** (`lib/data` es la única puerta a
  los datos): `insertComment` busca el id del destino visible y escribe con la sesión;
  `setCommentLike` marca o quita y devuelve el destino desde la fila afectada (embebido
  en el `insert … select` o el `delete … select`). Un Me gusta repetido (`23505`) o uno que
  ya no estaba (0 filas) no es un error ni invalida nada. Las Server Actions
  (`community-actions.ts`) validan, traducen y llaman a `updateTag`.
- **El nombre elegido lo comprueba la base** (`jf_name_required`) y la caja (enlace "Elige
  tu nombre"); la acción no repite la consulta del perfil.
- **La sesión viaja como promesa** (`communityFor(target)` → `CommunityProvider`, guía de
  Next "fetching-data", `use` en un contexto). Las listas en caché salen en el armazón
  prerenderizado; la caja, Me gusta y Responder esperan en su `<Suspense>` con un marcador
  del mismo tamaño (la caja, una píldora vacía; Me gusta, su número sin acción).
- **Cita:** "Comentar" en la barra de selección lleva `?cita=` (`routes.chapterComments`).
  La caja la lee con `useSearchParams` solo en un capítulo y en comentarios raíz, y la
  acción rechaza una cita en una respuesta o fuera de un capítulo. Limitación: el enlace
  "Entra para comentar" vuelve a la ruta sin la búsqueda, así que la cita se pierde al
  entrar a mitad del camino.
- **Pruebas:** unitarias (contador, `likeCountShown`, `isUuid`, `commentTargetFromRow`),
  componentes (caja: sin sesión, sin nombre, publicar con foco, error con el texto
  conservado, contador, cita y "Quitar cita"; Me gusta: marcador, enlace sin sesión,
  optimista, revertido con aviso, quitar el propio; Responder: foco, Escape, Cancelar y
  publicar con `parentId`) y `pnpm test:db` como anónimo: cada escritura llega a la base y
  la rechazan los permisos (`42501`). Un embebido mal escrito falla antes con `PGRST200`
  (comprobado), así que la prueba también valida las consultas.
- **Pruebas con Suspense:** con React 19 un componente que suspende se monta con
  `await act(async () => render(…))` (`src/test/render-settled.ts`). Con el `render`
  síncrono React no reintenta el límite al resolverse la promesa y la prueba ve el
  marcador para siempre.
- Servidor de producción local sin sesión: la ficha del libro y la hoja de comentarios del
  capítulo (con y sin `?cita=`) responden 200 y muestran "Entra para comentar".
- **Pendiente:** la prueba manual con la cuenta del autor (comentar, responder, citar, Me
  gusta) y la revisión en el navegador a 1440 px y 390 px.

### Resultado del bloque 3

- **Desviación: confirmación en línea en lugar de `<dialog>`.** La pregunta y los botones
  aparecen bajo el comentario (`ConfirmStrip`, `role="group"` con la pregunta como
  nombre), con el foco en "Cancelar" y Escape para cancelar. No tapa la página ni saca al
  lector del contexto. Además, jsdom (el entorno de las pruebas) no implementa
  `showModal`, así que un `<dialog>` modal no se habría podido probar sin simularlo.
- **Menú ⋯ en raíces y respuestas** (`comment-manage.tsx`): solo las opciones permitidas
  (`commentPermissions`, función pura con pruebas). El dueño edita y borra; el autor
  borra cualquiera y fija las raíces; los demás reportan lo ajeno. Sin opciones, el botón
  no aparece. Los comentarios fijados muestran "· Fijado".
- **Patrón de divulgación compartido:** `useDisclosure` (`src/components/ui/`) sale del
  menú de usuario y lo usan los dos.
- **El botón ⋯ nunca se deshabilita:** el foco vuelve a él al terminar, y un botón
  deshabilitado no lo recibe (las pruebas lo detectaron). Mientras un cambio está en
  camino se deshabilitan las opciones.
- **Escrituras** (`community-writes.ts`): `updateCommentBody`, `deleteComment` y
  `updateCommentPinned` devuelven el destino desde la fila afectada (`… select`), o
  `missing` con 0 filas ("Ya no está disponible o no puedes cambiarlo").
  `insertCommentReport` lee antes el destino, porque los lectores no pueden leer
  reportes, e invalida la caché por si el tercer reporte lo oculta. `pinComment`
  comprueba el rol con `readIsAuthor` antes de escribir; la base lo vuelve a exigir.
- **Pruebas:** permisos y pregunta de borrado (unitarias). Componentes: opciones según
  quién mira, Escape, editar (guardar, Escape, error con el texto conservado), borrar
  (cancelar, foco al siguiente, a la lista o al raíz, error), reportar (gracias y
  repetido) y fijar. `pnpm test:db` como anónimo: editar, borrar y fijar llegan a la
  base y los rechazan los permisos; reportar algo inexistente no escribe. Las reglas de
  la base (solo el dueño cambia el texto, el autor fija y borra, 3 reportes ocultan) ya
  las cubren las pruebas SQL de 0002.
- **Ajustes tras la prueba manual** (autor, 2026-12-19): el botón que despliega las
  respuestas dice "Ver N respuestas" / "Ocultar respuestas" en lugar de "Ver hilo", para
  no confundirlo con los Hilos de la otra pestaña. El ⋯ va en la línea del nombre, a la
  derecha (antes iba al final de la fila de acciones del comentario raíz); con eso
  queda antes que Me gusta al recorrer con Tab.
- **Pendiente:** reportar no se puede probar a mano con la cuenta del autor (nadie se
  reporta a sí mismo); queda probado en SQL y en componentes.

### Resultado del bloque 4

- **Reacciones** (`reaction-buttons.tsx`, una sola pieza para la ficha y el lector): en
  el panel del libro con su recuento; en el pie del capítulo sin números. Sin sesión, cada
  reacción es un enlace "…. Entra para reaccionar". Con sesión, `aria-pressed`, cambio
  optimista (el recuento resta a la anterior y suma a la nueva, `reactionCountsShown`) y
  aviso `role="alert"` si falla. "Reaccionar" en la barra de selección ya lleva a
  botones que funcionan.
- **Escritura de la reacción** (`writeReaction`, `reaction-writes.ts`): en lugar de leer
  primero, intenta `update` de la suya (el caso más común tras la primera vez) y, si no
  cambió ninguna fila, `insert`; si el `insert` choca con el único (`23505`), repite el
  `update`. Quitar es un `delete` filtrado por usuario y destino. El destino que envía el
  cliente se valida con `parseReactionTarget` (forma exacta e identificadores) y su id se
  busca en la base (`resolveBookId` / `resolveChapterId`, compartidos con comentar).
- **Me gusta de Quotes** (`quote-like-button.tsx`, `writeQuoteLike`): optimista sobre la
  lista de ids (`withQuoteLike`), un solo componente para todos los fragmentos. Un error
  se muestra en el aviso del feed (`role="status"`), donde ya iban los de compartir.
- **Cómo se confirma lo optimista:** el libro llama a `updateTag(reactions:<slug>)`, que
  además vuelve a renderizar la página. El capítulo y el feed no tienen nada en caché que
  invalidar: llaman a `refresh()` (Next 16), que solo vuelve a ejecutar la parte dinámica
  de la ruta (la reacción o los Me gusta propios). Así el estado confirmado siempre viene
  del servidor, igual que en los Me gusta de comentarios.
- **Ayudantes compartidos:** `action-session.ts` reúne la lectura de la sesión y la
  traducción de errores que usan las tres familias de acciones.
- **Pruebas:** unitarias (`parseReactionTarget`, `isReactionKind`, `nextReaction`,
  `reactionCountsShown`, `withQuoteLike`); componentes (reacciones: cargando, sin sesión,
  marcar, cambiar, quitar, revertir, capítulo sin números; feed: cargando, sin sesión,
  marcar solo el actual, quitar, revertir); `pnpm test:db` como anónimo (reaccionar,
  quitar y Me gusta llegan a la base y los rechazan los permisos; un capítulo inexistente
  no se escribe); SQL (`0003_escritura.sql`, 9 casos nuevos: cambiar y quitar solo lo
  propio, no mover la reacción a otro libro, un Me gusta por Quote).
- **Pendiente:** la prueba manual de las reacciones con la cuenta del autor. El Me gusta
  de Quotes no se puede probar a mano hasta que haya Quotes publicados (hoy el feed está
  vacío).

### Resultado del bloque 5

- **Abrir un hilo** (`thread-form.tsx`): "Abrir un hilo nuevo" despliega en la lista Tema
  y Mensaje (contadores cerca del límite, Escape o "Cancelar" lo cierran y devuelven el
  foco al botón). Sin sesión es "Entra para abrir un hilo"; sin nombre elegido, "Elige tu
  nombre para abrir un hilo". Al publicar, la acción refresca `threads:<slug>` y lleva a
  la página del hilo (`redirect`). Si falla, conserva lo escrito y vuelve al tema.
- **Lista de hilos:** el tema de cada hilo es un enlace a su página; "Abierto por … · N
  respuestas" queda debajo como texto (así el nombre del enlace es solo el tema).
- **Página del hilo** (`/libros/[slug]/hilos/[id]`, `thread-view.tsx`): cabecera oscura
  como la ficha ("Volver a <libro>") y una tarjeta clara con el tema (`h1`), quién lo abrió,
  fecha, "editado", el mensaje, el menú ⋯ del hilo, las respuestas ("Todavía no hay
  respuestas.") y la caja para responder. Las respuestas son comentarios con `thread_id`:
  tienen Me gusta, Responder, editar, borrar, reportar y fijar como los demás.
  `generateStaticParams` solo declara el parámetro de relleno; el resto se genera al
  pedirlo. Un hilo de otro libro, oculto o con un id mal formado responde 404.
- **Menú ⋯ del hilo:** el dueño edita (tema y mensaje en su lugar) y borra; el autor
  borra cualquiera; los demás reportan (`threadPermissions`). Borrar lleva a la ficha del
  libro con `redirect(…, replace)` para que "atrás" no vuelva a un hilo que ya no existe.
  El menú ⋯ pasa a ser una pieza genérica (`ManageMenu`) que usan comentarios e hilos.
- **Desviación de datos:** en lugar de que `Thread` gane `body`, `createdAt` y `editedAt`,
  se añade `ThreadDetail` (extiende `Thread`). La lista sigue pidiendo solo lo que muestra;
  el mensaje (hasta 1000 caracteres por hilo) solo se lee en la página.
- **Caché:** `getThread` comparte la etiqueta `threads:<slug>` con la lista, así editar,
  borrar o reportar un hilo refresca las dos. Comentar en un hilo refresca
  `comments:thread:<id>` y también `threads:<slug>` (la lista muestra el número de
  respuestas): lo hace `refreshComments`. El slug del formulario se comprueba en la base
  (`resolveThreadId` busca el hilo dentro de ese libro) antes de usarlo en la etiqueta.
- **Pruebas:** unitarias (destino hilo en `parseCommentTarget`, `validateThreadTopic` con
  emojis, `threadPermissions`, `commentTargetFromRow` de un hilo); componentes (lista:
  enlaces, cargando, sin sesión, sin nombre, desplegar y Escape, publicar, error; página:
  contenido, menú según quién mira, editar, Escape, error, borrar con confirmación y
  error, reportar); `pnpm test:db` como anónimo (hilo inexistente, respuestas de un hilo,
  Me gusta propios en un hilo, abrir, editar, borrar y reportar llegan a la base o se
  detectan antes); SQL (`0003_escritura.sql`, 9 casos nuevos: editar y marcar "editado",
  no editar ni borrar lo ajeno, no ocultar, no reportarse, un reporte por hilo, el autor
  borra un hilo ajeno). Verificación con datos reales: un hilo temporal con una respuesta
  se vio completo en el servidor de producción local y se borró después (0 filas).
- **Pendiente:** probar a mano abrir, responder, editar y borrar un hilo con la cuenta del
  autor. La prueba de `test:db` con un hilo existente no comprueba nada mientras la base
  no tenga hilos (lo dice en su comentario).

### Orden dentro del paso

Cada bloque termina con `pnpm check`, `pnpm build` y sus commits:

1. **Base y dominio** (hecho): migración `escribir_con_nombre` y sus pruebas SQL,
   `ReactionTarget`, traducción de errores, validaciones y lo propio de cada persona.
2. **Comentar** (hecho): caja, respuestas, cita desde la selección, Me gusta en comentarios.
3. **Gestionar** (hecho): editar, borrar, reportar, fijar.
4. **Reacciones y Me gusta de Quotes** (hecho): libro, capítulo y feed.
5. **Hilos** (hecho): abrir, página del hilo, responder, editar, borrar y reportar.

## Paso 3 · Estudio con borradores

> **Estado de esta sección:** Aprobada (2026-12-19). Implementada (falta la prueba manual).

Hoy el Estudio lee el catálogo público en caché, así que solo ve lo publicado:
`getStudioChapter` llama a `getPublishedChapter` y la lista de libros sale de
`getShelfBooks("mine")`. La base ya permite al autor leer borradores (política de
`chapters`: `status = 'publicado' or private.is_author()`, con pruebas en
`0002_reglas.sql`). Este paso solo cambia **quién lee y dónde**: el Estudio pasa a leer con
la sesión del autor, sin caché.

### Decisiones

| Pregunta                                 | Decisión                                                                                                                                                                                                                                                                                             |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ¿Dónde viven las lecturas del Estudio?   | Archivo nuevo `src/lib/data/studio.ts` (`server-only`), aparte de `catalog.ts`, que queda solo para lo público y en caché. `getStudioChapter` sale de `catalog.ts`. Las consultas, en `studio-queries.ts`, reciben el cliente como las demás para probarlas contra la base.                          |
| ¿Con qué cliente?                        | `createSessionClient()`. Nunca la clave secreta: lo que el autor ve lo decide RLS (`is_author()`), no la app.                                                                                                                                                                                        |
| ¿Se comprueba el rol antes de consultar? | Sí. `getViewer()` primero; si no es autor, `getStudioBooks()` devuelve `[]` y `getStudioChapter()` devuelve `null` **sin ninguna petición**. Es la cuarta barrera (tras `proxy.ts`, el layout y RLS) y evita que una ruta nueva que reutilice estas funciones lea con una sesión que no corresponde. |
| ¿Caché?                                  | **Ninguna.** Los borradores nunca entran en `'use cache'` (la caché compartida se sirve a todos). `getViewer()` ya usa `cache` de React, así que dentro de una petición la sesión se lee una vez.                                                                                                    |
| ¿Qué capítulos ve?                       | Todos los de los libros propios (`shelf = 'mine'`), publicados y en borrador, en orden. Los clásicos no aparecen en el Estudio (como hoy).                                                                                                                                                           |
| `generateStaticParams` del capítulo      | Solo el parámetro de relleno (`withPlaceholder([])`). Hoy salía del estante público: los borradores no se conocen en el build, y la página ya es dinámica porque lee cookies.                                                                                                                        |
| Enlaces de "Mis libros"                  | Llevan al capítulo con el que abre el libro (`defaultStudioChapter`: el primer borrador o el último), no siempre al primero. Un libro sin capítulos se muestra como texto con "Sin capítulos", no como enlace a una página que daría 404.                                                            |

### Datos

- `queryStudioBooks(client)`: libros `shelf = 'mine'` con todos sus capítulos (sin texto),
  por posición y número. Una petición, misma forma que `queryShelfBooks` sin el filtro de
  estado.
- `queryStudioChapter(client, slug, number)`: el libro propio con todos sus capítulos y el
  texto solo del pedido (embebido con alias, como `queryPublishedChapter`), sin filtro de
  estado. Una petición. `null` si no existe, no es propio o RLS lo oculta.
- `getStudioChapter(slug, number)` lanza las dos consultas en paralelo y devuelve
  `StudioContext` (`book`, `chapter`, `ownBooks`), como hoy.
- `/estudio` usa `getStudioBooks()` en vez de `getShelfBooks("mine")`: si el único libro
  propio solo tiene borradores, el autor entra en él y no ve el estado vacío.
- Tablas pequeñas y casi fijas (libros, capítulos de un autor): sin índices nuevos. Se
  revisa con `explain analyze` como autor.

### Pruebas

- **Unitarias:** `defaultStudioChapter` y `studioEntry` con libros que solo tienen
  borradores.
- **`pnpm test:db`** (anónimo): `queryStudioBooks` y `queryStudioChapter` no devuelven
  borradores ni su texto. Hoy la base no tiene libros propios, así que también se prueba
  con datos temporales (abajo).
- **SQL** (`supabase/tests/0003_escritura.sql` o un archivo `0003_estudio.sql`): la misma
  consulta que hace el Estudio (libros propios unidos a capítulos) devuelve los borradores
  como autor y no los devuelve como lector ni como anónimo. Cierra el criterio "Una
  petición directa a la API con la sesión de un lector no puede leer borradores".
- **Datos reales:** con `pnpm db:run`, un libro propio temporal con un capítulo publicado
  y uno en borrador. Se comprueba como anónimo que la galería, la ficha y el lector no
  muestran el borrador (y que su URL da 404), y con la consulta del Estudio como autor en
  SQL que sí aparece. Después se borra (0 filas).
- **Manual** (tú, con la cuenta del autor): `/estudio` abre el borrador, la lista de
  capítulos marca "Borrador" y "Publicado", "Vista previa" solo aparece en lo publicado.

### Resultado del paso 3

- **Datos:** `studio-queries.ts` (`queryStudioBooks`, `queryStudioChapter`) y `studio.ts`
  (`getStudioBooks`, `getStudioChapter`, `server-only`, sin caché). `getStudioChapter`
  salió de `catalog.ts`. El armado del capítulo se extrajo a `toChapterContext`
  (`catalog-queries.ts`, con pruebas unitarias) para que el lector y el Estudio no lo
  dupliquen.
- **Desviación:** las consultas filtran por **dueño** (`owner_id = viewer.id`, con índice
  `books_owner_idx`) en vez de por `shelf = 'mine'`. Un libro con dueño siempre es propio
  (`books_owner_by_shelf`) y así "Mis libros" ya es de quien escribe cuando haya más
  autores. Si llegara un libro con dueño que no es propio, la consulta falla
  (`jf_inconsistent_book`) en vez de ocultarlo.
- **Pruebas:** `pnpm check` 508 pruebas; `pnpm build` sin errores (las rutas del capítulo
  del Estudio solo declaran el relleno); `db:test` estudio 7/7 y el resto sin cambios;
  `test:db` 42.
- **Datos reales:** un autor temporal con un libro propio (capítulo 1 publicado y 2 en
  borrador):
  - `test:db` recorrió ese dueño y el anónimo solo recibió el capítulo publicado.
  - En SQL, como ese autor, la consulta del Estudio trajo los dos capítulos y el texto del
    borrador (`explain analyze`: 1,5 ms, lectura completa de tablas pequeñas, como se
    esperaba).
  - En el servidor de producción local, como anónimo: la ficha solo enlaza el capítulo 1,
    `/libros/estudio-temporal/leer/2` da el 404 (`noindex`) sin el texto, y `/estudio` y
    sus capítulos responden 404.
  - Se borró todo después (0 libros, capítulos y usuarios).
- **Pendiente:**
  - Probar a mano con la cuenta del autor: hoy la base no tiene libros propios, así que
    `/estudio` mostrará el estado vacío hasta que exista uno (se crean en la spec 0004 o
    con `pnpm db:run`).
  - ~~**Varios autores:** las políticas de `chapters` no miraban el dueño del libro.~~
    Resuelto en la spec 0004 (migración `estudio_escritura`): leer borradores y escribir
    capítulos queda limitado al dueño del libro (`private.can_manage_chapter`), como en
    `books`.

### Fuera de este paso

Editar, guardar, publicar, crear libros o capítulos y el asistente Claude: spec 0004. Los
botones siguen deshabilitados con "Disponible pronto".

## Orden de implementación

1. **Sesión y acceso:** migración `nombre_publico`, `@supabase/ssr`, `proxy.ts`,
   `getViewer()`, `/entrar`, `/cuenta/nombre`, menú de usuario, salir y Estudio protegido
   (sustituye la condición sobre `NODE_ENV`). Al terminar, el autor entra con su correo y
   se le asigna el rol con `pnpm db:run`.
2. **Escritura de la comunidad:** Server Actions para comentar, responder, editar, borrar,
   dar Me gusta, reaccionar, reportar y abrir hilos (con su página), traducción de los
   errores `jf_*`, `updateTag` de las etiquetas de 0002 y el estado propio (mi reacción,
   mis Me gusta). Su diseño detallado se escribe y se aprueba aquí antes de empezarlo.
3. **Estudio con borradores:** `getStudioChapter` lee con la sesión del autor e incluye
   los capítulos en borrador. Diseño en "Paso 3 · Estudio con borradores".

## Pruebas

- Unitarias: `parseNextPath` (rutas válidas, externas, `//`, `\`, esquemas, codificadas,
  largas), traducción de errores de Auth, validación del correo, del código y del nombre,
  y el paso de fila de perfil a `Viewer`.
- Componentes: los dos pasos de `/entrar` (foco, errores, cuenta atrás con reloj simulado),
  el nombre público y el menú de usuario (teclado y foco), con las Server Actions como
  límite simulado.
- SQL (`supabase/tests/`): el registro sin nombre no usa el correo; el dueño cambia su
  nombre y se recalculan las iniciales y `name_chosen`; nadie escribe `initials`, `role`
  ni `name_chosen` directamente; un lector no cambia el nombre de otro.
- Manual, con el correo del autor (miembro del equipo, el único que recibe correos sin
  SMTP propio): entrar, elegir nombre, volver a la página de origen, salir, y `/estudio`
  con 404 sin sesión, con 404 como lector y abierto como autor, en desarrollo y en el
  servidor de producción local. Las pruebas E2E automáticas llegan con Playwright (deuda
  anotada en CLAUDE.md).

## Criterios de aceptación

- [ ] Se entra con el código del correo y se vuelve a la página de origen.
- [x] Un `siguiente` externo o mal formado lleva a la galería.
- [ ] El primer ingreso pide el nombre público; el correo nunca se usa como nombre.
- [ ] Sin sesión o como lector, `/estudio` responde 404 (código de estado), en desarrollo y
      en producción; el autor lo abre en ambos.
- [x] Una petición directa a la API con la sesión de un lector no puede leer borradores
      (`0003_estudio.sql` y `0002_reglas.sql`).
- [x] Nadie puede asignarse el rol de autor ni cambiar sus iniciales o `name_chosen` desde
      la API.
- [ ] El menú de usuario funciona con teclado y la cabecera no salta al cargar la sesión.
- [x] Sin sesión, las acciones de escritura piden entrar y no envían nada (paso 2).

## Preguntas abiertas

- **Dominio del remitente:** qué dominio verificar en Resend. No bloquea el paso 1 (el autor
  recibe el código desde `onboarding@resend.dev`), pero sí abrir el registro a lectores.
