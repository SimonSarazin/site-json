// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, render, renderHook, within } from "@testing-library/react";
import type { DuplicateCheckSpec } from "./entityModalSpec";

/**
 * La garde s'intercale AVANT la création : elle ne doit ni bloquer une création légitime (réseau
 * en panne, homonyme d'une autre commune), ni proposer de créer ce que le serveur refuserait, ni
 * laisser passer une double soumission pendant sa propre vérification, ni agir pour une modale que
 * l'utilisateur a fermée entre-temps, ni laisser un rejet non capturé quand la création confirmée
 * échoue. La règle elle-même est couverte par `entityDuplicates.test.ts`, le motif par
 * `duplicateSearch.test.ts`.
 */
const ctx = vi.hoisted(() => ({
  searchCostum: vi.fn(),
  entity: null as unknown,
}));
vi.mock("@/hooks/useCocolight", () => ({ useCocolight: () => ({ entity: ctx.entity }) }));
vi.mock("@/hooks/useSite", () => ({
  useSite: () => ({ config: { pages: [{ path: "/lieux", sections: [{ type: "searchProStatic", id: "annuaire", props: { baseParams: { notSourceKey: true } } }] }] } }),
}));
vi.mock("@/hooks/useT", () => ({
  useT: () => (key: string, _fallback?: string, p?: Record<string, unknown>) => (p ? `${key}:${JSON.stringify(p)}` : key),
}));

import { useDuplicateSubmitGuard } from "./useDuplicateSubmitGuard";

const PARAMS: DuplicateCheckSpec = {
  nameField: "name",
  postalCodeField: "postalCode",
  confirmOnSubmit: true,
  search: { types: ["organizations"], from: { page: "/lieux", sectionId: "annuaire" } },
};
const found = (name: string, postalCode: string, id = "p1") => ({ id, slug: id, serverData: { name, address: { postalCode, addressLocality: "ATTIN" } } });
const VALUES = { name: "La Plume à loup", postalCode: "62170" };
const EXACT = { name: "La Plume à Loup", postalCode: "62170", addressLocality: "ATTIN" };
const mountGuard = (params: DuplicateCheckSpec | undefined = PARAMS) =>
  renderHook(({ open }) => useDuplicateSubmitGuard(params, open), { initialProps: { open: true } });
/** Soumet, puis rend la boîte que la garde a ouverte (ou rien). */
async function submit(guard: ReturnType<typeof mountGuard>, values: Record<string, unknown>, proceed = vi.fn().mockResolvedValue(undefined)) {
  let intercepted = false;
  await act(async () => { intercepted = await guard.result.current.intercept(values, proceed); });
  guard.rerender({ open: true });
  return { intercepted, proceed, box: render(<>{guard.result.current.confirmDialog}</>) };
}

beforeEach(() => {
  ctx.searchCostum = vi.fn().mockResolvedValue({ results: [found("La Plume à Loup", "62170")] });
  ctx.entity = { searchCostum: (...a: unknown[]) => ctx.searchCostum(...a) };
});

describe("useDuplicateSubmitGuard", () => {
  it("sans paramètres, ou confirmOnSubmit absent : n'intercepte pas et ne cherche pas", async () => {
    for (const params of [undefined, { ...PARAMS, confirmOnSubmit: false }, { ...PARAMS, postalCodeField: undefined }]) {
      const { result } = renderHook(() => useDuplicateSubmitGuard(params, true));
      let intercepted = true;
      await act(async () => { intercepted = await result.current.intercept(VALUES, vi.fn()); });
      expect(intercepted).toBe(false);
    }
    expect(ctx.searchCostum).not.toHaveBeenCalled();
  });

  it("cherche les fiches de MÊME NOM dans le périmètre, sans terme de recherche", async () => {
    await submit(mountGuard(), VALUES);
    expect(ctx.searchCostum).toHaveBeenCalledTimes(1);
    const payload = ctx.searchCostum.mock.calls[0][0];
    expect(payload).toMatchObject({ name: "", searchType: ["organizations"], notSourceKey: true, indexMin: 0, indexStep: 50 });
    expect(payload.filters.$or.$and).toEqual([{ name: { $regex: expect.stringMatching(/^\^.*\$$/) } }]);
  });

  it("même nom et même code postal : arrête la création et montre la fiche, avec un lien vers elle", async () => {
    const { intercepted, proceed, box } = await submit(mountGuard(), VALUES);
    expect(intercepted).toBe(true);
    expect(proceed).not.toHaveBeenCalled();
    expect(box.getByText("EntityDuplicates.confirm.title")).toBeTruthy();
    const row = within(box.getByRole("listitem"));
    expect(row.getByText("La Plume à Loup")).toBeTruthy();
    expect(row.getByText("62170 ATTIN")).toBeTruthy();
    expect(row.getByText("EntityDuplicates.hint.sameNameSamePostalCode")).toBeTruthy();
    const link = row.getByRole("link");
    expect(link.getAttribute("href")).toBe("/profil/p1");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(box.getByText("EntityDuplicates.confirm.create")).toBeTruthy();
  });

  it("doublon exact d'une organisation : bloqué — la fiche et le retour, jamais « Créer quand même »", async () => {
    const { intercepted, proceed, box } = await submit(mountGuard(), EXACT);
    expect(intercepted).toBe(true);
    expect(box.getByText("EntityDuplicates.blocked.title")).toBeTruthy();
    expect(box.getByRole("link").getAttribute("href")).toBe("/profil/p1");
    expect(box.queryByText("EntityDuplicates.confirm.create")).toBeNull();
    await act(async () => { box.getByText("EntityDuplicates.confirm.cancel").click(); });
    expect(proceed).not.toHaveBeenCalled();
  });

  it("le même doublon, pour un type que le serveur laisse créer : confirmation", async () => {
    const { box } = await submit(mountGuard({ ...PARAMS, search: { ...PARAMS.search, types: ["poi"] } }), EXACT);
    expect(box.getByText("EntityDuplicates.confirm.title")).toBeTruthy();
    expect(box.getByText("EntityDuplicates.confirm.create")).toBeTruthy();
  });

  it("sans adresse saisie : la fiche de même nom demande confirmation", async () => {
    const { intercepted, box } = await submit(mountGuard(), { name: "la plume a loup", postalCode: "" });
    expect(intercepted).toBe(true);
    expect(box.getByText("EntityDuplicates.confirm.title")).toBeTruthy();
  });

  it("beaucoup d'homonymes : cinq lignes, et le nombre des autres", async () => {
    ctx.searchCostum.mockResolvedValue({ results: Array.from({ length: 8 }, (_, i) => found("La Plume à Loup", "62170", `p${i}`)) });
    const { box } = await submit(mountGuard(), VALUES);
    expect(box.getAllByRole("listitem")).toHaveLength(5);
    expect(box.getByText('EntityDuplicates.confirm.description:{"count":8}')).toBeTruthy();
    expect(box.getByText('EntityDuplicates.confirm.more:{"count":3}')).toBeTruthy();
  });

  it("nom seulement approchant rendu par le serveur : pas de boîte", async () => {
    ctx.searchCostum.mockResolvedValue({ results: [found("La Plume à Loup d'Attin", "62170")] });
    const { intercepted } = await submit(mountGuard(), VALUES);
    expect(intercepted).toBe(false);
  });

  it("homonyme d'une AUTRE commune : pas de confirmation", async () => {
    ctx.searchCostum.mockResolvedValue({ results: [found("La Plume à Loup", "59000")] });
    const { result } = mountGuard();
    let intercepted = true;
    await act(async () => { intercepted = await result.current.intercept(VALUES, vi.fn()); });
    expect(intercepted).toBe(false);
  });

  it("homonyme exact ANCIEN, hors de la première page : trouvé en lisant les pages suivantes (3 au plus)", async () => {
    const page3 = { results: [found("La Plume à Loup", "62170", "vieux")], hasNext: true, next: vi.fn() };
    const page2 = { results: [found("La Plume d'or", "75011", "b")], hasNext: true, next: vi.fn().mockResolvedValue(page3) };
    ctx.searchCostum.mockResolvedValue({ results: [found("Plume", "13000", "a")], hasNext: true, next: vi.fn().mockResolvedValue(page2) });
    const { result } = mountGuard();
    let intercepted = false;
    await act(async () => { intercepted = await result.current.intercept(VALUES, vi.fn()); });
    expect(intercepted).toBe(true);
    expect(page3.next).not.toHaveBeenCalled(); // plafond : pas de quatrième page
  });

  it("recherche en échec : la création se poursuit (alerte non bloquante)", async () => {
    ctx.searchCostum.mockRejectedValue(new Error("réseau"));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { result } = mountGuard();
    let intercepted = true;
    await act(async () => { intercepted = await result.current.intercept(VALUES, vi.fn()); });
    expect(intercepted).toBe(false);
    expect(result.current.checking).toBe(false);
    warn.mockRestore();
  });

  it("`checking` est vrai pendant la vérification (le bouton de soumission reste désactivé)", async () => {
    let release: (v: unknown) => void = () => undefined;
    ctx.searchCostum.mockReturnValue(new Promise((r) => { release = r; }));
    const { result } = mountGuard();
    let pending: Promise<boolean> = Promise.resolve(false);
    act(() => { pending = result.current.intercept(VALUES, vi.fn()); });
    expect(result.current.checking).toBe(true);
    await act(async () => { release({ results: [] }); await pending; });
    expect(result.current.checking).toBe(false);
  });

  it("modale FERMÉE pendant la vérification : soumission abandonnée — ni confirmation, ni création", async () => {
    for (const results of [[found("La Plume à Loup", "62170")], []]) {
      let release: (v: unknown) => void = () => undefined;
      ctx.searchCostum.mockReturnValue(new Promise((r) => { release = r; }));
      const { result, rerender } = mountGuard();
      const proceed = vi.fn();
      let pending: Promise<boolean> = Promise.resolve(false);
      act(() => { pending = result.current.intercept(VALUES, proceed); });
      rerender({ open: false });
      let intercepted = false;
      await act(async () => { release({ results }); intercepted = await pending; });
      // `true` = « pris en charge » : l'appelant ne doit PAS enchaîner sur la création.
      expect(intercepted).toBe(true);
      expect(proceed).not.toHaveBeenCalled();
      const { queryByText } = render(<>{result.current.confirmDialog}</>);
      expect(queryByText("EntityDuplicates.confirm.title")).toBeNull();
    }
  });

  it("modale DÉMONTÉE pendant la vérification (hôte à montage conditionnel) : soumission abandonnée", async () => {
    for (const results of [[found("La Plume à Loup", "62170")], []]) {
      let release: (v: unknown) => void = () => undefined;
      ctx.searchCostum.mockReturnValue(new Promise((r) => { release = r; }));
      const { result, unmount } = mountGuard();
      const proceed = vi.fn();
      let pending: Promise<boolean> = Promise.resolve(false);
      act(() => { pending = result.current.intercept(VALUES, proceed); });
      unmount();
      release({ results });
      expect(await pending).toBe(true);
      expect(proceed).not.toHaveBeenCalled();
    }
  });

  it("créer quand même relance la création ; un échec de création est capturé (pas de rejet non géré)", async () => {
    const { proceed, box } = await submit(mountGuard(), VALUES, vi.fn().mockRejectedValue(new Error("création refusée")));
    await act(async () => { box.getByText("EntityDuplicates.confirm.create").click(); });
    expect(proceed).toHaveBeenCalledTimes(1);
  });

  it("revenir au formulaire ne crée rien, et une seconde soumission redemande confirmation", async () => {
    const guard = mountGuard();
    const { proceed, box } = await submit(guard, VALUES);
    await act(async () => { box.getByText("EntityDuplicates.confirm.cancel").click(); });
    box.unmount();
    expect(proceed).not.toHaveBeenCalled();
    let again = false;
    await act(async () => { again = await guard.result.current.intercept(VALUES, proceed); });
    expect(again).toBe(true);
  });

  it("sous le seuil de caractères : n'intercepte pas", async () => {
    const { result } = mountGuard();
    let intercepted = true;
    await act(async () => { intercepted = await result.current.intercept({ name: "La", postalCode: "62170" }, vi.fn()); });
    expect(intercepted).toBe(false);
    expect(ctx.searchCostum).not.toHaveBeenCalled();
  });
});
