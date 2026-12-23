"use client";

import { usePathname } from "next/navigation";
import { createContext, use, type ReactNode } from "react";

import { DEFAULT_LANGUAGE, type Language } from "@/lib/i18n/languages";
import { internalPathname, localizePath } from "@/lib/i18n/paths";

const LanguageContext = createContext<Language>(DEFAULT_LANGUAGE);

interface LanguageProviderProps {
  language: Language;
  children: ReactNode;
}

/** Da el idioma de la dirección a los componentes de cliente. Vive en el layout raíz. */
export function LanguageProvider({
  language,
  children,
}: LanguageProviderProps) {
  return <LanguageContext value={language}>{children}</LanguageContext>;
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
