import { Link } from "@/components/ui/link";
import type { ReactNode } from "react";

/**
 * Botones y enlaces del Quote actual. En móvil, un carril con el nombre bajo cada icono; en
 * escritorio, una fila con el nombre al lado.
 */
export const railItemClass =
  "flex w-16 cursor-pointer flex-col items-center gap-1 rounded-full border-0 bg-transparent text-[11px] font-medium text-fg no-underline transition-[transform,background-color] duration-150 active:scale-[0.97] lg:min-h-11 lg:w-auto lg:flex-row lg:gap-1.5 lg:px-2 lg:text-sm lg:whitespace-nowrap lg:hover:bg-surface-strong xl:gap-2.5 xl:px-4 xl:text-[15px]";

export function RailIcon({ children }: { children: ReactNode }) {
  return (
    <span className="flex size-12 items-center justify-center rounded-full bg-black/30 lg:size-auto lg:bg-transparent">
      {children}
    </span>
  );
}

export function RailButton({
  label,
  pressed,
  onClick,
  children,
}: {
  label: string;
  pressed?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={railItemClass}
    >
      <RailIcon>{children}</RailIcon>
      {label}
    </button>
  );
}

export function RailLink({
  label,
  href,
  accessibleName,
  scroll,
  children,
}: {
  label: string;
  href: string;
  /** Nombre accesible cuando el texto visible no basta (p. ej. "…. Entra para…"). */
  accessibleName?: string;
  /** `false`: no sube al principio (abre un panel junto al Quote). */
  scroll?: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      scroll={scroll}
      aria-label={accessibleName}
      className={railItemClass}
    >
      <RailIcon>{children}</RailIcon>
      {label}
    </Link>
  );
}
