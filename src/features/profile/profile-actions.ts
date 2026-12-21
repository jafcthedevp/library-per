"use server";

/**
 * Server Actions de los perfiles (spec 0006): seguir, cargar más de una lista y editar el
 * perfil propio. Validan en el servidor, vuelven a leer la sesión y refrescan la caché de
 * los perfiles que cambian.
 */
import { refresh, updateTag } from "next/cache";

import { validateUsername } from "@/lib/auth/auth-model";
import { profileTag, usernameTag } from "@/lib/data/cache-tags";
import { CatalogQueryError } from "@/lib/data/catalog-queries";
import type { DatabaseErrorInfo } from "@/lib/data/community-writes";
import {
  changeOwnUsername,
  followProfile,
  unfollowProfile,
  updateOwnBio,
} from "@/lib/data/profile-writes";
import { getFollowPage } from "@/lib/data/profiles";
import { isUuid } from "@/lib/domain/identifiers";
import { normalizeBio, parseFollowCursor } from "@/lib/domain/profiles";
import { formText } from "@/lib/form-data";
import {
  failureMessage,
  readSession,
  sessionMessage,
} from "@/features/comments/action-session";
import type { CommunityActionResult } from "@/features/comments/comment-model";
import { COMMUNITY_MESSAGES } from "@/features/comments/community-errors";
import { profileRuleMessage } from "@/features/profile/profile-errors";
import {
  PROFILE_MESSAGES,
  type BioState,
  type FollowPageResult,
  type UsernameState,
} from "@/features/profile/profile-model";

/** Sigue (`true`) o deja de seguir (`false`) a un perfil. */
export async function setFollowing(
  profileId: unknown,
  following: unknown,
): Promise<CommunityActionResult> {
  if (
    typeof profileId !== "string" ||
    !isUuid(profileId) ||
    typeof following !== "boolean"
  ) {
    return { ok: false, message: COMMUNITY_MESSAGES.unavailable };
  }
  const session = await readSession("setFollowing");
  if (session.status !== "member") {
    return { ok: false, message: sessionMessage(session) };
  }
  const result = following
    ? await followProfile(session.client, profileId)
    : await unfollowProfile(session.client, session.userId, profileId);
  if (!result.ok) {
    return {
      ok: false,
      message: failureMessage("setFollowing", result.error, "write"),
    };
  }
  // Cambian los seguidores de uno y los seguidos del otro.
  updateTag(profileTag(profileId));
  updateTag(profileTag(session.userId));
  return { ok: true };
}

/** La página siguiente de una lista. Es pública: no necesita sesión. */
export async function loadFollowPage(
  profileId: unknown,
  kind: unknown,
  rawCursor: unknown,
): Promise<FollowPageResult> {
  const cursor = parseFollowCursor(rawCursor);
  if (
    typeof profileId !== "string" ||
    !isUuid(profileId) ||
    (kind !== "followers" && kind !== "following") ||
    cursor === null
  ) {
    return { ok: false, message: PROFILE_MESSAGES.listFailed };
  }
  try {
    return { ok: true, page: await getFollowPage(profileId, kind, cursor) };
  } catch (error) {
    if (!(error instanceof CatalogQueryError)) throw error;
    console.error("[perfil] no se pudo cargar la lista", error.message);
    return { ok: false, message: PROFILE_MESSAGES.listFailed };
  }
}

function editFailureMessage(
  operation: string,
  error: DatabaseErrorInfo,
): string {
  return profileRuleMessage(error) ?? failureMessage(operation, error, "write");
}

/** Guarda la biografía propia; vacía la quita. */
export async function saveBio(
  _previous: BioState,
  formData: FormData,
): Promise<BioState> {
  const bio = normalizeBio(formText(formData, "bio"));
  if (!bio.ok) return { status: "error", message: PROFILE_MESSAGES.bioTooLong };

  const session = await readSession("saveBio");
  if (session.status !== "member") {
    return { status: "error", message: sessionMessage(session) };
  }
  const result = await updateOwnBio(session.client, session.userId, bio.bio);
  if (!result.ok) {
    return {
      status: "error",
      message: editFailureMessage("saveBio", result.error),
    };
  }
  if (!result.value) {
    return { status: "error", message: COMMUNITY_MESSAGES.sessionEnded };
  }
  updateTag(profileTag(session.userId));
  return { status: "saved" };
}

/** Cambia el `@usuario` propio (como mucho una vez cada 30 días). */
export async function saveUsername(
  _previous: UsernameState,
  formData: FormData,
): Promise<UsernameState> {
  const username = validateUsername(formText(formData, "username"));
  if (!username.ok) return { status: "error", message: username.error };

  const session = await readSession("saveUsername");
  if (session.status !== "member") {
    return { status: "error", message: sessionMessage(session) };
  }
  const result = await changeOwnUsername(
    session.client,
    session.userId,
    username.value,
  );
  if (!result.ok) {
    return {
      status: "error",
      message: editFailureMessage("saveUsername", result.error),
    };
  }
  if (!result.value) {
    return { status: "error", message: COMMUNITY_MESSAGES.sessionEnded };
  }
  // El perfil (también guardado con el nombre viejo) y el nombre nuevo, que pudo quedar
  // guardado como "no existe".
  updateTag(profileTag(session.userId));
  updateTag(usernameTag(username.value));
  // La cabecera y esta página leen el `@usuario` de la sesión, fuera de la caché.
  refresh();
  return { status: "saved", username: username.value };
}
