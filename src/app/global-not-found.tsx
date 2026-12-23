/**
 * 404 de una dirección que no corresponde a ninguna ruta (`/pt/…`, el Estudio para quien no
 * es autor). El layout raíz vive en `[lang]`, así que esta página lleva su propio `<html>`.
 */
import type { Metadata } from "next";

import { NotFoundMessage } from "@/components/layout/not-found-message";
import { getDictionary } from "@/lib/i18n/dictionary";
import { DEFAULT_LANGUAGE } from "@/lib/i18n/languages";
import { SITE_NAME } from "@/lib/site";
import { fontVariables } from "./fonts";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const { notFound } = await getDictionary(DEFAULT_LANGUAGE);
  return { title: `${notFound.title} · ${SITE_NAME}` };
}

export default async function GlobalNotFound() {
  const { notFound } = await getDictionary(DEFAULT_LANGUAGE);
  return (
    <html
      lang={DEFAULT_LANGUAGE}
      className={`${fontVariables} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-night font-sans">
        <NotFoundMessage texts={notFound} />
      </body>
    </html>
  );
}
