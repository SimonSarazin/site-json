// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { createElement, type ReactNode } from "react";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { PoiSearchHost } from "./useResourcesInPerimeterQuery";

const ctx = vi.hoisted(() => ({ entity: null as unknown }));
vi.mock("@/hooks/useCocolight", () => ({ useCocolight: () => ({ entity: ctx.entity }) }));

import { fetchResourceLabels, useResourceLabelsQuery } from "./useResourceLabelsQuery";

const page = (results: unknown[], next?: () => Promise<unknown>) => ({ results, hasNext: Boolean(next), next });
const host = (searchCostum: ReturnType<typeof vi.fn>) => ({ searchCostum }) as unknown as PoiSearchHost;
const wrapper = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client }, children);
};

describe("fetchResourceLabels — nom et établissement des équipements réservés", () => {
  it("aucun identifiant → aucun appel (un $in vide renverrait tous les équipements)", async () => {
    const searchCostum = vi.fn();
    expect((await fetchResourceLabels(host(searchCostum), [])).size).toBe(0);
    expect(searchCostum).not.toHaveBeenCalled();
  });

  it("cherche hors costum, par identifiants triés et dédoublonnés, avec nom et établissement", async () => {
    const searchCostum = vi.fn().mockResolvedValue(page([]));
    await fetchResourceLabels(host(searchCostum), ["b", "a", "b"]);
    expect(searchCostum).toHaveBeenCalledWith(expect.objectContaining({
      notSourceKey: true,
      searchType: ["poi"],
      filters: { _id: { $in: ["a", "b"] } },
      fields: ["collection", "name", "inst_nom"],
    }));
  });

  it("deux « Gymnase » se distinguent par leur établissement ; pages suivies", async () => {
    const searchCostum = vi.fn().mockResolvedValue(
      page([{ id: "g1", serverData: { name: "Gymnase", inst_nom: "Lycée Vue Belle" } }], async () =>
        page([
          { id: "g2", serverData: { name: "Gymnase", inst_nom: "Lycée Evariste de Parny" } },
          { id: "seul", serverData: { name: "Plateau sportif" } },
          { id: "meme", serverData: { name: "GYMNASE", inst_nom: "Gymnase" } },
        ]),
      ),
    );
    const labels = await fetchResourceLabels(host(searchCostum), ["g1", "g2", "seul", "meme"]);
    expect(Object.fromEntries(labels)).toEqual({
      g1: "Gymnase · Lycée Vue Belle",
      g2: "Gymnase · Lycée Evariste de Parny",
      seul: "Plateau sportif",
      meme: "GYMNASE",
    });
  });
});

describe("useResourceLabelsQuery", () => {
  it("échec de la recherche : table vide — le filtre garde le nom du finder", async () => {
    const searchCostum = vi.fn().mockRejectedValue(new Error("réseau"));
    ctx.entity = host(searchCostum);
    const { result } = renderHook(() => useResourceLabelsQuery(["a"]), { wrapper: wrapper() });
    await waitFor(() => expect(searchCostum).toHaveBeenCalled());
    expect(result.current.size).toBe(0);
  });

  it("désactivé ou sans identifiant : aucun appel", () => {
    const searchCostum = vi.fn();
    ctx.entity = host(searchCostum);
    renderHook(() => useResourceLabelsQuery([]), { wrapper: wrapper() });
    renderHook(() => useResourceLabelsQuery(["a"], false), { wrapper: wrapper() });
    expect(searchCostum).not.toHaveBeenCalled();
  });
});
