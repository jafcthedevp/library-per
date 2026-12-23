/**
 * Antes de renderizar: lleva a su idioma las direcciones que no lo traen (spec 0011),
 * refresca la sesión de Supabase y responde 404 en el Estudio a quien no es autor (spec
 * 0003). No decide ningún otro permiso: cada Server Action y RLS vuelven a comprobar la
 * sesión por su cuenta.
 */
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { isStudioPath } from "@/lib/auth/studio-path";
import { readSessionUserId } from "@/lib/auth/session-user";
import type { Database } from "@/lib/data/database.types";
import { readSupabasePublicEnv, type CatalogClient } from "@/lib/data/supabase";
import { LANGUAGE_HEADER } from "@/lib/i18n/action-language";
import {
  chooseLanguage,
  DEFAULT_LANGUAGE,
  LANGUAGE_COOKIE,
  LANGUAGES,
} from "@/lib/i18n/languages";
import {
  hasUnknownLanguage,
  localizePath,
  splitLanguage,
} from "@/lib/i18n/paths";

/** Ruta que no existe (las carpetas con `_` son privadas): Next responde su 404. */
const NOT_FOUND_PATH = "/_no-encontrado/404";

interface PendingCookie {
  name: string;
  value: string;
  options: CookieOptions;
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const { language, pathname } = splitLanguage(request.nextUrl.pathname);
  if (language === null) {
    return hasUnknownLanguage(pathname)
      ? notFoundResponse(request)
      : redirectToLanguage(request);
  }
  // Las Server Actions no conocen la ruta: reciben aquí el idioma ya validado.
  request.headers.set(LANGUAGE_HEADER, language);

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
    !isStudioPath(pathname) ||
    (userId !== null && (await isAuthor(client, userId)));

  const response = allowed
    ? NextResponse.next({ request })
    : notFoundResponse(request);

  for (const { name, value, options } of pendingCookies) {
    response.cookies.set(name, value, options);
  }
  for (const [key, value] of pendingHeaders) {
    response.headers.set(key, value);
  }
  return response;
}

function notFoundResponse(request: NextRequest): NextResponse {
  return NextResponse.rewrite(new URL(NOT_FOUND_PATH, request.url), {
    request,
  });
}

/** Un enlace sin idioma: la misma página, con el elegido antes o el del navegador. */
function redirectToLanguage(request: NextRequest): NextResponse {
  const language = chooseLanguage({
    chosen: request.cookies.get(LANGUAGE_COOKIE)?.value,
    acceptLanguage: request.headers.get("accept-language"),
    supported: LANGUAGES,
    fallback: DEFAULT_LANGUAGE,
  });
  const url = request.nextUrl.clone();
  url.pathname = localizePath(language, url.pathname);
  return NextResponse.redirect(url);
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
