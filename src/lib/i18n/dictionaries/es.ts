/**
 * Textos en español. Este archivo define la forma de los demás diccionarios: si a otro
 * idioma le falta un texto, `pnpm typecheck` falla. Crece con cada pantalla de la spec 0010.
 */
export const es = {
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
