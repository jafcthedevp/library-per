import { ChevronLeftIcon } from "@/components/ui/icons";
import { Link } from "@/components/ui/link";

/** "Volver a…", encima del contenido de una página. */
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center gap-1.5 text-sm text-fg-soft no-underline hover:text-fg"
    >
      <ChevronLeftIcon />
      {label}
    </Link>
  );
}
