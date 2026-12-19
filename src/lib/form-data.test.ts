import { describe, expect, it } from "vitest";

import { formText } from "@/lib/form-data";

describe("formText", () => {
  it("lee los campos de texto", () => {
    const data = new FormData();
    data.set("email", "ana@correo.pe");
    expect(formText(data, "email")).toBe("ana@correo.pe");
  });

  it("un campo ausente o un archivo es vacío", () => {
    const data = new FormData();
    data.set("archivo", new Blob(["x"]));
    expect(formText(data, "email")).toBe("");
    expect(formText(data, "archivo")).toBe("");
  });
});
