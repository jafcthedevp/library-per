"use client";

import { useSelectedLayoutSegment } from "next/navigation";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";
import { useInternalPathname } from "@/lib/i18n/language-context";
import { isQuoteCommentsPath } from "@/features/quotes/quote-feed-model";

interface QuotesFrameProps {
  /** Los comentarios abiertos junto a la página, si los hay. */
  panel: ReactNode;
  children: ReactNode;
}

/**
 * La página y, a su lado, el panel de comentarios. Next conserva lo último del hueco al
 * navegar, así que solo se muestra si la dirección es la de unos comentarios.
 */
export function QuotesFrame({ panel, children }: QuotesFrameProps) {
  const segment = useSelectedLayoutSegment("panel");
  const panelOpen =
    isQuoteCommentsPath(useInternalPathname()) && segment !== null;
  return (
    <div className="mx-auto flex w-full max-w-[1320px] flex-1 flex-col lg:flex-row lg:items-start lg:gap-4 lg:px-8">
      {/* En móvil el panel lo tapa todo: lo de detrás no debe recibir el foco. */}
      <div
        className={cn(
          "flex w-full min-w-0 flex-1 flex-col",
          panelOpen && "max-lg:invisible",
        )}
      >
        {children}
      </div>
      {panelOpen && panel}
    </div>
  );
}
