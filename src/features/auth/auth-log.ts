/**
 * Registro de fallos del acceso en el servidor, sin datos personales: ni el correo, ni
 * el teléfono, ni el mensaje de Supabase (puede incluir el correo); solo código y estado.
 */
import type { AuthErrorInfo } from "@/lib/auth/auth-model";

export function logAuthFailure(step: string, error: AuthErrorInfo): void {
  console.error(`[auth] ${step} falló`, {
    code: error.code,
    status: error.status,
  });
}
