import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { QuotesFrame } from "@/features/quotes/quotes-frame";

const route = vi.hoisted((): { pathname: string; segment: string | null } => ({
  pathname: "/es/quotes",
  segment: null,
}));
vi.mock("next/navigation", () => ({
  usePathname: () => route.pathname,
  useSelectedLayoutSegment: () => route.segment,
}));

function renderAt(pathname: string, segment: string | null) {
  Object.assign(route, { pathname, segment });
  render(
    <QuotesFrame panel={<p>Panel</p>}>
      <p>Página</p>
    </QuotesFrame>,
  );
}

describe("QuotesFrame", () => {
  it("abiertos desde el feed, los comentarios van junto a la página", () => {
    renderAt("/es/quotes/q-1/comentarios", "(.)q-1");
    expect(screen.getByText("Página")).toBeInTheDocument();
    expect(screen.getByText("Panel")).toBeInTheDocument();
  });

  it("con la dirección directa no hay panel", () => {
    renderAt("/es/quotes/q-1/comentarios", null);
    expect(screen.queryByText("Panel")).not.toBeInTheDocument();
  });

  it("al ir a otra página, lo que Next conserva en el hueco no se muestra", () => {
    renderAt("/es/quotes/siguiendo", "(.)q-1");
    expect(screen.queryByText("Panel")).not.toBeInTheDocument();
  });
});
