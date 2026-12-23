"use server";

/**
 * Server Actions de la contraseña (spec 0008): entrar con `@usuario` o correo, recuperar
 * la contraseña con el código y cambiarla con la sesión abierta. Validan en el servidor;
 * ninguna respuesta revela si un correo o un `@usuario` tiene cuenta, salvo después de
 * una contraseña correcta.
 */
import { redirect } from "next/navigation";

import {
  authErrorMessage,
  parseLoginIdentifier,
  validateEmail,
  validateOtpCode,
  validatePassword,
  AUTH_MESSAGES,
} from "@/lib/auth/auth-model";
import { NEXT_PATH_PARAM, parseNextPath } from "@/lib/auth/next-path";
import { findLoginEmail } from "@/lib/auth/secret-client";
import { createActionClient } from "@/lib/auth/session-client";
import { readSessionUserId } from "@/lib/auth/session-user";
import { SupabaseEnvError } from "@/lib/data/supabase";
import { formText } from "@/lib/form-data";
import { routes } from "@/lib/routes";
import { logAuthFailure } from "@/features/auth/auth-log";
import {
  afterSignInPath,
  type PasswordSignInState,
  type PasswordState,
  type RequestCodeState,
  type VerifyCodeState,
} from "@/features/auth/sign-in-model";
import { actionPath } from "@/lib/i18n/action-language";

/** Correo de un `@usuario`; null si no existe; undefined si no se pudo buscar. */
async function emailForUsername(
  username: string,
): Promise<string | null | undefined> {
  let result;
  try {
    result = await findLoginEmail(username);
  } catch (error) {
    // Sin la clave secreta no se puede buscar: se registra y se responde con el error
    // genérico, en vez de romper la página. Cualquier otro fallo sigue su curso.
    if (error instanceof SupabaseEnvError) {
      console.error("[auth] entrar con @usuario necesita la clave secreta", {
        message: error.message,
      });
      return undefined;
    }
    throw error;
  }
  if (!result.ok) {
    console.error("[auth] no se pudo buscar el correo del @usuario", {
      code: result.error.code,
    });
    return undefined;
  }
  return result.value;
}

export async function signInWithPassword(
  _previous: PasswordSignInState,
  formData: FormData,
): Promise<PasswordSignInState> {
  const next = parseNextPath(formText(formData, NEXT_PATH_PARAM));
  const identifier = parseLoginIdentifier(formText(formData, "identifier"));
  if (!identifier.ok) {
    return { status: "error", message: identifier.error, field: "identifier" };
  }
  // Al entrar no se aplican las reglas de una contraseña nueva: solo que no esté vacía.
  const password = formText(formData, "password");
  if (password === "") {
    return {
      status: "error",
      message: AUTH_MESSAGES.missingPassword,
      field: "password",
    };
  }

  let email: string;
  if (identifier.kind === "email") {
    email = identifier.email;
  } else {
    const found = await emailForUsername(identifier.username);
    if (found === undefined) {
      return { status: "error", message: AUTH_MESSAGES.unknown, field: null };
    }
    // Un `@usuario` que no existe responde igual que una contraseña incorrecta.
    if (found === null) {
      return {
        status: "error",
        message: AUTH_MESSAGES.invalidCredentials,
        field: null,
      };
    }
    email = found;
  }

  const client = await createActionClient();
  const { data, error } = await client.auth.signInWithPassword({
    email,
    password,
  });
  if (error) {
    logAuthFailure("signInWithPassword", error);
    // Supabase solo lo dice después de comprobar la contraseña: es la dueña.
    if (error.code === "email_not_confirmed") {
      const resent = await client.auth.resend({ type: "signup", email });
      // Si el reenvío falla (por ejemplo, por el límite de envíos) sigue valiendo el
      // código anterior y el paso del código ofrece "Reenviar" al terminar la espera.
      if (resent.error) logAuthFailure("resend (sin confirmar)", resent.error);
      return { status: "unconfirmed", email };
    }
    return { status: "error", message: authErrorMessage(error), field: null };
  }

  const { data: profile, error: profileError } = await client
    .from("profiles")
    .select("username, name_chosen")
    .eq("id", data.user.id)
    .maybeSingle();
  if (profileError || profile === null) {
    console.error("[auth] no se pudo leer el perfil", {
      code: profileError?.code,
    });
    return { status: "error", message: AUTH_MESSAGES.unknown, field: null };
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

/** Primer paso de la recuperación (y su reenvío). Responde igual exista o no la cuenta. */
export async function requestPasswordReset(
  _previous: RequestCodeState,
  formData: FormData,
): Promise<RequestCodeState> {
  const rawEmail = formText(formData, "email");
  const email = validateEmail(rawEmail);
  if (!email.ok) {
    return { status: "error", message: email.error, email: rawEmail };
  }
  const client = await createActionClient();
  const { error } = await client.auth.resetPasswordForEmail(email.value);
  if (error) {
    logAuthFailure("resetPasswordForEmail", error);
    return {
      status: "error",
      message: authErrorMessage(error),
      email: email.value,
    };
  }
  return { status: "sent", email: email.value };
}

/** El código abre la sesión de recuperación y lleva a elegir la contraseña nueva. */
export async function verifyResetCode(
  _previous: VerifyCodeState,
  formData: FormData,
): Promise<VerifyCodeState> {
  const next = parseNextPath(formText(formData, NEXT_PATH_PARAM));
  const email = validateEmail(formText(formData, "email"));
  if (!email.ok) return { status: "error", message: email.error };
  const code = validateOtpCode(formText(formData, "code"));
  if (!code.ok) return { status: "error", message: code.error };

  const client = await createActionClient();
  const { error } = await client.auth.verifyOtp({
    email: email.value,
    token: code.value,
    type: "recovery",
  });
  if (error) {
    logAuthFailure("verifyOtp (recuperación)", error);
    return { status: "error", message: authErrorMessage(error) };
  }
  redirect(await actionPath(routes.accountPassword(next)));
}

/** Crear o cambiar la contraseña con la sesión abierta (también tras recuperarla). */
export async function updatePassword(
  _previous: PasswordState,
  formData: FormData,
): Promise<PasswordState> {
  const next = parseNextPath(formText(formData, NEXT_PATH_PARAM));
  const password = validatePassword(formText(formData, "password"));
  if (!password.ok) return { status: "error", message: password.error };

  const client = await createActionClient();
  const userId = await readSessionUserId(client);
  if (userId === null)
    redirect(await actionPath(routes.signIn(routes.accountPassword(next))));

  const { error } = await client.auth.updateUser({ password: password.value });
  if (error) {
    logAuthFailure("updateUser (contraseña)", error);
    return { status: "error", message: authErrorMessage(error) };
  }
  return { status: "saved" };
}
