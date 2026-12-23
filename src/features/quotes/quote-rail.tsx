import { Link } from "@/components/ui/link";
import type { ReactNode } from "react";

/** Botones y enlaces del carril lateral del feed (icono redondo con su nombre debajo). */
export const railItemClass =
  "flex w-16 cursor-pointer flex-col items-center gap-1 border-0 bg-transparent text-[11px] font-medium text-snow-soft no-underline";

export function RailIcon({ children }: { children: ReactNode }) {
  return (
    <span className="flex size-12 items-center justify-center rounded-full bg-black/30">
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
  children,
}: {
  label: string;
  href: string;
  /** Nombre accesible cuando el texto visible no basta (p. ej. "…. Entra para…"). */
  accessibleName?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} aria-label={accessibleName} className={railItemClass}>
      <RailIcon>{children}</RailIcon>
      {label}
    </Link>
  );
}
