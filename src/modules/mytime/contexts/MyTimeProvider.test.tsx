// @vitest-environment jsdom
import type { ReactNode } from "react";
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useMyOrganizations } from "../hooks/useMyTime";
import { useMyTimeContext } from "./MyTimeContext";
import { MyTimeProvider } from "./MyTimeProvider";

const MEMBER_ORGS = [
  { id: "o1", name: "Asso", image: null },
  { id: "o2", name: "Lab", image: null },
];

/** Site simulé : son entité porteuse (`contextType`, `contextId`, `entity`). */
let site: { contextType?: string; contextId?: string; entity: unknown };
vi.mock("@/hooks/useCocolight", () => ({ useCocolight: () => ({ ...site, me: { id: "me" } }) }));
vi.mock("../hooks/useMyTime", () => ({
  useMyOrganizations: vi.fn(({ enabled = true }: { enabled?: boolean } = {}) => ({ data: enabled ? MEMBER_ORGS : undefined, isLoading: false })),
  useContextDashboard: () => ({ data: { projects: [{ id: "p1", type: "projects", name: "Jardin", image: null }] }, isLoading: false }),
  useProjectMilestones: () => ({ data: [], isLoading: false }),
}));

const wrapper = ({ children }: { children: ReactNode }) => <MyTimeProvider>{children}</MyTimeProvider>;

beforeEach(() => {
  vi.mocked(useMyOrganizations).mockClear();
});

describe("MyTimeProvider — organisation du site", () => {
  it("sur le site d'une organisation, se fixe sur elle seule, sans lire les autres", () => {
    site = { contextType: "organizations", contextId: "site", entity: { id: "site", name: "Atlas" } };
    const { result } = renderHook(() => useMyTimeContext(), { wrapper });
    expect(result.current.orgLocked).toBe(true);
    expect(result.current.org).toEqual({ id: "site", name: "Atlas", image: null });
    expect(result.current.orgs.map((o) => o.id)).toEqual(["site"]);
    expect(result.current.scope).toEqual(new Set(["site", "p1"]));
    expect(vi.mocked(useMyOrganizations).mock.calls.every(([arg]) => arg?.enabled === false)).toBe(true);
  });

  it("ignore un changement d'organisation et garde le projet choisi", () => {
    site = { contextType: "organizations", contextId: "site", entity: { id: "site", name: "Atlas" } };
    const { result } = renderHook(() => useMyTimeContext(), { wrapper });
    act(() => result.current.setProjectId("p1"));
    act(() => result.current.setOrgId(null));
    expect(result.current.org?.id).toBe("site");
    expect(result.current.project?.id).toBe("p1");
  });

  it("sans organisation porteuse (app seule), s'ouvre sur tous les contextes", () => {
    site = { contextType: undefined, contextId: undefined, entity: null };
    const { result } = renderHook(() => useMyTimeContext(), { wrapper });
    expect(result.current.orgLocked).toBe(false);
    expect(result.current.org).toBeNull();
    expect(result.current.orgs.map((o) => o.id)).toEqual(["o1", "o2"]);
    act(() => result.current.setOrgId("o2"));
    expect(result.current.org?.id).toBe("o2");
  });

});

describe("MyTimeProvider — projet du site", () => {
  const PROJECT_SITE = {
    contextType: "projects",
    contextId: "p9",
    entity: { id: "p9", name: "Potager", serverData: { parent: { u1: { type: "citoyens" }, o1: { type: "organizations", name: "Asso" } } } },
  };

  it("se fixe sur le projet seul, son organisation parente en contexte, sans lire les autres", () => {
    site = PROJECT_SITE;
    const { result } = renderHook(() => useMyTimeContext(), { wrapper });
    expect(result.current.projectLocked).toBe(true);
    expect(result.current.orgLocked).toBe(true);
    expect(result.current.project).toEqual({ id: "p9", type: "projects", name: "Potager", image: null });
    expect(result.current.projects.map((p) => p.id)).toEqual(["p9"]);
    expect(result.current.org).toEqual({ id: "o1", name: "Asso", image: null });
    // Ses seules actions : ni celles de l'organisation hors projet, ni ses autres projets.
    expect(result.current.scope).toEqual(new Set(["p9"]));
    expect(vi.mocked(useMyOrganizations).mock.calls.every(([arg]) => arg?.enabled === false)).toBe(true);
  });

  it("ignore un changement de projet ou d'organisation", () => {
    site = PROJECT_SITE;
    const { result } = renderHook(() => useMyTimeContext(), { wrapper });
    act(() => result.current.setProjectId(null));
    act(() => result.current.setOrgId(null));
    expect(result.current.project?.id).toBe("p9");
    expect(result.current.org?.id).toBe("o1");
  });

  it("projet porté par une personne : fixé quand même, sans organisation", () => {
    site = { contextType: "projects", contextId: "p9", entity: { id: "p9", name: "Potager", serverData: { parent: { u1: { type: "citoyens" } } } } };
    const { result } = renderHook(() => useMyTimeContext(), { wrapper });
    expect(result.current.project?.id).toBe("p9");
    expect(result.current.org).toBeNull();
    expect(result.current.orgs).toEqual([]);
    expect(result.current.scope).toEqual(new Set(["p9"]));
  });
});
