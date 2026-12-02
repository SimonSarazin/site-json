// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import type { Organization } from "@communecter/cocolight-api-client";
import type { AdminOrganization } from "@/modules/cagnotte/hooks/useUserAdminOrganizations";

/**
 * Ce qui est verrouillé ici : chacun des trois états « rien à montrer » (chargement, aucune
 * orga, aucun résultat) a son propre rendu, la recherche n'apparaît que si la liste est trop
 * longue pour se lire d'un coup, et une organisation absente peut être créée sur place.
 */

vi.mock("@/hooks/useT", () => ({
  useT: () => (key: string, fallback?: string) => fallback ?? key,
}));

// La requête des organisations est la frontière : le sélecteur n'en lit que le type et la conversion.
vi.mock("@/modules/profil/hooks/useMembershipQuery", () => ({ useUserOrganizations: vi.fn() }));

const CREEE = { id: "org-new", data: { name: "Fondation Nouvelle", slug: "fondationNouvelle" } } as unknown as Organization;

// Le formulaire : une doublure qui crée, ou se ferme, au clic.
vi.mock("./ContributorOrganizationModal", () => ({
  default: ({ name, onOpenChange, onCreated }: {
    name: string;
    onOpenChange: (open: boolean) => void;
    onCreated: (organization: Organization) => void;
  }) => (
    <div role="dialog" aria-label="creation">
      <p data-testid="nom-seme">{name}</p>
      <button type="button" onClick={() => { onOpenChange(false); onCreated(CREEE); }}>valider</button>
      <button type="button" onClick={() => onOpenChange(false)}>annuler</button>
    </div>
  ),
}));

const { CagnotteOrganizationPicker, ORG_SEARCH_THRESHOLD } = await import("./CagnotteOrganizationPicker");

const NOT_ADMIN = "PaymentConfigPage.orgPicker.notAdminTitle";
const NO_MATCH = "PaymentConfigPage.orgPicker.noMatch";
const boutonCreer = () => screen.getByRole("button", { name: "PaymentConfigPage.orgPicker.createButton" });
const ouvrirCreation = async () => {
  fireEvent.click(boutonCreer());
  return screen.findByRole("dialog", { name: "creation" });
};

function makeOrgs(names: string[]): AdminOrganization[] {
  return names.map((name, i) => ({ id: `org-${i}`, name }));
}

const FEW = makeOrgs(["Fédération des CAE", "Coopérative Alpha", "Asso Beta"]);
const MANY = makeOrgs([
  "Fédération des CAE",
  "Coopérative Alpha",
  ...Array.from({ length: ORG_SEARCH_THRESHOLD }, (_, i) => `Structure ${i + 1}`),
]);

function renderPicker(over: Partial<Parameters<typeof CagnotteOrganizationPicker>[0]> = {}) {
  const onSelect = vi.fn();
  const onCreated = vi.fn();
  const view = render(
    <CagnotteOrganizationPicker
      organizations={FEW}
      isLoading={false}
      selectedId=""
      onSelect={onSelect}
      onCreated={onCreated}
      {...over}
    />
  );
  return { onSelect, onCreated, ...view };
}

describe("CagnotteOrganizationPicker", () => {
  it("pendant le chargement, affiche des squelettes et non « pas admin »", () => {
    const { container } = renderPicker({ organizations: [], isLoading: true });
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(screen.queryByText(NOT_ADMIN)).toBeNull();
  });

  it("sans aucune orga administrée, affiche « pas admin »", () => {
    renderPicker({ organizations: [] });
    expect(screen.getByText(NOT_ADMIN)).toBeTruthy();
    expect(screen.queryAllByRole("radio")).toHaveLength(0);
  });

  it("liste courte : toutes les orgas visibles, pas de recherche", () => {
    renderPicker();
    expect(screen.queryByRole("searchbox")).toBeNull();
    expect(screen.getAllByRole("radio")).toHaveLength(FEW.length);
  });

  it("liste longue : le champ de recherche apparaît", () => {
    renderPicker({ organizations: MANY });
    expect(screen.getByRole("searchbox")).toBeTruthy();
    expect(screen.getAllByRole("radio")).toHaveLength(MANY.length);
  });

  it("la recherche ignore casse et accents", () => {
    renderPicker({ organizations: MANY });
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "FEDERATION" } });
    const radios = screen.getAllByRole("radio");
    expect(radios).toHaveLength(1);
    expect(screen.getByRole("radio", { name: /Fédération des CAE/ })).toBeTruthy();
  });

  it("un terme sans résultat dit « aucun résultat », pas « pas admin »", () => {
    renderPicker({ organizations: MANY });
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzz" } });
    expect(screen.getByText(NO_MATCH)).toBeTruthy();
    expect(screen.queryByText(NOT_ADMIN)).toBeNull();
    expect(screen.queryAllByRole("radio")).toHaveLength(0);
  });

  it("l'orga choisie reste visible quand le terme l'exclut", () => {
    renderPicker({ organizations: MANY, selectedId: "org-1" });
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "federation" } });
    expect(screen.getByRole("radio", { name: /Coopérative Alpha/ })).toBeTruthy();
    expect(screen.getByRole("radio", { name: /Fédération des CAE/ })).toBeTruthy();
    expect(screen.getAllByRole("radio")).toHaveLength(2);
  });

  it("un clic sur une carte transmet l'orga", () => {
    const { onSelect } = renderPicker();
    fireEvent.click(screen.getByRole("radio", { name: /Asso Beta/ }));
    expect(onSelect).toHaveBeenCalledWith(FEW[2]);
  });
});

describe("CagnotteOrganizationPicker — création d'une organisation absente", () => {
  it("est proposée sans aucune orga administrée, avec une liste, et sur une recherche sans résultat", () => {
    const { unmount } = renderPicker({ organizations: [] });
    expect(boutonCreer()).toBeTruthy();
    unmount();

    const liste = renderPicker();
    expect(boutonCreer()).toBeTruthy();
    liste.unmount();

    renderPicker({ organizations: MANY });
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzz" } });
    expect(boutonCreer()).toBeTruthy();
  });

  it("n'est pas proposée pendant le chargement : la liste peut encore contenir l'organisation", () => {
    renderPicker({ organizations: [], isLoading: true });
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("le formulaire ne s'ouvre qu'au clic, avec le nom cherché", async () => {
    renderPicker({ organizations: MANY });
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "  Fondation Nouvelle " } });
    await ouvrirCreation();
    expect(screen.getByTestId("nom-seme").textContent).toBe("Fondation Nouvelle");
  });

  it("l'organisation créée est rendue à l'appelant, le formulaire se ferme et la recherche s'efface", async () => {
    const { onCreated, onSelect } = renderPicker({ organizations: MANY });
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "fondation" } });
    await ouvrirCreation();
    fireEvent.click(screen.getByRole("button", { name: "valider" }));

    expect(onCreated).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ id: "org-new", name: "Fondation Nouvelle", slug: "fondationNouvelle" }),
    );
    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect((screen.getByRole("searchbox") as HTMLInputElement).value).toBe("");
  });

  it("annuler ferme le formulaire sans rien créer, et rend le focus au bouton", async () => {
    const { onCreated } = renderPicker();
    await ouvrirCreation();
    fireEvent.click(screen.getByRole("button", { name: "annuler" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onCreated).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(document.activeElement).toBe(boutonCreer()));
  });
});
