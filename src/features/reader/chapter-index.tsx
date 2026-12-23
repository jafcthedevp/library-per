"use client";

import { useEffect, useRef } from "react";

import { Link } from "@/components/ui/link";
import { cn } from "@/lib/cn";
import type { Dictionary } from "@/lib/i18n/dictionary";
import { fillText } from "@/lib/i18n/format";
import { routes } from "@/lib/routes";
import type { ChapterNavItem } from "@/features/reader/reader-model";

interface ChapterIndexProps {
  bookSlug: string;
  items: readonly ChapterNavItem[];
  texts: Dictionary["reader"];
  /** Al mostrarse, la lista se coloca en el capítulo actual. */
  visible?: boolean;
  onNavigate?: () => void;
  className?: string;
}

const markSymbol = { read: "✓", current: "●", pending: "" } as const;

/** Los capítulos del libro: columna fija en escritorio y desplegable en móvil. */
export function ChapterIndex({
  bookSlug,
  items,
  texts,
  visible = true,
  onNavigate,
  className,
}: ChapterIndexProps) {
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const list = listRef.current;
    const current = list?.querySelector<HTMLElement>("[aria-current]");
    if (visible && list && current) {
      list.scrollTop = current.offsetTop - list.clientHeight / 2;
    }
  }, [visible]);

  return (
    <nav aria-label={texts.indexLabel} className={className}>
      <p className="mb-2 px-3 font-display text-2xl">{texts.index}</p>
      <ol
        ref={listRef}
        className="relative min-h-0 list-none overflow-y-auto overscroll-contain"
      >
        {items.map((item) => (
          <li key={item.number}>
            <Link
              href={routes.chapter(bookSlug, item.number)}
              onNavigate={onNavigate}
              aria-current={item.mark === "current" ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-1.5 text-sm text-fg no-underline -outline-offset-2 hover:bg-surface-strong",
                item.mark === "current" && "bg-surface-strong font-semibold",
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "w-4 shrink-0",
                  item.mark === "current" ? "text-accent" : "text-fg-muted",
                )}
              >
                {markSymbol[item.mark]}
              </span>
              <span>
                {fillText(texts.indexItem, { number: item.number })} ·{" "}
                <span lang="es">{item.title}</span>
              </span>
              {item.mark === "read" && (
                <span className="sr-only">{texts.read}</span>
              )}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}
