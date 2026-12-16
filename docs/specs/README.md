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

## Índice

| #    | Spec                                                      | Estado                              |
| ---- | --------------------------------------------------------- | ----------------------------------- |
| 0001 | [Pantallas y navegación](0001-pantallas-y-navegacion.md)  | Implementada (con datos de maqueta) |
| 0002 | [Modelo de datos en Supabase](0002-modelo-de-datos.md)    | En curso                            |
| 0003 | [Autenticación y roles](0003-autenticacion.md)            | Borrador                            |
| 0004 | [Estudio y asistente Claude](0004-estudio-y-asistente.md) | Borrador                            |
| 0005 | [Sistema de diseño](0005-sistema-de-diseno.md)            | Implementada                        |
