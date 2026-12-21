import { describe, expect, it } from "vitest";

import { CatalogRowError } from "@/lib/data/catalog-mappers";
import type { ReaderRow } from "@/lib/data/community-mappers";
import {
  toFollowEntry,
  toOwnProfileSettings,
  toProfilePerson,
  toPublicProfile,
  type PublicProfileRow,
} from "@/lib/data/profile-mappers";

const PROFILE_ID = "3c1f2a9b-8d4e-4b6a-9f0c-2e7d1a5b8c01";

function person(overrides: Partial<ReaderRow> = {}): ReaderRow {
  return {
    id: PROFILE_ID,
    username: "lucia",
    display_name: "Lucía Ramos",
    initials: "LR",
    role: "reader",
    ...overrides,
  };
}

function profile(overrides: Partial<PublicProfileRow> = {}): PublicProfileRow {
  return {
    ...person(),
    bio: "Leo de noche.",
    followers: [{ count: 12 }],
    following: [{ count: 3 }],
    ...overrides,
  };
}

describe("toProfilePerson", () => {
  it("convierte una persona con @usuario", () => {
    expect(toProfilePerson(person(), "person")).toEqual({
      id: PROFILE_ID,
      username: "lucia",
      displayName: "Lucía Ramos",
      initials: "LR",
      isAuthor: false,
    });
  });

  it("marca al autor", () => {
    expect(toProfilePerson(person({ role: "author" }), "person").isAuthor).toBe(
      true,
    );
  });

  it("rechaza una persona sin @usuario: no tiene perfil", () => {
    expect(() =>
      toProfilePerson(person({ username: null }), "follows[0].person"),
    ).toThrow(CatalogRowError);
    expect(() =>
      toProfilePerson(person({ username: null }), "follows[0].person"),
    ).toThrow("follows[0].person.username");
  });

  it("rechaza una persona que no llegó", () => {
    expect(() => toProfilePerson(null, "follows[0].person")).toThrow(
      CatalogRowError,
    );
  });
});

describe("toPublicProfile", () => {
  it("convierte el perfil con su biografía y sus conteos", () => {
    expect(toPublicProfile(profile())).toEqual({
      id: PROFILE_ID,
      username: "lucia",
      displayName: "Lucía Ramos",
      initials: "LR",
      isAuthor: false,
      bio: "Leo de noche.",
      followerCount: 12,
      followingCount: 3,
    });
  });

  it("conserva un perfil sin biografía ni seguidores", () => {
    expect(
      toPublicProfile(
        profile({
          bio: null,
          followers: [{ count: 0 }],
          following: [{ count: 0 }],
        }),
      ),
    ).toMatchObject({ bio: null, followerCount: 0, followingCount: 0 });
  });

  it("rechaza un conteo que no llegó como una fila", () => {
    expect(() => toPublicProfile(profile({ followers: [] }))).toThrow(
      "profile.followers",
    );
  });
});

describe("toFollowEntry", () => {
  it("convierte la persona y cuándo empezó a seguir", () => {
    expect(
      toFollowEntry(
        { created_at: "2026-12-20T10:00:00.123456+00:00", person: person() },
        "follows[0]",
      ),
    ).toEqual({
      person: toProfilePerson(person(), "person"),
      followedAt: "2026-12-20T10:00:00.123456+00:00",
    });
  });

  it("rechaza una fecha inválida", () => {
    expect(() =>
      toFollowEntry({ created_at: "ayer", person: person() }, "follows[0]"),
    ).toThrow("follows[0].created_at");
  });
});

describe("toOwnProfileSettings", () => {
  it("convierte el @usuario, la biografía y la fecha del último cambio", () => {
    expect(
      toOwnProfileSettings({
        username: "lucia",
        bio: null,
        username_changed_at: "2026-12-01T08:30:00+00:00",
      }),
    ).toEqual({
      username: "lucia",
      bio: null,
      usernameChangedAt: "2026-12-01T08:30:00+00:00",
    });
  });

  it("conserva una cuenta que aún no eligió su @usuario", () => {
    expect(
      toOwnProfileSettings({
        username: null,
        bio: null,
        username_changed_at: null,
      }),
    ).toEqual({ username: null, bio: null, usernameChangedAt: null });
  });

  it("rechaza una fecha inválida", () => {
    expect(() =>
      toOwnProfileSettings({
        username: "lucia",
        bio: null,
        username_changed_at: "nunca",
      }),
    ).toThrow("profile.username_changed_at");
  });
});
