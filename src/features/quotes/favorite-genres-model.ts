/** Géneros favoritos en Editar perfil y la invitación de Para ti (spec 0007). */
import { MAX_FAVORITE_CATEGORIES } from "@/lib/domain/for-you";
import type { BookCategory } from "@/lib/domain/types";

/** Ancla del formulario en Editar perfil: la invitación lleva directo a él. */
export const GENRES_ANCHOR = "generos";

export const GENRE_MESSAGES = {
  legend: "Géneros favoritos",
  hint: `Hasta ${MAX_FAVORITE_CATEGORIES}. Para ti los tiene en cuenta; nadie más los ve.`,
  saved: "Géneros guardados.",
  tooMany: `Elige como mucho ${MAX_FAVORITE_CATEGORIES} géneros.`,
  invite: `Elige hasta ${MAX_FAVORITE_CATEGORIES} géneros para afinar Para ti`,
} as const;

export type GenresState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "saved" };

/** Al llegar al máximo, las casillas sin marcar se deshabilitan; las marcadas no. */
export function isGenreLocked(
  selected: ReadonlySet<BookCategory>,
  category: BookCategory,
): boolean {
  return !selected.has(category) && selected.size >= MAX_FAVORITE_CATEGORIES;
}

/** Marca o desmarca un género sin pasar del máximo. */
export function toggleGenre(
  selected: ReadonlySet<BookCategory>,
  category: BookCategory,
): ReadonlySet<BookCategory> {
  const next = new Set(selected);
  if (next.has(category)) next.delete(category);
  else if (next.size < MAX_FAVORITE_CATEGORIES) next.add(category);
  return next;
}
