// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { TOOLS_CATALOG_QUERY_KEYS } from "@/modules/toolsCatalog/constants/queryKeys";

const COMMUN = "67d00cc8f0ce2514cc1b3ec7";
const PROPS = { formId: "usage1", step: "etape", finderPath: "answers.etape.finder" };

const form = { toolsCatalog: vi.fn(), getToolUsers: vi.fn() };
const api = { form: vi.fn() };
vi.mock("@/hooks/useCocolight", () => ({ useCocolight: () => ({ api, loading: false }) }));

let usageFormId: string | undefined;
vi.mock("@/hooks/useSite", () => ({
  useSite: () => ({
    config: {
      aac: { detail: { usageFormId } },
      pages: [{ sections: [{ type: "toolsCatalog", props: PROPS }] }],
    },
  }),
}));

const { useCommunDeclaredPlaces } = await import("./useCommunDeclaredPlaces");

const tool = (id: string, communId: string) => ({
  id,
  normalizedName: id,
  communId,
  criteriaIds: [`c-${id}`],
  inputKeys: [`i-${id}`],
});

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, ...renderHook(() => useCommunDeclaredPlaces(COMMUN), { wrapper }) };
}

beforeEach(() => {
  usageFormId = "usage1";
  form.toolsCatalog.mockReset();
  form.getToolUsers.mockReset();
  api.form.mockReset().mockResolvedValue(form);
});

describe("useCommunDeclaredPlaces", () => {
  it("lit tout le catalogue, puis les lieux des seuls outils rattachés au commun", async () => {
    form.toolsCatalog
      .mockResolvedValueOnce({ results: [tool("zoom", ""), tool("opaga", COMMUN)], count: { total: 3 } })
      .mockResolvedValueOnce({ results: [tool("opaga2", COMMUN)], count: { total: 3 } });
    form.getToolUsers.mockImplementation(({ normalizedName }: { normalizedName: string }) =>
      Promise.resolve(
        normalizedName === "opaga"
          ? [{ placeId: "org1", placeName: "OPTEOS" }]
          : [{ placeId: "org1", placeName: "OPTEOS" }, { placeId: "org2", placeName: "Coopaname" }]
      )
    );

    const { result } = setup();
    await waitFor(() => expect(result.current).toHaveLength(2));

    expect(form.toolsCatalog.mock.calls.map(([p]) => p.indexMin)).toEqual([0, 2]);
    expect(form.getToolUsers).toHaveBeenCalledTimes(2);
    expect(form.getToolUsers).toHaveBeenCalledWith({
      step: PROPS.step,
      finderPath: PROPS.finderPath,
      criteriaIds: ["c-opaga"],
      inputKeys: ["i-opaga"],
      normalizedName: "opaga",
    });
    expect(result.current.map((p) => p.id)).toEqual(["org1", "org2"]);
  });

  it("sans formulaire d'usage déclaré, aucune requête", async () => {
    usageFormId = undefined;
    const { result } = setup();
    expect(result.current).toEqual([]);
    expect(api.form).not.toHaveBeenCalled();
  });

  it("est relu après une réponse au formulaire (`TOOL_USERS_PREFIX`)", async () => {
    form.toolsCatalog.mockResolvedValue({ results: [tool("opaga", COMMUN)], count: { total: 1 } });
    form.getToolUsers.mockResolvedValueOnce([]).mockResolvedValue([{ placeId: "org1", placeName: "OPTEOS" }]);

    const { client, result } = setup();
    await waitFor(() => expect(form.getToolUsers).toHaveBeenCalledTimes(1));
    await client.invalidateQueries({ queryKey: TOOLS_CATALOG_QUERY_KEYS.TOOL_USERS_PREFIX });
    await waitFor(() => expect(result.current).toEqual([{ id: "org1", name: "OPTEOS" }]));
  });
});
