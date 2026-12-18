/**
 * Con Cache Components, `generateStaticParams` debe devolver al menos un parámetro.
 * Si una lista está vacía (p. ej. aún no hay Quotes ni libros propios), se devuelve un
 * parámetro de relleno que NO supera la validación de la URL: la página responde 404
 * sin consultar la base. Ver la guía `empty-generate-static-params` de Next y la
 * spec 0002 ("Rutas sin datos").
 */

/** No cumple el formato de slug ni de UUID (empieza con guion bajo). */
export const PLACEHOLDER_SEGMENT = "_sin-datos";

/** No cumple `parseChapterParam` (los capítulos empiezan en 1). */
export const PLACEHOLDER_CHAPTER = "0";

export function withPlaceholder<T extends Record<string, string>>(
  params: readonly T[],
  placeholder: T,
): T[] {
  return params.length > 0 ? [...params] : [placeholder];
}
