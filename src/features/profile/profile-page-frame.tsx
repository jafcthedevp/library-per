import type { ReactNode } from "react";

import { cn } from "@/lib/cn";
import { SiteHeader } from "@/components/layout/site-header";

interface ProfilePageFrameProps {
  /** El enlace para volver (`BackLink`). */
  back: ReactNode;
  /** El perfil muestra sus Quotes en dos columnas; las listas son más estrechas. */
  width: "wide" | "narrow";
  children: ReactNode;
}

/** Marco de los perfiles y sus listas: la cabecera del sitio y volver. */
export function ProfilePageFrame({
  back,
  width,
  children,
}: ProfilePageFrameProps) {
  return (
    <div className="min-h-dvh bg-canvas text-fg">
      <SiteHeader />
      <main
        className={cn(
          "mx-auto w-full px-4 pt-2 pb-16 sm:px-8",
          width === "wide" ? "max-w-[1164px]" : "max-w-[824px]",
        )}
      >
        <div className="mb-4">{back}</div>
        {children}
      </main>
    </div>
  );
}
