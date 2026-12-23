@AGENTS.md

# Reglas de desarrollo del sitio

Sitio de lectura: libros propios (romance, anécdotas, historias) y clásicos peruanos de
dominio público, con lector, Quotes (fragmentos estilo feed), comentarios, hilos, citas y
un Estudio de escritura (el asistente Claude queda para más adelante). Empieza con un solo autor y se abrirá a más
autores (ver la hoja de ruta en `docs/specs/README.md`).

- **Nombre del sitio:** Flars. Vive solo en `SITE_NAME` (`src/lib/site.ts`). Nunca escribir el
  nombre del sitio a mano en componentes, metadatos ni textos.

- Maqueta de referencia: https://claude.ai/code/artifact/0c9ba0e0-e9c6-47ae-848c-af2b95ec70a6
- Especificaciones: `docs/specs/` (leer la spec antes de tocar una funcionalidad).

## Stack y comandos

Next.js 16 (App Router, Cache Components, Turbopack) · React 19 · TypeScript estricto ·
Tailwind CSS 4 · Supabase · Vitest + Testing Library.

**Gestor de paquetes: solo `pnpm`.** Nunca `npm` ni `yarn` (no generar `package-lock.json`).

| Comando              | Qué hace                                                                          |
| -------------------- | --------------------------------------------------------------------------------- |
| `pnpm dev`           | Servidor de desarrollo                                                            |
| `pnpm build`         | Build de producción (valida el prerenderizado)                                    |
| `pnpm typecheck`     | Genera tipos de rutas y ejecuta `tsc --noEmit`                                    |
| `pnpm lint`          | ESLint                                                                            |
| `pnpm test`          | Vitest en modo watch                                                              |
| `pnpm test:run`      | Vitest una vez                                                                    |
| `pnpm format`        | Prettier (con orden de clases de Tailwind)                                        |
| `pnpm check`         | typecheck + lint + tests + formato: **debe pasar siempre**                        |
| `pnpm db:run`        | Ejecuta un archivo SQL en Supabase (necesita `SUPABASE_DB_URL`)                   |
| `pnpm db:test`       | Ejecuta las pruebas SQL de `supabase/tests/`                                      |
| `pnpm test:db`       | Pruebas de las consultas contra Supabase real (anónimo, solo lectura)             |
| `pnpm cache:refresh` | Refresca la caché del catálogo tras cargar por terminal (`--url` para producción) |

Next 16 cambia APIs respecto a versiones anteriores: antes de usar una API de Next,
leer la guía en `node_modules/next/dist/docs/`. Puntos que ya nos afectan:

- `params` y `searchParams` son **promesas**: `await params`. Tipar con `PageProps<"/[lang]/ruta/[x]">` y `LayoutProps<"/[lang]/ruta">` (globales, sin importar).
- El idioma va en la dirección (`app/[lang]`): enlazar con `Link` de `@/components/ui/link` (no `next/link`) y redirigir con `redirect(await pagePath(…))` en páginas o `actionPath` en Server Actions.
- `cacheComponents` está activo: las rutas dinámicas declaran `generateStaticParams`, y lo que lea `searchParams`, `cookies()` o `headers()` va dentro de `<Suspense>`.

## Estructura

```
src/
  app/                 Rutas. Solo componen: piden datos y renderizan features.
  features/<dominio>/  UI y lógica de una funcionalidad (gallery, book, book-art, theme, reader, quotes, comments, cite, profile, moderation, studio, auth)
    *-model.ts         Lógica pura (sin React) → siempre con pruebas unitarias
    *.tsx              Componentes
  components/ui/       Piezas reutilizables sin lógica de dominio (link, back-link, button-styles, skeleton, icons, avatar, pill-tabs, confirm-strip, use-disclosure, use-session-flag)
  components/layout/   Cabeceras y marcos compartidos
  lib/domain/          Tipos del dominio (types.ts) y reglas de negocio puras
  lib/data/            ÚNICA puerta a los datos: catalog.ts (público, con caché como anónimo),
                       viewer-state.ts y studio.ts (con la sesión, sin caché; el Estudio lee borradores).
                       *-queries.ts = consultas a Supabase; *-writes.ts = escrituras; *-mappers.ts = filas → dominio
                       database.types.ts = tipos generados de Supabase (no editar a mano)
  lib/classics/        Importación de clásicos desde Wikisource (lógica pura, con pruebas)
  lib/db/              Lógica pura de los comandos `pnpm db:*` (validar la conexión, leer resultados)
  lib/cache/           Lógica pura de `pnpm cache:refresh` y de su ruta (secreto, cabecera, origen)
  lib/auth/            Sesión (spec 0003): getViewer(), clientes con cookies, parseNextPath y reglas del acceso
  proxy.ts             Refresca la sesión y responde 404 en /estudio a quien no es autor
  test/                Constructores de datos para las pruebas de componentes
  lib/i18n/            Idiomas (spec 0011): diccionarios y el idioma en las direcciones
  lib/theme/           Tema oscuro, claro o del sistema (spec 0010)
  lib/stored-preference.ts  Preferencias guardadas en el navegador
  lib/routes.ts        Constructores de URL, sin idioma: nunca armar rutas a mano
  lib/form-data.ts     Lectura de campos de formulario en las Server Actions
scripts/classics/      Comandos `pnpm classics:import` y `pnpm classics:sql` (ver spec 0002)
scripts/db/            Comandos `pnpm db:run` y `pnpm db:test` (ver spec 0002)
scripts/cache/         Comando `pnpm cache:refresh` (ver spec 0002)
scripts/git/           Activa los hooks de `.githooks/` al hacer `pnpm install`
.githooks/             Hook `pre-commit` versionado (ver "8. Git")
.github/workflows/      CI en GitHub Actions: `pnpm check`, `pnpm build` y `pnpm check` por commit (ver "8. Git")
content/classics/      Manifiestos y textos importados de los clásicos (se revisan en git)
supabase/migrations/   Migraciones SQL aplicadas, con el mismo nombre y versión que en Supabase
supabase/pending/      Migraciones escritas que aún no se aplicaron (al aplicarlas pasan a migrations/)
supabase/tests/        Pruebas SQL de RLS y triggers (se deshacen solas, no dejan datos)
docs/specs/            Especificaciones funcionales y técnicas
```

## Reglas no negociables

### 1. Tipar siempre

- TypeScript en modo `strict` + `noUncheckedIndexedAccess`. Prohibido `any` (usar `unknown` y estrechar).
- Prohibido el operador `!` de no-nulo y las aserciones `as`. Permitidos: `as const` y `satisfies`. Lo comprueba ESLint (`consistent-type-assertions`); si un tipo externo se queda corto, se amplía con una declaración de tipos (`declare module`), no con un `as`.
- Todo dato del dominio usa los tipos de `src/lib/domain/types.ts`. Si el dominio cambia, se cambia ahí primero.
- Funciones exportadas con tipos de retorno claros; uniones discriminadas en vez de campos opcionales ambiguos.
- Validar en el borde todo lo que entra de fuera (params de URL, `searchParams`, formularios, respuestas de Supabase o de APIs) y convertirlo a tipos del dominio antes de usarlo. Ejemplo: `parseChapterParam`.

### 2. Nada de trucos para que algo "pase"

- **Nunca** condicionar ni hardcodear una función o feature para que pase una prueba: nada de `if (process.env.NODE_ENV === "test")`, valores mágicos que casualmente coinciden con la aserción, ni ramas especiales para un caso de prueba.
- No usar `.skip` ni `.only` (los rechaza ESLint con `vitest/no-disabled-tests` y `vitest/no-focused-tests`; Vitest además falla con `.only`). Una prueba pendiente se declara con `it.todo`. Tampoco borrar o debilitar una prueba que falla. No cambiar lo esperado para que coincida con un resultado incorrecto.
- No usar `@ts-ignore`, `@ts-expect-error` ni `eslint-disable` para callar un error (ESLint ignora los comentarios de configuración, `noInlineConfig`, y `pnpm lint` falla con cualquier advertencia). No `try/catch` que se trague el error en silencio.
- No mockear justo lo que se quiere probar. Los mocks se limitan a los límites del sistema (red, `next/navigation`, reloj).
- Si algo falla: reproducirlo, encontrar la causa raíz y corregirla. Toda corrección de un bug trae una prueba que lo reproduce.
- Si no se puede resolver bien, decirlo explícitamente (qué falla, por qué y qué opciones hay) en lugar de esconderlo.
- Una funcionalidad que aún no existe se muestra deshabilitada (`disabled` + `title="Disponible pronto"`), nunca como un botón que finge funcionar.

### 3. Convenciones de código

- Identificadores en inglés; textos de la UI, comentarios y documentación en español. Excepción: los valores que se guardan en la base o viajan en URLs y errores (`publicado`/`borrador`, ids de colores como `vino`, códigos `jf_*`, nombres de migraciones) ya están en español y se quedan así; la UI los muestra a través de etiquetas (`chapterStatusLabel`).
- Archivos en `kebab-case`; componentes en `PascalCase`; funciones y variables en `camelCase`; constantes globales en `UPPER_SNAKE_CASE`.
- Server Components por defecto. `"use client"` solo en el componente más pequeño que necesita interactividad.
- No enviar al cliente objetos completos del dominio cuando basta un modelo de vista (ver `toFeedItem`, `toGalleryCard`).
- La lógica de negocio va en funciones puras (`*-model.ts` o `lib/domain`), no dentro de componentes.
- Componentes pequeños, de una sola responsabilidad. Sin código muerto ni comentarios de código viejo.
- Importaciones con el alias `@/` (ESLint rechaza `../`). Importaciones de tipos con `import type`.
- Formato con Prettier; no discutir estilo a mano.

### 4. Estilos y diseño

- Tailwind 4. Los colores y fuentes viven como tokens en `src/app/globals.css` (`@theme`). **Prohibido escribir colores en hexadecimal dentro de componentes**; usar los tokens por función (`canvas`, `surface`, `fg`, `line`, `accent`…; ver spec 0005), nunca la paleta `zinc`/`stone`: no cambia con el tema. Lo que va sobre una portada lleva `data-theme="dark"`. Lo comprueba ESLint en `src/**/*.tsx` (salvo pruebas); los colores que son datos (portadas, tarjetas de cita) llegan por props.
- `style={{}}` solo para valores calculados en tiempo de ejecución, de los datos o del estado (color de portada de un libro, porcentaje de progreso, posición de la barra de selección).
- Fuentes vía `next/font`: Poiret One (`font-display`: logo, menú y títulos desde 18 px, sin negrita), Inter (interfaz) y Newsreader (`font-serif`: texto de los libros).
- Fidelidad a la maqueta: cualquier desviación intencional se anota en la spec correspondiente.

### 5. Accesibilidad (WCAG 2.2 AA)

- HTML semántico: `<button>` para acciones, `<a>`/`<Link>` para navegar. Nunca `onClick` en un `div`.
- Contraste mínimo de 4.5:1 en texto normal (3:1 en texto grande: ≥ 24 px, o ≥ 18,7 px en negrita).
- Áreas táctiles ≥ 44 px. Es una decisión propia, más exigente que AA (que pide 24 × 24 px, criterio 2.5.8; 44 px es el nivel AAA, 2.5.5).
- Botones de solo icono con `aria-label`; SVG decorativos con `aria-hidden`.
- Estados con ARIA: `aria-pressed` (alternar), `aria-selected` + patrón de pestañas (`PillTabs`), `aria-expanded`, `aria-current`.
- El foco nunca se pierde: si un elemento desaparece al activarlo, mover el foco a un destino lógico.
- Respetar `prefers-reduced-motion` (ya aplicado globalmente).

### 6. Seguridad y Supabase

- **RLS activado en todas las tablas**, con políticas explícitas por operación. Una tabla sin política no se publica.
- La clave `service_role` jamás llega al cliente ni a variables `NEXT_PUBLIC_*`. En el cliente solo la clave publicable.
- Secretos solo en `.env.local` (ignorado por git). Documentar cada variable nueva en `.env.example` sin valores reales.
- Toda escritura (Server Actions / Route Handlers) valida la entrada en el servidor y comprueba la sesión y el rol; nunca confiar en la validación del cliente.
- Los borradores y el Estudio son privados: solo el rol autor puede leerlos o escribirlos (ver spec 0003).
- Cambios de esquema solo mediante migraciones versionadas; nunca editar la base de producción a mano.
- El MCP de Supabase pide confirmación para SQL destructivo (`drop`, `delete`, `update`, `truncate`) y, si la sesión no puede mostrarla, lo rechaza. En migraciones preferir alternativas no destructivas (`alter policy` en vez de `drop` + `create`); lo que de verdad necesite `drop`, `update` o `delete` se ejecuta con `pnpm db:run` / `pnpm db:test` (las pruebas de `supabase/tests/`), en el SQL Editor de Supabase o en una sesión interactiva.
- `SUPABASE_DB_URL` (contraseña de la base, control total) vive solo en `.env.local` y solo la usan los comandos `pnpm db:*`; nunca la app.

**Veracidad y eficiencia de cada consulta** (obligatorio antes de dar por buena una consulta):

1. **Veraz**: comprobar que devuelve exactamente lo esperado con datos reales, incluidos los casos borde (vacío, borradores, otro usuario). Probarla como usuario anónimo, como lector y como autor para validar las políticas RLS. Mientras la app no tenga sesión (spec 0003), lector y autor se prueban en SQL (`pnpm db:test`) y `pnpm test:db` solo como anónimo.
2. **Mínima**: seleccionar solo las columnas necesarias (nunca `select("*")` en código de producción) y filtrar, ordenar y paginar en la base de datos, no en JavaScript.
3. **Sin N+1**: traer relaciones con joins o embebidos de PostgREST en una sola consulta.
4. **Con índices**: las consultas sobre tablas que crecen (comentarios, reacciones, Me gusta, Quotes) filtran, ordenan y unen por columnas con índice. En tablas pequeñas y casi fijas (libros, perfiles de autor) Postgres prefiere leer la tabla entera y un índice solo encarece las escrituras. Se decide con `explain analyze` en consultas nuevas o lentas, no por regla fija.
5. **Revisada**: ejecutar los asesores de seguridad y rendimiento de Supabase (`get_advisors`) después de cada migración y resolver los avisos, o anotar en la spec por qué se acepta uno (por ejemplo, "índice sin usar" mientras la tabla no tiene datos).
6. **Tipada**: usar los tipos generados de Supabase y mapear a los tipos del dominio en `src/lib/data`.

### 7. Pruebas

- **Unitarias** (Vitest): toda función de `*-model.ts` y `lib/domain` → casos normales, bordes y errores.
- **Integración** (Vitest + Testing Library): componentes interactivos y la capa de datos. Probar el comportamiento como lo ve el usuario, buscando por rol y nombre accesible (`getByRole`), no por clases ni por la estructura interna.
- Archivos `*.test.ts(x)` junto al código que prueban.
- Un componente que suspende (`use(promesa)` dentro de `<Suspense>`) se monta con `renderSettled` (`src/test/render-settled.ts`): con React 19 el `render` síncrono deja la prueba viendo el marcador para siempre.
- Los Server Components asíncronos y los flujos completos necesitan pruebas E2E con Playwright, que aún no está instalado (deuda pendiente: Supabase ya está conectado). Mientras tanto los cubren `pnpm test:db` (consultas) y la revisión en navegador del punto 4 de "Definición de terminado".
- Contra la base (`*.db.test.ts`, `pnpm test:db`): las consultas de `src/lib/data` como anónimo. No entran en `pnpm check` (sin red); se ejecutan antes de cada commit que toque `src/lib/data`.
- Una funcionalidad sin pruebas no está terminada.

### 8. Git

- Rama única por ahora: `master`. Cuando haya ramas, cada cambio entra por Pull Request.
- Commits atómicos (un cambio lógico por commit), en español, con Conventional Commits:

  ```
  tipo(alcance): resumen en imperativo, minúsculas, sin punto final

  Qué cambia y por qué (no cómo). Referencia a la spec si aplica.
  ```

  Tipos: `feat`, `fix`, `refactor`, `test`, `docs`, `style`, `perf`, `chore`, `build`.
  Ejemplo: `fix(libro): conservar el día de las fechas sin hora`.

- No se commitea nada que no pase `pnpm check`. Lo hace cumplir el hook `.githooks/pre-commit` (se activa con `pnpm install`): ejecuta `pnpm check` y, si el commit toca `src/lib/data`, también `pnpm test:db`. No saltarlo con `--no-verify`. Segunda barrera: el CI (`.github/workflows/ci.yml`) ejecuta `pnpm check` y `pnpm build` en cada push a `master` y en cada Pull Request, y `pnpm check` en cada commit intermedio nuevo tal como quedó guardado (el hook revisa la copia de trabajo, así que un commit parcial podría pasarlo con archivos que no entraron); necesita las variables públicas de Supabase como variables del repositorio en GitHub. Nunca commitear `.env*`, secretos ni archivos generados por el build. Excepción: `src/lib/data/database.types.ts` sí se commitea (el build lo necesita) y se regenera tras cada migración.
- Claude solo hace commit o push cuando se le pide.

## Definición de terminado

1. La spec existe y está actualizada (estado y decisiones).
2. `pnpm check` y `pnpm build` pasan sin errores ni advertencias nuevas.
3. Hay pruebas unitarias y de integración para lo nuevo; cada bug corregido tiene su prueba.
4. Se revisó en el navegador en escritorio (1440 px) y en móvil (390 px), con teclado.
5. Las consultas nuevas cumplen la sección "Veracidad y eficiencia de cada consulta".
6. Se informa con honestidad lo que quedó pendiente o deshabilitado.
