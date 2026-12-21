import { describe, expect, it } from "vitest";

import { citeRuleMessage } from "@/features/cite/cite-errors";
import { CITE_MESSAGES } from "@/features/cite/cite-model";

describe("citeRuleMessage", () => {
  it.each([
    ["jf_duplicate_quote", "Ya publicaste este Quote."],
    ["jf_fragment_not_found", CITE_MESSAGES.fragmentNotFound],
    ["jf_invalid_quote", CITE_MESSAGES.invalidQuote],
    ["jf_invalid_note", CITE_MESSAGES.noteTooLong],
    ["jf_too_many_links", CITE_MESSAGES.noteTooManyLinks],
  ])("traduce la regla %s", (message, expected) => {
    expect(citeRuleMessage({ code: "P0001", message })).toBe(expected);
  });

  it("deja a la comunidad lo que no es propio de Citar", () => {
    expect(
      citeRuleMessage({ code: "P0001", message: "jf_rate_limited" }),
    ).toBeNull();
    expect(
      citeRuleMessage({ code: "42501", message: "jf_duplicate_quote" }),
    ).toBeNull();
  });
});
