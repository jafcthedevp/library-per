import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getStudioBooks } from "@/lib/data/studio";
import { routes } from "@/lib/routes";
import { StudioModerationLink } from "@/features/moderation/moderation-link";
import { StudioEmptyState } from "@/features/studio/studio-empty-state";
import { StudioLoading } from "@/features/studio/studio-loading";
import { studioEntry } from "@/features/studio/studio-model";
import { pagePath } from "@/lib/i18n/page-language";

export const metadata: Metadata = {
  title: "Estudio de escritura",
  robots: { index: false, follow: false },
};

/**
 * Abre el Estudio en el primer libro propio y su capítulo en curso (borradores
 * incluidos); sin libros propios, el estado vacío. Solo llega aquí el autor (proxy.ts y
 * el layout).
 */
export default function StudioIndexPage() {
  return (
    <Suspense fallback={<StudioLoading />}>
      <StudioEntry />
    </Suspense>
  );
}

async function StudioEntry() {
  const entry = studioEntry(await getStudioBooks());
  if (entry.kind === "empty") {
    return <StudioEmptyState nav={<StudioModerationLink />} />;
  }
  redirect(
    await pagePath(routes.studioChapter(entry.slug, entry.chapterNumber)),
  );
}
