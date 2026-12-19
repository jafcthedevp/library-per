import Link from "next/link";

import { routes } from "@/lib/routes";
import { SITE_NAME } from "@/lib/site";

/**
 * `/estudio` para el autor cuando aún no hay libros propios con capítulos (spec 0003).
 * Crear libros desde el Estudio llega con la spec 0004: hasta entonces se cargan por
 * terminal (spec 0002) y el botón se muestra deshabilitado.
 */
export function StudioEmptyState() {
  return (
    <div className="flex min-h-screen flex-col bg-paper-studio font-sans text-ink">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-sand-line bg-white px-6 py-3">
        <span className="font-serif text-[22px] font-semibold">
          {SITE_NAME}{" "}
          <span className="font-sans text-[13px] font-medium text-ink-muted">
            Estudio
          </span>
        </span>
        <Link
          href={routes.gallery()}
          className="flex min-h-11 items-center rounded-[10px] border border-sand-border px-4 text-sm text-ink no-underline"
        >
          Volver a la galería
        </Link>
      </header>
      <main className="flex flex-1 items-start justify-center px-6 pt-16 pb-16">
        <div className="flex max-w-[520px] flex-col items-start gap-4 rounded-2xl border border-sand-line bg-white p-8">
          <h1 className="font-serif text-[30px] leading-tight font-normal">
            Todavía no tienes libros propios
          </h1>
          <p className="text-[15px] leading-relaxed text-ink-muted">
            Aquí escribirás y revisarás tus capítulos. Por ahora los libros se
            cargan por terminal: el libro y sus capítulos con{" "}
            <code className="rounded bg-sand-subtle px-1.5 py-0.5 text-[13px] text-ink">
              pnpm db:run
            </code>{" "}
            y después{" "}
            <code className="rounded bg-sand-subtle px-1.5 py-0.5 text-[13px] text-ink">
              pnpm cache:refresh
            </code>{" "}
            para que aparezcan.
          </p>
          <button
            type="button"
            disabled
            title="Disponible pronto"
            className="min-h-11 cursor-not-allowed rounded-[10px] border-0 bg-ink px-[18px] text-sm font-semibold text-white opacity-70"
          >
            Nuevo libro
          </button>
        </div>
      </main>
    </div>
  );
}
