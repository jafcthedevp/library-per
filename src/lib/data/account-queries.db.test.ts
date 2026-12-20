/**
 * La cuenta (spec 0008) contra la base REAL, como anónimo (`pnpm test:db`). El anónimo
 * lee el `@usuario` de los perfiles, pero no los teléfonos ni el correo de un `@usuario`:
 * `login_email` solo lo ejecuta la clave secreta. Que responda 42501 (sin permiso) y no
 * PGRST202 comprueba además que la función existe con ese nombre y argumento. Lo que
 * hacen la dueña y la clave secreta lo cubre la prueba SQL `0008_cuenta.sql`.
 */
import { describe, expect, it } from "vitest";

import { CatalogQueryError } from "@/lib/data/catalog-queries";
import {
  queryLoginEmail,
  queryOwnPhone,
  queryUsernameTaken,
} from "@/lib/data/account-queries";
import {
  completeOwnAccount,
  deleteOwnPhone,
  saveOwnPhone,
} from "@/lib/data/account-writes";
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

describe("queryUsernameTaken (anónimo)", () => {
  it("un @usuario que nadie tiene está libre", async () => {
    await expect(
      queryUsernameTaken(client, "zz_nadie_aqui_0008"),
    ).resolves.toEqual({ ok: true, value: false });
  });
});

describe("escrituras de la cuenta (anónimo)", () => {
  const NOBODY = "00000000-0000-4000-8000-000000000000";

  it("el anónimo no guarda teléfonos", async () => {
    await expect(
      saveOwnPhone(client, NOBODY, "+51987654321"),
    ).resolves.toMatchObject({ ok: false, error: { code: "42501" } });
  });

  it("el anónimo no lee el teléfono de nadie", async () => {
    await expect(queryOwnPhone(client, NOBODY)).rejects.toBeInstanceOf(
      CatalogQueryError,
    );
  });

  it("el anónimo no borra teléfonos", async () => {
    await expect(deleteOwnPhone(client, NOBODY)).resolves.toMatchObject({
      ok: false,
      error: { code: "42501" },
    });
  });

  it("el anónimo no completa cuentas", async () => {
    await expect(
      completeOwnAccount(client, NOBODY, {
        username: "zz_intruso",
        displayName: null,
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "42501" } });
  });
});
