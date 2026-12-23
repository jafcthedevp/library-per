import type { Metadata } from "next";

import { fontVariables } from "@/app/fonts";
import { getDictionary } from "@/lib/i18n/dictionary";
import { LanguageProvider } from "@/lib/i18n/language-context";
import { LANGUAGES } from "@/lib/i18n/languages";
import { getPageLanguage } from "@/lib/i18n/page-language";
import { THEME_SCRIPT } from "@/lib/theme/theme-model";
import { READER_SCRIPT } from "@/features/reader/reader-preferences";
import { ThemeSync } from "@/features/theme/theme-sync";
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
  const { error } = await getDictionary(language);
  return (
    // El script cambia `data-theme` antes de que React llegue: por eso no se compara.
    <html
      lang={language}
      data-theme="dark"
      suppressHydrationWarning
      className={`${fontVariables} h-full antialiased`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: THEME_SCRIPT + ";" + READER_SCRIPT,
          }}
        />
      </head>
      <body className="flex min-h-full flex-col bg-canvas font-sans text-fg">
        <ThemeSync />
        <LanguageProvider language={language} errorTexts={error}>
          {children}
        </LanguageProvider>
      </body>
    </html>
  );
}
