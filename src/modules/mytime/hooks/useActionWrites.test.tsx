// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import { useProjectEntity } from "@/modules/cagnotte/hooks/useProjectEntity";
import { useActionWrites } from "./useActionWrites";

const ME = { id: "me" };
const PROJECT = { id: "p1" };

vi.mock("@/hooks/useT", () => ({ useT: () => (key: string) => key }));
vi.mock("@/hooks/useCocolight", () => ({ useCocolight: () => ({ api: {}, me: ME }) }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("@/modules/cagnotte/actions/mutations", () => ({
  useEditAction: () => ({ mutate: vi.fn() }),
  useDeleteAction: () => ({ mutate: vi.fn() }),
  useActionTasks: () => ({ mutate: vi.fn() }),
}));

/** Lecture du projet simulée : ce que `useProjectEntity` rend pour un id lu. */
let entity: { data: unknown; isFetched: boolean; isFetching: boolean };
const refetch = vi.fn();
vi.mock("@/modules/cagnotte/hooks/useProjectEntity", () => ({
  useProjectEntity: vi.fn((id: string | null) => (id ? { ...entity, refetch } : { data: undefined, isFetched: false, isFetching: false, refetch })),
}));

const requestedIds = () => vi.mocked(useProjectEntity).mock.calls.map(([id]) => id);

beforeEach(() => {
  vi.mocked(useProjectEntity).mockClear();
  vi.mocked(toast.error).mockClear();
  refetch.mockClear();
  entity = { data: undefined, isFetched: false, isFetching: true };
});

describe("useActionWrites", () => {
  it("ne lit pas le projet au montage de la carte", () => {
    const { result } = renderHook(() => useActionWrites({ parentId: "p1", parentType: "projects" }));
    expect(result.current.editable).toBe(true);
    expect(requestedIds()).not.toContain("p1");
  });

  it("met l'écriture en attente, lit le projet, puis écrit une fois qu'il est là", () => {
    const { result, rerender } = renderHook(() => useActionWrites({ parentId: "p1", parentType: "projects" }));
    const write = vi.fn();
    act(() => result.current.run(write));
    expect(requestedIds()).toContain("p1");
    expect(write).not.toHaveBeenCalled();

    entity = { data: PROJECT, isFetched: true, isFetching: false };
    rerender();
    expect(write).toHaveBeenCalledTimes(1);
    rerender();
    expect(write).toHaveBeenCalledTimes(1);
  });

  it("écrit tout de suite quand le projet est déjà lu (tiroir ouvert)", () => {
    entity = { data: PROJECT, isFetched: true, isFetching: false };
    const { result } = renderHook(() => useActionWrites({ parentId: "p1", parentType: "projects" }));
    act(() => result.current.arm());
    const write = vi.fn();
    act(() => result.current.run(write));
    expect(write).toHaveBeenCalledTimes(1);
  });

  it("annule la mise à jour optimiste et prévient si le projet est introuvable", () => {
    const { result, rerender } = renderHook(() => useActionWrites({ parentId: "p1", parentType: "projects" }));
    const write = vi.fn();
    const undo = vi.fn();
    act(() => result.current.run(write, undo));

    entity = { data: null, isFetched: true, isFetching: false };
    rerender();
    expect(write).not.toHaveBeenCalled();
    expect(undo).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledWith("errors.parentUnavailable");
  });

  it("relit un projet resté introuvable à la tentative suivante", () => {
    entity = { data: null, isFetched: true, isFetching: false };
    const { result } = renderHook(() => useActionWrites({ parentId: "p1", parentType: "projects" }));
    act(() => result.current.arm());
    act(() => result.current.run(vi.fn()));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("écrit une action personnelle par `me`, sans lire de projet", () => {
    const { result } = renderHook(() => useActionWrites({ parentId: "me", parentType: "citoyens" }));
    const write = vi.fn();
    act(() => result.current.run(write));
    expect(write).toHaveBeenCalledTimes(1);
    expect(requestedIds().every((id) => id === null)).toBe(true);
  });

  it("laisse en lecture une action posée sur une organisation", () => {
    const { result } = renderHook(() => useActionWrites({ parentId: "o1", parentType: "organizations" }));
    const write = vi.fn();
    act(() => result.current.run(write));
    expect(result.current.editable).toBe(false);
    expect(write).not.toHaveBeenCalled();
  });
});
