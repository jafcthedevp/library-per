import { describe, expect, it } from "vitest";

import {
  BIO_MAX_LENGTH,
  nextUsernameChange,
  normalizeBio,
  toFollowPage,
} from "@/lib/domain/profiles";
import type { FollowEntry } from "@/lib/domain/types";

function entry(index: number): FollowEntry {
  return {
    person: {
      id: `00000000-0000-4000-8000-00000000000${index}`,
      username: `persona_${index}`,
      displayName: `Persona ${index}`,
      initials: "P",
      isAuthor: false,
    },
    followedAt: `2026-12-0${index}T10:00:00.123456+00:00`,
  };
}

describe("normalizeBio", () => {
  it("recorta los espacios de los extremos", () => {
    expect(normalizeBio("  Leo de noche.\n")).toEqual({
      ok: true,
      bio: "Leo de noche.",
    });
  });

  it("guarda una biografía vacía o en blanco como sin biografía", () => {
    expect(normalizeBio("")).toEqual({ ok: true, bio: null });
    expect(normalizeBio(" \n\t ")).toEqual({ ok: true, bio: null });
  });

  it("acepta justo el máximo y rechaza uno más", () => {
    expect(normalizeBio("a".repeat(BIO_MAX_LENGTH))).toEqual({
      ok: true,
      bio: "a".repeat(BIO_MAX_LENGTH),
    });
    expect(normalizeBio("a".repeat(BIO_MAX_LENGTH + 1))).toEqual({
      ok: false,
      reason: "too-long",
    });
  });

  it("cuenta un emoji como un carácter, como la base", () => {
    const bio = "📚".repeat(BIO_MAX_LENGTH);
    expect(normalizeBio(bio)).toEqual({ ok: true, bio });
  });

  it("mide la biografía ya recortada", () => {
    const bio = "a".repeat(BIO_MAX_LENGTH);
    expect(normalizeBio(`   ${bio}   `)).toEqual({ ok: true, bio });
  });
});

describe("nextUsernameChange", () => {
  const now = new Date("2026-12-20T12:00:00Z");

  it("deja elegirlo si aún no tiene @usuario", () => {
    expect(
      nextUsernameChange(
        { username: null, bio: null, usernameChangedAt: null },
        now,
      ),
    ).toBeNull();
  });

  it("deja cambiarlo si lo eligió antes de que se guardara la fecha", () => {
    expect(
      nextUsernameChange(
        { username: "lucia", bio: null, usernameChangedAt: null },
        now,
      ),
    ).toBeNull();
  });

  it("no deja cambiarlo antes de 30 días y dice desde cuándo", () => {
    expect(
      nextUsernameChange(
        {
          username: "lucia",
          bio: null,
          usernameChangedAt: "2026-12-01T08:30:00Z",
        },
        now,
      ),
    ).toEqual(new Date("2026-12-31T08:30:00Z"));
  });

  it("deja cambiarlo justo a los 30 días", () => {
    expect(
      nextUsernameChange(
        {
          username: "lucia",
          bio: null,
          usernameChangedAt: "2026-11-20T12:00:00Z",
        },
        now,
      ),
    ).toBeNull();
  });

  it("rechaza una fecha inválida en vez de dejar cambiarlo", () => {
    expect(() =>
      nextUsernameChange(
        { username: "lucia", bio: null, usernameChangedAt: "ayer" },
        now,
      ),
    ).toThrow(RangeError);
  });
});

describe("toFollowPage", () => {
  it("sin una fila de más no hay página siguiente", () => {
    const entries = [entry(3), entry(2)];
    expect(toFollowPage(entries, 2)).toEqual({ items: entries, next: null });
  });

  it("con una fila de más sigue desde la última que se muestra", () => {
    const entries = [entry(3), entry(2), entry(1)];
    expect(toFollowPage(entries, 2)).toEqual({
      items: [entry(3), entry(2)],
      next: {
        followedAt: "2026-12-02T10:00:00.123456+00:00",
        personId: "00000000-0000-4000-8000-000000000002",
      },
    });
  });

  it("una lista vacía es una página vacía", () => {
    expect(toFollowPage([])).toEqual({ items: [], next: null });
  });
});
