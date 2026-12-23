"use client";

import { Link } from "@/components/ui/link";
import { useState, type ReactNode } from "react";
import { ChevronLeftIcon } from "@/components/ui/icons";
import {
  FONT_SIZES,
  nextFontSize,
  type FontSizeId,
} from "@/features/reader/reader-model";
import type { Theme } from "@/lib/theme/theme-model";
import { useSiteTheme } from "@/lib/theme/theme-store";

interface ReaderShellProps {
  backHref: string;
  bookTitle: string;
  position: number;
  totalChapters: number;
  progressPercent: number;
  children: ReactNode;
}

/** Marco del lector: barra superior, tema claro/oscuro y tamaño de letra. */
export function ReaderShell({
  backHref,
  bookTitle,
  position,
  totalChapters,
  progressPercent,
  children,
}: ReaderShellProps) {
  // Sin elegir nada aquí, el lector sigue el tema del sitio.
  const [ownTheme, setOwnTheme] = useState<Theme | null>(null);
  const siteTheme = useSiteTheme();
  const [fontSize, setFontSize] = useState<FontSizeId>("normal");
  const isDark = (ownTheme ?? siteTheme) === "dark";
  const fontSizeConfig =
    FONT_SIZES.find((size) => size.id === fontSize) ?? FONT_SIZES[0];

  return (
    <div
      data-theme={ownTheme ?? undefined}
      style={{ "--reader-text-size": fontSizeConfig.size }}
      className="min-h-screen bg-canvas font-sans text-fg transition-colors duration-300"
    >
      <header className="relative flex flex-wrap items-center justify-between gap-3 border-b border-line px-6 py-3.5">
        <Link
          href={backHref}
          className="flex min-h-11 items-center gap-1.5 text-sm text-inherit no-underline hover:opacity-80"
        >
          <ChevronLeftIcon />
          Volver al libro
        </Link>
        <div className="text-center">
          <p className="font-display text-xl">{bookTitle}</p>
          <p className="text-xs text-fg-muted">
            Capítulo {position} de {totalChapters} · {progressPercent} % leído
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setFontSize(nextFontSize)}
            aria-label={`Tamaño de letra: ${fontSizeConfig.label}`}
            className="size-11 cursor-pointer rounded-[10px] border border-line bg-transparent font-serif text-[15px] font-semibold text-inherit"
          >
            Aa
          </button>
          <button
            type="button"
            aria-pressed={isDark}
            onClick={() => setOwnTheme(isDark ? "light" : "dark")}
            className="h-11 cursor-pointer rounded-[10px] border border-line bg-transparent px-3.5 text-[13px] font-medium text-inherit"
          >
            {isDark ? "Modo claro" : "Modo oscuro"}
          </button>
        </div>
        <div
          aria-hidden="true"
          className="absolute -bottom-px left-0 h-[3px] bg-crimson"
          style={{ width: `${progressPercent}%` }}
        />
      </header>
      {children}
    </div>
  );
}
