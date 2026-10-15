import { describe, expect, it } from "vitest";
import type { CompactPayable } from "../types";
import { groupPayables } from "./compactPayables";

const payable = (over: Partial<CompactPayable>): CompactPayable => ({
  actionId: "a", actionName: "Action", projectId: "p1", projectName: "Projet 1", milestoneId: "", milestoneName: "",
  doneAt: null, credits: 100, paid: 0, pending: 0, remaining: 100, contributors: [], ...over,
});

describe("groupPayables", () => {
  it("projets > jalons, restes sommés à chaque niveau, ordre reçu", () => {
    const groups = groupPayables([
      payable({ actionId: "1", milestoneId: "m1", milestoneName: "Proto", remaining: 300 }),
      payable({ actionId: "2", projectId: "p2", projectName: "Projet 2", remaining: 200 }),
      payable({ actionId: "3", milestoneId: "m1", milestoneName: "Proto", remaining: 50 }),
      payable({ actionId: "4", remaining: 20 }),
    ]);
    expect(groups.map((g) => [g.projectId, g.remaining])).toEqual([["p1", 370], ["p2", 200]]);
    expect(groups[0].milestones.map((m) => [m.milestoneId, m.remaining, m.items.length])).toEqual([["m1", 350, 2], ["", 20, 1]]);
  });
});
