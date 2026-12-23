import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

/** Una forma del esqueleto; el tamaño lo da quien la usa. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "block animate-pulse rounded-lg bg-surface-strong",
        className,
      )}
    />
  );
}

/**
 * Zona que está cargando: el lector de pantalla oye "Cargando" una vez y no recorre las
 * formas, que ocupan lo mismo que el contenido final.
 */
export function LoadingShapes({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div role="status">
      <span className="sr-only">Cargando…</span>
      <div aria-hidden="true" className={className}>
        {children}
      </div>
    </div>
  );
}
