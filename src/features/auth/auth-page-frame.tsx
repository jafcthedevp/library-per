import { Link } from "@/components/ui/link";
import type { ReactNode } from "react";

import { LoadingText } from "@/components/ui/loading-text";
import { routes } from "@/lib/routes";
import { SITE_NAME } from "@/lib/site";

interface AuthPageFrameProps {
  title: string;
  description: string;
  children: ReactNode;
}

/** Marco de las páginas de acceso: nombre del sitio, título y una tarjeta centrada. */
export function AuthPageFrame({
  title,
  description,
  children,
}: AuthPageFrameProps) {
  return (
    <div className="flex min-h-dvh flex-col bg-night text-snow">
      <header className="mx-auto flex w-full max-w-7xl px-8 py-6">
        <Link
          href={routes.gallery()}
          className="font-serif text-[30px] font-semibold text-snow no-underline"
        >
          {SITE_NAME}
        </Link>
      </header>
      <main className="flex flex-1 items-start justify-center px-6 pt-8 pb-16">
        <div className="w-full max-w-[420px] rounded-3xl border border-zinc-800 bg-night-raised/60 p-8">
          <h1 className="mb-2 font-serif text-[32px] leading-tight font-normal">
            {title}
          </h1>
          <p className="mb-6 text-sm text-zinc-400">{description}</p>
          {children}
        </div>
      </main>
    </div>
  );
}

/** Marcador del formulario mientras se lee la sesión. */
export function AuthFormPlaceholder() {
  return <LoadingText className="min-h-32 text-zinc-400" />;
}
