/**
 * El idioma en las Server Actions. No conocen los parámetros de la ruta, pero se envían por
 * POST a la dirección de su página: `proxy.ts` lee ahí el idioma y lo pasa en una cabecera
 * que siempre sobrescribe, así que el navegador no puede inventarla.
 */
import { headers } from "next/headers";

import { DEFAULT_LANGUAGE, parseLanguage } from "@/lib/i18n/languages";
import { localizePath } from "@/lib/i18n/paths";

export const LANGUAGE_HEADER = "x-idioma";

/** Destino de un `redirect` desde una Server Action. */
export async function actionPath(path: string): Promise<string> {
  const language = parseLanguage((await headers()).get(LANGUAGE_HEADER));
  return localizePath(language ?? DEFAULT_LANGUAGE, path);
}
