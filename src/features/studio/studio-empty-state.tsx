import { Link } from "@/components/ui/link";
import type { ReactNode } from "react";

import { routes } from "@/lib/routes";
import { StudioHeader } from "@/features/studio/studio-header";

/**
 * `/estudio` para el autor cuando aún no tiene libros propios con capítulos. `nav` son
 * los enlaces de la cabecera (la cola de moderación, que se lee aparte).
 */
export function StudioEmptyState({ nav }: { nav?: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-paper-studio font-sans text-ink">
      <StudioHeader nav={nav}>
        <Link
          href={routes.gallery()}
          className="flex min-h-11 items-center rounded-[10px] border border-sand-border px-4 text-sm text-ink no-underline"
        >
          Volver a la galería
        </Link>
      </StudioHeader>
      <main className="flex flex-1 items-start justify-center px-6 pt-16 pb-16">
        <div className="flex max-w-[520px] flex-col items-start gap-4 rounded-2xl border border-sand-line bg-white p-8">
          <h1 className="font-serif text-[30px] leading-tight font-normal">
            Todavía no tienes libros propios
          </h1>
          <p className="text-[15px] leading-relaxed text-ink-muted">
            Aquí escribirás y revisarás tus capítulos. Un libro nuevo no se ve
            en la galería hasta que publiques su primer capítulo.
          </p>
          <Link
            href={routes.studioNewBook()}
            className="flex min-h-11 items-center rounded-[10px] bg-ink px-[18px] text-sm font-semibold text-white no-underline"
          >
            Crear un libro
          </Link>
        </div>
      </main>
    </div>
  );
}
