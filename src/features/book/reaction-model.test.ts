import { describe, expect, it } from "vitest";
import {
  nextReaction,
  reactionCountsShown,
  reactionLabel,
} from "@/features/book/reaction-model";

describe("reactionLabel", () => {
  it("sin reacciones muestra solo el nombre", () => {
    expect(reactionLabel("Me encantó", 0)).toBe("Me encantó");
  });

  it("con reacciones muestra el total guardado", () => {
    expect(reactionLabel("Me encantó", 1)).toBe("Me encantó · 1");
    expect(reactionLabel("Me hizo reír", 4)).toBe("Me hizo reír · 4");
  });
});

const COUNTS = {
  "Me encantó": 3,
  "Me hizo reír": 0,
  "Me dejó pensando": 1,
} as const;

describe("nextReaction", () => {
  it("sin reacción, marca la pulsada", () => {
    expect(nextReaction(null, "Me encantó")).toBe("Me encantó");
  });

  it("pulsar otra la cambia", () => {
    expect(nextReaction("Me encantó", "Me hizo reír")).toBe("Me hizo reír");
  });

  it("pulsar la marcada la quita", () => {
    expect(nextReaction("Me encantó", "Me encantó")).toBeNull();
  });
});

describe("reactionCountsShown", () => {
  it("sin cambios pendientes muestra el recuento de la base", () => {
    expect(reactionCountsShown(COUNTS, "Me encantó", "Me encantó")).toBe(
      COUNTS,
    );
  });

  it("marcar suma uno", () => {
    expect(reactionCountsShown(COUNTS, null, "Me hizo reír")).toEqual({
      ...COUNTS,
      "Me hizo reír": 1,
    });
  });

  it("cambiar resta a la anterior y suma a la nueva", () => {
    expect(
      reactionCountsShown(COUNTS, "Me encantó", "Me dejó pensando"),
    ).toEqual({ "Me encantó": 2, "Me hizo reír": 0, "Me dejó pensando": 2 });
  });

  it("quitar resta uno, sin bajar de cero", () => {
    expect(reactionCountsShown(COUNTS, "Me encantó", null)).toEqual({
      ...COUNTS,
      "Me encantó": 2,
    });
    expect(reactionCountsShown(COUNTS, "Me hizo reír", null)).toEqual(COUNTS);
  });
});
