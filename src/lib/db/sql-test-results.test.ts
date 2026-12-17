import { describe, expect, it } from "vitest";

import { evaluateSqlTestRows, SqlTestResultError } from "./sql-test-results";

describe("evaluateSqlTestRows", () => {
  it("separa los casos que pasan de los que fallan", () => {
    const report = evaluateSqlTestRows(
      [
        { caso: "anon lee publicados", ok: true, detalle: "1" },
        { caso: "anon no lee borradores", ok: false, detalle: "2 filas" },
        { caso: "sin detalle", ok: true, detalle: null },
      ],
      "x.sql",
    );
    expect(report.passed.map((c) => c.name)).toEqual([
      "anon lee publicados",
      "sin detalle",
    ]);
    expect(report.failed).toEqual([
      { name: "anon no lee borradores", ok: false, detail: "2 filas" },
    ]);
  });

  it("falla si no hay casos", () => {
    expect(() => evaluateSqlTestRows([], "x.sql")).toThrow(
      "x.sql: no devolvió ningún caso",
    );
  });

  it.each([
    [[null], "la fila 1 no es un objeto"],
    [[["a"]], "la fila 1 no es un objeto"],
    [[{ ok: true, detalle: null }], 'la fila 1 no tiene un "caso"'],
    [[{ caso: " ", ok: true, detalle: null }], 'la fila 1 no tiene un "caso"'],
    [[{ caso: "c", ok: "t", detalle: null }], 'el caso "c" no tiene un "ok"'],
    [[{ caso: "c", ok: true }], 'el caso "c" tiene un "detalle"'],
    [[{ caso: "c", ok: true, detalle: 3 }], 'el caso "c" tiene un "detalle"'],
  ])("rechaza filas con otra forma: %j", (rows, reason) => {
    expect(() => evaluateSqlTestRows(rows, "x.sql")).toThrow(
      SqlTestResultError,
    );
    expect(() => evaluateSqlTestRows(rows, "x.sql")).toThrow(reason);
  });
});
