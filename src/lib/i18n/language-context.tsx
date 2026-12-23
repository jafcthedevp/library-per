"use client";

import { usePathname } from "next/navigation";
import { createContext, use, type ReactNode } from "react";

import type { Dictionary } from "@/lib/i18n/dictionary";
import { DEFAULT_LANGUAGE, type Language } from "@/lib/i18n/languages";
import { internalPathname, localizePath } from "@/lib/i18n/paths";

const LanguageContext = createContext<Language>(DEFAULT_LANGUAGE);
const ErrorTextsContext = createContext<Dictionary["error"] | null>(null);

interface LanguageProviderProps {
  language: Language;
  /** Los del error de página: `error.tsx` no recibe datos del servidor. */
  errorTexts: Dictionary["error"];
  children: ReactNode;
}

/** Da el idioma de la dirección a los componentes de cliente. Vive en el layout raíz. */
export function LanguageProvider({
  language,
  errorTexts,
  children,
}: LanguageProviderProps) {
  return (
    <LanguageContext value={language}>
      <ErrorTextsContext value={errorTexts}>{children}</ErrorTextsContext>
    </LanguageContext>
  );
}

export function useErrorTexts(): Dictionary["error"] {
  const texts = use(ErrorTextsContext);
  if (texts === null) throw new Error("Falta LanguageProvider");
  return texts;
}

/** Para lo que no es `<Link>` (un `<a>`, `router`, compartir): añade el idioma. */
export function useLocalizePath(): (path: string) => string {
  const language = use(LanguageContext);
  return (path) => localizePath(language, path);
}

/** La página actual como ruta interna, sin idioma: la que espera `?siguiente=`. */
export function useInternalPathname(): string {
  return internalPathname(usePathname());
}
