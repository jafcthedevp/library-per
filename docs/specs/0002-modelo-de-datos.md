# 0002 · Modelo de datos en Supabase

- **Estado:** Borrador
- **Fecha:** 2026-12-15
- **Depende de:** 0003 (roles para las políticas RLS)

## Problema

Hoy los datos salen de `src/lib/data/fixtures.ts`. Hay que guardarlos en Supabase
(Postgres) sin cambiar la UI: solo cambia la implementación de `src/lib/data/catalog.ts`,
que mantiene sus firmas.

## Alcance

**Incluye:** tablas, restricciones, índices, políticas RLS, el mapeo a los tipos del
dominio y la persistencia de comentarios, reacciones, Me gusta, hilos y citas.

**No incluye:** el Estudio (0004) ni el inicio de sesión en sí (0003).

## Esquema propuesto

Todas las tablas: `id uuid primary key default gen_random_uuid()`, `created_at timestamptz not null default now()` y **RLS activado**.

| Tabla         | Columnas clave                                                                                                                                                                                          | Restricciones e índices                                                                                                                                                                                                  |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `profiles`    | `id` (= `auth.users.id`), `display_name`, `initials`, `role` (`reader` \| `author`)                                                                                                                     | `role` con valor por defecto `reader`                                                                                                                                                                                    |
| `books`       | `slug`, `shelf` (`mine` \| `classics`), `position`, `title`, `hook`, `synopsis`, `category`, `cover_color`, `status`, `updated_at`, `classic_author_name`, `classic_author_born`, `classic_author_died` | `unique(slug)`; `unique(shelf, position)`; `check (cover_color ~ '^#[0-9A-Fa-f]{6}$')`; `check` de categoría válida por estante; `check` de que los campos de autor existen solo en clásicos; índice `(shelf, position)` |
| `chapters`    | `book_id`, `number`, `title`, `status` (`publicado` \| `borrador`), `published_at`, `blocks jsonb`                                                                                                      | `unique(book_id, number)`; índice parcial `(book_id, number) where status = 'publicado'`                                                                                                                                 |
| `quotes`      | `chapter_id`, `text`, `feed_position`                                                                                                                                                                   | `check (char_length(text) between 1 and 280)`; índice `(feed_position)` y `(chapter_id)`                                                                                                                                 |
| `comments`    | `author_id`, `book_id`, `chapter_id`, `quote_id`, `parent_id`, `body`, `citation_text`, `citation_chapter_id`, `pinned`                                                                                 | `check` de que se apunta exactamente a uno de `book_id`/`chapter_id`/`quote_id`; `check (char_length(body) between 1 and 1000)`; índices por cada destino + `created_at`, y por `parent_id`                              |
| `threads`     | `book_id`, `opened_by`, `topic`                                                                                                                                                                         | índice `(book_id, created_at desc)`                                                                                                                                                                                      |
| `reactions`   | `user_id`, `book_id`, `chapter_id`, `kind`                                                                                                                                                              | Una reacción por usuario y destino: índices únicos parciales `(user_id, book_id)` y `(user_id, chapter_id)`; índice por destino para contar                                                                              |
| `quote_likes` | `user_id`, `quote_id`                                                                                                                                                                                   | clave primaria `(user_id, quote_id)`; índice `(quote_id)`                                                                                                                                                                |

Los conteos (reacciones, respuestas, Me gusta) se calculan con `count` en la base de datos
o con una vista; nunca se traen todas las filas para contarlas en JavaScript.

## Políticas RLS

| Tabla                      | Leer                                         | Crear                                        | Editar / borrar                         |
| -------------------------- | -------------------------------------------- | -------------------------------------------- | --------------------------------------- |
| `books`                    | Todos                                        | Autor                                        | Autor                                   |
| `chapters`                 | Todos si `status = 'publicado'`; autor todos | Autor                                        | Autor                                   |
| `quotes`                   | Todos si su capítulo está publicado          | Autor                                        | Autor                                   |
| `comments`                 | Todos (de contenido publicado)               | Usuario con sesión, `author_id = auth.uid()` | El dueño; el autor puede fijar y borrar |
| `threads`                  | Todos                                        | Usuario con sesión                           | El dueño o el autor                     |
| `reactions`, `quote_likes` | Todos (agregados)                            | Usuario con sesión, `user_id = auth.uid()`   | Solo el dueño                           |
| `profiles`                 | Todos (`display_name`, `initials`)           | Trigger al registrarse                       | El dueño, sin cambiar `role`            |

El rol de autor se comprueba con una función `is_author()` `security definer` y `stable`
que lee `profiles.role`; cambiar `role` solo es posible desde una migración o el panel.

## Mapeo al dominio

- Generar tipos con `generate_typescript_types` y guardarlos en `src/lib/data/database.types.ts`.
- `catalog.ts` mapea las filas a `Book`, `Chapter`, `Comment`… y valida `blocks` (jsonb) antes de devolverlo.
- Las funciones mantienen sus firmas actuales; `getComments(target)` filtra por destino en la consulta.

## Criterios de aceptación

- [ ] Un usuario anónimo no puede leer un capítulo en borrador (probado contra la base con la clave publicable).
- [ ] Un lector no puede crear un comentario a nombre de otro (`author_id` distinto) ni modificar un libro.
- [ ] Un comentario vacío o de más de 1000 caracteres es rechazado por la base, no solo por la UI.
- [ ] Un lector no puede tener dos reacciones en el mismo libro.
- [ ] Las consultas de la galería, el libro, el lector y el feed hacen una sola petición cada una (sin N+1).
- [ ] `get_advisors` (seguridad y rendimiento) no devuelve avisos.
- [ ] Las pruebas de `catalog.test.ts` pasan contra la base de datos de pruebas.

## Preguntas abiertas

- ¿Los comentarios necesitan moderación previa o se publican al instante?
- ¿Los hilos son un tipo de comentario (`parent_id`) o una tabla aparte, como se propone?
- ¿Los clásicos se cargan desde una fuente pública (p. ej. Wikisource) o a mano?
