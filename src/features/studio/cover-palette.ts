import type { HexColor } from "@/lib/domain/types";

/**
 * Colores de portada que el autor puede elegir al crear un libro (spec 0004). Todos
 * tienen un contraste de al menos 4,5:1 frente al texto blanco (lo comprueba su prueba):
 * un color libre podría dejar ilegible lo que va encima.
 */
export const COVER_PALETTE = [
  { id: "vino", name: "Vino", color: "#8C2F39" },
  { id: "terracota", name: "Terracota", color: "#9A4A2E" },
  { id: "ocre", name: "Ocre", color: "#8A6A1F" },
  { id: "verde-bosque", name: "Verde bosque", color: "#2F5D46" },
  { id: "azul-noche", name: "Azul noche", color: "#2C3E66" },
  { id: "ciruela", name: "Ciruela", color: "#5E3A6E" },
] as const satisfies readonly { id: string; name: string; color: HexColor }[];

export type CoverColorId = (typeof COVER_PALETTE)[number]["id"];

export type CoverColor = (typeof COVER_PALETTE)[number];

/** El color de la paleta con ese id, o `null` si no es uno de ellos. */
export function coverColorById(id: string): CoverColor | null {
  return COVER_PALETTE.find((cover) => cover.id === id) ?? null;
}
