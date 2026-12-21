import { describe, expect, it } from "vitest";

import {
  COMMUNITY_MESSAGES,
  communityErrorMessage,
} from "@/features/comments/community-errors";

function rule(message: string) {
  return { code: "P0001", message };
}

describe("communityErrorMessage", () => {
  it.each([
    ["jf_rate_limited", COMMUNITY_MESSAGES.rateLimited],
    ["jf_duplicate", COMMUNITY_MESSAGES.duplicate],
    ["jf_too_many_links", COMMUNITY_MESSAGES.tooManyLinks],
    ["jf_links_new_account", COMMUNITY_MESSAGES.linksNewAccount],
    ["jf_name_required", COMMUNITY_MESSAGES.nameRequired],
    ["jf_username_required", COMMUNITY_MESSAGES.usernameRequired],
    ["jf_cannot_follow_self", COMMUNITY_MESSAGES.notAllowed],
    ["jf_auth_required", COMMUNITY_MESSAGES.sessionEnded],
    ["jf_target_unavailable", COMMUNITY_MESSAGES.unavailable],
    ["jf_reply_depth", COMMUNITY_MESSAGES.unavailable],
    ["jf_reply_target_mismatch", COMMUNITY_MESSAGES.unavailable],
    ["jf_not_owner", COMMUNITY_MESSAGES.notAllowed],
    ["jf_author_only", COMMUNITY_MESSAGES.notAllowed],
    ["jf_cannot_report_own", COMMUNITY_MESSAGES.notAllowed],
  ])("traduce la regla %s", (code, expected) => {
    expect(communityErrorMessage(rule(code), "write")).toBe(expected);
  });

  it("una regla desconocida es un error desconocido", () => {
    expect(communityErrorMessage(rule("jf_nueva_regla"), "write")).toBe(
      COMMUNITY_MESSAGES.unknown,
    );
  });

  it("un jf_* con otro código no es una regla de la base", () => {
    expect(
      communityErrorMessage(
        { code: "XX000", message: "jf_rate_limited" },
        "write",
      ),
    ).toBe(COMMUNITY_MESSAGES.unknown);
  });

  it("el token rechazado por PostgREST termina la sesión", () => {
    expect(
      communityErrorMessage(
        { code: "PGRST301", message: "JWT inválido" },
        "write",
      ),
    ).toBe(COMMUNITY_MESSAGES.sessionEnded);
    expect(
      communityErrorMessage(
        { code: "PGRST303", message: "JWT expired" },
        "report",
      ),
    ).toBe(COMMUNITY_MESSAGES.sessionEnded);
  });

  it("sin permiso de columna o de RLS: no puede hacerlo", () => {
    expect(
      communityErrorMessage(
        { code: "42501", message: "permission denied for table comments" },
        "write",
      ),
    ).toBe(COMMUNITY_MESSAGES.notAllowed);
  });

  it("el duplicado solo se explica al reportar", () => {
    const duplicate = { code: "23505", message: "duplicate key value" };
    expect(communityErrorMessage(duplicate, "report")).toBe(
      COMMUNITY_MESSAGES.alreadyReported,
    );
    expect(communityErrorMessage(duplicate, "write")).toBe(
      COMMUNITY_MESSAGES.unknown,
    );
  });

  it("un error de red u otro código es desconocido", () => {
    expect(
      communityErrorMessage({ code: "", message: "fetch failed" }, "write"),
    ).toBe(COMMUNITY_MESSAGES.unknown);
  });
});
