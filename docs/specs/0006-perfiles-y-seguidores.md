# 0006 · Perfiles y seguidores

- **Estado:** Borrador
- **Fecha:** 2026-12-16
- **Fase:** 2 · Comunidad (después del MVP)
- **Depende de:** 0002 (esquema), 0003 (sesión)

## Problema

Los lectores quieren guardar y compartir las frases que los marcaron, y seguir a otras
personas para descubrir lecturas a través de ellas. Hoy solo el autor publica Quotes y no
existen perfiles públicos.

## Alcance

**Incluye:**

- Perfil público de cada usuario con nombre de usuario único.
- Seguir y dejar de seguir (en una sola dirección, sin aprobación).
- Publicar un Quote desde la pantalla Citar: aparece en el perfil de quien lo publica y en
  el feed Siguiendo de sus seguidores.

**No incluye:**

- Feed Para ti y su algoritmo (0007).
- Notificaciones, mensajes privados, bloquear o silenciar usuarios (fase posterior).
- Perfiles privados: en esta fase todos los perfiles son públicos.
- Que los lectores publiquen libros (fase 3).

## Comportamiento

### Perfil

- URL pública `/@usuario`. Next usa las carpetas con `@` para rutas paralelas, así que la
  ruta real es `/perfil/[usuario]` y `next.config.ts` reescribe `/@:usuario` hacia ella.
- Cabecera: nombre, `@usuario`, biografía (máx. 160), número de seguidores y seguidos, y el
  botón Seguir / Siguiendo (no aparece en el perfil propio).
- Contenido: los Quotes de la persona, del más nuevo al más antiguo, paginados.
- Estado vacío: "Todavía no publicó ningún Quote."
- Al registrarse, el usuario elige su `@usuario` y hasta 3 géneros favoritos (los usa 0007).

### Seguir

- Seguir es inmediato; el botón cambia a "Siguiendo" con `aria-pressed="true"`.
- Las listas de seguidores y seguidos se ven desde el perfil.
- Sin sesión, "Seguir" lleva a iniciar sesión y vuelve al perfil.

### Publicar un Quote

- En Citar, "Publicar en {SITE_NAME}" se habilita con sesión.
- Guarda el fragmento, el color elegido, el capítulo y el libro de origen.
- El Quote lleva siempre al fragmento en el lector ("Llegaste aquí desde este Quote").
- El dueño puede borrar sus Quotes. No se editan: si cambia el texto, deja de ser una cita.

## Datos

Cambios sobre el esquema de 0002:

| Tabla      | Cambio                                                                                                                                                                                                                                |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `profiles` | `username` (`unique`, `^[a-z0-9_]{3,30}$`, guardado en minúsculas), `bio` (≤ 160), `favorite_categories text[]` (≤ 3, solo categorías válidas)                                                                                        |
| `follows`  | Nueva: `follower_id`, `followee_id`, `created_at`. Clave primaria `(follower_id, followee_id)`; `check (follower_id <> followee_id)`; índice `(followee_id, created_at desc)`                                                         |
| `quotes`   | `owner_id` (quién lo publicó; los del autor también lo tienen), `color` (`vino` \| `verde-azulado` \| `indigo`). `feed_position` pasa a ser opcional: solo para los Quotes que el autor destaca. Índice `(owner_id, created_at desc)` |

Reglas en la base:

- **El fragmento existe de verdad:** un trigger comprueba que el texto del Quote aparece en
  los bloques del capítulo publicado (comparando texto normalizado). No se puede "citar"
  algo que el libro no dice.
- Mismo límite de frecuencia que los comentarios (5/min, 30/h) y sin repetidos en 24 h.
- Los Quotes ocultos por reportes (3 reportes) siguen la regla de 0002.

Consultas:

- Perfil: un perfil por `username` + conteos de seguidores/seguidos (`count` en la base) +
  primera página de Quotes con keyset `(created_at, id)`. Una petición por bloque.
- Siguiendo: Quotes cuyo `owner_id` está entre los seguidos, `order by created_at desc`,
  paginado con keyset. Usa `follows (follower_id, ...)` por la clave primaria y
  `quotes (owner_id, created_at desc)`.

## Seguridad

| Tabla               | Leer                                                 | Crear                                  | Borrar              |
| ------------------- | ---------------------------------------------------- | -------------------------------------- | ------------------- |
| `follows`           | Todos                                                | Con sesión, `follower_id = auth.uid()` | Solo el dueño       |
| `quotes` (lectores) | Todos si el capítulo está publicado y no está oculto | Con sesión, `owner_id = auth.uid()`    | El dueño o el autor |

- `username` solo lo cambia su dueño, máximo una vez cada 30 días (evita suplantaciones).
- Lista de nombres reservados: `admin`, `soporte`, el nombre del sitio, rutas (`libros`, `quotes`, `estudio`…).

## Accesibilidad

- Seguir: `<button aria-pressed>` con texto visible que cambia ("Seguir" / "Siguiendo").
- Los conteos son enlaces con nombre completo ("120 seguidores").
- La lista de Quotes es una lista (`<ul>`) con cada Quote como `<article>`.

## Criterios de aceptación

- [ ] `/@usuario` muestra el perfil; un usuario inexistente da 404.
- [ ] Dos usuarios no pueden tener el mismo `username` (sin importar mayúsculas).
- [ ] Nadie puede seguirse a sí mismo ni seguir dos veces a la misma persona.
- [ ] Un Quote cuyo texto no está en el capítulo es rechazado por la base.
- [ ] Un Quote publicado aparece en el perfil de su dueño y en Siguiendo de sus seguidores, no en el de otros.
- [ ] Sin sesión, Seguir y Publicar llevan a iniciar sesión y no envían nada.
- [ ] Las consultas del perfil y de Siguiendo usan índices (revisado con `explain analyze`).

## Pruebas

- Unitarias: validación de `username`, normalización del fragmento.
- Integración: botón Seguir (estado y `aria-pressed`), publicar desde Citar.
- SQL: reglas de `follows` y del fragmento en `supabase/tests/`.
- E2E: publicar un Quote y verlo desde la cuenta de un seguidor.

## Preguntas abiertas

- ¿Mostrar en el perfil qué está leyendo la persona? Requiere guardar el progreso de lectura
  (hoy no se guarda).

## Decisiones y desviaciones

- La pantalla Citar ya no tiene la pregunta abierta de 0002: la tarjeta va al perfil y al
  feed de los seguidores.
