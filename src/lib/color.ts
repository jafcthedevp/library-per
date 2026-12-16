import type { HexColor } from "@/lib/domain/types";

/**
 * Versión profunda del color de portada para fondos a pantalla completa
 * (feed, comentarios, tarjeta de cita). `#8C2F39` → aprox. `#5A1F27`.
 */
export function deepCoverColor(cover: HexColor): string {
  return `color-mix(in oklab, ${cover} 65%, black)`;
}
