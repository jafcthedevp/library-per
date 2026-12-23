"use server";

/**
 * Server Actions del acceso (specs 0003 y 0008). Cada una valida su entrada en el servidor y
 * vuelve a leer la sesión: nunca confía en el cliente ni solo en `proxy.ts`.
 */
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";

import {
  authErrorMessage,
  isUnknownOtpAccount,
  validateDisplayName,
  validateEmail,
  validateOtpCode,
  AUTH_MESSAGES,
} from "@/lib/auth/auth-model";
import { NEXT_PATH_PARAM, parseNextPath } from "@/lib/auth/next-path";
import { createActionClient } from "@/lib/auth/session-client";
import { readSessionUserId } from "@/lib/auth/session-user";
import { isStudioPath } from "@/lib/auth/studio-path";
import { profileTag } from "@/lib/data/cache-tags";
import { formText } from "@/lib/form-data";
import { routes } from "@/lib/routes";
import { logAuthFailure } from "@/features/auth/auth-log";
import {
  afterSignInPath,
  type DisplayNameState,
  type RequestCodeState,
  type VerifyCodeState,
} from "@/features/auth/sign-in-model";
import { actionPath } from "@/lib/i18n/action-language";

/** Código de error que lanza la base si el nombre no cumple la regla (migración `nombre_publico`). */
const INVALID_NAME_ERROR = "jf_invalid_name";

export async function requestCode(
  _previous: RequestCodeState,
  formData: FormData,
): Promise<RequestCodeState> {
  const rawEmail = formText(formData, "email");
  const email = validateEmail(rawEmail);
  if (!email.ok) {
    return { status: "error", message: email.error, email: rawEmail };
  }

  const client = await createActionClient();
  const { error } = await client.auth.signInWithOtp({
    email: email.value,
    // Las cuentas nuevas se crean con el registro (spec 0008).
    options: { shouldCreateUser: false },
  });
  if (error) {
    logAuthFailure("signInWithOtp", error);
    // Correo sin cuenta: misma respuesta que si se hubiera enviado (no revela cuentas).
    if (isUnknownOtpAccount(error)) {
      return { status: "sent", email: email.value };
    }
    return {
      status: "error",
      message: authErrorMessage(error),
      email: email.value,
    };
  }
  return { status: "sent", email: email.value };
}

export async function verifyCode(
  _previous: VerifyCodeState,
  formData: FormData,
): Promise<VerifyCodeState> {
  const next = parseNextPath(formText(formData, NEXT_PATH_PARAM));
  const email = validateEmail(formText(formData, "email"));
  if (!email.ok) return { status: "error", message: email.error };
  const code = validateOtpCode(formText(formData, "code"));
  if (!code.ok) return { status: "error", message: code.error };

  const client = await createActionClient();
  const { data, error } = await client.auth.verifyOtp({
    email: email.value,
    token: code.value,
    type: "email",
  });
  if (error) {
    logAuthFailure("verifyOtp", error);
    return { status: "error", message: authErrorMessage(error) };
  }
  const userId = data.user?.id;
  if (userId === undefined) {
    console.error("[auth] verifyOtp no devolvió usuario");
    return { status: "error", message: AUTH_MESSAGES.unknown };
  }

  const { data: profile, error: profileError } = await client
    .from("profiles")
    .select("username, name_chosen")
    .eq("id", userId)
    .maybeSingle();
  if (profileError) {
    console.error("[auth] no se pudo leer el perfil", {
      code: profileError.code,
    });
    return { status: "error", message: AUTH_MESSAGES.unknown };
  }

  if (profile === null) {
    console.error("[auth] la cuenta no tiene perfil");
    return { status: "error", message: AUTH_MESSAGES.unknown };
  }
  redirect(
    await actionPath(
      afterSignInPath(
        { username: profile.username, hasChosenName: profile.name_chosen },
        next,
      ),
    ),
  );
}

export async function saveDisplayName(
  _previous: DisplayNameState,
  formData: FormData,
): Promise<DisplayNameState> {
  const next = parseNextPath(formText(formData, NEXT_PATH_PARAM));
  const rawName = formText(formData, "displayName");
  const name = validateDisplayName(rawName);
  if (!name.ok) return { status: "error", message: name.error, value: rawName };

  const client = await createActionClient();
  const userId = await readSessionUserId(client);
  if (userId === null)
    redirect(await actionPath(routes.signIn(routes.accountName(next))));

  // RLS solo deja cambiar el perfil propio; la base recalcula las iniciales.
  const { data, error } = await client
    .from("profiles")
    .update({ display_name: name.value })
    .eq("id", userId)
    .select("id");
  if (error) {
    if (error.message === INVALID_NAME_ERROR) {
      return {
        status: "error",
        message: "Revisa el nombre: 1 a 40 caracteres.",
        value: rawName,
      };
    }
    console.error("[auth] no se pudo guardar el nombre", { code: error.code });
    return {
      status: "error",
      message: "No pudimos guardar el nombre. Inténtalo de nuevo.",
      value: rawName,
    };
  }
  if (data.length !== 1) {
    console.error("[auth] el nombre no cambió ninguna fila", {
      rows: data.length,
    });
    return {
      status: "error",
      message: "No pudimos guardar el nombre. Inténtalo de nuevo.",
      value: rawName,
    };
  }
  // El perfil público muestra el nombre (spec 0006).
  updateTag(profileTag(userId));
  redirect(await actionPath(next));
}

export async function signOut(formData: FormData): Promise<void> {
  const next = parseNextPath(formText(formData, NEXT_PATH_PARAM));
  const client = await createActionClient();
  const { error } = await client.auth.signOut({ scope: "local" });
  if (error) {
    // Con scope "local" Supabase borra la sesión de este dispositivo antes de llamar a
    // Auth: el error solo dice que no pudo revocar el token en el servidor. Se registra.
    logAuthFailure("signOut", error);
  }
  // Sin sesión, el Estudio respondería 404: se vuelve a la galería.
  redirect(await actionPath(isStudioPath(next) ? routes.gallery() : next));
}
