/**
 * Libro nuevo desde el Estudio (spec 0004, "¿Cómo se crea un libro?"). La Server Action
 * valida con estas reglas antes de llamar a `create_own_book`, y la base repite las
 * suyas con `check`.
 */
import { coverColorById } from "@/features/studio/cover-palette";
import { characterCount } from "@/lib/domain/text";
import {
  OWN_CATEGORIES,
  type HexColor,
  type OwnCategory,
} from "@/lib/domain/types";
import { formText } from "@/lib/form-data";

export const NEW_BOOK_LIMITS = {
  title: 120,
  hook: 200,
  synopsis: 2000,
} as const;

/** Nombres de los campos del formulario. */
export const NEW_BOOK_FIELDS = {
  title: "title",
  hook: "hook",
  synopsis: "synopsis",
  category: "category",
  cover: "cover",
} as const;

export type NewBookField = keyof typeof NEW_BOOK_FIELDS;

export interface NewBook {
  title: string;
  hook: string;
  synopsis: string;
  category: OwnCategory;
  coverColor: HexColor;
}

export type NewBookErrors = Partial<Record<NewBookField, string>>;

export type NewBookValidation =
  { ok: true; book: NewBook } | { ok: false; errors: NewBookErrors };

/** Lo que llega del formulario, sin validar. */
export type NewBookInput = Record<NewBookField, string>;

/**
 * Estado del formulario. Conserva lo escrito: React vacía el formulario al terminar la
 * acción y los campos vuelven a llenarse desde aquí.
 */
export type NewBookState =
  | { status: "idle"; values: NewBookInput }
  | {
      status: "error";
      values: NewBookInput;
      errors: NewBookErrors;
      /** Error que no es de un campo (sesión, base); `null` si solo fallan campos. */
      message: string | null;
    };

export const IDLE_NEW_BOOK: NewBookState = {
  status: "idle",
  values: { title: "", hook: "", synopsis: "", category: "", cover: "vino" },
};

/** Orden de los campos en el formulario: el foco va al primero con error. */
export const NEW_BOOK_FIELD_ORDER = [
  "title",
  "hook",
  "synopsis",
  "category",
  "cover",
] as const satisfies readonly NewBookField[];

export function firstInvalidField(errors: NewBookErrors): NewBookField | null {
  return (
    NEW_BOOK_FIELD_ORDER.find((field) => errors[field] !== undefined) ?? null
  );
}

export function readNewBookInput(formData: FormData): NewBookInput {
  return {
    title: formText(formData, NEW_BOOK_FIELDS.title),
    hook: formText(formData, NEW_BOOK_FIELDS.hook),
    synopsis: formText(formData, NEW_BOOK_FIELDS.synopsis),
    category: formText(formData, NEW_BOOK_FIELDS.category),
    cover: formText(formData, NEW_BOOK_FIELDS.cover),
  };
}

function isOwnCategory(value: string): value is OwnCategory {
  return OWN_CATEGORIES.some((category) => category === value);
}

/** Espacios normalizados: una línea, sin espacios repetidos ni en los extremos. */
function singleLine(raw: string): string {
  return raw.replace(/\s+/gu, " ").trim();
}

/** Recorta los extremos y unifica los saltos de línea; conserva los párrafos. */
function multiLine(raw: string): string {
  return raw.replace(/\r\n?/gu, "\n").trim();
}

function lengthError(
  text: string,
  limit: number,
  empty: string,
  label: string,
): string | null {
  const length = characterCount(text);
  if (length === 0) return empty;
  if (length > limit) {
    return `${label} admite ${limit} caracteres (tienes ${length}).`;
  }
  return null;
}

export function validateNewBook(input: NewBookInput): NewBookValidation {
  const title = singleLine(input.title);
  const hook = singleLine(input.hook);
  const synopsis = multiLine(input.synopsis);
  const cover = coverColorById(input.cover);
  const category = input.category;

  const errors: NewBookErrors = {};
  const titleError = lengthError(
    title,
    NEW_BOOK_LIMITS.title,
    "Escribe el título del libro.",
    "El título",
  );
  if (titleError) errors.title = titleError;
  const hookError = lengthError(
    hook,
    NEW_BOOK_LIMITS.hook,
    "Escribe el gancho: una frase para la ficha del libro.",
    "El gancho",
  );
  if (hookError) errors.hook = hookError;
  const synopsisError = lengthError(
    synopsis,
    NEW_BOOK_LIMITS.synopsis,
    "Escribe la sinopsis.",
    "La sinopsis",
  );
  if (synopsisError) errors.synopsis = synopsisError;
  if (!isOwnCategory(category)) errors.category = "Elige una categoría.";
  if (cover === null) errors.cover = "Elige un color de portada.";

  if (
    isOwnCategory(category) &&
    cover !== null &&
    Object.keys(errors).length === 0
  ) {
    return {
      ok: true,
      book: { title, hook, synopsis, category, coverColor: cover.color },
    };
  }
  return { ok: false, errors };
}

/** Largo máximo del slug que propone la app; la base añade `-2`, `-3`… si está ocupado. */
export const BOOK_SLUG_BASE_MAX_LENGTH = 60;

/** Slug cuando el título no tiene letras ni números que sirvan (p. ej. solo signos). */
export const FALLBACK_BOOK_SLUG = "libro";

/**
 * Propone el slug de un libro a partir de su título: minúsculas, sin tildes (la ñ pasa a
 * n), solo letras y números separados por guiones, y hasta 60 caracteres sin cortar una
 * palabra a la mitad. Siempre cumple el formato de `isBookSlug`.
 */
export function slugify(title: string): string {
  const base = title
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, "-")
    .replace(/^-+|-+$/gu, "");
  if (base.length <= BOOK_SLUG_BASE_MAX_LENGTH) {
    return base === "" ? FALLBACK_BOOK_SLUG : base;
  }
  // Si el corte cae dentro de una palabra, se quita esa palabra (salvo que sea la única).
  const cut = base.slice(0, BOOK_SLUG_BASE_MAX_LENGTH);
  return base[BOOK_SLUG_BASE_MAX_LENGTH] === "-"
    ? cut
    : cut.replace(/-[^-]*$/u, "");
}
