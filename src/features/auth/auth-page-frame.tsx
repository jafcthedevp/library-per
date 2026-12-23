import type { ReactNode } from "react";

import { SiteHeader } from "@/components/layout/site-header";
import { LoadingShapes, Skeleton } from "@/components/ui/skeleton";

interface AuthPageFrameProps {
  title: string;
  description: string;
  children: ReactNode;
}

/** Marco de las páginas de acceso: cabecera, título y una tarjeta centrada. */
export function AuthPageFrame({
  title,
  description,
  children,
}: AuthPageFrameProps) {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas text-fg">
      <SiteHeader showAccount={false} />
      <main className="flex flex-1 items-start justify-center px-6 pt-8 pb-16">
        <div className="w-full max-w-[420px] rounded-3xl border border-line bg-surface p-8">
          <h1 className="mb-2 font-display text-[32px] leading-tight">
            {title}
          </h1>
          <p className="mb-6 text-sm text-fg-muted">{description}</p>
          {children}
        </div>
      </main>
    </div>
  );
}

/** Marcador del formulario mientras se lee la sesión. */
export function AuthFormPlaceholder() {
  return (
    <LoadingShapes className="flex flex-col gap-4">
      <Skeleton className="h-5 w-32" />
      <Skeleton className="h-11 rounded-xl" />
      <Skeleton className="h-11 rounded-full" />
    </LoadingShapes>
  );
}
