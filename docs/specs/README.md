# Especificaciones

Cada funcionalidad tiene una spec **antes** de implementarse. La spec es la fuente de
verdad: si el código y la spec no coinciden, se corrige uno de los dos en el mismo cambio.

## Proceso

1. Copiar `_plantilla.md` como `NNNN-nombre-corto.md` (número siguiente, 4 dígitos).
2. Escribir el problema, el alcance y los criterios de aceptación. Estado: `Borrador`.
3. Revisarla y pasarla a `Aprobada` antes de escribir código.
4. Implementar. Los criterios de aceptación se convierten en pruebas.
5. Al terminar, marcar `Implementada` y anotar las decisiones y desviaciones.

Estados: `Borrador` → `Aprobada` → `En curso` → `Implementada` (o `Descartada`).

## Hoja de ruta

El sitio empieza con un solo autor y se abrirá a más autores después. El nombre del sitio es
provisional y vive en `SITE_NAME` (`src/lib/site.ts`).

| Fase                       | Qué incluye                                                                                                      | Specs          |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------- | -------------- |
| **1 · MVP**                | Tus libros y los clásicos peruanos: leer, comentar, hilos, reacciones, Me gusta, Quotes elegidos por ti, Estudio | 0001–0005      |
| **2 · Comunidad**          | Perfiles públicos, seguir, Quotes publicados por lectores, feed Siguiendo y Para ti                              | 0006, 0007     |
| **3 · Plataforma abierta** | Cualquier persona publica sus libros, con su propio Estudio y la moderación de sus comentarios e hilos           | (por escribir) |

Reglas para no cerrar puertas a la fase 3:

- Cada libro propio tiene dueño (`books.owner_id`) desde la fase 1, aunque solo tú puedas
  crear libros.
- El rol `author` significa "puede publicar libros". En la fase 3 se dará a quien lo pida
  o a todos; las políticas de moderación pasarán a depender del dueño del libro.
- Las políticas de `chapters` (leer borradores, crear, editar y borrar capítulos) hoy solo
  miran el rol `author`; antes de la fase 3 deben mirar también el dueño del libro (spec
  0003, "Resultado del paso 3"). El Estudio ya filtra por dueño.

## Índice

| #    | Spec                                                      | Fase | Estado       |
| ---- | --------------------------------------------------------- | ---- | ------------ |
| 0001 | [Pantallas y navegación](0001-pantallas-y-navegacion.md)  | 1    | Implementada |
| 0002 | [Modelo de datos en Supabase](0002-modelo-de-datos.md)    | 1    | En curso     |
| 0003 | [Autenticación y roles](0003-autenticacion.md)            | 1    | En curso     |
| 0004 | [Estudio y asistente Claude](0004-estudio-y-asistente.md) | 1    | Borrador     |
| 0005 | [Sistema de diseño](0005-sistema-de-diseno.md)            | 1    | Implementada |
| 0006 | [Perfiles y seguidores](0006-perfiles-y-seguidores.md)    | 2    | Borrador     |
| 0007 | [Feed Para ti](0007-feed-para-ti.md)                      | 2    | Borrador     |
