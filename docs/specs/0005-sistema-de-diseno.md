# 0005 · Sistema de diseño

- **Estado:** Implementada
- **Fecha:** 2026-12-15
- **Actualizada:** 2026-12-23, con el bloque 1 de la spec 0010 (manda sobre la maqueta original)

## Principios

- Un solo juego de colores con dos temas, oscuro y claro. Galería, lector y Estudio usan los mismos.
- Sobre una portada manda la imagen: esa zona lleva `data-theme="dark"` y no cambia con el tema.
- Tipografía: Poiret One para el logo, el menú y los títulos (desde 18 px, un solo peso);
  Newsreader para el texto de los libros; Inter para la interfaz.
- El color de cada libro viene de sus datos (`coverColor`); sus fondos profundos se derivan con
  `color-mix` (`deepCoverColor`), no se guardan aparte.

## Tokens (`src/app/globals.css`)

| Grupo      | Tokens                                                                                  |
| ---------- | --------------------------------------------------------------------------------------- |
| Fondos     | `canvas` (página), `surface` (tarjeta, campo), `surface-strong` (cita, elemento activo) |
| Texto      | `fg`, `fg-soft`, `fg-muted`                                                             |
| Líneas     | `line` (separa), `control` (borde de campo o botón, 3:1)                                |
| Acento     | `accent` (también errores), `accent-wash`, `accent-ink`, `gold`, `highlight`            |
| Estados    | `success`, `success-wash` (publicado) · `warning`, `warning-wash` (borrador, avisos)    |
| Fijos      | `night`, `snow`, `crimson`, `avatar-wine`, `avatar-teal`: no cambian con el tema        |
| Fuentes    | `font-display` (Poiret One), `font-serif` (Newsreader), `font-sans` (Inter)             |
| Movimiento | `ease-stage` (la curva de la galería), `animate-art-*`                                  |

Un botón principal es `bg-fg text-canvas`: se invierte solo al cambiar de tema.

## Tema

- `theme-model.ts` guarda las reglas y `theme-store.ts` la elección (`localStorage`, clave `tema`).
- `THEME_SCRIPT` pone `data-theme` en `<html>` antes del primer pintado. Sin JavaScript, oscuro.
- El valor es siempre `dark` o `light`; "Sistema" se resuelve en el navegador.
- Cualquier zona puede fijar su tema con `data-theme`; el lector lo hace
  con `data-reader-theme` en `<html>` y la clase `reader-zone`.

## Componentes base

- `SiteHeader`: cabecera fija con el menú, el tema y la cuenta. `BackLink`: "Volver a…".
- `buttonClassName`: botón en píldora, `primary` o `secondary`, para `<button>` y `<Link>`.
- `Skeleton` y `LoadingShapes`: formas de carga; el lector de pantalla oye "Cargando…" una vez.
- `BookArt`: la ilustración de un libro; gris en reposo, a color y en movimiento cuando su
  `group/art` lleva `data-active="true"`.
- `PageError`: fallo al cargar una página, con Reintentar.
- `PillTabs`: pestañas en píldora con patrón ARIA completo (flechas, Inicio, Fin).
- `Avatar`: iniciales decorativas; el nombre siempre aparece como texto.
- `icons.tsx`: iconos de trazo en línea, decorativos (`aria-hidden`).

## Reglas

- Sin hexadecimales en los componentes (excepto datos: portadas y colores de tarjeta de cita).
- Contraste AA en los dos temas: lo comprueba `globals.test.ts` sobre los propios tokens.
- Poiret One nunca se engrosa. En Windows va en su propia capa para que no tenga flecos de color.
- Movimiento desactivado con `prefers-reduced-motion`.
