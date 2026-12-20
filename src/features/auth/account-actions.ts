"use server";

/**
 * Completar la cuenta (spec 0008): las cuentas creadas antes del registro con `@usuario`
 * lo eligen aquí, y el nombre público si aún no lo tenían. Valida en el servidor y vuelve
 * a leer la sesión y el perfil; la base normaliza y bloquea el `@usuario` una vez elegido.
 */
import { redirect } from "next/navigation";

import {
  validateDisplayName,
  validateUsername,
  AUTH_MESSAGES,
} from "@/lib/auth/auth-model";
import { NEXT_PATH_PARAM, parseNextPath } from "@/lib/auth/next-path";
import { createActionClient } from "@/lib/auth/session-client";
import { readSessionUserId } from "@/lib/auth/session-user";
import { completeOwnAccount } from "@/lib/data/account-writes";
import { formText } from "@/lib/form-data";
import { routes } from "@/lib/routes";
import type {
  CompleteAccountField,
  CompleteAccountState,
} from "@/features/auth/sign-in-model";

/** Códigos de la migración `cuenta_con_contrasena` y de `nombre_publico`. */
const INVALID_USERNAME_ERROR = "jf_invalid_username";
const USERNAME_LOCKED_ERROR = "jf_username_locked";
const INVALID_NAME_ERROR = "jf_invalid_name";
const UNIQUE_VIOLATION = "23505";

export async function completeAccount(
  _previous: CompleteAccountState,
  formData: FormData,
): Promise<CompleteAccountState> {
  const next = parseNextPath(formText(formData, NEXT_PATH_PARAM));
  const fail = (
    fieldErrors: Partial<Record<CompleteAccountField, string>>,
    message: string | null = null,
  ): CompleteAccountState => ({ status: "error", message, fieldErrors });

  const client = await createActionClient();
  const userId = await readSessionUserId(client);
  if (userId === null) redirect(routes.signIn(routes.accountComplete(next)));

  const { data: profile, error: profileError } = await client
    .from("profiles")
    .select("username, name_chosen")
    .eq("id", userId)
    .maybeSingle();
  if (profileError || profile === null) {
    console.error("[auth] no se pudo leer el perfil", {
      code: profileError?.code,
    });
    return fail({}, AUTH_MESSAGES.unknown);
  }
  // Ya tiene `@usuario` (otra pestaña, o volvió atrás): no hay nada que pedir aquí. El
  // registro siempre trae nombre, así que solo falta si se creó desde el panel.
  if (profile.username !== null) {
    redirect(profile.name_chosen ? next : routes.accountName(next));
  }

  const username = validateUsername(formText(formData, "username"));
  // El nombre solo se pide si aún no lo eligió; si ya lo tiene, se ignora lo que llegue.
  const displayName = profile.name_chosen
    ? null
    : validateDisplayName(formText(formData, "displayName"));
  const fieldErrors: Partial<Record<CompleteAccountField, string>> = {};
  if (!username.ok) fieldErrors.username = username.error;
  if (displayName !== null && !displayName.ok) {
    fieldErrors.displayName = displayName.error;
  }
  if (!username.ok || (displayName !== null && !displayName.ok)) {
    return fail(fieldErrors);
  }

  const result = await completeOwnAccount(client, userId, {
    username: username.value,
    displayName: displayName === null ? null : displayName.value,
  });
  if (!result.ok) {
    const { code, message } = result.error;
    if (code === UNIQUE_VIOLATION) {
      return fail({ username: AUTH_MESSAGES.usernameTaken });
    }
    if (message === INVALID_USERNAME_ERROR) {
      return fail({ username: AUTH_MESSAGES.invalidUsername });
    }
    if (message === INVALID_NAME_ERROR) {
      return fail({ displayName: "Revisa el nombre: 1 a 40 caracteres." });
    }
    if (message === USERNAME_LOCKED_ERROR) redirect(next);
    console.error("[auth] no se pudo completar la cuenta", { code });
    return fail({}, AUTH_MESSAGES.unknown);
  }
  if (!result.value) {
    console.error("[auth] completar la cuenta no cambió ninguna fila");
    return fail({}, AUTH_MESSAGES.unknown);
  }
  redirect(next);
}
