"use client";

import Link from "next/link";
import { useState, type CSSProperties, type ReactNode } from "react";
import { ChevronLeftIcon } from "@/components/ui/icons";
import {
  FONT_SIZES,
  nextFontSize,
  type FontSizeId,
  type ReaderTheme,
} from "@/features/reader/reader-model";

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
  const [theme, setTheme] = useState<ReaderTheme>("light");
  const [fontSize, setFontSize] = useState<FontSizeId>("normal");
  const isDark = theme === "dark";
  const fontSizeConfig =
    FONT_SIZES.find((size) => size.id === fontSize) ?? FONT_SIZES[0];

  return (
    <div
      data-theme={theme}
      style={{ "--reader-text-size": fontSizeConfig.size } as CSSProperties}
      className="reader-theme min-h-screen bg-reader-bg font-sans text-reader-fg transition-colors duration-300"
    >
      <header className="relative flex flex-wrap items-center justify-between gap-3 border-b border-reader-line px-6 py-3.5">
        <Link
          href={backHref}
          className="flex min-h-11 items-center gap-1.5 text-sm text-inherit no-underline hover:opacity-80"
        >
          <ChevronLeftIcon />
          Volver al libro
        </Link>
        <div className="text-center">
          <p className="font-serif text-lg">{bookTitle}</p>
          <p className="text-xs text-reader-muted">
            Capítulo {position} de {totalChapters} · {progressPercent} % leído
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setFontSize(nextFontSize)}
            aria-label={`Tamaño de letra: ${fontSizeConfig.label}`}
            className="size-11 cursor-pointer rounded-[10px] border border-reader-line bg-transparent font-serif text-[15px] font-semibold text-inherit"
          >
            Aa
          </button>
          <button
            type="button"
            aria-pressed={isDark}
            onClick={() => setTheme(isDark ? "light" : "dark")}
            className="h-11 cursor-pointer rounded-[10px] border border-reader-line bg-transparent px-3.5 text-[13px] font-medium text-inherit"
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
