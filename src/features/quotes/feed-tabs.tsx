import { Link } from "@/components/ui/link";
import type { ReactNode } from "react";

import { ChevronLeftIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import type { Dictionary } from "@/lib/i18n/dictionary";
import { routes } from "@/lib/routes";

/*
 * En móvil el feed va sobre el color del libro (`data-cover`): ahí la letra es siempre clara.
 */
const tabClassName =
  "inline-flex min-h-11 items-center border-0 border-b-2 bg-transparent lg:border-b lg:font-display lg:text-xl";
const selectedClassName =
  "border-fg font-semibold text-fg max-lg:in-data-cover:border-snow max-lg:in-data-cover:text-snow lg:font-normal";
const idleClassName =
  "border-transparent text-fg-soft hover:text-fg max-lg:in-data-cover:text-snow/85";

interface FeedHeaderProps {
  texts: Pick<Dictionary["quotes"], "back" | "tabs">;
  children: ReactNode;
}

/**
 * Las pestañas del feed (Para ti, Siguiendo, Este libro). En móvil llevan además el enlace
 * para volver; en escritorio está la cabecera del sitio.
 */
export function FeedHeader({ texts, children }: FeedHeaderProps) {
  return (
    <header className="flex items-center justify-between px-3 py-2 lg:justify-center lg:pt-0">
      <Link
        href={routes.gallery()}
        aria-label={texts.back}
        className="flex size-11 items-center justify-center text-fg in-data-cover:text-snow lg:hidden"
      >
        <ChevronLeftIcon size={22} />
      </Link>
      <div
        role="group"
        aria-label={texts.tabs}
        className="flex gap-5.5 text-[15px] lg:gap-8"
      >
        {children}
      </div>
      <span className="w-11 lg:hidden" aria-hidden="true" />
    </header>
  );
}

/** Una pestaña que filtra el feed sin salir de la página. */
export function FeedScopeButton({
  label,
  selected,
  onSelect,
}: {
  label: string;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        tabClassName,
        "cursor-pointer",
        selected ? selectedClassName : idleClassName,
      )}
    >
      {label}
    </button>
  );
}

/** Una pestaña que es otra página. */
export function FeedTabLink({
  href,
  label,
  current = false,
}: {
  href: string;
  label: string;
  current?: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={cn(
        tabClassName,
        "no-underline",
        current ? selectedClassName : idleClassName,
      )}
    >
      {label}
    </Link>
  );
}
