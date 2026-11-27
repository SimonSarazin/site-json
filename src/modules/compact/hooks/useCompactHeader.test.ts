// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";

/** Pastilles en échec : signalées à l'en-tête, journalisées une fois par erreur. */

const mocks = vi.hoisted(() => ({ results: [] as { data: unknown; error: Error | null }[] }));

vi.mock("@/hooks/useCocolight", () => ({ useCocolight: () => ({ api: {}, loading: false, me: { id: "u1" } }) }));
vi.mock("@/hooks/useMutationWithToast", () => ({ useMutationWithToast: () => ({}) }));
vi.mock("@tanstack/react-query", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-query")>()),
  useQueries: () => mocks.results,
}));

const { useCompactHeader } = await import("./useCompactHeader");

const ok = { data: null, error: null };

afterEach(() => vi.restoreAllMocks());

describe("useCompactHeader — pastille en échec", () => {
  it("message à l'en-tête, une ligne de journal par erreur et non par rendu", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const failure = new Error("Request validation failed");
    mocks.results = [ok, { data: null, error: failure }, ok, ok, ok];

    const { result, rerender } = renderHook(() => useCompactHeader(null));
    rerender();
    rerender();

    expect(result.current.errors).toEqual({ payables: "Request validation failed" });
    expect(log).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith("[compact] pastille payables :", failure);

    // Nouvelle erreur (requête relancée et de nouveau en échec) : nouvelle ligne.
    mocks.results = [ok, { data: null, error: new Error("encore") }, ok, ok, ok];
    rerender();
    expect(log).toHaveBeenCalledTimes(2);
  });

  it("sans échec : aucun message, aucun journal", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.results = [ok, ok, ok, ok, ok];

    const { result } = renderHook(() => useCompactHeader(null));

    expect(result.current.errors).toEqual({});
    expect(log).not.toHaveBeenCalled();
  });
});
