import { describe, expect, it } from "vitest";
import type { CompactPayable } from "../types";
import { groupPayables, missingCoordinates, toPayoutSheet } from "./compactPayables";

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

describe("toPayoutSheet", () => {
  const raw = {
    success: 1,
    total: 450,
    available: 300,
    rows: [
      { contributorId: "u1", name: "Ana", email: "ana@x.org", amount: 300, actionsCount: 2, paymentMethods: [{ type: "iban", iban: "FR76 3000", bic: "AGRIFRPP", favorite: true }] },
      { contributorId: "u2", name: "Bo", amount: "150", actionsCount: 1, paymentMethods: [] },
    ],
  };

  it("lit le total, le reçu et les coordonnées de chaque contributeur", () => {
    const sheet = toPayoutSheet(raw);
    expect(sheet).toMatchObject({ total: 450, available: 300 });
    expect(sheet.rows[0].methods).toEqual([{ type: "iban", iban: "FR76 3000", bic: "AGRIFRPP", favorite: true }]);
    expect(sheet.rows[1]).toMatchObject({ name: "Bo", email: "", amount: 150, methods: [] });
  });

  it("compte les contributeurs sans coordonnée", () => {
    expect(missingCoordinates(toPayoutSheet(raw))).toBe(1);
    expect(toPayoutSheet({})).toEqual({ total: 0, available: 0, rows: [] });
  });
});
