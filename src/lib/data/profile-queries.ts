/**
 * Consultas de perfiles y `follows` (spec 0006). Una petición por función, solo las
 * columnas que se usan, filtro, orden y paginación en la base. Los perfiles y `follows`
 * son públicos (RLS de lectura para todos); `queryOwnProfileSettings` y
 * `queryIsFollowing` se usan con la sesión de quien mira.
 */
import { CatalogQueryError } from "@/lib/data/catalog-queries";
import { READER_COLUMNS } from "@/lib/data/community-mappers";
import { keysetAfter } from "@/lib/data/keyset";
import {
  toFollowEntry,
  toOwnProfileSettings,
  toPublicProfile,
} from "@/lib/data/profile-mappers";
import type { CatalogClient } from "@/lib/data/supabase";
import {
  FOLLOW_PAGE_SIZE,
  parseFollowCursor,
  toFollowPage,
} from "@/lib/domain/profiles";
import type {
  FollowCursor,
  FollowListKind,
  FollowPage,
  OwnProfileSettings,
  PublicProfile,
} from "@/lib/domain/types";

/** El perfil con sus conteos embebidos: una sola petición. */
const PUBLIC_PROFILE =
  `${READER_COLUMNS}, bio, followers:follows!follows_followee_id_fkey(count), following:follows!follows_follower_id_fkey(count)` as const;

const FOLLOWER_ENTRY =
  `created_at, person:profiles!follows_follower_id_fkey(${READER_COLUMNS})` as const;
const FOLLOWING_ENTRY =
  `created_at, person:profiles!follows_followee_id_fkey(${READER_COLUMNS})` as const;

/**
 * El perfil público de un `@usuario` (ya normalizado), o `null` si no existe. Usa el
 * índice único de `profiles.username`; los conteos, los índices de `follows`.
 */
export async function queryPublicProfile(
  client: CatalogClient,
  username: string,
): Promise<PublicProfile | null> {
  const { data, error } = await client
    .from("profiles")
    .select(PUBLIC_PROFILE)
    .eq("username", username)
    .maybeSingle();
  if (error) throw new CatalogQueryError("queryPublicProfile", error);
  return data === null ? null : toPublicProfile(data);
}

/**
 * El cursor llega de la URL o de un formulario: se comprueba antes de meterlo en el
 * filtro `or` de PostgREST, que es texto.
 */
function assertFollowCursor(cursor: FollowCursor): void {
  if (parseFollowCursor(cursor) === null) {
    throw new RangeError(
      `Cursor de seguidores inválido: ${JSON.stringify(cursor)}`,
    );
  }
}

/**
 * Una página de seguidores (`followers`) o seguidos (`following`) de un perfil, de lo
 * más reciente a lo más antiguo, con keyset `(created_at, id de la persona)` sobre los
 * índices `(followee_id, created_at desc)` y `(follower_id, created_at desc)`.
 */
export async function queryFollowPage(
  client: CatalogClient,
  profileId: string,
  kind: FollowListKind,
  cursor: FollowCursor | null,
): Promise<FollowPage> {
  if (cursor !== null) assertFollowCursor(cursor);
  const [ownerColumn, personColumn, columns] =
    kind === "followers"
      ? (["followee_id", "follower_id", FOLLOWER_ENTRY] as const)
      : (["follower_id", "followee_id", FOLLOWING_ENTRY] as const);

  let query = client.from("follows").select(columns).eq(ownerColumn, profileId);
  if (cursor !== null) {
    query = query
      .lte("created_at", cursor.followedAt)
      .or(keysetAfter(cursor.followedAt, personColumn, cursor.personId));
  }
  const { data, error } = await query
    .order("created_at", { ascending: false })
    .order(personColumn, { ascending: false })
    .limit(FOLLOW_PAGE_SIZE + 1);
  if (error) throw new CatalogQueryError(`queryFollowPage(${kind})`, error);
  return toFollowPage(
    data.map((row, index) => toFollowEntry(row, `follows[${index}]`)),
  );
}

/** ¿`followerId` sigue a `followeeId`? Una fila por la clave primaria. */
export async function queryIsFollowing(
  client: CatalogClient,
  followerId: string,
  followeeId: string,
): Promise<boolean> {
  const { data, error } = await client
    .from("follows")
    .select("followee_id")
    .eq("follower_id", followerId)
    .eq("followee_id", followeeId)
    .maybeSingle();
  if (error) throw new CatalogQueryError("queryIsFollowing", error);
  return data !== null;
}

/** Si la persona sigue a alguien (basta una fila). */
export async function queryFollowsAnyone(
  client: CatalogClient,
  followerId: string,
): Promise<boolean> {
  const { data, error } = await client
    .from("follows")
    .select("followee_id")
    .eq("follower_id", followerId)
    .limit(1);
  if (error) throw new CatalogQueryError("queryFollowsAnyone", error);
  return data.length > 0;
}

/** Lo que se edita del perfil propio, o `null` si el perfil ya no existe. */
export async function queryOwnProfileSettings(
  client: CatalogClient,
  userId: string,
): Promise<OwnProfileSettings | null> {
  const { data, error } = await client
    .from("profiles")
    .select("username, bio, username_changed_at")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw new CatalogQueryError("queryOwnProfileSettings", error);
  return data === null ? null : toOwnProfileSettings(data);
}
