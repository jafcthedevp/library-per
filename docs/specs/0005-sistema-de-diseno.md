# 0005 · Sistema de diseño

- **Estado:** Implementada
- **Fecha:** 2026-12-15
- **Fuente:** maqueta "Jflores – Maquetación de pantallas"

## Principios

- Dos superficies: **noche** (galería, libro, feed: inmersiva, el color lo pone la portada) y **papel** (lector, citar, estudio: cálida, para leer y escribir).
- Tipografía editorial: Newsreader para títulos y lectura, Inter para la interfaz.
- El color de cada libro viene de sus datos (`coverColor`); sus fondos profundos se derivan con `color-mix` (`deepCoverColor`), no se guardan aparte.

## Tokens (`src/app/globals.css`)

| Grupo              | Tokens                                                                                                                   |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| Noche              | `night`, `night-raised`, `night-panel`, `snow`, `snow-soft`                                                              |
| Acentos            | `rose`, `rose-deep`, `rose-soft`, `rose-ink`, `rose-ink-deep`, `rose-wash`, `gold`, `crimson`, `clay-wash`, `clay-ink`   |
| Papel              | `paper`, `paper-strong`, `paper-studio`, `ink`, `ink-muted`, `sand-line`, `sand-subtle`, `sand-border`                   |
| Estados            | `moss`, `moss-wash`, `moss-ink` (publicado) · `amber-wash`, `amber-ink` (borrador)                                       |
| Avatares           | `avatar-wine`, `avatar-teal`, `avatar-rose`, `avatar-sky`, `avatar-lilac`                                                |
| Lector (variables) | `reader-bg`, `reader-fg`, `reader-muted`, `reader-line`, `reader-current`, `reader-highlight` (cambian con `data-theme`) |
| Fuentes            | `font-sans` (Inter), `font-serif` (Newsreader)                                                                           |
| Animaciones        | `animate-book-zoom`, `animate-panel-slide`                                                                               |

Los grises de la maqueta coinciden con la paleta `zinc` y `stone` de Tailwind, que se usan directamente.

## Componentes base

- `PillTabs`: pestañas en píldora con patrón ARIA completo (flechas, Inicio, Fin), tonos `dark` y `light`.
- `Avatar`: iniciales decorativas; el nombre siempre aparece como texto.
- `icons.tsx`: iconos de trazo en línea, decorativos (`aria-hidden`).
- Botones en píldora (`rounded-full`) con alto mínimo de 44 px.

## Reglas

- Sin hexadecimales en los componentes (excepto datos: portadas y colores de tarjeta de cita).
- Contraste AA: los textos secundarios sobre noche usan `zinc-400` como mínimo.
- Movimiento: animaciones cortas (≤ 0.55 s) y desactivadas con `prefers-reduced-motion`.
