/**
 * Perfiles públicos, sus listas y sus Quotes (spec 0006), leídos como anónimo y en caché de minutos:
 * son públicos y los refrescan las escrituras con `profileTag` y `usernameTag`. Lo que
 * depende de quien mira (si sigue al perfil, editar el propio) va en `viewer-state.ts`.
 */
import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { normalizeUsername } from "@/lib/auth/auth-model";
import { CATALOG_TAG, profileTag, usernameTag } from "@/lib/data/cache-tags";
import {
  queryFollowPage,
  queryPublicProfile,
} from "@/lib/data/profile-queries";
import { queryProfileQuotes } from "@/lib/data/quote-queries";
import { createAnonClient, readSupabasePublicEnv } from "@/lib/data/supabase";
import { isUuid } from "@/lib/domain/identifiers";
import type {
  FollowCursor,
  FollowListKind,
  FollowPage,
  PublicProfile,
  QuoteCursor,
  ReaderQuotePage,
} from "@/lib/domain/types";

function anonClient() {
  return createAnonClient(readSupabasePublicEnv(process.env));
}

async function cachedPublicProfile(
  username: string,
): Promise<PublicProfile | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(usernameTag(username));
  const profile = await queryPublicProfile(anonClient(), username);
  if (profile !== null) cacheTag(profileTag(profile.id));
  return profile;
}

/** El perfil de un `@usuario` de la URL, o `null` si no tiene la forma o no existe. */
export async function getPublicProfile(
  rawUsername: string,
): Promise<PublicProfile | null> {
  const username = normalizeUsername(rawUsername);
  if (username === null) return null;
  return cachedPublicProfile(username);
}

async function cachedFollowPage(
  profileId: string,
  kind: FollowListKind,
  cursor: FollowCursor | null,
): Promise<FollowPage> {
  "use cache";
  cacheLife("minutes");
  cacheTag(profileTag(profileId));
  return queryFollowPage(anonClient(), profileId, kind, cursor);
}

/** Una página de seguidores o seguidos de un perfil ya encontrado. */
export async function getFollowPage(
  profileId: string,
  kind: FollowListKind,
  cursor: FollowCursor | null,
): Promise<FollowPage> {
  if (!isUuid(profileId)) {
    throw new RangeError(`Id de perfil inválido: ${profileId}`);
  }
  return cachedFollowPage(profileId, kind, cursor);
}

/**
 * Lleva también la etiqueta del catálogo: publicar cambios de un capítulo puede quitar el
 * fragmento de un Quote, y el libro puede cambiar de título.
 */
async function cachedProfileQuotes(
  profileId: string,
  cursor: QuoteCursor | null,
): Promise<ReaderQuotePage> {
  "use cache";
  cacheLife("minutes");
  cacheTag(profileTag(profileId), CATALOG_TAG);
  return queryProfileQuotes(anonClient(), profileId, cursor);
}

/** Una página de los Quotes visibles de un perfil ya encontrado. */
export async function getProfileQuotes(
  profileId: string,
  cursor: QuoteCursor | null,
): Promise<ReaderQuotePage> {
  if (!isUuid(profileId)) {
    throw new RangeError(`Id de perfil inválido: ${profileId}`);
  }
  return cachedProfileQuotes(profileId, cursor);
}
