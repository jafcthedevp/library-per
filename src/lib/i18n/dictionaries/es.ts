import type { BookCategory } from "@/lib/domain/types";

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
