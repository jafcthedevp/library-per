/**
 * Fila del perfil propio → `Viewer` (spec 0003). Lógica pura, sin Supabase.
 */
import type { Database } from "@/lib/data/database.types";
import type { Viewer } from "@/lib/domain/types";

export type ViewerProfileRow = Pick<
  Database["public"]["Tables"]["profiles"]["Row"],
  "id" | "display_name" | "initials" | "role" | "name_chosen" | "username"
>;

export const ANONYMOUS_VIEWER: Viewer = { kind: "anonymous" };

/**
 * Sin perfil la persona cuenta como anónima: pasa cuando la cuenta se borró y su token
 * aún no vence (el perfil cae en cascada con el usuario).
 */
export function toViewer(row: ViewerProfileRow | null): Viewer {
  if (row === null) return ANONYMOUS_VIEWER;
  return {
    kind: "member",
    id: row.id,
    displayName: row.display_name,
    initials: row.initials,
    isAuthor: row.role === "author",
    hasChosenName: row.name_chosen,
    username: row.username,
  };
}
