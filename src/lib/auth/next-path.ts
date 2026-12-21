/**
 * Adónde volver después de entrar (`/entrar?siguiente=…`), validado contra una lista de
 * rutas internas (spec 0003, "Seguridad"). Cualquier valor externo, mal formado o fuera
 * de la lista devuelve la galería: así no hay redirecciones abiertas.
 */

/** Parámetro de búsqueda con la ruta de vuelta. */
export const NEXT_PATH_PARAM = "siguiente";

const FALLBACK = "/";
/**
 * Deja pasar Citar con la cita más larga: 280 caracteres, hasta 9 codificados cada uno.
 */
const MAX_LENGTH = 4096;
/** Primer segmento de las rutas a las que se puede volver ("" es la galería). */
const ALLOWED_FIRST_SEGMENTS = new Set([
  "",
  "libros",
  "quotes",
  "cuenta",
  "estudio",
]);
/** Un perfil público, `/@usuario` (spec 0006). */
const PROFILE_SEGMENT = /^@[a-z0-9_]{3,30}$/u;
/** Origen ficticio solo para interpretar la ruta; nunca se navega a él. */
const PARSE_BASE = "https://interno.invalid";

// Caracteres de control (U+0000–U+001F y U+007F): nunca forman parte de una ruta válida.
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/u;

/** Si el parámetro llega varias veces se usa el primero. */
export function parseNextPath(
  param: string | readonly string[] | null | undefined,
): string {
  const value = typeof param === "string" ? param : param?.[0];
  if (!value || value.length > MAX_LENGTH) return FALLBACK;
  if (!value.startsWith("/") || value.startsWith("//")) return FALLBACK;
  if (value.includes("\\") || CONTROL_CHARACTERS.test(value)) return FALLBACK;

  let url: URL;
  try {
    url = new URL(value, PARSE_BASE);
  } catch {
    // Una ruta que ni siquiera se puede interpretar no es válida: se vuelve a la galería.
    return FALLBACK;
  }
  if (url.origin !== PARSE_BASE) return FALLBACK;

  const firstSegment = url.pathname.split("/")[1] ?? "";
  if (
    !ALLOWED_FIRST_SEGMENTS.has(firstSegment) &&
    !PROFILE_SEGMENT.test(firstSegment)
  ) {
    return FALLBACK;
  }
  return `${url.pathname}${url.search}${url.hash}`;
}
