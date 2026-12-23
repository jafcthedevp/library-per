import { Link } from "@/components/ui/link";
import type { ReactNode } from "react";

import { ChevronLeftIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { routes } from "@/lib/routes";

const tabClassName =
  "inline-flex min-h-11 items-center border-0 border-b-2 bg-transparent";
const selectedClassName = "border-fg font-semibold text-fg";
const idleClassName = "border-transparent text-fg-soft";

/** Cabecera del feed: volver y las pestañas (Para ti, Siguiendo, Este libro). */
export function FeedHeader({ children }: { children: ReactNode }) {
  return (
    <header className="flex items-center justify-between px-3 py-2">
      <Link
        href={routes.gallery()}
        aria-label="Volver a la galería"
        className="flex size-11 items-center justify-center text-fg"
      >
        <ChevronLeftIcon size={22} />
      </Link>
      <div
        role="group"
        aria-label="Qué Quotes ver"
        className="flex gap-5.5 text-[15px]"
      >
        {children}
      </div>
      <span className="w-11" aria-hidden="true" />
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
