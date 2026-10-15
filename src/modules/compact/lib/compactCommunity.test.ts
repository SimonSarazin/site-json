import { describe, expect, it } from "vitest";
import type { CompactAction } from "../types";
import { communityRows, normalize } from "./compactCommunity";

const person = (id: string, name: string) => ({ id, name, image: null, username: null });
const community = {
  members: [person("a", "Awa Rakoto"), person("b", "Héry Fanja"), person("c", "Clara Moreau")],
  activeUsers: [person("a", "Awa Rakoto"), person("b", "Héry Fanja"), person("x", "Contributeur externe")],
  roles: [
    { name: "Développeur", count: 2, memberIds: ["a", "c"] },
    { name: "Bureau", count: 1, memberIds: ["a"] },
  ],
};
const action = (contributorIds: string[]) => ({ contributorIds }) as CompactAction;
const actions = [action(["a", "b"]), action(["b"]), action(["b", "x"])];

describe("communityRows", () => {
  it("actifs triés par nombre d'actions, avec leurs rôles", () => {
    const rows = communityRows(community, actions, { scope: "active", role: null, query: "" });
    expect(rows.map((r) => [r.person.id, r.actionCount])).toEqual([["b", 3], ["a", 1], ["x", 1]]);
    expect(rows.find((r) => r.person.id === "a")?.roles).toEqual(["Développeur", "Bureau"]);
  });

  it("tous les membres filtrés par rôle", () => {
    expect(communityRows(community, actions, { scope: "all", role: "Développeur", query: "" }).map((r) => r.person.id)).toEqual(["a", "c"]);
  });

  it("recherche insensible aux accents", () => {
    expect(communityRows(community, actions, { scope: "all", role: null, query: "hery" }).map((r) => r.person.id)).toEqual(["b"]);
    expect(normalize("  Éloïse ")).toBe("eloise");
  });
});
