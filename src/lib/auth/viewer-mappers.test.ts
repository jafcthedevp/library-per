import { describe, expect, it } from "vitest";
import { toViewer, type ViewerProfileRow } from "@/lib/auth/viewer-mappers";

const row: ViewerProfileRow = {
  id: "8f1c0a52-6a0e-4c43-9a37-2f0b6f3e1d10",
  display_name: "Ana Pérez",
  initials: "AP",
  role: "reader",
  name_chosen: true,
  username: "ana_p",
};

describe("toViewer", () => {
  it("convierte el perfil de un lector", () => {
    expect(toViewer(row)).toEqual({
      kind: "member",
      id: row.id,
      displayName: "Ana Pérez",
      initials: "AP",
      isAuthor: false,
      hasChosenName: true,
      username: "ana_p",
    });
  });

  it("reconoce al autor", () => {
    expect(toViewer({ ...row, role: "author" })).toMatchObject({
      kind: "member",
      isAuthor: true,
    });
  });

  it("indica si aún no eligió su nombre", () => {
    expect(
      toViewer({
        ...row,
        display_name: "Lector",
        initials: "L",
        name_chosen: false,
      }),
    ).toMatchObject({ displayName: "Lector", hasChosenName: false });
  });

  it("una cuenta anterior a la spec 0008 no tiene @usuario", () => {
    expect(toViewer({ ...row, username: null })).toMatchObject({
      kind: "member",
      username: null,
    });
  });

  it("sin perfil es anónimo", () => {
    expect(toViewer(null)).toEqual({ kind: "anonymous" });
  });
});
