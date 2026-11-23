import { describe, expect, it } from "vitest";
import type { MyTimeAction, MyTimeProject } from "../types";
import { contextFromParents, cycleProject, directContext, inScope, toOrg, withSiteOrg, workedProjects } from "./selection";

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

  it("met l'organisation du site en tête, complétée par la liste", () => {
    const list = [
      { id: "b", name: "B", image: null },
      { id: "site", name: "Site", image: "/s.png" },
    ];
    expect(withSiteOrg(list, { id: "site", name: "", image: null })).toEqual([
      { id: "site", name: "Site", image: "/s.png" },
      { id: "b", name: "B", image: null },
    ]);
    expect(withSiteOrg(list, null)).toEqual(list);
  });
});

describe("workedProjects", () => {
  it("réunit actions ouvertes et heures validées, triés par nom", () => {
    const projects = workedProjects(
      [action({ parentId: "p2", parentName: "Zèbre" }), action({ parentId: "org", parentType: "organizations", parentName: "Asso" })],
      [{ id: "p2", name: "Zèbre", image: "/z.png", totalHours: 1, actionsCount: 1 }, { id: "p3", name: "Bureau", image: null, totalHours: 2, actionsCount: 1 }],
    );
    expect(projects).toEqual([
      { id: "org", type: "organizations", name: "Asso", image: null },
      { id: "p3", type: "projects", name: "Bureau", image: null },
      { id: "p2", type: "projects", name: "Zèbre", image: "/z.png" },
    ]);
  });
});

describe("cycleProject", () => {
  const list = [project("a"), project("b"), project("c")];
  it("passe au voisin, en boucle", () => {
    expect(cycleProject(list, "c", 1)?.id).toBe("a");
    expect(cycleProject(list, "a", -1)?.id).toBe("c");
    expect(cycleProject(list, "inconnu", 1)?.id).toBe("b");
    expect(cycleProject([], null, 1)).toBeNull();
  });
});

describe("contexte compact d'une action", () => {
  it("se décide sans lecture pour une action d'organisation ou une organisation choisie", () => {
    expect(directContext({ parentId: "org", parentType: "organizations" }, "autre")).toEqual({ contextId: "org", contextType: "organizations" });
    expect(directContext({ parentId: "p", parentType: "projects" }, "sel")).toEqual({ contextId: "sel", contextType: "organizations" });
    expect(directContext({ parentId: "p", parentType: "projects" }, null)).toBeNull();
  });

  it("sinon prend l'organisation de l'utilisateur qui porte le projet, à défaut le projet", () => {
    expect(contextFromParents("p", ["x", "o2"], ["o1", "o2"])).toEqual({ contextId: "o2", contextType: "organizations" });
    expect(contextFromParents("p", ["x"], ["o1"])).toEqual({ contextId: "p", contextType: "projects" });
  });
});
