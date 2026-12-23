/**
 * El idioma en las direcciones (spec 0011). Dentro del código las rutas van SIN idioma
 * (`routes.*`, `?siguiente=`); se añade en el borde: `<Link>`, `redirect` y los `<a>`.
 */
import { parseLanguage, type Language } from "@/lib/i18n/languages";
import { publicPathname } from "@/lib/routes";

/** Pone el idioma delante de una ruta interna. Un ancla suelta (`#libros`) no cambia. */
export function localizePath(language: Language, path: string): string {
  if (!path.startsWith("/")) return path;
  const rest = /^\/(?=$|[?#])/u.test(path) ? path.slice(1) : path;
  return `/${language}${rest}`;
}

interface SplitPathname {
  /** null si la dirección no empieza por un idioma activo. */
  language: Language | null;
  /** La ruta sin el idioma. */
  pathname: string;
}

export function splitLanguage(pathname: string): SplitPathname {
  const first = pathname.split("/")[1];
  const language = parseLanguage(first);
  if (language === null) return { language, pathname };
  return { language, pathname: pathname.slice(language.length + 1) || "/" };
}

/** De lo que da `usePathname` a la ruta interna y pública: `/es/perfil/ana` → `/@ana`. */
export function internalPathname(pathname: string): string {
  return publicPathname(splitLanguage(pathname).pathname);
}

/** `/pt` o `/pt/libros/x`: parece un idioma, pero no está activo. */
export function hasUnknownLanguage(pathname: string): boolean {
  return (
    /^\/[a-z]{2}(?:\/|$)/u.test(pathname) &&
    splitLanguage(pathname).language === null
  );
}
