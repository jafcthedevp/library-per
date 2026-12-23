import type { Metadata } from "next";

import { fontVariables } from "@/app/fonts";
import { getDictionary } from "@/lib/i18n/dictionary";
import { LanguageProvider } from "@/lib/i18n/language-context";
import { LANGUAGES } from "@/lib/i18n/languages";
import { getPageLanguage } from "@/lib/i18n/page-language";
import { SITE_NAME } from "@/lib/site";
import "@/app/globals.css";

export function generateStaticParams() {
  return LANGUAGES.map((lang) => ({ lang }));
}

export async function generateMetadata(): Promise<Metadata> {
  const { site } = await getDictionary(await getPageLanguage());
  return {
    title: {
      default: `${SITE_NAME} · ${site.galleryTitle}`,
      template: `%s · ${SITE_NAME}`,
    },
    description: site.description,
  };
}

export default async function RootLayout({ children }: LayoutProps<"/[lang]">) {
  const language = await getPageLanguage();
  return (
    <html lang={language} className={`${fontVariables} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-night font-sans">
        <LanguageProvider language={language}>{children}</LanguageProvider>
      </body>
    </html>
  );
}
