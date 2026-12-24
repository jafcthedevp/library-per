import type { Metadata } from "next";
import type { ReactNode } from "react";

import { SiteHeader } from "@/components/layout/site-header";
import { LoadingShapes, Skeleton } from "@/components/ui/skeleton";
import { getAllBooks } from "@/lib/data/catalog";
import type { Book } from "@/lib/domain/types";
import { getDictionary, type Dictionary } from "@/lib/i18n/dictionary";
import { getPageLanguage } from "@/lib/i18n/page-language";
import { BookArt } from "@/features/book-art/book-art";

/** Las páginas de acceso y de la cuenta, por su nombre en el diccionario. */
export type AccountPage = {
  [Key in keyof Dictionary["account"]]: Dictionary["account"][Key] extends {
    title: string;
    description: string;
  }
    ? Key
    : never;
}[keyof Dictionary["account"]];

export async function getAccountTexts(): Promise<Dictionary["account"]> {
  return (await getDictionary(await getPageLanguage())).account;
}

/** Metadatos de una página de la cuenta: nunca se indexan. */
export async function accountMetadata(page: AccountPage): Promise<Metadata> {
  const texts = await getAccountTexts();
  return {
    title: texts[page].title,
    robots: { index: false, follow: false },
  };
}

interface AuthPageFrameProps {
  page: AccountPage;
  children: ReactNode;
}

/**
 * Marco de las páginas de acceso y de la cuenta. En escritorio, la imagen de un libro a un
 * lado y el formulario al otro; es siempre el mismo libro, para que no cambie al pasar de
 * Entrar a Crear cuenta. En móvil solo está el formulario.
 */
export async function AuthPageFrame({ page, children }: AuthPageFrameProps) {
  const { title, description } = (await getAccountTexts())[page];
  const [book] = await getAllBooks();
  return (
    <div className="flex min-h-dvh flex-col bg-canvas text-fg">
      <SiteHeader showAccount={false} />
      <div className="mx-auto flex w-full max-w-[1320px] flex-1 justify-center gap-10 px-4 pt-6 pb-16 sm:px-8 lg:pt-2 lg:pb-6">
        {book !== undefined && <BookPanel book={book} />}
        <main className="flex w-full max-w-[420px] flex-col lg:max-w-none lg:flex-1 lg:items-center lg:justify-center lg:py-10">
          <div className="w-full lg:max-w-[420px]">
            <h1 className="mb-3 font-display text-[40px] leading-[1.1]">
              {title}
            </h1>
            <p className="mb-8 text-fg-soft">{description}</p>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

function BookPanel({ book }: { book: Book }) {
  return (
    <div
      data-theme="dark"
      data-active="true"
      // A color pero quieta: junto a un formulario, el movimiento distrae.
      className="group/art sticky top-[84px] hidden h-[calc(100dvh-108px)] max-h-[860px] min-h-[420px] flex-1 overflow-hidden rounded-[40px] bg-night lg:block [&_g]:[animation-play-state:paused]!"
    >
      <BookArt
        source={{
          category: book.category,
          coverColor: book.coverColor,
          number: book.number,
        }}
      />
      <p
        lang="es"
        className="absolute bottom-6 left-6 max-w-[calc(100%-48px)] rounded-[20px] border border-white/20 bg-night/70 px-5 py-3 text-snow backdrop-blur-[20px]"
      >
        <span className="block font-display text-2xl">{book.title}</span>
        {book.shelf === "classics" && (
          <span className="block text-sm">{book.author.name}</span>
        )}
      </p>
    </div>
  );
}

/** El formulario mientras se lee la sesión: tantos campos como tendrá. */
export function AuthFormPlaceholder({ fields }: { fields: number }) {
  return (
    <LoadingShapes className="flex flex-col gap-4">
      {Array.from({ length: fields }, (_field, index) => (
        <div key={index} className="flex flex-col gap-2">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-11 rounded-xl" />
        </div>
      ))}
      <Skeleton className="h-11 rounded-full" />
    </LoadingShapes>
  );
}
