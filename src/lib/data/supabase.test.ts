import { describe, expect, it } from "vitest";

import {
  readSupabasePublicEnv,
  readSupabaseSecretKey,
  SupabaseEnvError,
} from "@/lib/data/supabase";

const URL_OK = "https://abcdefghijklmnop.supabase.co";
const KEY_OK = "sb_publishable_abc123";

/** JWT sin firmar válida con el rol indicado (las claves antiguas de Supabase son JWT). */
function legacyKey(role: string): string {
  const encode = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ iss: "supabase", role })}.firma`;
}

function read(url: string | undefined, key: string | undefined) {
  return readSupabasePublicEnv({
    NEXT_PUBLIC_SUPABASE_URL: url,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key,
  });
}

describe("readSupabasePublicEnv", () => {
  it("acepta la URL del proyecto y una clave publicable", () => {
    expect(read(URL_OK, KEY_OK)).toEqual({
      url: URL_OK,
      publishableKey: KEY_OK,
    });
    expect(read(`${URL_OK}/`, KEY_OK).url).toBe(URL_OK);
  });

  it("acepta la clave anónima antigua (JWT con rol anon)", () => {
    const key = legacyKey("anon");
    expect(read(URL_OK, key).publishableKey).toBe(key);
  });

  it.each([
    [undefined, "Falta NEXT_PUBLIC_SUPABASE_URL"],
    ["", "Falta NEXT_PUBLIC_SUPABASE_URL"],
    ["no es url", "no es una URL válida"],
    ["http://abcdefghijklmnop.supabase.co", "debe usar https"],
    [`${URL_OK}/rest/v1`, "sin ruta"],
  ])("rechaza la URL %j", (url, message) => {
    expect(() => read(url, KEY_OK)).toThrow(SupabaseEnvError);
    expect(() => read(url, KEY_OK)).toThrow(message);
  });

  it("permite http solo para un Supabase local", () => {
    expect(read("http://127.0.0.1:54321", KEY_OK).url).toBe(
      "http://127.0.0.1:54321",
    );
  });

  it("rechaza una clave secreta o con rol service_role (saltan RLS)", () => {
    expect(() => read(URL_OK, "sb_secret_abc123")).toThrow("clave SECRETA");
    expect(() => read(URL_OK, legacyKey("service_role"))).toThrow(
      'rol "service_role"',
    );
  });

  it("rechaza una clave vacía o que no es de Supabase", () => {
    expect(() => read(URL_OK, undefined)).toThrow(
      "Falta NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    );
    expect(() => read(URL_OK, "cualquier-cosa")).toThrow(
      "no parece una clave publicable",
    );
  });
});

describe("readSupabaseSecretKey", () => {
  it("acepta una clave secreta o la antigua con rol service_role", () => {
    expect(
      readSupabaseSecretKey({ SUPABASE_SECRET_KEY: " sb_secret_abc123 " }),
    ).toBe("sb_secret_abc123");
    const key = legacyKey("service_role");
    expect(readSupabaseSecretKey({ SUPABASE_SECRET_KEY: key })).toBe(key);
  });

  it("falla si falta", () => {
    expect(() => readSupabaseSecretKey({})).toThrow(SupabaseEnvError);
    expect(() => readSupabaseSecretKey({ SUPABASE_SECRET_KEY: " " })).toThrow(
      "Falta SUPABASE_SECRET_KEY",
    );
  });

  it("rechaza una clave publicable, la anónima antigua o cualquier otra cosa", () => {
    for (const value of [KEY_OK, legacyKey("anon"), "cualquier-cosa"]) {
      expect(() =>
        readSupabaseSecretKey({ SUPABASE_SECRET_KEY: value }),
      ).toThrow("no es una clave secreta");
    }
  });
});
