import { describe, expect, it } from "vitest";
import type { CompactPromise } from "../types";
import { groupPromises, paidPercent, promiseState } from "./compactPromises";

const promise = (over: Partial<CompactPromise>): CompactPromise => ({
  answerId: "a", projectId: "p1", projectName: "Projet 1", financerName: "Moi", poste: "Dév",
  engaged: 1000, paid: 0, pending: 0, remaining: 1000, ...over,
});

describe("groupPromises", () => {
  it("regroupe par projet en sommant le reste, dans l'ordre reçu", () => {
    const groups = groupPromises([
      promise({ projectId: "p2", projectName: "Projet 2", remaining: 800 }),
      promise({ remaining: 500 }),
      promise({ projectId: "p2", projectName: "Projet 2", remaining: 200 }),
    ]);
    expect(groups.map((g) => [g.projectId, g.remaining, g.items.length])).toEqual([["p2", 1000, 2], ["p1", 500, 1]]);
  });
});

describe("paidPercent / promiseState", () => {
  it("pourcentage borné", () => {
    expect(paidPercent({ engaged: 1000, paid: 250 })).toBe(25);
    expect(paidPercent({ engaged: 100, paid: 150 })).toBe(100);
    expect(paidPercent({ engaged: 0, paid: 10 })).toBe(0);
  });
  it("soldée, en attente de validation, à verser", () => {
    expect(promiseState({ remaining: 0, pending: 0 })).toBe("settled");
    expect(promiseState({ remaining: 300, pending: 300 })).toBe("awaiting");
    expect(promiseState({ remaining: 300, pending: 100 })).toBe("due");
  });
});
