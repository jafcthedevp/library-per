/**
 * Convierte las filas de perfiles y `follows` en tipos del dominio (spec 0006). Funciones
 * puras; una fila inválida lanza `CatalogRowError` con su ruta, nunca se descarta en
 * silencio.
 */
import { CatalogRowError, required } from "@/lib/data/catalog-mappers";
import {
  isoDate,
  toEmbeddedCount,
  type EmbeddedCount,
} from "@/lib/data/community-mappers";
import type { Tables } from "@/lib/data/database.types";
import type {
  FollowEntry,
  OwnProfileSettings,
  ProfilePerson,
  PublicProfile,
} from "@/lib/domain/types";

/** Columnas de una persona con perfil (las de `ProfilePersonRow`). */
export const PROFILE_PERSON_COLUMNS =
  "id, username, display_name, initials, role" as const;

export type ProfilePersonRow = Pick<
  Tables<"profiles">,
  "id" | "username" | "display_name" | "initials" | "role"
>;

export interface PublicProfileRow
  extends ProfilePersonRow, Pick<Tables<"profiles">, "bio"> {
  followers: EmbeddedCount;
  following: EmbeddedCount;
}

export interface FollowEntryRow extends Pick<Tables<"follows">, "created_at"> {
  person: ProfilePersonRow | null;
}

export type OwnProfileSettingsRow = Pick<
  Tables<"profiles">,
  "username" | "bio" | "username_changed_at"
>;

export function toProfilePerson(
  row: ProfilePersonRow | null,
  path: string,
): ProfilePerson {
  const person = required(row, path);
  if (person.username === null) {
    throw new CatalogRowError(
      `${path}.username`,
      "una persona con perfil necesita @usuario",
    );
  }
  return {
    id: person.id,
    username: person.username,
    displayName: person.display_name,
    initials: person.initials,
    isAuthor: person.role === "author",
  };
}

export function toPublicProfile(
  row: PublicProfileRow,
  path = "profile",
): PublicProfile {
  return {
    ...toProfilePerson(row, path),
    bio: row.bio,
    followerCount: toEmbeddedCount(row.followers, `${path}.followers`),
    followingCount: toEmbeddedCount(row.following, `${path}.following`),
  };
}

export function toFollowEntry(row: FollowEntryRow, path: string): FollowEntry {
  return {
    person: toProfilePerson(row.person, `${path}.person`),
    followedAt: isoDate(row.created_at, `${path}.created_at`),
  };
}

export function toOwnProfileSettings(
  row: OwnProfileSettingsRow,
  path = "profile",
): OwnProfileSettings {
  return {
    username: row.username,
    bio: row.bio,
    usernameChangedAt:
      row.username_changed_at === null
        ? null
        : isoDate(row.username_changed_at, `${path}.username_changed_at`),
  };
}
