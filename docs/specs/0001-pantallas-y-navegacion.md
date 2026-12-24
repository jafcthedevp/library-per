# 0001 · Pantallas y navegación

- **Estado:** Implementada (lee de Supabase; la escritura llega con 0003)
- **Fecha:** 2026-12-15
- **Depende de:** 0005 (sistema de diseño). La persistencia depende de 0002 y 0003.
- **Maqueta:** https://claude.ai/code/artifact/0c9ba0e0-e9c6-47ae-848c-af2b95ec70a6

## Problema

Llevar la maqueta de 7 pantallas a una web real y navegable, con la misma apariencia,
para que el flujo del lector se pueda probar antes de conectar la base de datos.

## Alcance

**Incluye:** las 7 pantallas, sus rutas, la navegación entre ellas y toda la interacción
local (filtros, pestañas, tema del lector, selección de texto, etc.).

**No incluye:** guardar datos (comentarios, reacciones, Me gusta, citas), inicio de sesión
ni el asistente Claude. Esas acciones se ven en la UI pero están deshabilitadas (ver
"Pendiente"); hasta el paso 3 de 0002 algunas guardaban solo en el navegador.

## Flujo del lector

Galería → Ver libro → Abrir libro → Lector → Citar / Comentar / Reaccionar.
Galería → Ver Quotes → Feed → Leer este capítulo (llega resaltado al fragmento).

## Rutas

| #   | Pantalla                   | Ruta                                          | Tipo de render                           |
| --- | -------------------------- | --------------------------------------------- | ---------------------------------------- |
| 1   | Galería                    | `/`                                           | Estático                                 |
| 2   | Vista del libro            | `/libros/[slug]`                              | `generateStaticParams`                   |
| 3   | Quotes (feed)              | `/quotes`                                     | Estático                                 |
| 4   | Lector                     | `/libros/[slug]/leer/[capitulo]`              | `generateStaticParams`                   |
| 5a  | Comentarios de un Quote    | `/quotes/[id]/comentarios`                    | `generateStaticParams`                   |
| 5b  | Comentarios de un capítulo | `/libros/[slug]/leer/[capitulo]/comentarios`  | `generateStaticParams`                   |
| 6   | Citar un fragmento         | `/libros/[slug]/leer/[capitulo]/citar?texto=` | Estático + Suspense (lee `searchParams`) |
| 7   | Estudio (privado)          | `/estudio` → `/estudio/[slug]/[capitulo]`     | Solo el autor (spec 0003)                |

Las URLs se construyen con `src/lib/routes.ts`.

## Comportamiento por pantalla

### 1. Galería

- Estantes "Mis libros" y "Clásicos peruanos" (`aria-pressed`). Cambiar de estante reinicia el filtro y la tarjeta abierta.
- Filtros por categoría según el estante (`Todos` + categorías).
- Tarjetas en acordeón: la activa se expande a color; las demás quedan plegadas en gris con un texto vertical (categoría o autor).
- Pasar el ratón abre una tarjeta. Con teclado, cada tarjeta plegada es un botón "Mostrar …"; al activarlo, el foco pasa a "Ver libro".
- Los clásicos muestran el autor con sus años y la nota de dominio público.
- Estado vacío si un filtro no tiene libros, y también si el estante entero está vacío (hoy "Mis libros", hasta que se carguen los libros propios): "Aún no hay libros en este estante."

### 2. Vista del libro

- Portada grande con animación de acercamiento; datos calculados: capítulos publicados, minutos de lectura (200 palabras/min, a partir del recuento de palabras que guarda la base) y fecha de actualización.
- Los clásicos muestran "Texto: Wikisource" con enlace a la revisión importada (se abre en otra pestaña, avisado en el nombre accesible).
- Panel de comunidad: reacciones con su número real, pestañas Comentarios/Hilos con el patrón ARIA de pestañas y flechas del teclado, hilos desplegables y caja para comentar. Comentar, responder, dar Me gusta a los comentarios, reaccionar y abrir hilos funcionan con sesión (spec 0003, paso 2); sin sesión llevan a entrar. Cada hilo enlaza a su página.

### 3. Quotes (feed)

- En escritorio, el Quote actual sobre la imagen de su libro y los vecinos a los lados (spec 0010).
  En móvil, un fragmento a pantalla completa sobre el color profundo de la portada.
- Se avanza y se vuelve con botones y con las flechas ← →.
- "Para ti" muestra todo; "Este libro" filtra por el libro del fragmento actual. "Siguiendo"
  es otra página, `/quotes/siguiendo` (spec 0006).
- Me gusta (por fragmento, guardado con sesión; sin ella lleva a entrar), Comentar, Citar (lleva el texto) y Compartir (Web Share API o copia del enlace).
- "Leer este capítulo" abre el lector en el fragmento (`#quote-<id>`).
- Sin Quotes publicados: "Todavía no hay Quotes publicados." con un enlace a la galería.

### 4. Lector

- Índice de capítulos publicados (✓ leídos, ● actual), progreso y barra superior.
- Modo claro/oscuro y tres tamaños de letra.
- Al seleccionar texto aparece una barra: Citar (con el texto), Comentar y Reaccionar.
- Si se llega desde un Quote, el fragmento se resalta con "Llegaste aquí desde este Quote" (CSS `:target`).
- Reacciones al capítulo (guardadas con sesión, sin números) y navegación al capítulo anterior/siguiente.

### 5. Comentarios e hilos

- Desde Quotes, en escritorio se abren en un panel a la derecha sin salir del feed (spec 0010).
- En móvil, hoja inferior sobre el color del libro, con el texto comentado encima.
- Pestañas Comentarios/Hilos, Me gusta (con su número), Responder y hilos desplegables; el primer hilo con respuestas abre desplegado. Me gusta, Responder, la caja y abrir hilos funcionan con sesión (spec 0003, paso 2); "Comentar" desde la selección del lector trae la frase como cita.
- Página de cada hilo (`/libros/[slug]/hilos/[id]`, no está en la maqueta): tema, mensaje, quién lo abrió, respuestas y caja para responder (spec 0003, paso 2, bloque 5).
- Sin comentarios: "Todavía no hay comentarios." (igual en el panel de la ficha del libro). Sin hilos: "Todavía no hay hilos." Sin la invitación ("Escribe el primero", "Abre el primero") mientras comentar y abrir hilos estén deshabilitados (spec 0002, paso 3); vuelve con 0003.

### 6. Citar un fragmento

- Muestra la frase seleccionada (normalizada, máximo 280 caracteres), la vista previa de la tarjeta y tres colores.
- Sin frase: invita a volver al capítulo.
- Publicar la cita con un comentario opcional; si la frase no se puede publicar, dice por qué
  (spec 0006, bloque 4).

### 7. Estudio

- Libros propios, capítulos con estado (Publicado/Borrador), editor con barras de formato y de Claude, recuento de palabras, asistente y selección de fragmentos para Quotes.

## Seguridad

- Los capítulos en borrador nunca se sirven en las rutas públicas (`getPublishedChapter`).
- El Estudio muestra borradores: solo lo abre el autor; a los demás responde 404 (spec 0003).
  Sin libros propios con capítulos, el autor ve el estado vacío "Todavía no tienes libros
  propios", con cómo cargarlos por terminal y "Nuevo libro" deshabilitado (spec 0004).
- `?texto=` se normaliza y se recorta; React escapa el contenido (sin `dangerouslySetInnerHTML`).

## Criterios de aceptación

- [x] Cada pantalla de la maqueta tiene su ruta y se ve igual en escritorio y móvil.
- [x] Galería: estantes, filtros, acordeón y foco con teclado (pruebas en `gallery.test.tsx`).
- [x] Libro: reacciones con su número (`community-panel.test.tsx`, `reaction-buttons.test.tsx`), pestañas con teclado y hilos; comentarios, citas, "editado" y estados vacíos (`comment-list.test.tsx`, `thread-list.test.tsx`).
- [x] Feed: avanzar, Me gusta por fragmento (con y sin sesión), "Este libro" y enlaces correctos (`quote-feed.test.tsx`).
- [x] Lector: tema y tamaño de letra (`reader-shell.test.tsx`); índice, progreso y selección (`reader-model.test.ts`).
- [x] Citar: texto desde la URL, estado vacío y colores (`quote-composer.test.tsx`, `cite-model.test.ts`).
- [x] Un borrador no se puede abrir desde una ruta pública (`catalog.test.ts`).

## Pendiente (otras specs)

| Acción                                        | Estado actual                                     | Spec |
| --------------------------------------------- | ------------------------------------------------- | ---- |
| Comentar, responder y Me gusta en comentarios | Hecho                                             | 0003 |
| Reaccionar y Me gusta en Quotes               | Hecho                                             | 0003 |
| Abrir y crear hilos                           | Hecho                                             | 0003 |
| Publicar una cita                             | Hecho                                             | 0006 |
| Compartir una cita como imagen                | Deshabilitado                                     | —    |
| Entrar (iniciar sesión)                       | Deshabilitado                                     | 0003 |
| Editar, guardar y publicar en el Estudio      | Deshabilitado                                     | 0004 |
| Asistente Claude del Estudio                  | Deshabilitado                                     | —    |
| Portada animada en loop                       | Retirada: la sustituye la ilustración (spec 0010) | —    |
| Recordar tema y tamaño de letra del lector    | Hecho                                             | 0010 |

## Decisiones y desviaciones

- **"Volver al libro"** en el lector (la maqueta decía "Volver a Quotes"): al lector también se llega desde "Abrir libro", así que volver al libro es correcto en ambos casos.
- **Fechas absolutas** ("14 dic.") en lugar de relativas ("hace 2 h"): son estables entre servidor y cliente con el prerenderizado. Se puede añadir el formato relativo en el cliente más adelante.
- **Contadores reales**: donde la maqueta decía "[N]" se muestran valores calculados. Las reacciones muestran el número solo si es mayor que 0.
- **Estudio**: la maqueta mostraba "Guardado automáticamente"; como aún no se guarda nada, se muestra el estado real del capítulo.
- **Fragmentos para Quotes**: se listan los pasajes del capítulo; el autor los elegirá en la parte 2 de la spec 0004 (la sugerencia automática de Claude queda para más adelante).
- **Estantes**: botones con `aria-pressed` en lugar de pestañas ARIA, porque no controlan un panel separado.
- **Fin de los datos de maqueta** (spec 0002, "Lectura desde Supabase"): el sitio muestra solo lo que hay en la base. Las pruebas de componentes usan constructores de datos (`src/test/builders.ts`); los datos de maqueta (`fixtures.ts`) se eliminaron con el paso 3 de 0002 y nunca se cargaron en la base. Mientras no haya libros propios ni Quotes, se ven los estados vacíos.
- **Estados de carga ("Cargando…")**: la maqueta no los tiene. Cada página que depende de la URL o de la sesión muestra enseguida su marco y trae lo demás dentro de un `<Suspense>` propio; el del layout no sirve al pasar de una pantalla hermana a otra. Así la navegación responde al clic y Next no avisa de datos o URL fuera de `<Suspense>`. Al abrir una página publicada directamente no se ve la carga: su HTML sale completo del build. El capítulo siguiente se trae por adelantado (`prefetch`), y si el enlace lleva a una frase (`#quote-…`), se salta a ella cuando llega el capítulo (`ScrollToHashAfterLoading`).
