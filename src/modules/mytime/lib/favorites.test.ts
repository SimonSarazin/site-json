import { describe, expect, it } from "vitest";
import { favoriteIds, starredFirst } from "./favorites";

describe("favoriteIds", () => {
  it("lit les ids par type, en objet ou en liste, sous favorites comme favoris", () => {
    const person = {
      collections: {
        favorites: { organizations: { o1: { sec: 1 } }, projects: { p1: {} } },
        favoris: { organizations: ["o2", { id: "o3" }] },
      },
    };
    expect([...favoriteIds(person, "organizations")].sort()).toEqual(["o1", "o2", "o3"]);
    expect([...favoriteIds(person, "projects")]).toEqual(["p1"]);
  });

  it("donne un ensemble vide sans collections", () => {
    expect(favoriteIds(null, "projects").size).toBe(0);
    expect(favoriteIds({ collections: { favorites: "x" } }, "projects").size).toBe(0);
  });
});

describe("starredFirst", () => {
  it("met les étoilés devant sans changer l'ordre de chaque groupe", () => {
    const list = [{ id: "a" }, { id: "b", starred: true }, { id: "c" }, { id: "d", starred: true }];
    expect(starredFirst(list).map((x) => x.id)).toEqual(["b", "d", "a", "c"]);
  });
});
