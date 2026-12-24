# 0010 · Reforma visual y de movimiento

- **Estado:** En curso (aprobada el 2026-12-23)
- **Fecha:** 2026-12-22
- **Depende de:** 0001 (pantallas), 0005 (sistema de diseño), 0007 (funciones de Para ti)
- **Maqueta interactiva (escritorio):** https://claude.ai/artifact/SaB9j4bwyntXQnw8Nh5iLS

## Problema

Las pantallas funcionan, pero salieron de una maqueta básica. Revisión del 2026-12-22 (código
y capturas a 1440 y 500 px, sin sesión; el Estudio y los perfiles solo se revisaron en código):

| Pantalla    | Qué falla hoy                                                                                                                                                                                                              |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Todas       | La carga es un texto "Cargando…" que no reserva el espacio. Las páginas cambian de golpe. No hay `error.tsx`. Cada pantalla tiene su propia cabecera y sus propias clases de botón                                         |
| Galería     | La portada es un rectángulo de color liso. Con un solo libro ocupa todo el ancho. La etiqueta "Portada animada en loop" promete algo que no existe. "Sobre mí" muestra un texto de relleno. El libro queda bajo el pliegue |
| Libro       | La misma portada vacía. No hay lista de capítulos: solo se entra por el primero. El panel de comunidad vacío ocupa 680 px                                                                                                  |
| Lector      | La barra y el índice se van al bajar. En móvil el índice va antes del texto. El progreso cuenta capítulos, no lo leído. El tema y la letra se olvidan al cambiar de página                                                 |
| Quotes      | Dice "desliza para ver más", pero no se puede deslizar ni volver al anterior. Las acciones tienen una posición fija que no sigue al texto. En escritorio, dos tercios de la pantalla quedan vacíos                         |
| Comentarios | La "hoja" no entra ni sale como una hoja. En escritorio es una columna de móvil que no llega al borde inferior                                                                                                             |
| Cuenta      | Formularios correctos, sin identidad ni respuesta visual al enviar                                                                                                                                                         |

## Alcance

**Incluye:** apariencia, movimiento, estados (carga, vacío, error) y adaptación a cada tamaño
en todas las rutas.

**No incluye:** cambios en la base de datos, en permisos o en Server Actions; subir imágenes o
videos de portada (otra spec); el asistente Claude; el diseño móvil de Quotes y sus
comentarios (otra spec). Sin dependencias nuevas: React 19.3
ya trae `<ViewTransition>` y lo demás es CSS.

## Diseño principal

**Referencia:** [Interactive Portfolio Gallery with Hover Video Cards](https://v0.app/templates/interactive-portfolio-gallery-with-hover-video-car-peTiHBkr23W),
el ejemplo del que salió la maqueta. Se leyó su código el 2026-12-22. Se toma su diseño; no se
usan sus fotos ni sus videos, que son de muestra.

**La idea:** una sala a oscuras con obras en blanco y negro. La que miras se abre, recupera el
color y cobra vida. La interfaz casi desaparece: manda la imagen.

### Qué se perdió respecto al original

| Rasgo               | Original                                                        | Sitio hoy                             |
| ------------------- | --------------------------------------------------------------- | ------------------------------------- |
| Imagen              | Foto a sangre en cada tarjeta                                   | Color liso                            |
| Al activarse        | La foto se funde con un video en bucle (700 ms)                 | Solo vuelve el color                  |
| Tarjetas en reposo  | Gris y 25 % más oscuras                                         | Gris                                  |
| Apertura            | 800 ms, `cubic-bezier(0.4, 0, 0.2, 1)`; crece de 0,8 a 2        | 500 ms, `ease-out`; crece de 1 a 4    |
| Texto               | Panel de vidrio que sube 32 px mientras aparece (700 ms)        | Aparece de golpe                      |
| Contenido del panel | Tres líneas: título, categoría y año                            | Etiqueta, título, frase y dos botones |
| Forma               | Radio 40 px, alto 600 px, ancho mínimo 180 px, separación 16 px | Radio 20, alto 560, mínimo 110, 12    |
| Profundidad         | Halo blanco tenue bajo la tarjeta activa                        | Ninguna                               |
| Letra               | Monoespaciada, en mayúsculas y muy espaciada                    | Inter                                 |
| Fondo y cabecera    | Negro puro; menú centrado en una sola línea                     | Gris oscuro; cabecera en tres zonas   |
| Cursor              | Punto blanco de 24 px sobre las tarjetas                        | Normal                                |
| Antes de la galería | Nada: las tarjetas son lo primero                               | Pestañas, título, texto y filtros     |

### Qué adoptamos y qué adaptamos

- **Acordeón:** con las medidas, los tiempos y la curva del original.
- **Tarjeta abierta al entrar:** el original empieza con todas en gris. Aquí la primera ya está
  abierta, para que se vea qué hacer sin ratón. Al salir el ratón, queda abierta la última.
- **Panel de vidrio:** título, una línea de datos y "Ver libro". La sinopsis y "Ver Quotes" pasan
  a la ficha. El fondo del panel se oscurece lo necesario para cumplir contraste AA.
- **Letra:** Poiret One (con `next/font`), elegida por el autor, es la voz de Flars: logo, menú,
  pestañas y títulos, desde 18 px. Tiene un solo peso y trazo muy fino, así que no se usa en
  texto pequeño ni largo ni se engrosa artificialmente. Inter: botones, datos y formularios.
  Newsreader: el texto de los libros (lector y fragmentos de Quotes).
- **Cursor de punto:** solo con ratón, solo sobre las tarjetas y no sobre sus botones. Se apaga
  con `prefers-reduced-motion`.
- **Cabecera:** una línea centrada, fija sobre la galería, con la cuenta a la derecha.
- **Estantes y filtros:** una sola línea compacta. A 1440 × 900 y a 390 × 844 se ve la tarjeta
  abierta con su botón sin bajar; el alto se ajusta a la ventana, hasta 600 px.
- **Móvil:** el original no lo resuelve. Las tarjetas pasan a un carrusel horizontal con ajuste
  por tarjeta; la centrada se abre a color. También hay botones para avanzar.
- **Pocos libros:** con uno o dos, la tarjeta abierta mide como máximo 560 px y no se estira.
- **Muchos libros:** la fila se desplaza en horizontal; ninguna tarjeta baja de 180 px.

### La imagen de cada libro

Sin imagen no hay parecido posible: es la mitad del original. Cada libro admite tres niveles y
la tarjeta funciona con cualquiera:

1. **Ilustración generada (este trabajo):** una escena a sangre dibujada con SVG a partir de los
   datos que ya existen (`coverColor`, categoría, número). Siempre igual para el mismo libro y
   decorativa. Al activarse tiene un movimiento lento en bucle.
2. **Imagen propia (otra spec):** necesita almacenamiento, una columna y subirla en el Estudio.
3. **Video en bucle (otra spec):** como la imagen; mudo, menor de 2 MB, cargado solo al activarse.

### Cómo llega al resto del sitio

| Superficie                  | Qué hereda                                                                               |
| --------------------------- | ---------------------------------------------------------------------------------------- |
| Ficha del libro             | La tarjeta abierta crece hasta ser la cabecera, con la misma imagen y el panel de vidrio |
| Quotes                      | La imagen del libro a sangre, oscurecida, y el fragmento encima                          |
| Comentarios, cuenta, perfil | Negro, vidrio, radio 40 px en las piezas grandes y títulos en Poiret One                 |
| Lector y citar              | Papel, sin efectos: solo los títulos en Poiret One y la transición de entrada            |
| Estudio y moderación        | Papel y herramientas; ningún efecto de la galería                                        |

Regla: gris significa "en reposo" y color significa "activo". No se usa para otra cosa.

### Tema: Oscuro, Claro o Sistema

- El selector de la cabecera ofrece **Oscuro** (por defecto), **Claro** y **Sistema**. Oscuro y Claro
  son fijos; Sistema sigue al dispositivo, también si cambia con la página abierta.
- **Versión clara:** la misma sala con las luces encendidas. Fondo papel y tinta en lugar de negro y
  blanco. Lo que va sobre una imagen (vidrio, títulos, fragmentos) no cambia: la imagen manda.
- **Lector:** sigue el tema del sitio. Conserva su botón claro/oscuro para quien quiera leer distinto;
  esa elección solo afecta al lector y se recuerda.
- **Estudio y moderación:** papel en claro y una versión oscura nueva.
- Los colores pasan a tokens por función (fondo, texto, texto suave, línea, superficie) con sus dos
  valores. Los componentes dejan de usar `zinc-*`, `snow` o `ink` directamente.
- La elección se guarda en `localStorage` y un script mínimo la aplica antes de pintar, sin
  destello y sin sacar las páginas del prerenderizado.

## Comportamiento

### Movimiento

| Patrón               | Dónde                                   | Qué comunica                |
| -------------------- | --------------------------------------- | --------------------------- |
| Imagen que crece     | Galería ↔ ficha del libro               | Es el mismo libro           |
| Avance y retroceso   | Capítulo anterior/siguiente, "Volver"   | Hacia dónde voy             |
| Relevo del esqueleto | Todo `<Suspense>` con contenido visible | Ya llegó                    |
| Fundido              | Estantes, filtros, pestañas             | Mismo sitio, otro contenido |
| Respuesta al toque   | Botones, Me gusta, reacciones           | Te oí                       |

- Duraciones como tokens: 150 ms al salir, 210 ms al entrar, 400 ms al desplazar. La galería es
  la excepción: 800 ms al abrirse y 700 ms en imagen y texto, como el original.
- Se animan `transform`, `opacity` y `filter`. El acordeón anima además `flex-grow`, que
  recalcula la fila en cada fotograma: se acepta solo ahí, con `contain` en cada tarjeta y el
  texto a ancho fijo para que no se reacomode mientras se abre.
- Con `prefers-reduced-motion` no hay desplazamientos; el contenido cambia al instante.
- Los botones Atrás y Adelante del navegador no animan: es una limitación de React.

### Carga y errores

- Esqueletos con la misma forma y alto que el contenido final, uno por zona, sin saltos.
- El lector de pantalla oye "Cargando" una vez; las formas del esqueleto son `aria-hidden`.
- `error.tsx` por superficie (noche, papel) con "Reintentar" y una salida a la galería.
- Los botones que envían muestran su estado sin cambiar de ancho ni perder el foco.

### Por pantalla

1. **Galería:** el acordeón de "Diseño principal". Se quita la etiqueta "Portada animada en loop".
2. **Libro:** la imagen como cabecera, con título, sinopsis y acciones en el panel de vidrio;
   debajo, la lista de capítulos. El panel de comunidad crece con su contenido y en móvil va
   después de los capítulos.
3. **Lector:** barra fija que se esconde al bajar y vuelve al subir; progreso real según el
   desplazamiento; índice fijo en escritorio y desplegable en móvil; tema y tamaño de letra
   recordados en el navegador, aplicados sin parpadeo.
4. **Citar:** la tarjeta es la protagonista y cambia de color con un fundido.
5. **Quotes y Siguiendo:** pensados para escritorio; ver "Quotes en la web".
6. **Comentarios e hilos:** panel lateral de alto completo en escritorio. En móvil siguen como hoy.
7. **Cuenta:** marco de dos columnas en escritorio (la imagen de un libro y el formulario); errores y
   éxito con transición corta.
8. **Perfil y listas:** cabecera con más jerarquía y citas como tarjetas con el color de su libro.
9. **Estudio y moderación:** más sobrio; estado de guardado visible, barra fija al escribir y
   esqueletos. Sin animaciones que distraigan del texto.

### Quotes en la web

Hoy es una pantalla de móvil (480 px) centrada en el monitor. Se rediseña **para escritorio**
(desde 1024 px) con el lenguaje de la galería. El diseño móvil tendrá su propia spec: por debajo
de 1024 px Quotes conserva la disposición actual y solo gana "Anterior" y un texto que no
prometa deslizar.

```
┌──────────────────────────────────────────────────────────────┐
│              Libros   Quotes   ·   cuenta                    │
│          Para ti      Siguiendo      Este libro              │
│ ┌──────┐ ┌──────────────────────────────────────┐ ┌──────┐   │
│ │      │ │ PORQUE TE GUSTA POESÍA               │ │      │   │
│ │ ante-│ │                                      │ │ si-  │   │
│ │ rior │ │  “El fragmento, grande, sobre la     │ │ guien│   │
│ │      │ │   imagen de su libro”                │ │ te   │   │
│ │ gris │ │  @ana · su nota                      │ │ gris │   │
│ │      │ │ ┌──────────────────────────────────┐ │ │      │   │
│ │      │ │ │ Libro · Capítulo   Leer capítulo │ │ │      │   │
│ │      │ │ └──────────────────────────────────┘ │ │      │   │
│ └──────┘ └──────────────────────────────────────┘ └──────┘   │
│       Me gusta   Comentar   Citar   Compartir   ⋯            │
└──────────────────────────────────────────────────────────────┘
```

- **Escenario:** el Quote actual es la tarjeta abierta, a color, con la imagen de su libro
  oscurecida. El anterior y el siguiente asoman a los lados, estrechos y en gris; al pulsarlos
  se abren con el movimiento de la galería. En el primero no hay anterior; en el último, el lado
  derecho lleva al final del feed.
- **Fragmento:** Newsreader entre 32 y 52 px según su longitud (máximo 280 caracteres), con
  líneas de hasta unos 720 px. Un Quote largo con nota no se corta: la
  tarjeta crece.
- **Datos:** motivo, `@usuario` y nota junto al fragmento; libro, capítulo y "Leer este capítulo"
  en el panel de vidrio.
- **Acciones:** una fila horizontal con icono y texto bajo el escenario, siempre en el mismo sitio.
- **Avanzar y volver:** tarjetas laterales, botones y flechas ← →. Las flechas no actúan mientras
  se escribe o hay un menú abierto. La rueda desplaza la página, como en cualquier web.
- **Comentar sin irse:** los comentarios se abren en un panel a la derecha (unos 400 px) que
  ocupa el lugar del siguiente. El Quote sigue a la vista y al cerrar se vuelve al mismo punto.
  La dirección sigue siendo `/quotes/[id]/comentarios`; abierta directamente, muestra la página
  completa. Se plantea con una ruta interceptada de Next, sin consultas nuevas.
- **Siguiendo:** la misma cabecera y las tarjetas en dos columnas; hoy es una lista de 600 px.
- **Este libro:** igual que Para ti, con el nombre del libro como título.
- Se conservan todas las funciones de la spec 0007: motivos, invitación a elegir géneros, "No me
  interesa" con Deshacer, silenciar, reportar, carga de 20 en 20 y final del feed.

## Datos

Sin cambios en tablas, consultas ni tipos del dominio. El tema y la letra del lector se guardan
en `localStorage` y se validan al leerlos. No van en una cookie: leerla en el servidor sacaría
al lector del prerenderizado.

## Seguridad

Sin cambios. Los esqueletos y errores no muestran datos ni mensajes internos.

## Accesibilidad

- Se mantienen las reglas de `CLAUDE.md`: 44 px, contraste AA, foco que no se pierde.
- Deslizar nunca es la única forma de avanzar (WCAG 2.5.1): siempre hay botones.
- Las tarjetas laterales de Quotes son botones "Quote anterior" y "Quote siguiente".
- Al abrir los comentarios el foco pasa al panel; al cerrar vuelve a "Comentar". Escape lo cierra.
- Las barras fijas no tapan el elemento con foco (WCAG 2.4.11).
- Al cambiar de Quote, el nuevo se anuncia sin mover el foco del botón.

## Bloques de implementación

Cada bloque se puede publicar solo y termina con `pnpm check`, `pnpm build` y revisión en
navegador a 1440 y 390 px, con teclado.

1. **Base:** tokens de color por función y selector de tema, tokens de movimiento, `Button`, `Skeleton`, `BookArt` (la ilustración), Poiret One, cabecera compartida,
   `error.tsx` y reglas de transición. Actualiza la spec 0005.
2. **Galería y libro.**
3. **Lector y citar.**
4. **Quotes, Siguiendo, comentarios e hilos** (escritorio). La spec 0007 ya está cerrada.
5. **Cuenta y perfiles.**
6. **Estudio y moderación.**

## Criterios de aceptación

- [ ] Dado cualquier `<Suspense>` con contenido visible, cuando carga, entonces muestra un
      esqueleto de su forma y no el texto suelto "Cargando…".
- [ ] Dado un libro de la galería, cuando se abre con "Ver libro", entonces su imagen crece
      hasta la cabecera de la ficha; sin soporte del navegador, la navegación funciona igual.
- [ ] Dado el ratón sobre una tarjeta, cuando se abre, entonces recupera el color, su texto sube
      y las demás quedan en gris; con teclado ocurre lo mismo y el foco llega a "Ver libro".
- [ ] Dada la galería a 1440 × 900 y a 390 × 844, cuando se abre, entonces "Ver libro" se ve sin bajar.
- [ ] Dado un solo libro, cuando se abre la galería, entonces su tarjeta mide como máximo 560 px.
- [ ] Dado el tema Sistema, cuando el dispositivo pasa a claro, entonces el sitio cambia sin recargar.
- [ ] Dado el tema Oscuro, cuando el dispositivo está en claro, entonces el sitio sigue oscuro, también
      al recargar y sin destello.
- [ ] Dado el tema Claro, cuando el dispositivo está en oscuro, entonces el sitio sigue claro, también
      al recargar y sin destello.
- [ ] Dado cualquiera de los tres temas, entonces todo el texto cumple contraste AA.
- [ ] Dado `prefers-reduced-motion`, cuando se navega, entonces nada se desplaza, no hay cursor de
      punto y la ilustración está quieta.
- [ ] Dado un libro con varios capítulos, cuando se abre su ficha, entonces se puede entrar a
      cualquier capítulo publicado.
- [ ] Dado el modo oscuro del lector, cuando se cambia de capítulo o se recarga, entonces sigue oscuro.
- [ ] Dado el lector en móvil, cuando se abre un capítulo, entonces el texto va antes que el índice.
- [ ] Dado el segundo Quote, cuando se pulsa "Quote anterior" o la flecha ←, entonces vuelve el primero.
- [ ] Dado Quotes a 1440 px, cuando se abre, entonces usa el ancho de la página, con el Quote
      actual a color y el siguiente en gris a su lado.
- [ ] Dado el foco en un campo de texto, cuando se pulsa ← o →, entonces el Quote no cambia.
- [ ] Dado un Quote, cuando se pulsa "Comentar" y luego se cierra, entonces se sigue en el mismo Quote.
- [ ] Dado Quotes a 390 px, cuando se abre, entonces conserva la disposición actual.
- [ ] Dado un fallo al cargar una página, cuando se pulsa "Reintentar", entonces se vuelve a pedir.
- [ ] El CLS de galería, ficha y lector es menor que 0,1.

## Pruebas

- Unitarias: composición de la ilustración, progreso por desplazamiento, preferencias guardadas
  (vacías, inválidas), avanzar y volver en el feed.
- Integración: lista de capítulos, tema recordado, índice en móvil, "Anterior", errores.
- E2E: pendiente (Playwright no está instalado); las transiciones se revisan en navegador.

## Resultado del bloque 1 (2026-12-23)

- Hecho: tokens por función con tema claro y oscuro en todo el sitio, selector de tema, Poiret One,
  cabecera compartida (galería, ficha, hilo, acceso, perfiles), botones, esqueletos (lector y
  acceso) y página de error.
- `BookArt` pasa al bloque 2, que es donde se usa. Los demás esqueletos y las transiciones entre
  páginas llegan con cada pantalla.
- Una sola página de error: al compartir colores, ya no hacen falta una de noche y otra de papel.
- "Sobre mí" ya no se muestra (era un texto de relleno).
- Quotes, el lector y el Estudio siguen el tema, pero reciben la cabecera con el selector en sus bloques.
- El Estudio y las pantallas con cuenta abierta están sin revisar en navegador: falta una sesión.

## Resultado del bloque 2 (2026-12-23)

- Hecho: ilustraciones, galería (acordeón, carrusel en móvil, cursor de punto), ficha con la
  imagen, lista de capítulos y comunidad, esqueleto de la ficha y la imagen que crece entre las dos.
- "Ver libro" precarga la ficha entera (`prefetch`): si la página llegara después, la imagen no
  tendría a dónde crecer y solo habría un fundido.
- El acordeón empieza en 1024 px. Por debajo es un carrusel: se abre la tarjeta centrada al parar.
- La frase gancho de los libros propios pasa a la ficha, sobre la sinopsis.
- El vidrio se oscurece al 70 %, no al 65 % de la maqueta: así el texto suave cumple 4,5:1 también
  sobre las zonas más claras de una ilustración.
- Los textos de galería y ficha salen del diccionario. Reacciones, comentarios e hilos lo harán en
  la spec 0011, igual que las fechas.
- Escenas de Romance (barca al atardecer) y Anécdotas (taza junto a la ventana): nuevas, no estaban
  en la maqueta.

## Resultado del bloque 3 (2026-12-23)

- Hecho: barra del lector que se esconde al bajar, progreso real del capítulo, índice fijo en
  escritorio y desplegable en móvil, tema y letra recordados sin destello, paso de capítulo animado
  y Citar con la tarjeta como protagonista. Los textos de las dos pantallas salen del diccionario.
- El lector no usa la cabecera del sitio: tiene la suya, con su propio botón claro/oscuro. Si se vuelve
  al tema del sitio, se olvida la elección y el lector lo sigue otra vez.
- Se guardan `lector-tema` y `lector-letra` en `localStorage`; `READER_SCRIPT` los pone en `<html>`
  antes de pintar y `.reader-zone` los aplica solo al lector.
- Al pasar de capítulo solo se anima el texto que entra: el anterior se dejó a mitad de página y
  animarlo enseñaría su principio. "Atrás" y "Volver al libro" funden, sin desplazamiento.
- React solo anima aquí los elementos con nombre compartido (`share`); `enter` no se dispara al
  navegar. Es la razón de los nombres `chapter` y `book-panel`.
- Citar ya no repite la frase fuera de la tarjeta. Los mensajes de error del servidor siguen en
  español hasta la spec 0011.

## Resultado del bloque 4 (2026-12-23)

- Hecho: Quotes para escritorio (escenario con el anterior y el siguiente a los lados, flechas,
  "Quote anterior"), comentarios en un panel junto al feed, Siguiendo en dos columnas, página de
  comentarios en dos zonas y esqueletos. En móvil solo cambian "Anterior" y el contador.
- El panel es una ruta interceptada (`quotes/@panel/(.)[id]/comentarios`). Cerrarlo es volver atrás;
  cambiar de Quote con él abierto también lo cierra. Se abre desde Para ti, Este libro y Siguiendo;
  desde un perfil se va a la página completa.
- Next conserva lo último del hueco `@panel` al navegar: `QuotesFrame` solo lo muestra si la dirección
  es la de unos comentarios.
- Los botones "Quote anterior" y "Quote siguiente" están encima de las tarjetas laterales, no dentro:
  así no desaparecen al avanzar y el foco se queda en ellos.
- La barra de acciones es oscura en los dos temas, como la tarjeta.
- El contorno del foco usa el color del texto en todo el sitio: el del navegador podía salir negro
  sobre negro.
- **Desviación:** los textos de Quotes salen del diccionario, pero los de comentarios, hilos y reacciones
  siguen en el código. Pasan al bloque 4 de la spec 0011, que los traduce.
- El feed se revisó en navegador con Quotes de muestra (la base solo tiene uno publicado). Siguiendo
  con tarjetas y comentar con sesión están sin revisar: falta una cuenta abierta.

## Resultado del bloque 5 (2026-12-23)

- Hecho: marco de dos columnas en las nueve páginas de acceso y cuenta, cabecera del perfil con el nombre
  en grande, sus Quotes en dos columnas, listas de personas en tarjetas y esqueletos con la forma de
  cada página. Los textos salen del diccionario, también los del menú de la cuenta.
- La imagen es siempre la del primer libro del catálogo, para que no cambie al pasar de Entrar a Crear
  cuenta. Está a color pero quieta: junto a un formulario el movimiento distrae. En móvil no aparece.
- `SubmitButton` no se deshabilita al enviar (perdería el foco): ignora la pulsación y guarda el ancho.
  "Reenviar código" hace lo mismo durante la espera; antes el foco se perdía al reenviar.
- Los errores y avisos entran con una transición de 200 ms.
- **Desviación:** la tarjeta de un Quote conserva el color que eligió quien lo publicó, no el de su libro:
  es la tarjeta que vio al citar.
- Siguen en el código los textos de la tarjeta de un Quote de lector (Me gusta, Comentarios, Reportar),
  que comparte con los comentarios, y los mensajes de error del servidor: bloque 4 de la spec 0011.
- "Editar perfil" y un perfil con Quotes se revisaron con datos de muestra. Falta revisar con una cuenta
  abierta el menú de la cuenta, seguir a alguien y el resto de páginas de `/cuenta`.

## Decisiones y desviaciones

- La primera versión de este borrador cambiaba el acordeón por una rejilla de portadas 2:3. Se
  descarta: el acordeón es lo que se quiere conservar del original.
- Quotes se diseña primero para la web por decisión del autor (2026-12-23); el móvil, más adelante.
- Decidido al construir la maqueta interactiva (pendiente de que el autor la apruebe):
  - La ilustración depende de la categoría (una escena por cada una) y el número elige la
    variante: dos libros de la misma categoría pueden parecerse.
  - Pulsar en cualquier parte de la tarjeta abierta también abre el libro.
  - En Quotes la imagen se oscurece entre un 50 % y un 70 % para que el fragmento se lea.
- Windows puede tener desactivados los efectos de animación (así estaba el equipo del autor el
  2026-12-23): el navegador pide entonces movimiento reducido y el sitio no anima. Es lo correcto,
  pero hay que activarlos para revisar el movimiento.
- El sitio se llama **Flars** y su fuente es **Poiret One** (decisión del autor, 2026-12-23). Sustituye a
  la monoespaciada del original y a Newsreader en los títulos.
- Temas Oscuro, Claro y Sistema, e idiomas (spec 0011), por decisión del autor (2026-12-23).
- La maqueta original deja de ser la referencia visual de las pantallas ya reformadas; manda esta spec.
- Pendiente del autor: el texto de "Sobre mí". Mientras no exista, la sección y su enlace no se muestran.
