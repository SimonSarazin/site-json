// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/**
 * De la soumission à la création : une organisation du même nom arrête la création, dans le formulaire
 * standard comme dans celui d'un site qui ne déclare pas de bloc `duplicateCheck`.
 *
 * Vraies configs, vraie garde, vrai `useEntityMutation` ; le rendu du formulaire (`GenericForm`), le SDK
 * et la navigation sont des doublures.
 */

const etat = vi.hoisted(() => ({
  saisie: {} as Record<string, unknown>,
  resultats: [] as unknown[],
  recherches: [] as unknown[],
  creations: [] as Array<Record<string, unknown>>,
}));

const organization = async (payload: Record<string, unknown>) => {
  etat.creations.push(payload);
  return { id: "6a0000000000000000000001", slug: "terracoopa1", serverData: {}, save: async () => {} };
};
const ME = { id: "u1", slug: "moi", organization, costum: async () => ({ organization }) };
const SITE = {
  id: "host",
  slug: "monSite",
  serverData: { slug: "monSite" },
  searchCostum: async (payload: unknown) => {
    etat.recherches.push(payload);
    return { results: etat.resultats, hasNext: false };
  },
};

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock("react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-router")>()),
  useNavigate: () => vi.fn(),
}));
vi.mock("@/hooks/useCocolight", () => ({ useCocolight: () => ({ me: ME, entity: SITE }) }));
vi.mock("@/hooks/useSite", () => ({ useSite: () => ({ config: {} }) }));
vi.mock("@/hooks/useT", () => ({
  useT: () => (k: unknown) => (typeof k === "string" ? k : (k as { fr: string }).fr),
}));
vi.mock("@/modules/formEngine", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/modules/formEngine")>()),
  GenericForm: ({ onSubmit, submitting }: { onSubmit: (v: Record<string, unknown>) => Promise<void>; submitting?: boolean }) => (
    <button type="button" disabled={submitting} onClick={() => void onSubmit(etat.saisie)}>
      soumettre
    </button>
  ),
}));

const { EntityFormModal } = await import("./EntityFormModal");
const { addOrganizationConfig } = await import("./configs/addStandard");
const { loadCostumForm } = await import("./costum/__fixtures__/configCostum");

const TERRACOOPA = { id: "t1", slug: "terracoopa", serverData: { name: "Terracoopa", address: { postalCode: "34090", addressLocality: "Montpellier" } } };
const FORMULAIRES = [
  ["standard", { config: addOrganizationConfig }],
  ["de site, sans bloc", { spec: loadCostumForm("rezo-sante-acteur").spec }],
] as const;

async function soumettre(props: (typeof FORMULAIRES)[number][1], saisie: Record<string, unknown>) {
  etat.saisie = saisie;
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <EntityFormModal {...props} open onOpenChange={() => {}} mode="add" onCreated={() => {}} />
    </QueryClientProvider>,
  );
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "soumettre" }));
  return user;
}

beforeEach(() => {
  etat.resultats = [TERRACOOPA];
  etat.recherches = [];
  etat.creations = [];
});

describe.each(FORMULAIRES)("formulaire %s — organisation du même nom", (_label, props) => {
  it("sans adresse : rien n'est créé avant « Créer quand même »", async () => {
    const user = await soumettre(props, { name: "terracoopa" });
    expect(await screen.findByText("EntityDuplicates.confirm.title")).toBeTruthy();
    expect(etat.creations).toHaveLength(0);

    await user.click(screen.getByRole("button", { name: "EntityDuplicates.confirm.create" }));
    await waitFor(() => expect(etat.creations).toHaveLength(1));
    expect(etat.recherches).toHaveLength(1);
  });

  it("doublon exact : création impossible", async () => {
    await soumettre(props, { name: "Terracoopa", postalCode: "34090", addressLocality: "Montpellier" });
    expect(await screen.findByText("EntityDuplicates.blocked.title")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "EntityDuplicates.confirm.create" })).toBeNull();
    expect(etat.creations).toHaveLength(0);
  });

  it("même nom à un autre code postal, ou nom inconnu : créée sans question", async () => {
    await soumettre(props, { name: "Terracoopa", postalCode: "69001", addressLocality: "Lyon" });
    await waitFor(() => expect(etat.creations).toHaveLength(1));
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("cherche dans tout le réseau, pas seulement sur le site", async () => {
    await soumettre(props, { name: "Terracoopa" });
    await waitFor(() => expect(etat.recherches).toHaveLength(1));
    expect(etat.recherches[0]).toMatchObject({ searchType: ["organizations"], notSourceKey: true });
  });
});
