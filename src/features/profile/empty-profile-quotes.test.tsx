import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { es } from "@/lib/i18n/dictionaries/es";
import type { Viewer } from "@/lib/domain/types";
import { ANONYMOUS, member } from "@/test/community";
import { renderSettled } from "@/test/render-settled";
import { EmptyProfileQuotes } from "@/features/profile/empty-profile-quotes";

async function renderFor(viewer: Viewer) {
  await renderSettled(
    <EmptyProfileQuotes
      texts={es.profile}
      profileId="lucia"
      viewerState={Promise.resolve({ viewer, likedQuoteIds: [] })}
    />,
  );
}

describe("Perfil sin Quotes", () => {
  it("a su dueño le dice cómo publicar el primero", async () => {
    await renderFor(member({ id: "lucia" }));
    expect(
      screen.getByText(/Todavía no publicaste ningún Quote\. Selecciona/u),
    ).toBeInTheDocument();
  });

  it("a los demás, que todavía no publicó", async () => {
    await renderFor(ANONYMOUS);
    expect(
      screen.getByText("Todavía no publicó ningún Quote."),
    ).toBeInTheDocument();
  });
});
