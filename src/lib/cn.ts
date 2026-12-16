type ClassValue = string | false | null | undefined;

/** Une clases condicionales: `cn("a", cond && "b")`. */
export function cn(...values: readonly ClassValue[]): string {
  return values.filter(Boolean).join(" ");
}
