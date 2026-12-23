/**
 * El idioma en los Server Components, leído de la dirección (`app/[lang]`). En una Server
 * Action no funciona: ahí va `action-language.ts`.
 */
import { notFound } from "next/navigation";
import { lang } from "next/root-params";

import { parseLanguage, type Language } from "@/lib/i18n/languages";
import { localizePath } from "@/lib/i18n/paths";

export async function getPageLanguage(): Promise<Language> {
  const language = parseLanguage(await lang());
  if (language === null) notFound();
  return language;
}

/** Destino de un `redirect` desde una página. */
export async function pagePath(path: string): Promise<string> {
  return localizePath(await getPageLanguage(), path);
}
