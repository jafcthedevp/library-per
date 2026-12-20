import type { ReactNode } from "react";

import { SITE_NAME } from "@/lib/site";

/** Cabecera de las pantallas del Estudio: marca, contexto opcional y acciones. */
export function StudioHeader({
  context,
  children,
}: {
  /** Dónde está el autor (p. ej. libro y capítulo). */
  context?: ReactNode;
  /** Acciones a la derecha. */
  children: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-sand-line bg-white px-6 py-3">
      <div className="flex flex-wrap items-center gap-3.5">
        <span className="font-serif text-[22px] font-semibold">
          {SITE_NAME}{" "}
          <span className="font-sans text-[13px] font-medium text-ink-muted">
            Estudio
          </span>
        </span>
        {context}
      </div>
      <div className="flex flex-wrap items-center gap-2.5">{children}</div>
    </header>
  );
}
