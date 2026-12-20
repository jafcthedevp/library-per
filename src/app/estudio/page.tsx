import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getStudioBooks } from "@/lib/data/studio";
import { routes } from "@/lib/routes";
import { StudioModerationLink } from "@/features/moderation/moderation-link";
import { StudioEmptyState } from "@/features/studio/studio-empty-state";
import { studioEntry } from "@/features/studio/studio-model";

export const metadata: Metadata = {
  title: "Estudio de escritura",
  robots: { index: false, follow: false },
};

/**
 * Abre el Estudio en el primer libro propio y su capítulo en curso (borradores
 * incluidos); sin libros propios, el estado vacío. Solo llega aquí el autor (proxy.ts y
 * el layout).
 */
export default async function StudioIndexPage() {
  const entry = studioEntry(await getStudioBooks());
  if (entry.kind === "empty") {
    return <StudioEmptyState nav={<StudioModerationLink />} />;
  }
  redirect(routes.studioChapter(entry.slug, entry.chapterNumber));
}
