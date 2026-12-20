/**
 * La cuenta (spec 0008) contra la base REAL, como anónimo (`pnpm test:db`). El anónimo
 * lee el `@usuario` de los perfiles, pero no los teléfonos ni el correo de un `@usuario`:
 * `login_email` solo lo ejecuta la clave secreta. Que responda 42501 (sin permiso) y no
 * PGRST202 comprueba además que la función existe con ese nombre y argumento. Lo que
 * hacen la dueña y la clave secreta lo cubre la prueba SQL `0008_cuenta.sql`.
 */
import { describe, expect, it } from "vitest";

import { queryLoginEmail } from "@/lib/data/account-queries";
import { createAnonClient, readSupabasePublicEnv } from "@/lib/data/supabase";

const client = createAnonClient(readSupabasePublicEnv(process.env));

describe("cuenta (anónimo)", () => {
  it("el anónimo no obtiene el correo de un @usuario", async () => {
    await expect(queryLoginEmail(client, "nadie_aqui")).resolves.toMatchObject({
      ok: false,
      error: { code: "42501" },
    });
  });

  it("el anónimo no lee teléfonos", async () => {
    const { data, error } = await client
      .from("profile_contacts")
      .select("phone")
      .limit(1);
    expect(data).toBeNull();
    expect(error).toMatchObject({ code: "42501" });
  });

  it("el anónimo lee el @usuario de los perfiles", async () => {
    const { error } = await client
      .from("profiles")
      .select("id, username")
      .limit(1);
    expect(error).toBeNull();
  });
});
