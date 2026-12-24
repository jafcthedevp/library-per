import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { es } from "@/lib/i18n/dictionaries/es";
import { limitedList } from "@/test/builders";
import { communityValue } from "@/test/community";
import { renderSettled } from "@/test/render-settled";
import { CommentsSheet } from "@/features/comments/comments-sheet";

vi.mock("next/navigation", () => ({
  usePathname: () => "/es/quotes/q-1/comentarios",
  useSearchParams: () => new URLSearchParams(),
}));

async function renderSheet(contextNotice: string | null) {
  await renderSettled(
    <CommentsSheet
      contextText="Una frase."
      contextNotice={contextNotice}
      texts={es.comments}
      art={{ category: "Romance", coverColor: "#3A1F24", number: 1 }}
      closeHref="/quotes"
      bookSlug="mi-libro"
      comments={limitedList([])}
      threads={limitedList([])}
      community={communityValue({ target: { kind: "quote", quoteId: "q-1" } })}
    />,
  );
}

describe("CommentsSheet", () => {
  it("muestra el aviso sobre el texto comentado cuando lo hay", async () => {
    await renderSheet("No encontramos este fragmento.");
    expect(screen.getByText("No encontramos este fragmento.")).toBeVisible();
  });

  it("sin aviso solo muestra el texto", async () => {
    await renderSheet(null);
    expect(
      screen.queryByText("No encontramos este fragmento."),
    ).not.toBeInTheDocument();
  });
});
