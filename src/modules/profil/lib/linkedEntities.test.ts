import { describe, it, expect } from "vitest";
import {
  buildLinkedEntityFilter,
  isLinkedEntityQueryEnabled,
  linkedEntityRows,
  parentIdsOf,
} from "./linkedEntities";

describe("buildLinkedEntityFilter", () => {
  it("cherche le lien côté fiche liée, `links.projects` par défaut", () => {
    expect(buildLinkedEntityFilter("p1", {})).toEqual({ "links.projects.p1": { $exists: true } });
  });

  it("honore `linkField` et borne par `tags`", () => {
    expect(buildLinkedEntityFilter("p1", { linkField: "links.events", tags: ["lieux-sante"] })).toEqual({
      "links.events.p1": { $exists: true },
      tags: { $in: ["lieux-sante"] },
    });
  });

  it("n'ajoute pas de borne `tags` pour une liste vide", () => {
    expect(buildLinkedEntityFilter("p1", { tags: [] })).not.toHaveProperty("tags");
  });
});

describe("isLinkedEntityQueryEnabled", () => {
  it("refuse sans id", () => {
    expect(isLinkedEntityQueryEnabled("", {}, [])).toBe(false);
  });

  it("`onlyParent` sans parent déclaré : pas de requête", () => {
    expect(isLinkedEntityQueryEnabled("p1", { onlyParent: true }, [])).toBe(false);
    expect(isLinkedEntityQueryEnabled("p1", { onlyParent: true }, ["o1"])).toBe(true);
  });

  it("sans `onlyParent`, un id suffit", () => {
    expect(isLinkedEntityQueryEnabled("p1", {}, [])).toBe(true);
  });
});

describe("parentIdsOf", () => {
  it("lit les clés de l'objet `parent`", () => {
    expect(parentIdsOf({ o1: { type: "organizations" }, o2: {} })).toEqual(["o1", "o2"]);
  });

  it("tolère absent, tableau ou valeur scalaire", () => {
    expect(parentIdsOf(undefined)).toEqual([]);
    expect(parentIdsOf(["o1"])).toEqual([]);
    expect(parentIdsOf("o1")).toEqual([]);
  });
});

describe("linkedEntityRows", () => {
  const items = [
    { id: "o1", serverData: { name: "COMPAGNIE LA PATA NEGRA", slug: "compagnieLaPataNegra" } },
    { id: "o2", serverData: { name: "CHU de la Réunion", slug: "" } },
    { id: "o3", serverData: { name: "  " } },
  ];

  it("garde nom et slug ; slug vide → pas de lien ; sans nom → écartée", () => {
    expect(linkedEntityRows(items, { parentIds: [] })).toEqual([
      { id: "o1", name: "COMPAGNIE LA PATA NEGRA", slug: "compagnieLaPataNegra" },
      { id: "o2", name: "CHU de la Réunion", slug: null },
    ]);
  });

  it("`onlyParent` ne garde que les fiches du `parent`", () => {
    expect(linkedEntityRows(items, { onlyParent: true, parentIds: ["o2"] }).map((r) => r.id)).toEqual(["o2"]);
  });
});
