/**
 * Cliente con la clave secreta de Supabase (spec 0008). Salta RLS: por eso no se exporta
 * y solo sirve para buscar el correo de un `@usuario` al entrar con contraseña. El
 * correo se queda en el servidor; nunca se devuelve al cliente.
 */
import "server-only";

import { createClient } from "@supabase/supabase-js";

import { queryLoginEmail } from "@/lib/data/account-queries";
import type { WriteResult } from "@/lib/data/community-writes";
import type { Database } from "@/lib/data/database.types";
import {
  readSupabasePublicEnv,
  readSupabaseSecretKey,
  type CatalogClient,
} from "@/lib/data/supabase";

let secretClient: CatalogClient | null = null;

function getSecretClient(): CatalogClient {
  if (secretClient === null) {
    const { url } = readSupabasePublicEnv(process.env);
    secretClient = createClient<Database>(
      url,
      readSupabaseSecretKey(process.env),
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      },
    );
  }
  return secretClient;
}

/** Correo de la cuenta con ese `@usuario` (ya validado), o null si no existe. */
export function findLoginEmail(
  username: string,
): Promise<WriteResult<string | null>> {
  return queryLoginEmail(getSecretClient(), username);
}
