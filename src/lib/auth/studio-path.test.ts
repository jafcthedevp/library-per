import { describe, expect, it } from "vitest";
import { isStudioPath } from "@/lib/auth/studio-path";

describe("isStudioPath", () => {
  it("reconoce el Estudio y sus capítulos", () => {
    expect(isStudioPath("/estudio")).toBe(true);
    expect(isStudioPath("/estudio/")).toBe(true);
    expect(isStudioPath("/estudio/mi-libro/2")).toBe(true);
  });

  it("no confunde rutas parecidas", () => {
    expect(isStudioPath("/estudios")).toBe(false);
    expect(isStudioPath("/libros/estudio")).toBe(false);
    expect(isStudioPath("/")).toBe(false);
  });
});
