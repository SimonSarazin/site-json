// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { CompactSelect } from "./CompactSelect";

// Vrai Select Radix, sans la doublure de `tests/mocks/select` : c'est lui qui refuse
// une option de valeur vide, et il monte ses options dès le rendu, menu fermé.
describe("CompactSelect", () => {
  const options = [
    { value: "", label: "Sans état" },
    { value: "En cours", label: "En cours" },
  ];

  it("rend une option de valeur vide venue des données, sans « Tous »", () => {
    render(<CompactSelect aria-label="état" value="" onChange={vi.fn()} options={options} />);
    expect(screen.getByRole("combobox", { name: "état" })).toHaveTextContent("Sans état");
  });

  it("avec « Tous » de valeur vide, l'option vide est écartée et « Tous » s'affiche", () => {
    render(<CompactSelect aria-label="état" value="" onChange={vi.fn()} options={options} all={{ value: "", label: "Tous" }} />);
    expect(screen.getByRole("combobox", { name: "état" })).toHaveTextContent("Tous");
  });

  it("affiche l'option choisie", () => {
    render(<CompactSelect aria-label="état" value="En cours" onChange={vi.fn()} options={options} all={{ value: "", label: "Tous" }} />);
    expect(screen.getByRole("combobox", { name: "état" })).toHaveTextContent("En cours");
  });
});
