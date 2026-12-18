/**
 * Refresca a mano la caché del catálogo (spec 0002, "Refrescar el catálogo a mano").
 * La usa `pnpm cache:refresh` después de cargar contenido por terminal.
 * Sin `CACHE_REFRESH_SECRET` responde 404; sin el secreto correcto, 401.
 */
import { revalidateTag } from "next/cache";

import { isAuthorizedRefresh, readRefreshSecret } from "@/lib/cache/refresh";
import { CATALOG_TAG } from "@/lib/data/cache-tags";

export async function POST(request: Request): Promise<Response> {
  const secret = readRefreshSecret(process.env);
  if (secret === null) return new Response(null, { status: 404 });
  if (!isAuthorizedRefresh(request.headers.get("authorization"), secret)) {
    return Response.json({ error: "No autorizado" }, { status: 401 });
  }
  // `expire: 0`: la siguiente visita consulta la base en vez de servir la copia vieja.
  revalidateTag(CATALOG_TAG, { expire: 0 });
  return Response.json({ refreshed: [CATALOG_TAG] });
}
