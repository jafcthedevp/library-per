/**
 * Reglas puras de los perfiles (spec 0006): biografía, cada cuánto se cambia el
 * `@usuario` y el tamaño de las listas de seguidores. La base repite las mismas reglas
 * (trigger `profiles_before_update`); aquí se validan antes para dar el mensaje justo.
 */
import { isUuid } from "@/lib/domain/identifiers";
import { takeLimited } from "@/lib/domain/limited-list";
import { characterCount } from "@/lib/domain/text";
import type {
  FollowCursor,
  FollowEntry,
  FollowPage,
  OwnProfileSettings,
} from "@/lib/domain/types";

/** Máximo de caracteres de la biografía (`check` de `profiles.bio`). */
export const BIO_MAX_LENGTH = 160;

/** Personas por página en las listas de seguidores y seguidos. */
export const FOLLOW_PAGE_SIZE = 30;

/** Días que deben pasar entre dos cambios del `@usuario`. */
export const USERNAME_CHANGE_INTERVAL_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

export type BioResult =
  { ok: true; bio: string | null } | { ok: false; reason: "too-long" };

/** Recorta la biografía; vacía es "sin biografía" (`null`), como la guarda la base. */
export function normalizeBio(raw: string): BioResult {
  const bio = raw.trim();
  if (bio === "") return { ok: true, bio: null };
  if (characterCount(bio) > BIO_MAX_LENGTH) {
    return { ok: false, reason: "too-long" };
  }
  return { ok: true, bio };
}

/** Fecha con hora y zona como la devuelve PostgREST (`2026-12-20T10:00:00.123456+00:00`). */
const TIMESTAMP =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/u;

/**
 * Lee un cursor que llega del navegador, o `null` si no lo es. El formato es estricto
 * porque la fecha acaba dentro del texto de un filtro de PostgREST.
 */
export function parseFollowCursor(raw: unknown): FollowCursor | null {
  if (typeof raw !== "object" || raw === null) return null;
  if (!("followedAt" in raw) || !("personId" in raw)) return null;
  const { followedAt, personId } = raw;
  if (typeof followedAt !== "string" || typeof personId !== "string") {
    return null;
  }
  if (!TIMESTAMP.test(followedAt) || Number.isNaN(Date.parse(followedAt))) {
    return null;
  }
  return isUuid(personId) ? { followedAt, personId } : null;
}

/**
 * Corta una lista pedida con `pageSize + 1` filas (de la más reciente a la más antigua):
 * si llegó una de más, la página sigue desde la última que se muestra.
 */
export function toFollowPage(
  entries: readonly FollowEntry[],
  pageSize: number = FOLLOW_PAGE_SIZE,
): FollowPage {
  const { items, hasMore } = takeLimited(entries, pageSize);
  const last = items.at(-1);
  return {
    items,
    next:
      hasMore && last
        ? { followedAt: last.followedAt, personId: last.person.id }
        : null,
  };
}

/**
 * Desde cuándo se puede volver a cambiar el `@usuario`, o `null` si ya se puede. Elegirlo
 * por primera vez siempre se puede, y las cuentas que lo eligieron antes de la spec 0006
 * (sin fecha) pueden cambiarlo ya.
 */
export function nextUsernameChange(
  settings: OwnProfileSettings,
  now: Date,
): Date | null {
  if (settings.username === null || settings.usernameChangedAt === null) {
    return null;
  }
  const changedAt = Date.parse(settings.usernameChangedAt);
  if (Number.isNaN(changedAt)) {
    throw new RangeError(
      `Fecha de cambio del @usuario inválida: ${settings.usernameChangedAt}`,
    );
  }
  const available = new Date(
    changedAt + USERNAME_CHANGE_INTERVAL_DAYS * DAY_MS,
  );
  return available.getTime() > now.getTime() ? available : null;
}
