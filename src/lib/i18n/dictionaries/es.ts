import type { FontSizeId } from "@/features/reader/reader-preferences";
import type { BookCategory, QuoteColor } from "@/lib/domain/types";

/**
 * Textos en español. Este archivo define la forma de los demás diccionarios: si a otro
 * idioma le falta un texto, `pnpm typecheck` falla. Crece con cada pantalla de la spec 0010.
 */
export const es = {
  /** Las categorías se guardan en español; aquí está cómo se muestran. */
  categories: {
    Romance: "Romance",
    Anécdotas: "Anécdotas",
    Historias: "Historias",
    Narrativa: "Narrativa",
    Poesía: "Poesía",
    Crónica: "Crónica",
  } satisfies Record<BookCategory, string>,
  gallery: {
    title: "Libros",
    shelves: "Estantes",
    mine: "Mis libros",
    classics: "Clásicos peruanos",
    filter: "Filtrar",
    all: "Todos",
    show: "Mostrar {title}",
    open: "Ver libro",
    previous: "Libro anterior",
    next: "Libro siguiente",
    minutes: "{count} min",
    emptyShelf: "Aún no hay libros en este estante.",
    emptyFilter: "No hay libros en esta categoría todavía.",
    classicsNote:
      "Textos originales de autores fallecidos hace más de 70 años, con el crédito completo de cada autor.",
  },
  book: {
    label: "Libro",
    back: "Volver a la galería",
    open: "Abrir libro",
    quotes: "Ver Quotes",
    ongoing: "En curso",
    complete: "Completo",
    publicDomain: "Dominio público",
    chapterCount: { one: "{count} capítulo", other: "{count} capítulos" },
    readingTime: "{count} min de lectura",
    chapterMinutes: "{count} min",
    updated: "Actualizado",
    source: "Texto: Wikisource",
    newTab: "(se abre en otra pestaña)",
    chapters: "Capítulos",
    noChapters: "Aún no hay capítulos publicados.",
  },
  site: {
    galleryTitle: "Galería de libros",
    description:
      "Libros propios y clásicos peruanos de dominio público para leer, comentar y citar.",
  },
  reader: {
    back: "Volver al libro",
    title: "Capítulo {number}",
    position: "Capítulo {position} de {total}",
    percent: "{percent} % leído",
    index: "Índice",
    indexLabel: "Índice de capítulos",
    indexItem: "Cap. {number}",
    read: "(leído)",
    fontSize: "Tamaño de letra: {size}",
    fontSizes: {
      normal: "normal",
      grande: "grande",
      "muy-grande": "muy grande",
    } satisfies Record<FontSizeId, string>,
    lightMode: "Modo claro",
    darkMode: "Modo oscuro",
    arrived: "Llegaste aquí desde este Quote",
    selectionActions: "Acciones sobre la selección",
    cite: "Citar",
    comment: "Comentar",
    react: "Reaccionar",
    opinion: "¿Qué te pareció este capítulo?",
    comments: "Ver comentarios del capítulo",
    turn: "Pasar de capítulo",
    previous: "Capítulo anterior",
    next: "Capítulo siguiente",
  },
  cite: {
    title: "Citar un fragmento",
    back: "Volver al capítulo",
    preview: "Así se verá tu cita",
    empty: "Tu frase aparecerá aquí",
    chapter: "Cap. {number}",
    limit: "Máximo {max} caracteres por cita",
    color: "Color de la tarjeta",
    colors: {
      vino: "Vino",
      "verde-azulado": "Verde azulado",
      indigo: "Índigo",
    } satisfies Record<QuoteColor, string>,
    /** Cada problema se lee seguido: motivo, enlace "Vuelve al capítulo" y qué hacer. */
    problems: {
      empty: {
        reason: "Aún no has elegido una frase.",
        advice: "y selecciona la oración que quieres citar.",
      },
      "too-long": {
        reason: "Tu selección pasa de {max} caracteres y se cortó.",
        advice: "y selecciona una frase más corta.",
      },
      "not-found": {
        reason: "Este texto no está tal cual en un párrafo del capítulo.",
        advice: "y selecciona una frase dentro de un solo párrafo.",
      },
    },
    problemLink: "Vuelve al capítulo",
    note: "Tu comentario (opcional)",
    notePlaceholder: "¿Por qué te quedaste con esta frase?",
    noteCounter: "{counter} caracteres",
    publish: "Publicar en {site}",
    publishing: "Publicando…",
    signIn: "Entra para publicar en {site}",
    completeAccount: "Completa tu cuenta para publicar",
    published: "Quote publicado.",
    seeProfile: "Ver en tu perfil",
    share: "Compartir en redes como imagen",
    shareSoon: "Compartir como imagen estará disponible pronto.",
    soon: "Disponible pronto",
  },
  header: {
    menu: "Principal",
    books: "Libros",
    quotes: "Quotes",
  },
  theme: {
    label: "Tema",
    dark: "Oscuro",
    light: "Claro",
    system: "Sistema",
  },
  error: {
    title: "No pudimos abrir esta página",
    description:
      "Puede ser un fallo pasajero o de la conexión. Inténtalo de nuevo en un momento.",
    retry: "Reintentar",
    back: "Volver a la galería",
  },
  notFound: {
    code: "Error 404",
    title: "Esta página no existe",
    description:
      "Puede que el libro o el capítulo ya no esté publicado, o que ese perfil haya cambiado de @usuario.",
    back: "Volver a la galería",
  },
};
