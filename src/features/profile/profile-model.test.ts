import { describe, expect, it } from "vitest";

import { followEntry } from "@/test/builders";
import {
  bioCounterLabel,
  emptyFollowList,
  followersLabel,
  followingLabel,
  followListTitle,
  mergeFollowEntries,
  usernameChangeWarning,
  usernameLockedNote,
} from "@/features/profile/profile-model";

describe("textos del perfil", () => {
  it("cuentan seguidores y seguidos en singular y plural", () => {
    expect(followersLabel(0)).toBe("0 seguidores");
    expect(followersLabel(1)).toBe("1 seguidor");
    expect(followingLabel(1)).toBe("1 seguido");
    expect(followingLabel(120)).toBe("120 seguidos");
  });

  it("nombran cada lista y la lista vacía", () => {
    expect(followListTitle("followers", "Lucía")).toBe("Seguidores de Lucía");
    expect(followListTitle("following", "Lucía")).toBe("Seguidos de Lucía");
    expect(emptyFollowList("followers", "Lucía")).toBe(
      "Todavía nadie sigue a Lucía.",
    );
    expect(emptyFollowList("following", "Lucía")).toBe(
      "Lucía todavía no sigue a nadie.",
    );
  });

  it("el contador mide lo que se guardará: recortado y por caracteres", () => {
    expect(bioCounterLabel("")).toBe("0/160");
    expect(bioCounterLabel("  Leo 📚 ")).toBe("5/160");
  });

  it("avisan del cambio de @usuario", () => {
    expect(usernameChangeWarning("lucia")).toContain(
      "los enlaces a @lucia dejarán de funcionar",
    );
  });

  it("dicen la fecha del próximo cambio en la hora de Lima", () => {
    // 02:00 UTC del 31 todavía es 30 de diciembre en Lima.
    expect(usernameLockedNote("2026-12-31T02:00:00.000Z")).toBe(
      "Podrás cambiarlo el 30 dic. 2026.",
    );
  });
});

describe("mergeFollowEntries", () => {
  it("añade al final sin repetir a quien ya está", () => {
    const merged = mergeFollowEntries(
      [followEntry("a"), followEntry("b")],
      [followEntry("b"), followEntry("c")],
    );
    expect(merged.map((entry) => entry.person.id)).toEqual(["a", "b", "c"]);
  });
});
