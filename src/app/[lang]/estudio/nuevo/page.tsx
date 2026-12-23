import type { Metadata } from "next";
import { Link } from "@/components/ui/link";

import { routes } from "@/lib/routes";
import { createBook } from "@/features/studio/studio-actions";
import { NewBookForm } from "@/features/studio/new-book-form";
import { StudioHeader } from "@/features/studio/studio-header";

export const metadata: Metadata = {
  title: "Nuevo libro · Estudio",
  robots: { index: false, follow: false },
};

/** Crear un libro propio (spec 0004). Solo llega aquí el autor (proxy.ts y el layout). */
export default function NewBookPage() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas font-sans text-fg">
      <StudioHeader>
        <Link
          href={routes.studio()}
          className="flex min-h-11 items-center rounded-[10px] border border-control px-4 text-sm text-fg no-underline"
        >
          Volver al Estudio
        </Link>
      </StudioHeader>
      <main className="flex flex-1 justify-center px-6 pt-10 pb-16">
        <div className="flex w-full max-w-[640px] flex-col gap-6 rounded-2xl border border-line bg-surface p-6 sm:p-8">
          <div className="flex flex-col gap-2">
            <h1 className="font-display text-[30px] leading-tight">
              Nuevo libro
            </h1>
            <p className="text-[15px] leading-relaxed text-fg-muted">
              Se crea con su primer capítulo en borrador. No aparece en la
              galería hasta que publiques un capítulo.
            </p>
          </div>
          <NewBookForm action={createBook} />
        </div>
      </main>
    </div>
  );
}
