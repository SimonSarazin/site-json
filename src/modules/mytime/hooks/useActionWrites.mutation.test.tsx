// @vitest-environment jsdom
/**
 * Contrat entre `useActionWrites` et la VRAIE `useMutation` de React Query : l'écriture mise en
 * attente part dans l'effet du hook et doit atteindre `mutationFn` avec le parent enfin lu, pas
 * l'ancien contexte (`project: null`). Deux choses l'assurent aujourd'hui : l'ordre des effets
 * (celui de `useMutation`, `observer.setOptions`, passe avant) et React Query 5, dont `setOptions`
 * met à jour une mutation en cours avant que `mutationFn` parte. Les autres tests du hook simulent
 * les mutations ; celui-ci monte les vraies, pour qu'une mise à jour de React Query qui casserait
 * ce contrat se voie ici.
 */
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { showErrorToast } from "@/lib/toastUtils";
import { useActionWrites } from "./useActionWrites";

vi.mock("@/hooks/useT", () => ({ useT: () => (key: string) => key }));
vi.mock("@/hooks/useCocolight", () => ({ useCocolight: () => ({ api: {}, me: { id: "me" } }) }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("@/lib/toastUtils", () => ({ showErrorToast: vi.fn(), showSuccessToast: vi.fn() }));

/** Lecture du projet simulée ; les mutations, elles, sont les vraies. */
let entity: { data: unknown; isFetched: boolean; isFetching: boolean };
vi.mock("@/modules/cagnotte/hooks/useProjectEntity", () => ({
  useProjectEntity: (id: string | null) => (id ? { ...entity, refetch: vi.fn() } : { data: undefined, isFetched: false, isFetching: false, refetch: vi.fn() }),
}));

let queryClient: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

beforeEach(() => {
  vi.clearAllMocks();
  queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  entity = { data: undefined, isFetched: false, isFetching: true };
});

describe("useActionWrites — vraie useMutation", () => {
  it("l'écriture mise en attente part avec le projet enfin lu, pas avec project: null", async () => {
    const action = { data: {} as Record<string, unknown>, save: vi.fn().mockResolvedValue(undefined), updateStatus: vi.fn() };
    const project = { id: "p1", action: vi.fn().mockResolvedValue(action) };

    const { result, rerender } = renderHook(() => useActionWrites({ parentId: "p1", parentType: "projects" }), { wrapper });
    // Écriture demandée avant que le projet soit lu : elle attend.
    act(() => result.current.run(() => result.current.edit.mutate({ actionId: "a1", updates: { name: "Relire" } })));
    expect(project.action).not.toHaveBeenCalled();

    entity = { data: project, isFetched: true, isFetching: false };
    rerender();

    await waitFor(() => expect(action.save).toHaveBeenCalledTimes(1));
    expect(project.action).toHaveBeenCalledWith({ id: "a1" });
    expect(action.data.name).toBe("Relire");
    expect(showErrorToast).not.toHaveBeenCalled();
  });
});
