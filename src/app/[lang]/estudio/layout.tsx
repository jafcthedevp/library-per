import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import { getViewer } from "@/lib/auth/viewer";
import { StudioLoading } from "@/features/studio/studio-loading";

/**
 * El Estudio es solo del autor (spec 0003). `proxy.ts` ya respondió 404 a los demás;
 * aquí se vuelve a comprobar por si una ruta quedara fuera de su alcance, y RLS es la
 * tercera barrera. Las páginas que leen datos llevan su propio `<Suspense>`: este solo se
 * ve al entrar al Estudio.
 */
export default function StudioLayout({
  children,
}: LayoutProps<"/[lang]/estudio">) {
  return (
    <Suspense fallback={<StudioLoading />}>
      <AuthorOnly>{children}</AuthorOnly>
    </Suspense>
  );
}

async function AuthorOnly({ children }: { children: ReactNode }) {
  const viewer = await getViewer();
  if (viewer.kind !== "member" || !viewer.isAuthor) notFound();
  return children;
}
