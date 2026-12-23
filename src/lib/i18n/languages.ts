/**
 * Idiomas activos de la interfaz (spec 0011). Al añadir uno aquí, TypeScript pide su
 * diccionario; las rutas y `proxy.ts` lo reconocen solos.
 */
export const LANGUAGES = ["es"] as const;

export type Language = (typeof LANGUAGES)[number];

/** El idioma de quien no pide ninguno de los activos. */
export const DEFAULT_LANGUAGE: Language = "es";

/** Cookie con el idioma elegido a mano. Solo la lee `proxy.ts`. */
export const LANGUAGE_COOKIE = "idioma";

/** Valida un idioma que llega de fuera (URL, cookie o cabecera). */
export function parseLanguage(
  value: string | null | undefined,
): Language | null {
  return LANGUAGES.find((language) => language === value) ?? null;
}

interface LanguagePreference<L extends string> {
  /** Valor de la cookie, sin validar. */
  chosen: string | undefined;
  /** Cabecera `Accept-Language` del navegador. */
  acceptLanguage: string | null;
  supported: readonly L[];
  fallback: L;
}

/** El idioma elegido antes; si no hay, el que prefiere el navegador; si no, `fallback`. */
export function chooseLanguage<L extends string>({
  chosen,
  acceptLanguage,
  supported,
  fallback,
}: LanguagePreference<L>): L {
  const remembered = supported.find((language) => language === chosen);
  if (remembered !== undefined) return remembered;

  for (const requested of requestedLanguages(acceptLanguage ?? "")) {
    const match = supported.find((language) => language === requested);
    if (match !== undefined) return match;
  }
  return fallback;
}

/** `fr-CH;q=0.5, de` → `["de", "fr"]`: sin región, de más a menos preferido. */
function requestedLanguages(header: string): string[] {
  return header
    .split(",")
    .map((entry) => {
      const [tag = "", ...parameters] = entry.trim().toLowerCase().split(";");
      const quality = parameters
        .map((parameter) => parameter.trim())
        .find((parameter) => parameter.startsWith("q="));
      return {
        language: tag.trim().split("-")[0] ?? "",
        quality: quality === undefined ? 1 : Number(quality.slice(2)),
      };
    })
    .filter(({ language, quality }) => language !== "" && quality > 0)
    .sort((a, b) => b.quality - a.quality)
    .map(({ language }) => language);
}
