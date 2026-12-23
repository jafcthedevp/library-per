import type { es } from "@/lib/i18n/dictionaries/es";
import type { Language } from "@/lib/i18n/languages";

export type Dictionary = typeof es;

/** Cada idioma se carga solo cuando se usa. */
const loaders: Record<Language, () => Promise<Dictionary>> = {
  es: async () => (await import("@/lib/i18n/dictionaries/es")).es,
};

export function getDictionary(language: Language): Promise<Dictionary> {
  return loaders[language]();
}
