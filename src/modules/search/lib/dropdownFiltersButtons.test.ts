import { describe, it, expect } from "vitest";
import { buttonFilterChoices, partitionDropdownFilters } from "./dropdownFilters";

describe("partitionDropdownFilters", () => {
  it("garde dans la barre tout filtre sans `display` (rendu historique)", () => {
    const f = [{ id: "a" }, { id: "b", display: "dropdown" as const }];
    expect(partitionDropdownFilters(f)).toEqual({ bar: f, buttons: [] });
  });

  it("sort les filtres `display: \"buttons\"` de la barre, ordre conservé", () => {
    const a = { id: "a" };
    const b = { id: "b", display: "buttons" as const };
    const c = { id: "c", display: "buttons" as const };
    expect(partitionDropdownFilters([b, a, c])).toEqual({ bar: [a], buttons: [b, c] });
  });
});

describe("buttonFilterChoices", () => {
  const t = (v: unknown) => (typeof v === "string" ? v : (v as { fr: string }).fr);
  const options = [
    { id: "acteurs", value: "organizations", label: { fr: "Acteurs", en: "Actors" } },
    { id: "projets", value: "projects", label: { fr: "Projets", en: "Projects" } },
  ];

  it("met « Tous » (id vide) en tête, puis les options dans l'ordre", () => {
    expect(buttonFilterChoices({ allLabel: { fr: "Tous", en: "All" }, options }, t, "Repli")).toEqual([
      { id: "", label: "Tous" },
      { id: "acteurs", label: "Acteurs" },
      { id: "projets", label: "Projets" },
    ]);
  });

  it("utilise le libellé de repli sans `allLabel`", () => {
    expect(buttonFilterChoices({ options }, t, "Tout")[0]).toEqual({ id: "", label: "Tout" });
  });
});
