"use server";

/**
 * Server Actions de la cuenta (spec 0008). Completar la cuenta: las cuentas creadas antes
 * del registro con `@usuario` lo eligen aquí, y el nombre si aún no lo tenían (la base
 * normaliza y bloquea el `@usuario` una vez elegido). Teléfono: guardarlo o quitarlo.
 * Validan en el servidor y vuelven a leer la sesión.
 */
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";

import {
  validateDisplayName,
  validatePhone,
  validateUsername,
  AUTH_MESSAGES,
} from "@/lib/auth/auth-model";
import { NEXT_PATH_PARAM, parseNextPath } from "@/lib/auth/next-path";
import { createActionClient } from "@/lib/auth/session-client";
import { readSessionUserId } from "@/lib/auth/session-user";
import {
  completeOwnAccount,
  deleteOwnPhone,
  saveOwnPhone,
} from "@/lib/data/account-writes";
import { profileTag, usernameTag } from "@/lib/data/cache-tags";
import { formText } from "@/lib/form-data";
import { routes } from "@/lib/routes";
import type {
  CompleteAccountField,
  CompleteAccountState,
  PhoneState,
} from "@/features/auth/sign-in-model";
import { actionPath } from "@/lib/i18n/action-language";

/** Códigos de las migraciones `cuenta_con_contrasena`, `nombre_publico` y `perfiles_y_seguir`. */
const INVALID_USERNAME_ERROR = "jf_invalid_username";
const RESERVED_USERNAME_ERROR = "jf_username_reserved";
/** Otra pestaña lo eligió hace un momento: ya no se puede cambiar (spec 0006). */
const USERNAME_RECENT_ERROR = "jf_username_recent";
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
  if (userId === null)
    redirect(await actionPath(routes.signIn(routes.accountComplete(next))));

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
    redirect(
      await actionPath(profile.name_chosen ? next : routes.accountName(next)),
    );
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
    if (message === RESERVED_USERNAME_ERROR) {
      return fail({ username: AUTH_MESSAGES.usernameReserved });
    }
    if (message === USERNAME_RECENT_ERROR) redirect(await actionPath(next));
    console.error("[auth] no se pudo completar la cuenta", { code });
    return fail({}, AUTH_MESSAGES.unknown);
  }
  if (!result.value) {
    console.error("[auth] completar la cuenta no cambió ninguna fila");
    return fail({}, AUTH_MESSAGES.unknown);
  }
  // Su perfil pudo quedar en caché como "no existe" (spec 0006).
  updateTag(usernameTag(username.value));
  updateTag(profileTag(userId));
  redirect(await actionPath(next));
}

/** Guarda el teléfono propio; vacío lo quita. */
export async function savePhone(
  _previous: PhoneState,
  formData: FormData,
): Promise<PhoneState> {
  const phone = validatePhone(formText(formData, "phone"));
  if (!phone.ok) return { status: "error", message: phone.error };

  const client = await createActionClient();
  const userId = await readSessionUserId(client);
  if (userId === null)
    redirect(await actionPath(routes.signIn(routes.accountPhone())));

  const result =
    phone.value === null
      ? await deleteOwnPhone(client, userId)
      : await saveOwnPhone(client, userId, phone.value);
  if (!result.ok) {
    console.error("[auth] no se pudo guardar el teléfono", {
      code: result.error.code,
    });
    return {
      status: "error",
      message: "No pudimos guardar el teléfono. Inténtalo de nuevo.",
    };
  }
  return { status: "saved", phone: phone.value };
}
