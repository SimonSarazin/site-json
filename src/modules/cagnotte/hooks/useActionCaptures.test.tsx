// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import type { Action } from "@communecter/cocolight-api-client";

/** Captures d'une action : le chemin relatif rendu par le serveur devient une adresse affichable. */

vi.mock("@/lib/constant/common", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/constant/common")>()),
  getBaseUrl: () => "https://co.test",
}));

const { useActionCaptures } = await import("./useActionCaptures");

describe("useActionCaptures", () => {
  it("lit le chemin `/upload/…` de chaque capture contre le serveur", async () => {
    const action = {
      id: "a1",
      getCaptures: async () => [{ docId: "d1", url: "/upload/communecter/actions/a1/c.png", name: "c.png" }],
    } as unknown as Action;
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );

    const { result } = renderHook(() => useActionCaptures(action), { wrapper });

    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.data).toEqual([
      { docId: "d1", url: "https://co.test/upload/communecter/actions/a1/c.png", name: "c.png" },
    ]);
  });
});
