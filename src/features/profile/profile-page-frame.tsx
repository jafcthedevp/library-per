import type { ReactNode } from "react";

import { SiteHeader } from "@/components/layout/site-header";

interface ProfilePageFrameProps {
  /** El enlace para volver (`BackLink`). */
  back: ReactNode;
  children: ReactNode;
}

/** Marco de los perfiles y sus listas: la cabecera del sitio y volver. */
export function ProfilePageFrame({ back, children }: ProfilePageFrameProps) {
  return (
    <div className="min-h-screen bg-canvas text-fg">
      <SiteHeader />
      <main className="mx-auto w-full max-w-[760px] px-4 pt-2 pb-16 sm:px-8">
        <div className="mb-4">{back}</div>
        {children}
      </main>
    </div>
  );
}
