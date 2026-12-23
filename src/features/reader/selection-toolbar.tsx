"use client";

import { Link } from "@/components/ui/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { routes } from "@/lib/routes";
import type { Dictionary } from "@/lib/i18n/dictionary";
import {
  CHAPTER_TEXT_ATTRIBUTE,
  normalizeSelection,
} from "@/features/reader/reader-model";

interface SelectionState {
  text: string;
  top: number;
  left: number;
}

const TOOLBAR_OFFSET_PX = 60;

interface SelectableChapterTextProps {
  bookSlug: string;
  chapterNumber: number;
  texts: Dictionary["reader"];
  children: ReactNode;
}

/**
 * Envuelve el texto del capítulo. Al seleccionar una frase aparece una barra con
 * Citar, Comentar y Reaccionar justo encima de la selección.
 */
export function SelectableChapterText({
  bookSlug,
  chapterNumber,
  texts,
  children,
}: SelectableChapterTextProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [selection, setSelection] = useState<SelectionState | null>(null);

  useEffect(() => {
    function readSelection() {
      const container = containerRef.current;
      const current = window.getSelection();
      if (
        !container ||
        !current ||
        current.isCollapsed ||
        current.rangeCount === 0
      ) {
        setSelection(null);
        return;
      }
      const range = current.getRangeAt(0);
      if (!container.contains(range.commonAncestorContainer)) {
        setSelection(null);
        return;
      }
      const text = normalizeSelection(current.toString());
      if (!text) {
        setSelection(null);
        return;
      }
      const rangeRect = range.getBoundingClientRect();
      const containerRect = container.getBoundingClientRect();
      setSelection({
        text,
        // En la primera línea sube sobre el título: nunca tapa lo seleccionado.
        top: rangeRect.top - containerRect.top - TOOLBAR_OFFSET_PX,
        left: Math.max(rangeRect.left - containerRect.left, 0),
      });
    }

    document.addEventListener("selectionchange", readSelection);
    return () => document.removeEventListener("selectionchange", readSelection);
  }, []);

  return (
    <div
      ref={containerRef}
      {...{ [CHAPTER_TEXT_ATTRIBUTE]: "" }}
      className="relative"
    >
      {selection && (
        <div
          role="toolbar"
          aria-label={texts.selectionActions}
          // Evita que el clic borre la selección antes de seguir el enlace.
          onMouseDown={(event) => event.preventDefault()}
          className="absolute z-10 flex gap-0.5 rounded-full border border-control bg-surface p-1 font-sans"
          // En un móvil, una selección al final de la línea la sacaría de la pantalla.
          style={{
            top: selection.top,
            left: `clamp(0px, ${selection.left}px, calc(100% - 19rem))`,
          }}
        >
          <Link
            href={routes.chapterCite(bookSlug, chapterNumber, selection.text)}
            className="flex min-h-11 items-center rounded-full px-3.5 text-sm text-fg no-underline hover:bg-surface-strong"
          >
            {texts.cite}
          </Link>
          <Link
            href={routes.chapterComments(
              bookSlug,
              chapterNumber,
              selection.text,
            )}
            className="flex min-h-11 items-center rounded-full px-3.5 text-sm text-fg no-underline hover:bg-surface-strong"
          >
            {texts.comment}
          </Link>
          <a
            href="#reacciones"
            className="flex min-h-11 items-center rounded-full px-3.5 text-sm text-fg no-underline hover:bg-surface-strong"
          >
            {texts.react}
          </a>
        </div>
      )}
      {children}
    </div>
  );
}
