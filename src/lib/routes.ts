import { NEXT_PATH_PARAM } from "@/lib/auth/next-path";

/** Parámetro de búsqueda con el texto que el lector seleccionó para citar. */
export const CITE_TEXT_PARAM = "texto";

/** Parámetro con la frase que se cita al comentar desde la selección del lector. */
export const COMMENT_CITATION_PARAM = "cita";

/** Constructores de URL: ningún componente arma rutas a mano. */
export const routes = {
  gallery: () => "/",
  book: (slug: string) => `/libros/${slug}`,
  chapter: (slug: string, chapter: number) => `/libros/${slug}/leer/${chapter}`,
  chapterAtQuote: (slug: string, chapter: number, quoteId: string) =>
    `/libros/${slug}/leer/${chapter}#${quoteAnchorId(quoteId)}`,
  /**
   * El capítulo con un fragmento de texto del navegador: baja hasta la frase y la resalta.
   * Solo funciona con un `<a>` (una carga completa), no con `<Link>`.
   */
  chapterAtText: (slug: string, chapter: number, text: string) =>
    `/libros/${slug}/leer/${chapter}#:~:text=${encodeTextFragment(text)}`,
  chapterComments: (slug: string, chapter: number, citation?: string) => {
    const base = `/libros/${slug}/leer/${chapter}/comentarios`;
    if (!citation) return base;
    const query = new URLSearchParams({ [COMMENT_CITATION_PARAM]: citation });
    return `${base}?${query.toString()}`;
  },
  chapterCite: (slug: string, chapter: number, selectedText?: string) => {
    const base = `/libros/${slug}/leer/${chapter}/citar`;
    if (!selectedText) return base;
    const query = new URLSearchParams({ [CITE_TEXT_PARAM]: selectedText });
    return `${base}?${query.toString()}`;
  },
  thread: (slug: string, threadId: string) =>
    `/libros/${slug}/hilos/${threadId}`,
  quotes: () => "/quotes",
  quotesFollowing: () => "/quotes/siguiendo",
  quoteComments: (quoteId: string) => `/quotes/${quoteId}/comentarios`,
  signIn: (next?: string) => withNextPath("/entrar", next),
  accountName: (next?: string) => withNextPath("/cuenta/nombre", next),
  accountComplete: (next?: string) => withNextPath("/cuenta/completar", next),
  register: (next?: string) => withNextPath("/registro", next),
  signInWithCode: (next?: string) => withNextPath("/entrar/codigo", next),
  passwordReset: (next?: string) => withNextPath("/recuperar", next),
  accountPassword: (next?: string) => withNextPath("/cuenta/contrasena", next),
  accountPhone: () => "/cuenta/telefono",
  accountProfile: () => "/cuenta/perfil",
  profile: (username: string) => `/@${username}`,
  profileFollowers: (username: string) => `/@${username}/seguidores`,
  profileFollowing: (username: string) => `/@${username}/siguiendo`,
  studio: () => "/estudio",
  studioNewBook: () => "/estudio/nuevo",
  studioModeration: () => "/estudio/moderacion",
  studioChapter: (slug: string, chapter: number) =>
    `/estudio/${slug}/${chapter}`,
} as const;

const INTERNAL_PROFILE_PREFIX = "/perfil/";

/**
 * La ruta que ve el navegador. `/@usuario` se reescribe a `/perfil/usuario`
 * (`next.config.ts`) y `usePathname` puede dar una en el servidor y otra en el navegador:
 * con esto las dos dan la pública y la hidratación coincide.
 */
export function publicPathname(pathname: string): string {
  return pathname.startsWith(INTERNAL_PROFILE_PREFIX)
    ? `/@${pathname.slice(INTERNAL_PROFILE_PREFIX.length)}`
    : pathname;
}

/** Id del ancla de un Quote dentro del capítulo (permite resaltarlo con :target). */
export function quoteAnchorId(quoteId: string): string {
  return `quote-${quoteId}`;
}

/** El guion y la coma separan las partes de un fragmento de texto: van codificados. */
function encodeTextFragment(text: string): string {
  return encodeURIComponent(text).replaceAll("-", "%2D");
}

/** Añade `?siguiente=` salvo que la vuelta sea la galería (el valor por defecto). */
function withNextPath(path: string, next: string | undefined): string {
  if (next === undefined || next === "/") return path;
  const query = new URLSearchParams({ [NEXT_PATH_PARAM]: next });
  return `${path}?${query.toString()}`;
}
