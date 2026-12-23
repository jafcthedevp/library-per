"use server";

/**
 * Server Actions del registro (spec 0008): crear la cuenta, confirmarla con el código y
 * reenviarlo. Validan todo en el servidor; la base vuelve a validar el `@usuario` y el
 * nombre al crear el perfil.
 */
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";

import {
  authErrorMessage,
  readRegistration,
  validateEmail,
  validateOtpCode,
  validatePhone,
  AUTH_MESSAGES,
  type RegistrationField,
} from "@/lib/auth/auth-model";
import { NEXT_PATH_PARAM, parseNextPath } from "@/lib/auth/next-path";
import { createActionClient } from "@/lib/auth/session-client";
import { queryUsernameTaken } from "@/lib/data/account-queries";
import { saveOwnPhone } from "@/lib/data/account-writes";
import { usernameTag } from "@/lib/data/cache-tags";
import type { CatalogClient } from "@/lib/data/supabase";
import { formText } from "@/lib/form-data";
import { logAuthFailure } from "@/features/auth/auth-log";
import type {
  ConfirmSignupState,
  RegisterState,
  ResendCodeState,
} from "@/features/auth/sign-in-model";
import { actionPath } from "@/lib/i18n/action-language";

function readRegistrationForm(
  formData: FormData,
): Record<RegistrationField, string> {
  return {
    username: formText(formData, "username"),
    email: formText(formData, "email"),
    displayName: formText(formData, "displayName"),
    password: formText(formData, "password"),
    phone: formText(formData, "phone"),
  };
}

/** Error de un solo campo, sin mensaje general. */
function fieldError(field: RegistrationField, message: string): RegisterState {
  return { status: "error", message: null, fieldErrors: { [field]: message } };
}

function generalError(message: string): RegisterState {
  return { status: "error", message, fieldErrors: {} };
}

/** ¿Está ocupado? null si no se pudo saber (el fallo queda registrado). */
async function usernameTaken(
  client: CatalogClient,
  username: string,
): Promise<boolean | null> {
  const result = await queryUsernameTaken(client, username);
  if (!result.ok) {
    console.error("[auth] no se pudo comprobar el @usuario", {
      code: result.error.code,
    });
    return null;
  }
  return result.value;
}

/**
 * Último paso con la sesión ya abierta: guarda el teléfono (si lo dio) y vuelve a `next`.
 * Si el teléfono no se guarda, la cuenta sigue abierta: se avisa en vez de callarlo.
 */
async function finishSignup(
  client: CatalogClient,
  userId: string,
  phone: string | null,
  next: string,
): Promise<{ status: "phoneFailed"; next: string }> {
  if (phone !== null) {
    const saved = await saveOwnPhone(client, userId, phone);
    if (!saved.ok) {
      console.error("[auth] no se pudo guardar el teléfono", {
        code: saved.error.code,
      });
      return { status: "phoneFailed", next };
    }
  }
  redirect(await actionPath(next));
}

export async function register(
  _previous: RegisterState,
  formData: FormData,
): Promise<RegisterState> {
  const next = parseNextPath(formText(formData, NEXT_PATH_PARAM));
  const registration = readRegistration(readRegistrationForm(formData));
  if (!registration.ok) {
    return { status: "error", message: null, fieldErrors: registration.errors };
  }
  const { username, email, displayName, password, phone } = registration.value;

  const client = await createActionClient();
  const taken = await usernameTaken(client, username);
  if (taken === null) return generalError(AUTH_MESSAGES.unknown);
  if (taken) return fieldError("username", AUTH_MESSAGES.usernameTaken);

  // El trigger de registro crea el perfil con estos metadatos y los vuelve a validar.
  // El teléfono no va aquí: viajaría en el token de cada petición.
  const { data, error } = await client.auth.signUp({
    email,
    password,
    options: { data: { username, display_name: displayName } },
  });
  if (error) {
    logAuthFailure("signUp", error);
    if (error.code === "weak_password") {
      return fieldError("password", AUTH_MESSAGES.weakPassword);
    }
    if (error.code === "email_address_invalid") {
      return fieldError("email", AUTH_MESSAGES.invalidEmail);
    }
    // Si el trigger rechazó el perfil, Auth solo dice "error de base de datos" (500):
    // lo más probable es que otra persona tomara el @usuario en este momento.
    if (error.status !== undefined && error.status >= 500) {
      if ((await usernameTaken(client, username)) === true) {
        return fieldError("username", AUTH_MESSAGES.usernameTaken);
      }
    }
    return generalError(authErrorMessage(error));
  }
  // El perfil ya existe: su búsqueda pudo quedar en caché como "no existe" (spec 0006).
  updateTag(usernameTag(username));

  // Con "Confirm email" desactivado en Supabase, la cuenta llega ya abierta.
  const userId = data.session?.user.id;
  if (userId !== undefined) {
    console.error(
      "[auth] signUp abrió la sesión sin código: activa 'Confirm email' en Supabase",
    );
    return finishSignup(client, userId, phone, next);
  }
  // Si el correo ya tenía cuenta, Supabase responde igual y no envía nada.
  return { status: "sent", email, phone };
}

export async function confirmSignup(
  _previous: ConfirmSignupState,
  formData: FormData,
): Promise<ConfirmSignupState> {
  const next = parseNextPath(formText(formData, NEXT_PATH_PARAM));
  const email = validateEmail(formText(formData, "email"));
  if (!email.ok) return { status: "error", message: email.error };
  const code = validateOtpCode(formText(formData, "code"));
  if (!code.ok) return { status: "error", message: code.error };
  // Viene del paso anterior, ya normalizado; se valida de nuevo por si lo cambiaron.
  const phone = validatePhone(formText(formData, "phone"));
  if (!phone.ok) return { status: "error", message: AUTH_MESSAGES.unknown };

  const client = await createActionClient();
  const { data, error } = await client.auth.verifyOtp({
    email: email.value,
    token: code.value,
    type: "signup",
  });
  if (error) {
    logAuthFailure("verifyOtp (registro)", error);
    return { status: "error", message: authErrorMessage(error) };
  }
  const userId = data.user?.id;
  if (userId === undefined) {
    console.error("[auth] verifyOtp (registro) no devolvió usuario");
    return { status: "error", message: AUTH_MESSAGES.unknown };
  }
  return finishSignup(client, userId, phone.value, next);
}

export async function resendSignupCode(
  _previous: ResendCodeState,
  formData: FormData,
): Promise<ResendCodeState> {
  const email = validateEmail(formText(formData, "email"));
  if (!email.ok) return { status: "error", message: email.error };

  const client = await createActionClient();
  const { error } = await client.auth.resend({
    type: "signup",
    email: email.value,
  });
  if (error) {
    logAuthFailure("resend (registro)", error);
    return { status: "error", message: authErrorMessage(error) };
  }
  return { status: "sent" };
}
