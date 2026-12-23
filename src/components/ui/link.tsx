"use client";

import NextLink from "next/link";
import type { ComponentProps } from "react";

import { useLocalizePath } from "@/lib/i18n/language-context";

type LinkProps = Omit<ComponentProps<typeof NextLink>, "href"> & {
  /** Ruta interna de `routes`, sin idioma. */
  href: string;
};

/** El enlace del sitio: recibe una ruta de `routes` y le pone el idioma de la página. */
export function Link({ href, ...props }: LinkProps) {
  const localizePath = useLocalizePath();
  return <NextLink {...props} href={localizePath(href)} />;
}
