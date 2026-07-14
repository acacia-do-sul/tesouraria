// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Money } from "./money";
import { StatusChip } from "./status-chip";

describe("kit — teste-fumaça", () => {
  it("StatusChip renderiza o rótulo", () => {
    render(<StatusChip variant="deve">Deve</StatusChip>);
    expect(screen.getByText("Deve")).toBeInTheDocument();
  });

  it("Money formata centavos em BRL", () => {
    render(<Money centavos={17800} />);
    expect(screen.getByText("R$ 178,00")).toBeInTheDocument();
  });
});
