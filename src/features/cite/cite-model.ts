import type { HexColor, QuoteColor } from "@/lib/domain/types";
import { normalizeSelection } from "@/features/reader/reader-model";

export const QUOTE_CARD_COLORS = [
  { id: "vino", name: "Vino", color: "#5A1F27" },
  { id: "verde-azulado", name: "Verde azulado", color: "#1F3F43" },
  { id: "indigo", name: "Índigo", color: "#272A5E" },
] as const satisfies readonly {
  id: QuoteColor;
  name: string;
  color: HexColor;
}[];

/**
 * Lee el texto a citar desde el parámetro de búsqueda. Si llega varias veces se
 * usa el primero; si está vacío o es solo espacio devuelve `null`.
 */
export function citeTextFromParam(
  value: string | readonly string[] | null | undefined,
): string | null {
  const raw = typeof value === "string" ? value : value?.[0];
  return raw === undefined ? null : normalizeSelection(raw);
}
