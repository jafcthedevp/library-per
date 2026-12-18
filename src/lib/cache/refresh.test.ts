import { describe, expect, it } from "vitest";

import {
  CacheRefreshError,
  isAuthorizedRefresh,
  parseRefreshArgs,
  readRefreshSecret,
} from "@/lib/cache/refresh";

const SECRET = "s".repeat(32);

describe("readRefreshSecret", () => {
  it("sin secreto la ruta queda apagada", () => {
    expect(readRefreshSecret({})).toBeNull();
    expect(readRefreshSecret({ CACHE_REFRESH_SECRET: "  " })).toBeNull();
  });

  it("acepta un secreto de 32 caracteres o más", () => {
    expect(readRefreshSecret({ CACHE_REFRESH_SECRET: SECRET })).toBe(SECRET);
  });

  it("rechaza un secreto corto", () => {
    expect(() => readRefreshSecret({ CACHE_REFRESH_SECRET: "corto" })).toThrow(
      CacheRefreshError,
    );
  });
});

describe("isAuthorizedRefresh", () => {
  it("acepta solo Bearer con el secreto exacto", () => {
    expect(isAuthorizedRefresh(`Bearer ${SECRET}`, SECRET)).toBe(true);
  });

  it.each([
    null,
    "",
    SECRET,
    `bearer ${SECRET}`,
    `Bearer ${SECRET}x`,
    `Bearer ${SECRET.slice(1)}`,
    "Bearer ",
    `Basic ${SECRET}`,
  ])("rechaza %j", (header) => {
    expect(isAuthorizedRefresh(header, SECRET)).toBe(false);
  });
});

describe("parseRefreshArgs", () => {
  it("por defecto apunta al servidor de desarrollo", () => {
    expect(parseRefreshArgs([])).toBe(
      "http://localhost:3000/api/cache/refresh",
    );
  });

  it("acepta un origen https", () => {
    expect(parseRefreshArgs(["--url", "https://mi-sitio.com"])).toBe(
      "https://mi-sitio.com/api/cache/refresh",
    );
    expect(parseRefreshArgs(["--url", "https://mi-sitio.com/"])).toBe(
      "https://mi-sitio.com/api/cache/refresh",
    );
  });

  it.each([
    [["--url", "http://mi-sitio.com"], "debe usar https"],
    [["--url", "https://mi-sitio.com/otra"], "solo el origen"],
    [["--url", "nada"], "no es una URL válida"],
    [["--url"], "Uso:"],
    [["--origen", "https://mi-sitio.com"], "Uso:"],
    [["--url", "https://a.com", "extra"], "Uso:"],
  ])("rechaza %j", (argv, message) => {
    expect(() => parseRefreshArgs(argv)).toThrow(message);
  });
});
