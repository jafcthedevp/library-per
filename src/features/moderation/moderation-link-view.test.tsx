import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ModerationLinkView } from "@/features/moderation/moderation-link-view";

describe("ModerationLinkView", () => {
  it("con pendientes muestra el número y lo dice en su nombre", () => {
    render(<ModerationLinkView count={3} />);
    const link = screen.getByRole("link", { name: "Moderación, 3 pendientes" });
    expect(link).toHaveTextContent("Moderación · 3");
    expect(link).toHaveAttribute("href", "/es/estudio/moderacion");
  });

  it("sin pendientes o sin el número, solo el nombre", () => {
    const { rerender } = render(<ModerationLinkView count={0} />);
    expect(screen.getByRole("link", { name: "Moderación" })).toHaveTextContent(
      "Moderación",
    );
    rerender(<ModerationLinkView count={null} />);
    expect(screen.getByRole("link", { name: "Moderación" })).toHaveTextContent(
      "Moderación",
    );
  });
});
