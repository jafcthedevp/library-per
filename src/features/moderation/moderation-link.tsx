import { Suspense } from "react";

import { CatalogQueryError } from "@/lib/data/catalog-queries";
import { getModerationCount } from "@/lib/data/moderation";
import { ModerationLinkView } from "@/features/moderation/moderation-link-view";

/** El número de pendientes, o `null` si la base falló (se registra; el enlace sigue). */
async function readPendingCount(): Promise<number | null> {
  try {
    return await getModerationCount();
  } catch (error) {
    if (!(error instanceof CatalogQueryError)) throw error;
    console.error(`[estudio] moderación: falló ${error.query}`);
    return null;
  }
}

async function ModerationLinkWithCount() {
  return <ModerationLinkView count={await readPendingCount()} />;
}

/**
 * "Moderación · 3" en la cabecera del Estudio (spec 0009). El número llega aparte: el
 * enlace se muestra sin él mientras tanto.
 */
export function StudioModerationLink() {
  return (
    <Suspense fallback={<ModerationLinkView count={null} />}>
      <ModerationLinkWithCount />
    </Suspense>
  );
}
