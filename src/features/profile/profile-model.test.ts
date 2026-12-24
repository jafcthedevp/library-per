import { describe, expect, it } from "vitest";

import { es } from "@/lib/i18n/dictionaries/es";
import { followEntry } from "@/test/builders";
import {
  bioCounterLabel,
  emptyFollowList,
  followListTitle,
  mergeFollowEntries,
} from "@/features/profile/profile-model";

describe("textos del perfil", () => {
  it("nombran cada lista y la lista vacía", () => {
    expect(followListTitle(es.profile, "followers", "Lucía")).toBe(
      "Seguidores de Lucía",
    );
    expect(followListTitle(es.profile, "following", "Lucía")).toBe(
      "Seguidos de Lucía",
    );
    expect(emptyFollowList(es.profile, "followers", "Lucía")).toBe(
      "Todavía nadie sigue a Lucía.",
    );
    expect(emptyFollowList(es.profile, "following", "Lucía")).toBe(
      "Lucía todavía no sigue a nadie.",
    );
  });

  it("el contador mide lo que se guardará: recortado y por caracteres", () => {
    const template = es.account.profile.bioCounter;
    expect(bioCounterLabel(template, "")).toBe("0/160 caracteres");
    expect(bioCounterLabel(template, "  Leo 📚 ")).toBe("5/160 caracteres");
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
