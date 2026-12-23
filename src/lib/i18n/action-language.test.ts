import { describe, expect, it, vi } from "vitest";

import { actionPath, LANGUAGE_HEADER } from "@/lib/i18n/action-language";

const requestHeaders = vi.hoisted(() => new Headers());
vi.mock("next/headers", () => ({ headers: async () => requestHeaders }));

describe("actionPath", () => {
  it("usa el idioma que pasó el proxy", async () => {
    requestHeaders.set(LANGUAGE_HEADER, "es");
    expect(await actionPath("/quotes")).toBe("/es/quotes");
  });

  it("sin idioma válido usa el de por defecto", async () => {
    requestHeaders.set(LANGUAGE_HEADER, "//malo.example");
    expect(await actionPath("/quotes")).toBe("/es/quotes");
    requestHeaders.delete(LANGUAGE_HEADER);
    expect(await actionPath("/")).toBe("/es");
  });
});
