# 0011 · Idiomas

- **Estado:** En curso (aprobada el 2026-12-23)
- **Fecha:** 2026-12-23
- **Depende de:** 0001 (rutas), 0003 (sesión y correos), 0010 (reforma visual: comparten trabajo)
- **Maqueta interactiva:** https://claude.ai/artifact/SaB9j4bwyntXQnw8Nh5iLS

## Problema

Flars está solo en español. Debe poder usarse también en inglés, francés, italiano y alemán.

## Alcance

**Incluye:** la interfaz completa en `es`, `en`, `fr`, `it` y `de`: menús, botones, formularios,
errores, avisos, nombres accesibles, metadatos, fechas, números y plurales. Son unos 630 textos
(unas 2.800 palabras) por idioma, según un recuento aproximado del 2026-12-23.

**No incluye:** traducir los libros, sus títulos y sinopsis, los Quotes, los comentarios ni los
perfiles. Son obra de su autor y se muestran en el idioma en que se escribieron. Tampoco idiomas
que se leen de derecha a izquierda.

## Comportamiento

- **Dirección:** el idioma va al principio: `/es/libros/…`, `/en/libros/…`. El resto de la ruta no
  se traduce, así que un enlace cambia de idioma cambiando solo ese tramo.
- **Enlaces sin idioma** (los que ya existen): llevan a la misma página en el idioma elegido antes;
  si no hay, en el del navegador; si no es ninguno de los cinco, en español. Conservan la búsqueda
  y el ancla.
- **Selector** en la cabecera, con cada idioma en su propio nombre (Español, English, Français,
  Italiano, Deutsch), sin banderas. Al cambiar se sigue en la misma página y se recuerda.
- **Texto en español dentro de otra interfaz:** lleva `lang="es"`, para que el lector de pantalla lo
  pronuncie bien, y la ficha avisa "Texto en español" en el idioma de la interfaz.
- **Nombres propios:** Flars y Quotes no se traducen.
- **Correos** con el código: en el idioma de la interfaz al pedirlo. Hay que comprobar si las
  plantillas de Supabase lo permiten con los datos de la cuenta; si no, saldrán bilingües.

## Diseño técnico

- Las rutas pasan a `src/app/[lang]/`. `proxy.ts` elige el idioma y redirige lo que no lo lleva;
  mantiene la sesión y el 404 del Estudio, que ahora mira la ruta sin el idioma. Quedan fuera
  `/api` y los archivos estáticos.
- `routes.ts` sigue dando rutas **sin** idioma, y `?siguiente=` las guarda igual. El idioma se añade
  en el borde: el `Link` de `src/components/ui/link.tsx`, `pagePath` y `actionPath` en los `redirect`.
  Los perfiles (`/@usuario`) pasan a `/es/@usuario` y sus reescrituras cambian con ellos.
- El 404 de una dirección sin ruta es `global-not-found.tsx`, porque el layout raíz vive en `[lang]`.
- **Diccionarios propios y tipados** en `src/lib/i18n/`, sin dependencia nueva. El español define el
  tipo: si a otro idioma le falta un texto, `pnpm typecheck` falla. Los plurales usan
  `Intl.PluralRules`; las fechas y números, `Intl`.
- El servidor lee el idioma con `next/root-params`. Los componentes de cliente reciben solo los
  textos de su funcionalidad, no el diccionario entero.
- Las Server Actions no conocen el idioma de la ruta: devuelven **códigos** de error y la interfaz
  los traduce. La base ya usa códigos `jf_*`.
- El idioma elegido se guarda en una cookie que solo lee `proxy.ts`; las páginas siguen
  prerenderizadas.
- Prerenderizar todo en cinco idiomas multiplica el build por cinco. Se mide en el primer bloque;
  si pesa, los capítulos se preparan en español y los demás se generan al visitarlos.

## Datos

Sin tablas nuevas. Las categorías siguen guardadas en español y se muestran a través de etiquetas.
Un libro no guarda su idioma: hoy todos están en español. Cuando haya uno en otro idioma hará falta
una columna, con su propia spec.

## Seguridad

- El idioma de la URL y de la cookie se valida contra la lista de cinco; otro valor da 404 o se
  ignora. La redirección solo usa rutas propias.
- El control de acceso al Estudio se prueba con los cinco prefijos y sin ninguno.

## Accesibilidad

- `<html lang>` coincide siempre con la interfaz (WCAG 3.1.1) y las partes en otro idioma llevan el
  suyo (3.1.2).
- El alemán y el francés alargan los botones: ninguno corta su texto a 1440, 390 ni 320 px.

## SEO

Cada página declara sus versiones con `hreflang` y su dirección canónica.

## Bloques de implementación

La reforma 0010 reescribe todas las pantallas. Para no tocarlas dos veces, cada bloque de la 0010
saca sus textos al diccionario español; las traducciones y el selector llegan al final.

1. **Base** (antes del bloque 1 de la 0010): `[lang]`, proxy, rutas, diccionarios y medición del
   build. Solo `/es` está activo.
2. **Textos:** dentro de cada bloque de la 0010. Los de comentarios, hilos y reacciones, en el
   bloque 4 de esta spec.
3. **Errores con código** en las Server Actions, junto a la pantalla que los muestra.
4. **Traducciones y selector:** los otros cuatro idiomas, `hreflang` y correos.

## Criterios de aceptación

- [ ] Dado un navegador en francés sin elección previa, cuando abre `/`, entonces llega a `/fr`.
- [ ] Dado un navegador en portugués, cuando abre `/`, entonces llega a `/es`.
- [ ] Dado un enlace antiguo `/libros/x/leer/2#quote-1`, cuando se abre, entonces lleva al mismo
      capítulo y fragmento con el idioma delante.
- [ ] Dada una ficha en inglés, cuando se elige Deutsch, entonces se ve la misma ficha en alemán y al
      volver otro día sigue en alemán.
- [ ] Dado un idioma al que le falta un texto, cuando se ejecuta `pnpm typecheck`, entonces falla.
- [ ] Dado un error de una Server Action, cuando la interfaz está en italiano, entonces se lee en italiano.
- [ ] Dado alguien que no es autor, cuando abre `/de/estudio`, entonces ve un 404.
- [ ] Dado `/pt/libros/x`, cuando se abre, entonces responde 404.

## Pruebas

- Unitarias: elección de idioma, rutas, plurales (0, 1, varios), fechas y códigos de error.
- Integración: selector, avisos y formularios en dos idiomas.
- E2E: pendiente (Playwright no está instalado).

## Resultado del bloque 1 (2026-12-23)

- `/es` activo; el build pasa de 408 a 433 páginas y las genera en el mismo tiempo (unos 15 s). El
  coste de los otros cuatro idiomas se verá al activarlos.
- Una imagen que no existe (`/foo.png`) no pasa por `proxy.ts` y muestra el 404 sin estilo de Next.

## Decisiones y desviaciones

- `routes.ts` no recibe el idioma, como decía el borrador: con rutas internas sin idioma, volver tras
  entrar funciona aunque se cambie de idioma a mitad, y no hay que pasarlo por cada componente.
- Las Server Actions reciben el idioma en una cabecera que `proxy.ts` siempre sobrescribe.
- `LANGUAGES` solo contiene los idiomas activos; añadir uno obliga a tener su diccionario.
- `globalNotFound` es una opción experimental de Next. Sin ella saldría su 404 genérico.

- El español también lleva prefijo: así una dirección siempre dice en qué idioma está.
- Las traducciones las redacta Claude. Antes de abrir el sitio a lectores de esos países conviene
  que una persona nativa revise al menos los textos de cuenta y de error.
