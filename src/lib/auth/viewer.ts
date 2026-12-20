/**
 * Quién mira la página (spec 0003). Única puerta para leer la sesión en el servidor.
 */
import "server-only";

import { cache } from "react";

import { createSessionClient } from "@/lib/auth/session-client";
import { readSessionUserId, SessionReadError } from "@/lib/auth/session-user";
import { ANONYMOUS_VIEWER, toViewer } from "@/lib/auth/viewer-mappers";
import type { Viewer } from "@/lib/domain/types";

/**
 * Se recalcula en cada petición (sin `'use cache: private'`, ver la spec): así, al
 * salir o cambiar el nombre, ninguna página precargada muestra la sesión anterior.
 * `cache` de React evita repetir la lectura dentro de una misma petición.
 */
export const getViewer = cache(async (): Promise<Viewer> => {
  const client = await createSessionClient();
  const userId = await readSessionUserId(client);
  if (userId === null) return ANONYMOUS_VIEWER;

  const { data, error } = await client
    .from("profiles")
    .select("id, display_name, initials, role, name_chosen, username")
    .eq("id", userId)
    .maybeSingle();
  if (error) {
    throw new SessionReadError("No se pudo leer el perfil", { cause: error });
  }
  return toViewer(data);
});
