# 0004 · Estudio de escritura y asistente Claude

- **Estado:** Borrador
- **Fecha:** 2026-12-15
- **Depende de:** 0002, 0003

## Problema

El autor necesita escribir y publicar capítulos desde la web, con ayuda de Claude, y
decidir qué fragmentos se vuelven Quotes.

## Alcance

**Incluye:** editor de capítulos con guardado automático, crear libros y capítulos,
publicar, acciones de Claude sobre la selección y el capítulo, y creación de Quotes.

**No incluye:** colaboración en tiempo real ni historial de versiones (fase posterior).

## Comportamiento

- **Editor:** negrita, cursiva, diálogo y separador de escena. Guardado automático con indicador real ("Guardando…", "Guardado", "Error al guardar · Reintentar").
- **Publicar capítulo:** pide confirmación; pasa el estado a `publicado` y fija `published_at`.
- **Claude sobre la selección:** Reescribir, Continuar desde aquí, Más emotivo y Convertir en Quote.
- **Asistente:** Continuar la escena, Ideas de giro, Mejorar diálogo, Ortografía y ritmo, y una petición libre. La propuesta se muestra aparte con Insertar / Otra versión / Descartar; **nunca** se inserta sin que el autor lo acepte.
- **Fragmentos para Quotes:** Claude sugiere pasajes; el autor marca cuáles crear (máximo 280 caracteres cada uno).

## Datos y seguridad

- Las llamadas a la API de Claude se hacen solo desde el servidor (Route Handler o Server Action) con la clave en una variable de entorno del servidor.
- Cada llamada comprueba que el usuario es el autor y aplica un límite de uso.
- El texto del capítulo solo se envía a Claude cuando el autor pulsa una acción.
- Usar el modelo más reciente de Claude disponible en el momento de implementar; confirmar el id y las tarifas en la documentación oficial.

## Criterios de aceptación

- [ ] Un cambio en el editor se guarda solo en ≤ 2 s y el indicador refleja el estado real.
- [ ] Un lector no puede llamar a los endpoints del asistente (403/404).
- [ ] Una propuesta de Claude no modifica el capítulo hasta pulsar "Insertar".
- [ ] "Crear Quotes seleccionados" crea exactamente los fragmentos marcados.
- [ ] Publicar un capítulo lo hace visible en el lector y en la galería sin redeploy (revalidación por etiqueta de caché).

## Estado actual

La pantalla existe con la estructura de la maqueta y todas sus acciones deshabilitadas
(ver 0001). Solo está disponible en desarrollo.
