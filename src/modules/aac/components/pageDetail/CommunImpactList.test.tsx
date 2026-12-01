// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { CommunSectionNavContext } from "../../hooks/useCommunSectionNav";
import { CommunImpactList } from "./CommunImpactList";

vi.mock("@/hooks/useT", () => ({ useT: () => (key: string) => key }));
vi.mock("@/hooks/useLoadNamespace", () => ({ useLoadNamespace: () => {} }));

describe("CommunImpactList", () => {
  it("rend un libellé et une valeur par indicateur, dans l'ordre reçu", () => {
    render(
      <CommunImpactList
        isLoading={false}
        items={[
          { id: "structures", value: 2 },
          { id: "people", value: 7 },
        ]}
      />
    );

    const termes = screen.getAllByRole("term").map((el) => el.textContent);
    expect(termes).toEqual([
      "editorial.detail.impactIndicators.structures",
      "editorial.detail.impactIndicators.people",
    ]);
    expect(screen.getAllByRole("definition").map((el) => el.textContent)).toEqual(["2", "7"]);
  });

  it("sans indicateur : le message vide", () => {
    render(<CommunImpactList isLoading={false} items={[]} />);

    expect(screen.getByText("editorial.detail.impactIndicators.empty")).toBeTruthy();
  });

  it("en chargement : un squelette, ni valeur ni message vide", () => {
    const { container } = render(<CommunImpactList isLoading items={[{ id: "people", value: 3 }]} />);

    expect(container.querySelector("[aria-busy='true']")).not.toBeNull();
    expect(screen.queryByRole("definition")).toBeNull();
    expect(screen.queryByText("editorial.detail.impactIndicators.empty")).toBeNull();
  });

  it("une valeur avec section y mène par la navigation de l'interface", () => {
    const showSection = vi.fn();
    render(
      <CommunSectionNavContext.Provider value={showSection}>
        <CommunImpactList
          isLoading={false}
          items={[
            { id: "people", value: 4 },
            { id: "volunteers", value: 3, sectionId: "contributeurs" },
          ]}
        />
      </CommunSectionNavContext.Provider>
    );

    // Seule la valeur munie d'une section est un bouton.
    const boutons = screen.getAllByRole("button");
    expect(boutons).toHaveLength(1);
    fireEvent.click(boutons[0]);
    expect(showSection).toHaveBeenCalledWith("contributeurs");
  });
});
