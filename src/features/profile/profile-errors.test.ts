import { describe, expect, it } from "vitest";

import { AUTH_MESSAGES } from "@/lib/auth/auth-model";
import { profileRuleMessage } from "@/features/profile/profile-errors";
import { PROFILE_MESSAGES } from "@/features/profile/profile-model";

describe("profileRuleMessage", () => {
  it.each([
    ["jf_username_recent", PROFILE_MESSAGES.usernameRecent],
    ["jf_username_reserved", AUTH_MESSAGES.usernameReserved],
    ["jf_invalid_username", AUTH_MESSAGES.invalidUsername],
    ["jf_invalid_bio", PROFILE_MESSAGES.bioTooLong],
    ["jf_too_many_links", PROFILE_MESSAGES.bioTooManyLinks],
  ])("traduce la regla %s", (message, expected) => {
    expect(profileRuleMessage({ code: "P0001", message })).toBe(expected);
  });

  it("un @usuario ocupado llega como clave repetida", () => {
    expect(
      profileRuleMessage({ code: "23505", message: "duplicate key" }),
    ).toBe(AUTH_MESSAGES.usernameTaken);
  });

  it("deja a la comunidad lo que no es propio del perfil", () => {
    expect(
      profileRuleMessage({ code: "P0001", message: "jf_links_new_account" }),
    ).toBeNull();
    expect(
      profileRuleMessage({ code: "42501", message: "jf_invalid_bio" }),
    ).toBeNull();
  });
});
