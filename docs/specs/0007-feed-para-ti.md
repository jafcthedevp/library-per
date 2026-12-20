# 0007 · Feed Para ti

- **Estado:** Borrador
- **Fecha:** 2026-12-16
- **Fase:** 2 · Comunidad (después del MVP)
- **Depende de:** 0006 (perfiles, seguidores y Quotes de lectores)

## Problema

Con Quotes de muchas personas, un feed cronológico se llena de lo que no interesa. "Para ti"
debe mostrar a cada lector los fragmentos que probablemente le gusten, según sus gustos y
las personas que sigue, sin encerrarlo en lo mismo de siempre.

## Alcance

**Incluye:**

- Pestañas del feed de Quotes: **Para ti**, **Siguiendo** (0006) y **Este libro** (ya existe).
- Un algoritmo de puntuación explicable, calculado en Postgres.
- La etiqueta "¿Por qué veo esto?" en cada Quote de Para ti.
- Arranque en frío: géneros favoritos (hasta 3) elegidos al registrarse o en "Editar
  perfil". La columna `profiles.favorite_categories` la trae esta spec (la 0006 se la
  pasó, porque es la única que la usa).

**No incluye:**

- Aprendizaje automático ni embeddings (fase posterior, ver "Evolución").
- Rastreo fuera del sitio ni datos de terceros.

## Comportamiento

- Para ti carga 20 Quotes; al llegar al final pide los siguientes 20.
- Cada Quote muestra en pequeño el motivo principal: "Porque sigues a @ana",
  "Porque te gusta Poesía" o "Popular esta semana".
- Sin sesión: Para ti muestra lo popular y variado (sin personalizar).
- Si no hay suficientes Quotes nuevos, se completa con populares que el lector no haya
  marcado con Me gusta.

## Algoritmo (versión 1)

Para cada Quote candidato se calcula una puntuación de 0 a 1:

```
puntuación = 0.40 · afinidad + 0.30 · red + 0.20 · popularidad + 0.10 · novedad
```

| Señal           | Cómo se calcula                                                                                                                                                                                   |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Afinidad**    | Qué parte de tus Me gusta y reacciones fueron a la categoría del libro del Quote (0–1), + 0.2 si ya interactuaste con ese mismo libro. Sin historial: 1 si la categoría está entre tus favoritas. |
| **Red**         | 1 si sigues a quien lo publicó; 0.5 si le gustó a alguien que sigues; 0 si no.                                                                                                                    |
| **Popularidad** | Me gusta con caída en el tiempo: `likes / (horas + 2)^1.5`, normalizado entre los candidatos.                                                                                                     |
| **Novedad**     | 1 si tiene menos de 24 h, baja linealmente hasta 0 a los 7 días.                                                                                                                                  |

Reglas después de puntuar:

- Se excluyen los Quotes propios, los que ya tienen tu Me gusta y los ocultos.
- **Variedad:** como máximo 2 Quotes del mismo dueño y 2 del mismo libro por página.
- Candidatos: los 500 más recientes de los últimos 30 días + los 200 con más Me gusta,
  para que el cálculo sea acotado.

Los pesos viven en una sola función SQL (`feed_for_you`) y en esta spec; cambiarlos es
una migración revisada, no un ajuste escondido.

## Datos

- Función `public.feed_for_you(page_size int, cursor ...)` con `security invoker`: respeta
  RLS y devuelve `quote_id`, `score` y `reason`. Paginación por puntuación + id.
- Señales que ya existen: `quote_likes`, `reactions`, `follows` (0006). Nueva en esta
  spec: `profiles.favorite_categories` (`text[]`, hasta 3 categorías válidas).
- Índices necesarios: `quote_likes (quote_id)` (existe), `quote_likes (user_id, created_at)`,
  `reactions (user_id)`, `quotes (created_at desc)`.
- Si con datos reales tarda más de 150 ms, se precalcula la afinidad por usuario en una
  tabla que se actualiza con triggers. Se decide midiendo con `explain analyze`, no antes.

## Seguridad y privacidad

- El cálculo usa solo lo que el usuario hizo dentro del sitio.
- Nadie puede ver las señales de otro usuario: la función devuelve solo el resultado.
- "¿Por qué veo esto?" nunca revela a quién le gustó algo, salvo que sea alguien que sigues.

## Medición

- Tasa de Me gusta sobre Quotes mostrados en Para ti frente a Siguiendo.
- Para medir "mostrados" hace falta registrar impresiones; se diseña en esta spec antes de
  implementarlo (pregunta abierta).

## Evolución

1. Precalcular afinidad si hace falta por rendimiento.
2. Embeddings del texto (pgvector en Supabase) para recomendar por similitud de contenido.
3. Señal de lectura (capítulos leídos), cuando se guarde el progreso.

## Criterios de aceptación

- [ ] Con un usuario que solo dio Me gusta a Poesía, los primeros Quotes de Para ti son mayoritariamente de Poesía, pero no todos (variedad).
- [ ] Nunca aparecen Quotes propios, ocultos ni con Me gusta del usuario.
- [ ] No hay más de 2 Quotes del mismo dueño ni del mismo libro por página.
- [ ] Un usuario nuevo con géneros favoritos ve esos géneros primero.
- [ ] Cada Quote trae un motivo correcto según la señal que más pesó.
- [ ] Una página tarda menos de 150 ms en la base con 10 000 Quotes de prueba.

## Pruebas

- SQL: escenarios con usuarios y señales conocidas; se comprueba el orden y los motivos.
- Unitarias: mapeo del motivo a texto.
- E2E: cambiar de pestaña y paginar.

## Preguntas abiertas

- ¿Registramos impresiones (qué Quotes vio cada usuario) para medir y para no repetir? Da
  mejores resultados, pero es una escritura por cada Quote mostrado.
- ¿Se añade un "No me interesa" para que el lector corrija el feed?
