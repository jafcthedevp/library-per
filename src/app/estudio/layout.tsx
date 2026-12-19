import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import { getViewer } from "@/lib/auth/viewer";

/**
 * El Estudio es solo del autor (spec 0003). `proxy.ts` ya respondió 404 a los demás;
 * aquí se vuelve a comprobar por si una ruta quedara fuera de su alcance, y RLS es la
 * tercera barrera.
 */
export default function StudioLayout({ children }: LayoutProps<"/estudio">) {
  return (
    <Suspense fallback={null}>
      <AuthorOnly>{children}</AuthorOnly>
    </Suspense>
  );
}

async function AuthorOnly({ children }: { children: ReactNode }) {
  const viewer = await getViewer();
  if (viewer.kind !== "member" || !viewer.isAuthor) notFound();
  return children;
}
