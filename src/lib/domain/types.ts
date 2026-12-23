/**
 * Modelo de dominio del sitio.
 * Estos tipos son el contrato entre la UI y la capa de datos (`src/lib/data`).
 * Cuando se conecte Supabase, las filas de la base de datos se mapean a estos tipos.
 */

/** Color hexadecimal de 6 dígitos, p. ej. `#8C2F39`. */
export type HexColor = `#${string}`;

/** Fecha en formato ISO 8601 (`2026-12-15` o `2026-12-15T10:00:00Z`). */
export type IsoDate = string;

export type ShelfId = "mine" | "classics";

export const OWN_CATEGORIES = ["Romance", "Anécdotas", "Historias"] as const;
export type OwnCategory = (typeof OWN_CATEGORIES)[number];

export const CLASSIC_CATEGORIES = ["Narrativa", "Poesía", "Crónica"] as const;
export type ClassicCategory = (typeof CLASSIC_CATEGORIES)[number];

export type BookCategory = OwnCategory | ClassicCategory;

/** Todas las categorías, en el orden en que se ofrecen como géneros favoritos (spec 0007). */
export const BOOK_CATEGORIES = [
  ...OWN_CATEGORIES,
  ...CLASSIC_CATEGORIES,
] as const satisfies readonly BookCategory[];

export type BookStatus = "en-curso" | "completo";

export type ChapterStatus = "publicado" | "borrador";

/** Un bloque del texto de un capítulo. */
export type ChapterBlock =
  | { kind: "paragraph"; text: string }
  /** Título de una sección dentro del capítulo (p. ej. "II" en una tradición de Palma). */
  | { kind: "heading"; text: string }
  /** Estrofa de un poema: cada verso conserva su línea. */
  | { kind: "verse"; lines: readonly string[] }
  /** Fragmento que también se publicó como Quote; el lector puede llegar aquí desde el feed. */
  | { kind: "quote"; quoteId: string; text: string }
  /** Separador de escena (spec 0004): sin texto, el lector lo muestra como una pausa. */
  | { kind: "scene-break" };

/** Lo que se sabe de un capítulo sin descargar su texto (lista de capítulos de un libro). */
export interface ChapterSummary {
  number: number;
  title: string;
  status: ChapterStatus;
  /** Palabras del texto; la base las calcula con la misma regla que `countWords`. */
  wordCount: number;
}

/** Un capítulo con su texto: se pide de uno en uno (lector, Citar, Estudio). */
export interface Chapter extends ChapterSummary {
  blocks: readonly ChapterBlock[];
}

/**
 * Cambios sin publicar de un capítulo publicado (spec 0004): solo los lee su autor y los
 * lectores siguen viendo la versión publicada hasta "Publicar cambios".
 */
export interface PendingChapterChanges {
  title: string;
  blocks: readonly ChapterBlock[];
  /** Versión de los cambios (`updated_at`): el editor la envía al guardar. */
  updatedAt: string;
}

export interface ClassicAuthor {
  name: string;
  bornYear: number;
  diedYear: number;
}

interface BookInfoBase {
  id: string;
  slug: string;
  /** Posición en el estante, empieza en 1. */
  number: number;
  title: string;
  synopsis: string;
  coverColor: HexColor;
  status: BookStatus;
  updatedAt: IsoDate;
}

export interface OwnBookInfo extends BookInfoBase {
  shelf: "mine";
  category: OwnCategory;
  /** Frase gancho que se muestra en la ficha, sobre la sinopsis. */
  hook: string;
}

/** Revisión exacta de Wikisource de la que se importó el texto de un clásico. */
export interface ClassicSource {
  url: string;
  revision: number;
}

export interface ClassicBookInfo extends BookInfoBase {
  shelf: "classics";
  category: ClassicCategory;
  author: ClassicAuthor;
  source: ClassicSource;
}

/** Datos de un libro sin sus capítulos (p. ej. el libro de un Quote en el feed). */
export type BookInfo = OwnBookInfo | ClassicBookInfo;

export interface OwnBook extends OwnBookInfo {
  chapters: readonly ChapterSummary[];
}

export interface ClassicBook extends ClassicBookInfo {
  chapters: readonly ChapterSummary[];
}

/** Un libro con la lista de sus capítulos, sin el texto. */
export type Book = OwnBook | ClassicBook;

export const REACTION_KINDS = [
  "Me encantó",
  "Me hizo reír",
  "Me dejó pensando",
] as const;
export type ReactionKind = (typeof REACTION_KINDS)[number];

export type ReactionCounts = Readonly<Record<ReactionKind, number>>;

export interface Reader {
  id: string;
  /** `@usuario` sin la `@`; `null` si aún no lo eligió (no tiene perfil). */
  username: string | null;
  displayName: string;
  initials: string;
  isAuthor: boolean;
}

/** Una persona con perfil público (tiene `@usuario`), como se ve en listas y cabeceras. */
export interface ProfilePerson extends Reader {
  username: string;
}

/** El perfil público de `/@usuario` (spec 0006). */
export interface PublicProfile extends ProfilePerson {
  /** `null` si no escribió ninguna. */
  bio: string | null;
  followerCount: number;
  followingCount: number;
}

/** Una persona en la lista de seguidores o de seguidos, con cuándo empezó a seguir. */
export interface FollowEntry {
  person: ProfilePerson;
  followedAt: IsoDate;
}

/** Dónde sigue una lista de seguidores o seguidos: la última entrada mostrada. */
export interface FollowCursor {
  followedAt: IsoDate;
  personId: string;
}

/** Una página de seguidores o seguidos; `next` es `null` si no hay más. */
export interface FollowPage {
  items: readonly FollowEntry[];
  next: FollowCursor | null;
}

/** Qué lista de un perfil: quienes lo siguen o a quienes sigue. */
export type FollowListKind = "followers" | "following";

/** El perfil propio para editarlo (`/cuenta/perfil`). */
export interface OwnProfileSettings {
  /** `null` en cuentas anteriores a la spec 0008 que aún no lo eligieron. */
  username: string | null;
  bio: string | null;
  /** Cuándo se eligió o cambió el `@usuario`; `null` si nunca o antes de la spec 0006. */
  usernameChangedAt: IsoDate | null;
}

/** De dónde viene una cita: libro (posición en el estante) y capítulo. */
export interface CitationSource {
  bookNumber: number;
  chapterNumber: number;
}

export interface CitedFragment {
  text: string;
  /** `null` si el capítulo citado volvió a borrador: el lector ya no puede verlo. */
  source: CitationSource | null;
}

export interface Comment {
  id: string;
  author: Reader;
  body: string;
  createdAt: IsoDate;
  /** Hora de la última edición; `null` si nunca se editó. */
  editedAt: IsoDate | null;
  /** Presente cuando el comentario cita una frase del libro. */
  citation: CitedFragment | null;
  replies: readonly Comment[];
  pinned: boolean;
  likeCount: number;
}

/** Un hilo como se ve en la lista: tema, quién lo abrió y cuántas respuestas tiene. */
export interface Thread {
  id: string;
  topic: string;
  openedBy: Reader;
  replyCount: number;
}

/** Un hilo en su página: además del resumen, el mensaje y sus fechas. */
export interface ThreadDetail extends Thread {
  body: string;
  createdAt: string;
  /** Fecha de la última edición del tema o el mensaje; `null` si nunca se editó. */
  editedAt: string | null;
}

/**
 * Los primeros elementos de una lista que la base corta (comentarios, hilos).
 * `hasMore` indica que hay más de los que se muestran.
 */
export interface LimitedList<T> {
  items: readonly T[];
  hasMore: boolean;
}

export interface Quote {
  id: string;
  bookSlug: string;
  chapterNumber: number;
  text: string;
}

/** Un Quote del capítulo que se está leyendo, cuyo fragmento sigue en el texto publicado. */
export type ChapterQuote = Pick<Quote, "id" | "text">;

/** Colores de la tarjeta de un Quote (el `check` de `quotes.color`). */
export const QUOTE_COLORS = ["vino", "verde-azulado", "indigo"] as const;
export type QuoteColor = (typeof QUOTE_COLORS)[number];

/** Un Quote con quién lo publicó, como se ve en un perfil y en Siguiendo (spec 0006). */
export interface ReaderQuote extends Quote {
  owner: Reader;
  bookTitle: string;
  color: QuoteColor;
  /** Comentario de quien lo publicó; `null` si no escribió ninguno. */
  note: string | null;
  createdAt: IsoDate;
  likeCount: number;
  /** El fragmento ya no está en el capítulo publicado. */
  fragmentMissing: boolean;
  /** Oculto por reportes: solo llega a su dueño y al autor. */
  isHidden: boolean;
  /** El autor lo destaca en el feed: tiene ancla en el lector. */
  isFeatured: boolean;
}

/** Dónde sigue una lista de Quotes: el último mostrado. */
export interface QuoteCursor {
  createdAt: IsoDate;
  quoteId: string;
}

/** Una página de Quotes, de lo más nuevo a lo más antiguo; `next` es `null` si no hay más. */
export interface ReaderQuotePage {
  items: readonly ReaderQuote[];
  next: QuoteCursor | null;
}

/**
 * Por qué Para ti muestra un Quote (spec 0007): la señal que más aportó a su puntuación.
 * Solo nombra a personas que quien mira sigue.
 */
export type FeedReason =
  | { kind: "following"; username: string }
  | { kind: "liked-by"; username: string }
  | { kind: "category"; category: BookCategory }
  | { kind: "featured" }
  | { kind: "popular" }
  | { kind: "new" }
  | { kind: "discover" };

/** Lo que muestra Siguiendo según quién mira (spec 0006). */
export type FollowingFeed =
  | { kind: "anonymous" }
  /** No sigue a nadie: no es lo mismo que seguir a personas sin Quotes. */
  | { kind: "follows-nobody" }
  | { kind: "quotes"; page: ReaderQuotePage };

/**
 * Sobre qué se está comentando: el libro, un Quote del feed, un capítulo o un hilo (sus
 * respuestas). El hilo lleva el slug de su libro: la lista de hilos del libro muestra el
 * número de respuestas y también hay que refrescarla.
 */
export type CommentTarget =
  | { kind: "book"; bookSlug: string }
  | { kind: "quote"; quoteId: string }
  | { kind: "chapter"; bookSlug: string; chapterNumber: number }
  | { kind: "thread"; bookSlug: string; threadId: string };

/** A qué se reacciona: un libro o un capítulo (una reacción por persona y destino). */
export type ReactionTarget =
  | { kind: "book"; bookSlug: string }
  | { kind: "chapter"; bookSlug: string; chapterNumber: number };

/**
 * Quién está mirando la página (spec 0003). Nunca lleva el correo: al cliente solo le
 * llegan el nombre público y las iniciales.
 */
export type Viewer =
  | { kind: "anonymous" }
  | {
      kind: "member";
      id: string;
      displayName: string;
      initials: string;
      isAuthor: boolean;
      /** false hasta que elige su nombre público. */
      hasChosenName: boolean;
      /** `@usuario` sin la `@`; null en las cuentas anteriores a la spec 0008 hasta completarlas. */
      username: string | null;
    };

/** Quién mira un perfil y si ya lo sigue (spec 0006). */
export interface FollowViewerState {
  viewer: Viewer;
  isFollowing: boolean;
}

/**
 * Lo que la comunidad necesita saber de quien mira (spec 0003, paso 2): si puede
 * escribir y a qué comentarios del destino dio Me gusta. Llega fuera de la caché.
 */
export interface CommunityViewerState {
  viewer: Viewer;
  likedCommentIds: readonly string[];
}

/** Quién mira y su reacción al libro o al capítulo (`null` si no reaccionó). */
export interface ReactionViewerState {
  viewer: Viewer;
  reaction: ReactionKind | null;
}

/** Quién mira y a cuáles de los Quotes que se muestran dio Me gusta. */
export interface QuoteLikesViewerState {
  viewer: Viewer;
  likedQuoteIds: readonly string[];
}

/** Dónde vive un comentario de la cola de moderación (spec 0009), dentro de su libro. */
export type ModerationPlace =
  | { kind: "book" }
  | { kind: "chapter"; chapterNumber: number }
  | { kind: "quote"; quoteId: string }
  | { kind: "thread"; threadId: string; threadTopic: string };

/** Quien escribió un elemento de la cola. */
export interface ModerationWriter {
  displayName: string;
  /** `@usuario` sin la `@`; null en las cuentas que aún no lo eligieron. */
  username: string | null;
}

interface ModerationItemBase {
  id: string;
  writer: ModerationWriter;
  book: { slug: string; title: string };
  body: string;
  createdAt: IsoDate;
  /** Cuándo se ocultó; `null` si sigue visible (solo reportado). */
  hiddenAt: IsoDate | null;
  /** Reportes vigentes; 0 si está oculto y sus reportes ya se descartaron. */
  reportCount: number;
  /** Fecha del último reporte; `null` si no tiene reportes. */
  lastReportedAt: IsoDate | null;
}

/** Un comentario, hilo o Quote pendiente de revisar: oculto, reportado o las dos cosas. */
export type ModerationItem =
  | (ModerationItemBase & {
      kind: "comment";
      citationText: string | null;
      isReply: boolean;
      place: ModerationPlace;
    })
  | (ModerationItemBase & { kind: "thread"; topic: string })
  /** `body` es el fragmento citado. */
  | (ModerationItemBase & {
      kind: "quote";
      chapterNumber: number;
      note: string | null;
    });

/** Qué se modera: un comentario, un hilo o un Quote, por su id. */
export interface ModerationTarget {
  kind: ModerationItem["kind"];
  id: string;
}

/**
 * La cola de moderación: lo oculto primero y lo reportado después. `hasMore` indica que
 * la base tiene más elementos de los que se muestran.
 */
export interface ModerationQueue {
  hidden: readonly ModerationItem[];
  reported: readonly ModerationItem[];
  hasMore: boolean;
}
