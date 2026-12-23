"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import {
  ChevronLeftIcon,
  ListIcon,
  MoonIcon,
  SunIcon,
} from "@/components/ui/icons";
import { Link } from "@/components/ui/link";
import { useDisclosure } from "@/components/ui/use-disclosure";
import { cn } from "@/lib/cn";
import type { Dictionary } from "@/lib/i18n/dictionary";
import { fillText } from "@/lib/i18n/format";
import { routes } from "@/lib/routes";
import { ChapterIndex } from "@/features/reader/chapter-index";
import {
  CHAPTER_TEXT_ATTRIBUTE,
  nextBarState,
  readPercent,
  type BarState,
  type ChapterNavItem,
} from "@/features/reader/reader-model";
import {
  enlargeReaderText,
  keepReaderPreferences,
  toggleReaderTheme,
  useReaderFontSize,
  useReaderTheme,
} from "@/features/reader/reader-preferences-store";

interface ReaderShellProps {
  bookSlug: string;
  bookTitle: string;
  position: number;
  chapters: readonly ChapterNavItem[];
  texts: Dictionary["reader"];
  children: ReactNode;
}

const toolClassName =
  "grid size-11 cursor-pointer place-items-center rounded-full text-fg hover:bg-surface-strong";

/**
 * Marco del lector: la barra que se esconde al bajar, con el progreso real del capítulo,
 * el índice en móvil, el tamaño de letra y el tema propio del lector.
 */
export function ReaderShell({
  bookSlug,
  bookTitle,
  position,
  chapters,
  texts,
  children,
}: ReaderShellProps) {
  const theme = useReaderTheme();
  const fontSize = useReaderFontSize();
  const contentRef = useRef<HTMLDivElement>(null);
  const [percent, setPercent] = useState(0);
  const [bar, setBar] = useState<BarState>({ hidden: false, scrollY: 0 });
  const index = useDisclosure();

  useEffect(keepReaderPreferences, []);

  useEffect(() => {
    function measure() {
      setBar((state) => nextBarState(state, window.scrollY));
      const text = contentRef.current?.querySelector(
        `[${CHAPTER_TEXT_ATTRIBUTE}]`,
      );
      if (!text) return;
      const { top, height } = text.getBoundingClientRect();
      setPercent(
        readPercent({ top, height, viewportHeight: window.innerHeight }),
      );
    }
    measure();
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
    // Con otro tamaño de letra el texto mide distinto.
  }, [fontSize]);

  return (
    <div className="reader-zone min-h-screen bg-canvas font-sans text-fg transition-colors duration-300">
      <header
        className={cn(
          "sticky top-0 z-20 border-b border-line bg-canvas transition-[translate,background-color] duration-300 ease-stage has-focus-visible:translate-y-0",
          bar.hidden && !index.open && "-translate-y-full",
        )}
      >
        <div className="mx-auto flex max-w-[1320px] items-center gap-2 px-2 py-2 sm:px-6">
          <div className="sm:flex-1">
            <Link
              href={routes.book(bookSlug)}
              className="flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full text-sm text-fg-soft no-underline hover:text-fg sm:w-fit sm:pr-3"
            >
              <ChevronLeftIcon />
              <span className="max-sm:sr-only">{texts.back}</span>
            </Link>
          </div>
          <div className="min-w-0 flex-1 text-center sm:flex-2">
            <p
              lang="es"
              className="truncate font-display text-xl leading-tight"
            >
              {bookTitle}
            </p>
            <p className="truncate text-xs text-fg-muted tabular-nums">
              {fillText(texts.position, { position, total: chapters.length })} ·{" "}
              {fillText(texts.percent, { percent })}
            </p>
          </div>
          <div className="flex justify-end sm:flex-1">
            <div {...index.containerProps} className="lg:hidden">
              <button
                type="button"
                {...index.buttonProps}
                aria-label={texts.indexLabel}
                className={toolClassName}
              >
                <ListIcon />
              </button>
              <div
                {...index.panelProps}
                className="absolute inset-x-2 top-full mt-2 rounded-[24px] border border-line bg-surface p-3 shadow-2xl"
              >
                <ChapterIndex
                  bookSlug={bookSlug}
                  items={chapters}
                  texts={texts}
                  visible={index.open}
                  onNavigate={index.close}
                  className="flex max-h-[60dvh] flex-col"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={enlargeReaderText}
              aria-label={fillText(texts.fontSize, {
                size: texts.fontSizes[fontSize],
              })}
              className={cn(
                toolClassName,
                "font-serif text-[17px] font-semibold",
              )}
            >
              Aa
            </button>
            <button
              type="button"
              onClick={toggleReaderTheme}
              aria-label={theme === "dark" ? texts.lightMode : texts.darkMode}
              className={toolClassName}
            >
              {theme === "dark" ? <SunIcon /> : <MoonIcon />}
            </button>
          </div>
        </div>
        <div
          aria-hidden="true"
          className="absolute inset-x-0 -bottom-px h-[3px] origin-left bg-crimson"
          style={{ scale: `${percent / 100} 1` }}
        />
      </header>
      <div ref={contentRef}>{children}</div>
    </div>
  );
}
