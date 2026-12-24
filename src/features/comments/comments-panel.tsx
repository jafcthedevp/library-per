"use client";

import { useRouter } from "next/navigation";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  type KeyboardEvent,
  type ReactNode,
} from "react";

import { CloseIcon } from "@/components/ui/icons";
import type { Dictionary } from "@/lib/i18n/dictionary";

interface CommentsPanelProps {
  texts: Dictionary["comments"];
  children: ReactNode;
}

/** Un comentario a medio escribir: Escape no debe tirarlo. */
function hasDraft(target: EventTarget): boolean {
  return target instanceof HTMLTextAreaElement && target.value.trim() !== "";
}

/**
 * Panel de comentarios junto al feed (spec 0010): a la derecha en escritorio y sobre toda
 * la pantalla en móvil. Solo se llega a él desde el feed, así que cerrar es volver atrás.
 * Al abrirse recibe el foco y al cerrarse lo devuelve a lo que lo abrió.
 */
export function CommentsPanel({ texts, children }: CommentsPanelProps) {
  const router = useRouter();
  const titleId = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const opener = document.activeElement;
    if (opener instanceof HTMLElement && opener !== document.body) {
      openerRef.current = opener;
    }
    titleRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(
    () => () => {
      // Si al cerrar el foco ya fue a otro sitio (otro Quote, una pestaña), se queda ahí.
      if (document.activeElement === document.body) {
        openerRef.current?.focus({ preventScroll: true });
      }
    },
    [],
  );

  function closeWithEscape(event: KeyboardEvent) {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    if (hasDraft(event.target)) return;
    event.preventDefault();
    router.back();
  }

  return (
    <aside
      data-comments-panel
      aria-labelledby={titleId}
      onKeyDown={closeWithEscape}
      className="flex animate-panel-in flex-col bg-surface text-fg max-lg:fixed max-lg:inset-0 max-lg:z-40 max-lg:overflow-y-auto lg:sticky lg:top-[72px] lg:h-[calc(100dvh-96px)] lg:w-[400px] lg:shrink-0 lg:overflow-hidden lg:rounded-[40px] lg:border lg:border-line"
    >
      <div className="flex shrink-0 items-center justify-between bg-surface px-4 pt-3 max-lg:relative max-lg:-mt-[22px] max-lg:rounded-t-[22px] lg:px-6 lg:pt-5 lg:pb-2">
        <h2
          ref={titleRef}
          id={titleId}
          tabIndex={-1}
          className="text-[17px] font-semibold lg:font-display lg:text-[32px] lg:leading-tight lg:font-normal"
        >
          {texts.title}
        </h2>
        <button
          type="button"
          onClick={() => router.back()}
          aria-label={texts.close}
          className="flex size-11 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-fg hover:bg-surface-strong"
        >
          <CloseIcon size={20} />
        </button>
      </div>
      {children}
    </aside>
  );
}
