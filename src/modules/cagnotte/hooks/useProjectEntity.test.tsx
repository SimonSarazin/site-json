// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

/** Cache de l'entité projet : un échec est relu à la prochaine ouverture, un succès est gardé. */

const mocks = vi.hoisted(() => ({ project: vi.fn() }));

vi.mock("@/hooks/useCocolight", () => ({ useCocolight: () => ({ api: {}, me: { id: "u1", project: mocks.project } }) }));

const { useProjectEntity } = await import("./useProjectEntity");

let queryClient: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

describe("useProjectEntity", () => {
  it("projet non résolu : relu au montage suivant", async () => {
    mocks.project.mockRejectedValueOnce(new Error("réseau")).mockResolvedValueOnce({ id: "p1" });

    const first = renderHook(() => useProjectEntity("p1"), { wrapper });
    await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
    expect(first.result.current.data).toBeNull();
    first.unmount();

    const second = renderHook(() => useProjectEntity("p1"), { wrapper });
    await waitFor(() => expect(second.result.current.data).toEqual({ id: "p1" }));
  });

  it("projet résolu : gardé en cache, pas de nouvelle lecture", async () => {
    mocks.project.mockResolvedValue({ id: "p1" });

    const first = renderHook(() => useProjectEntity("p1"), { wrapper });
    await waitFor(() => expect(first.result.current.data).toEqual({ id: "p1" }));
    first.unmount();

    const second = renderHook(() => useProjectEntity("p1"), { wrapper });
    expect(second.result.current.data).toEqual({ id: "p1" });
    expect(mocks.project).toHaveBeenCalledTimes(1);
  });
});
