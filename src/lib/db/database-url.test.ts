import { describe, expect, it } from "vitest";

import { DatabaseUrlError, parseDatabaseUrl } from "./database-url";

const VALID =
  "postgresql://postgres.abcdef:s3cr%40to@aws-0-sa-east-1.pooler.supabase.com:5432/postgres";

describe("parseDatabaseUrl", () => {
  it("acepta la cadena del Session pooler y describe el destino sin contraseña", () => {
    const target = parseDatabaseUrl(VALID);
    expect(target.url).toBe(VALID);
    expect(target.label).toBe(
      "postgres.abcdef@aws-0-sa-east-1.pooler.supabase.com:5432/postgres",
    );
    expect(target.label).not.toContain("s3cr");
  });

  it("acepta el protocolo postgres:// y usa el puerto 5432 si falta", () => {
    expect(parseDatabaseUrl("postgres://u:p@localhost/db").label).toBe(
      "u@localhost:5432/db",
    );
  });

  it("recorta espacios alrededor", () => {
    expect(parseDatabaseUrl(`  ${VALID}\n`).url).toBe(VALID);
  });

  it.each([
    [undefined, "falta"],
    ["", "falta"],
    ["   ", "falta"],
    ["no es url", "no es una URL válida"],
    ["https://u:p@host/db", "debe empezar por postgresql://"],
    ["postgresql://host/db", "falta el usuario"],
    ["postgresql://u@host/db", "falta la contraseña"],
    ["postgresql://u:[YOUR-PASSWORD]@host/db", "marcador [YOUR-PASSWORD]"],
    ["postgresql://u:p@host", "falta el nombre de la base"],
    ["postgresql://u:p@host/", "falta el nombre de la base"],
  ])("rechaza %j", (value, reason) => {
    expect(() => parseDatabaseUrl(value)).toThrow(DatabaseUrlError);
    expect(() => parseDatabaseUrl(value)).toThrow(reason);
  });

  it("nunca incluye la contraseña en los mensajes de error", () => {
    expect(() => parseDatabaseUrl("https://u:supersecreta@host/db")).toThrow(
      expect.objectContaining({
        message: expect.not.stringContaining("supersecreta"),
      }),
    );
  });
});
