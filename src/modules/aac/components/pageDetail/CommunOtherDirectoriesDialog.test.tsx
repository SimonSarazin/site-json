// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import type { AacAdminHost } from "@communecter/cocolight-api-client";

/**
 * « Publier dans d'autres annuaires » : une case par porteur administré, cochée d'après la réponse ;
 * n'enregistre que ce qui change — une case cochée publie, une case décochée retire (`notselected`).
 */

vi.mock("@/hooks/useT", () => ({
  useT: () => (key: string, fallback?: string) => fallback ?? key,
}));
vi.mock("@/hooks/useLoadNamespace", () => ({ useLoadNamespace: () => {} }));

const { CommunOtherDirectoriesDialog } = await import("./CommunOtherDirectoriesDialog");

const CAE = "677e7e13bd08b2478f5f5314";
const TIERS_LIEUX = "5ec3b895690864db108b46b8";

const HOSTS: AacAdminHost[] = [
  {
    id: CAE,
    type: "organizations",
    name: "Fédération des CAE",
    slug: "federationDesCae",
    profilThumbImageUrl: null,
    forms: [{ id: "677e7e389058e31575550ac8", name: "Appel à communs des CAE" }],
  },
  {
    id: TIERS_LIEUX,
    type: "organizations",
    name: "Tiers-lieux",
    slug: "navigatorDesTierslieux",
    profilThumbImageUrl: "/upload/communecter/organizations/x/thumb/profil-resized.png",
    forms: [{ id: "6438366673d20a0de1533c77", name: "Appel à commun des tiers lieux" }],
  },
];

const CHOOSE = { [CAE]: { value: "selected", type: "organizations", name: "Fédération des CAE" } };

function poser(over: Partial<Parameters<typeof CommunOtherDirectoriesDialog>[0]> = {}) {
  const onSave = vi.fn();
  const onClose = vi.fn();
  render(
    <CommunOtherDirectoriesDialog hosts={HOSTS} choose={CHOOSE} isPending={false} onSave={onSave} onClose={onClose} {...over} />
  );
  return { onSave, onClose };
}

const caseDe = (nom: string) => screen.getByRole("checkbox", { name: new RegExp(nom) });
const enregistrer = () => screen.getByRole("button", { name: "detail.otherDirectories.save" });

describe("CommunOtherDirectoriesDialog", () => {
  it("liste les porteurs avec leurs appels, cochés d'après la réponse", () => {
    poser();
    expect(caseDe("Fédération des CAE")).toHaveAttribute("data-state", "checked");
    expect(caseDe("Tiers-lieux")).toHaveAttribute("data-state", "unchecked");
    expect(screen.getByText("Appel à commun des tiers lieux")).toBeInTheDocument();
  });

  it("« Enregistrer » reste désactivé tant que rien ne change", () => {
    poser();
    expect(enregistrer()).toBeDisabled();
    fireEvent.click(caseDe("Tiers-lieux"));
    expect(enregistrer()).toBeEnabled();
    fireEvent.click(caseDe("Tiers-lieux"));
    expect(enregistrer()).toBeDisabled();
  });

  it("n'envoie que les changements : publier l'un, retirer l'autre", () => {
    const { onSave } = poser();
    fireEvent.click(caseDe("Tiers-lieux"));
    fireEvent.click(caseDe("Fédération des CAE"));
    fireEvent.click(enregistrer());
    expect(onSave).toHaveBeenCalledWith({ [TIERS_LIEUX]: "selected", [CAE]: "notselected" });
  });

  it("pendant l'enregistrement : cases figées et pas de fermeture par « Annuler »", () => {
    poser({ isPending: true });
    expect(caseDe("Tiers-lieux")).toBeDisabled();
    expect(screen.getByRole("button", { name: "detail.otherDirectories.cancel" })).toBeDisabled();
    expect(enregistrer()).toBeDisabled();
  });
});
