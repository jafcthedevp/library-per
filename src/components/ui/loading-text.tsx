import { cn } from "@/lib/cn";

/** Aviso de carga de una zona que llega después (el `fallback` de un `<Suspense>`). */
export function LoadingText({ className }: { className?: string }) {
  return <p className={cn("text-sm", className)}>Cargando…</p>;
}
