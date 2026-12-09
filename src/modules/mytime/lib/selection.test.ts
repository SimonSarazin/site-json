import { describe, expect, it } from "vitest";
import type { MyTimeAction, MyTimeProject } from "../types";
import { contextFromParents, cycleProject, directContext, inDaySelection, inScope, inSelection, isPersonalAction, parentOrgOf, toOrg, toProject } from "./selection";

function action(over: Partial<MyTimeAction>): MyTimeAction {
  return { actionId: "a", name: "A", parentId: "p1", parentType: "projects", parentName: "Projet 1", milestoneId: "", milestoneName: "", minutes: 0, tasks: [], ...over };
}

const project = (id: string, name = id): MyTimeProject => ({ id, type: "projects", name, image: null });

describe("inScope", () => {
  it("laisse tout passer sans contexte, filtre sinon", () => {
    expect(inScope(null, "x")).toBe(true);
    expect(inScope(new Set(["a"]), "a")).toBe(true);
    expect(inScope(new Set(["a"]), "b")).toBe(false);
  });
});

describe("organisations", () => {
  it("lit une entité par ses getters, puis par son serverData", () => {
    expect(toOrg({ id: "o1", name: "Atlas", profilThumbImageUrl: "/i.png" })).toEqual({ id: "o1", name: "Atlas", image: "/i.png" });
    expect(toOrg({ serverData: { id: "o2", name: "Lab" } })).toEqual({ id: "o2", name: "Lab", image: null });
    expect(toOrg({ name: "Site" }, "forced").id).toBe("forced");
  });

  it("lit un projet comme une organisation, typé projet", () => {
    expect(toProject({ id: "p1", name: "Jardin" })).toEqual({ id: "p1", type: "projects", name: "Jardin", image: null });
  });

  it("trouve l'organisation parente d'un projet", () => {
    const entity = { serverData: { parent: { u1: { type: "citoyens", name: "Moi" }, o1: { type: "organizations", name: "Asso" } } } };
    expect(parentOrgOf(entity)).toEqual({ id: "o1", name: "Asso", image: null });
    expect(parentOrgOf({ serverData: { parent: { u1: { type: "citoyens" } } } })).toBeNull();
    expect(parentOrgOf({ serverData: {} })).toBeNull();
    expect(parentOrgOf(null)).toBeNull();
  });
});

describe("cycleProject", () => {
  const list = [project("a"), project("b"), project("c")];
  it("passe au voisin, en boucle", () => {
    expect(cycleProject(list, "c", 1)?.id).toBe("a");
    expect(cycleProject(list, "a", -1)?.id).toBe("c");
    expect(cycleProject([], null, 1)).toBeNull();
  });

  it("part du premier ou du dernier sans projet", () => {
    expect(cycleProject(list, null, 1)?.id).toBe("a");
    expect(cycleProject(list, null, -1)?.id).toBe("c");
    expect(cycleProject(list, "inconnu", 1)?.id).toBe("a");
  });
});

describe("inDaySelection", () => {
  const onOrg = { projectId: "org", milestoneId: "" };
  const onP1 = { projectId: "p1", milestoneId: "m1" };
  const onP2 = { projectId: "p2", milestoneId: "" };

  it("avec un projet : son temps seul, filtré par jalon s'il y en a un", () => {
    expect(inDaySelection(onP1, { orgId: "org", projectId: "p1", milestoneId: null })).toBe(true);
    expect(inDaySelection(onP2, { orgId: "org", projectId: "p1", milestoneId: null })).toBe(false);
    expect(inDaySelection(onP1, { orgId: "org", projectId: "p1", milestoneId: "m2" })).toBe(false);
  });

  it("sans projet : le temps posé sur l'organisation même, comme « À faire »", () => {
    const selection = { orgId: "org", projectId: null, milestoneId: null };
    expect(inDaySelection(onOrg, selection)).toBe(true);
    expect(inDaySelection(onP1, selection)).toBe(false);
  });

  it("sans rien de choisi : tout", () => {
    expect(inDaySelection(onP2, { orgId: null, projectId: null, milestoneId: null })).toBe(true);
  });
});

describe("inSelection", () => {
  const orgAction = action({ parentId: "org", parentType: "organizations" });
  const projectAction = action({ parentId: "p1", milestoneId: "m1" });

  it("sans projet : les actions posées sur l'organisation, aucune de ses projets", () => {
    const selection = { orgId: "org", projectId: null, milestoneId: null };
    expect(inSelection(orgAction, selection)).toBe(true);
    expect(inSelection(projectAction, selection)).toBe(false);
    expect(inSelection(action({ parentId: "autre", parentType: "organizations" }), selection)).toBe(false);
  });

  it("sans organisation ni projet : toutes, quel que soit leur parent", () => {
    const all = { orgId: null, projectId: null, milestoneId: null };
    expect(inSelection(action({ parentId: "autre", parentType: "organizations" }), all)).toBe(true);
    expect(inSelection(projectAction, all)).toBe(true);
    expect(inSelection(action({ parentId: "moi", parentType: "citoyens" }), all)).toBe(true);
  });

  it("avec un projet : ses actions, filtrées par jalon s'il y en a un", () => {
    expect(inSelection(projectAction, { orgId: "org", projectId: "p1", milestoneId: null })).toBe(true);
    expect(inSelection(projectAction, { orgId: "org", projectId: "p1", milestoneId: "m2" })).toBe(false);
    expect(inSelection(orgAction, { orgId: "org", projectId: "p1", milestoneId: null })).toBe(false);
  });
});

describe("contexte compact d'une action", () => {
  it("se décide sans lecture pour une action d'organisation ou une organisation choisie", () => {
    expect(directContext({ parentId: "org", parentType: "organizations" }, "autre", "moi")).toEqual({ contextId: "org", contextType: "organizations" });
    expect(directContext({ parentId: "p", parentType: "projects" }, "sel", "moi")).toEqual({ contextId: "sel", contextType: "organizations" });
    expect(directContext({ parentId: "p", parentType: "projects" }, null, "moi")).toBeNull();
  });

  it("met une action personnelle dans le contexte personnel, même sous une organisation choisie", () => {
    expect(directContext({ parentId: "moi", parentType: "citoyens" }, "sel", "moi")).toEqual({ contextId: "moi", contextType: "citoyens" });
    expect(directContext({ parentId: "evt", parentType: "events" }, null, "moi")).toEqual({ contextId: "moi", contextType: "citoyens" });
  });

  it("reconnaît une action personnelle à son parent", () => {
    expect(isPersonalAction({ parentType: "citoyens" })).toBe(true);
    expect(isPersonalAction({ parentType: "events" })).toBe(true);
    expect(isPersonalAction({ parentType: "projects" })).toBe(false);
    expect(isPersonalAction({ parentType: "organizations" })).toBe(false);
  });

  it("sinon prend l'organisation de l'utilisateur qui porte le projet, à défaut le projet", () => {
    expect(contextFromParents("p", ["x", "o2"], ["o1", "o2"])).toEqual({ contextId: "o2", contextType: "organizations" });
    expect(contextFromParents("p", ["x"], ["o1"])).toEqual({ contextId: "p", contextType: "projects" });
  });
});
