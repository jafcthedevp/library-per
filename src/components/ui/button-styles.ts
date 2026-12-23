import { cn } from "@/lib/cn";

const variants = {
  /** La acción principal de una zona. */
  primary: "border-fg bg-fg text-canvas hover:bg-fg/90",
  secondary: "border-control bg-transparent text-fg hover:border-fg",
} as const;

/** Botón en píldora del sitio. Sirve igual para un `<button>` y para un `<Link>`. */
export function buttonClassName(variant: keyof typeof variants): string {
  return cn(
    "inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full border px-6 text-sm font-semibold no-underline transition-[transform,background-color,border-color] duration-150 ease-stage active:scale-[0.97]",
    "disabled:cursor-not-allowed disabled:opacity-70 aria-disabled:cursor-wait aria-disabled:opacity-70",
    variants[variant],
  );
}
