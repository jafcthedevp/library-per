import { describe, expect, it } from "vitest";

import { lastStatementRows } from "./simple-query-result";

describe("lastStatementRows", () => {
  it("devuelve las filas tal cual si hubo una sola sentencia", () => {
    const rows = [{ caso: "a" }, { caso: "b" }];
    expect(lastStatementRows(rows)).toEqual(rows);
  });

  it("devuelve las filas de la última sentencia si hubo varias", () => {
    expect(lastStatementRows([[], [], [{ caso: "a" }]])).toEqual([
      { caso: "a" },
    ]);
  });

  it("devuelve una lista vacía si la última sentencia no devolvió filas", () => {
    expect(lastStatementRows([[{ x: 1 }], []])).toEqual([]);
    expect(lastStatementRows([])).toEqual([]);
  });

  it("rechaza lo que no es una lista", () => {
    expect(() => lastStatementRows({ caso: "a" })).toThrow(TypeError);
    expect(() => lastStatementRows(null)).toThrow(TypeError);
  });
});
