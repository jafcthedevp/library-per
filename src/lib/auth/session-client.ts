/**
 * Clientes de Supabase con la sesión de la persona (spec 0003, "Lectura de la sesión").
 * Usan la clave publicable: lo que cada uno puede leer o escribir lo limita RLS.
 */
import "server-only";

import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";

import type { Database } from "@/lib/data/database.types";
import { readSupabasePublicEnv, type CatalogClient } from "@/lib/data/supabase";

/**
 * Para Server Components: lee las cookies y no las escribe. Un Server Component no
 * puede poner cookies; el token ya lo refrescó `proxy.ts` antes de renderizar. Por eso
 * no se pasa `setAll`: si alguna vez hiciera falta escribir, Supabase avisa en el
 * registro del servidor, y ese aviso señala un fallo de `proxy.ts`.
 *
 * `io()` va antes de crear el cliente: con una sesión guardada, Supabase lee la hora al
 * crearlo para saber si venció. Con `partialPrefetching`, `cookies()` también se resuelve
 * al preparar una página por adelantado, y ahí Next no admite leer la hora. Además, lo
 * que depende de la sesión queda fuera de las páginas precargadas.
 */
export async function createSessionClient(): Promise<CatalogClient> {
  const cookieStore = await cookies();
  await io();
  const env = readSupabasePublicEnv(process.env);
  return createServerClient<Database>(env.url, env.publishableKey, {
    cookies: { getAll: () => cookieStore.getAll() },
  });
}

/**
 * Para Server Actions y Route Handlers: lee y escribe las cookies de la sesión (entrar,
 * salir). Las cabeceras anticaché que propone Supabase no hacen falta aquí: la respuesta
 * de una Server Action nunca la guarda una CDN.
 */
export async function createActionClient(): Promise<CatalogClient> {
  const cookieStore = await cookies();
  const env = readSupabasePublicEnv(process.env);
  return createServerClient<Database>(env.url, env.publishableKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet) => {
        for (const { name, value, options } of cookiesToSet) {
          cookieStore.set(name, value, options);
        }
      },
    },
  });
}
