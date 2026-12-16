import { notFound } from "next/navigation";

/**
 * El Estudio muestra borradores. Hasta que exista autenticación con rol de autor
 * (docs/specs/0003-autenticacion.md) solo está disponible en desarrollo.
 */
export default function StudioLayout({ children }: LayoutProps<"/estudio">) {
  if (process.env.NODE_ENV === "production") notFound();
  return children;
}
