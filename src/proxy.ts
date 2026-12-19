/**
 * Antes de renderizar (spec 0003): refresca la sesión de Supabase y responde 404 en el
 * Estudio a quien no es autor. No decide ningún otro permiso: cada Server Action y RLS
 * vuelven a comprobar la sesión por su cuenta.
 */
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { isStudioPath } from "@/lib/auth/studio-path";
import { readSessionUserId } from "@/lib/auth/session-user";
import type { Database } from "@/lib/data/database.types";
import { readSupabasePublicEnv, type CatalogClient } from "@/lib/data/supabase";

/** Ruta que no existe (las carpetas con `_` son privadas): Next responde su 404. */
const NOT_FOUND_PATH = "/_no-encontrado";

interface PendingCookie {
  name: string;
  value: string;
  options: CookieOptions;
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const env = readSupabasePublicEnv(process.env);
  const pendingCookies: PendingCookie[] = [];
  const pendingHeaders = new Map<string, string>();

  const client: CatalogClient = createServerClient<Database>(
    env.url,
    env.publishableKey,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet, headers) => {
          for (const cookie of cookiesToSet) {
            // La petición lleva el token nuevo a lo que se renderiza después.
            request.cookies.set(cookie.name, cookie.value);
            pendingCookies.push(cookie);
          }
          for (const [key, value] of Object.entries(headers)) {
            pendingHeaders.set(key, value);
          }
        },
      },
    },
  );

  // Refresca el token si está por vencer; debe ir antes de producir la respuesta.
  const userId = await readSessionUserId(client);

  const allowed =
    !isStudioPath(request.nextUrl.pathname) ||
    (userId !== null && (await isAuthor(client, userId)));

  const response = allowed
    ? NextResponse.next({ request })
    : NextResponse.rewrite(new URL(NOT_FOUND_PATH, request.url), { request });

  for (const { name, value, options } of pendingCookies) {
    response.cookies.set(name, value, options);
  }
  for (const [key, value] of pendingHeaders) {
    response.headers.set(key, value);
  }
  return response;
}

async function isAuthor(
  client: CatalogClient,
  userId: string,
): Promise<boolean> {
  const { data, error } = await client
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();
  if (error) {
    throw new Error("No se pudo leer el rol para el Estudio", { cause: error });
  }
  return data?.role === "author";
}

export const config = {
  matcher: [
    // Todo menos los archivos estáticos, las imágenes optimizadas y las rutas de la API
    // (no usan sesión). Las Server Actions sí pasan: van por POST a su página.
    "/((?!api/|_next/static|_next/image|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
