import { describe, expect, it } from "vitest";
import type { Project } from "@communecter/cocolight-api-client";
import type { CagnotteFundableItem } from "@/modules/cagnotte/types";
import { buildMilestoneTimeline, milestoneOwnSpan, readMilestoneDates } from "./communPlanning";

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day).getTime();

function item(overrides: Partial<CagnotteFundableItem>): CagnotteFundableItem {
  return {
    fromType: "depense",
    itemId: "it1",
    milestoneId: "m1",
    depenseIndex: 0,
    name: "Jalon",
    price: 0,
    status: "open",
    actions: [],
    funding: [],
    currentFunding: 0,
    unpaidFunding: 0,
    userPledge: 0,
    allFunding: [],
    ...overrides,
  };
}

const project = {
  serverData: {
    oceco: {
      milestones: [{ milestoneId: "m1", startDate: new Date(d(2026, 10, 1)), endDate: new Date(d(2026, 11, 30)) }],
    },
  },
} as unknown as Project;

describe("readMilestoneDates", () => {
  it("dates du jalon du projet ; un jalon inconnu n'en a pas", () => {
    expect(readMilestoneDates(project, "m1")).toEqual({ startDate: d(2026, 10, 1), endDate: d(2026, 11, 30) });
    expect(readMilestoneDates(project, "autre")).toEqual({ startDate: undefined, endDate: undefined });
  });
});

describe("milestoneOwnSpan / buildMilestoneTimeline", () => {
  const withDates = (milestones: Record<string, unknown>[]) => ({ serverData: { oceco: { milestones } } }) as unknown as Project;
  const dated = withDates([
    { milestoneId: "m1", startDate: new Date(d(2026, 1, 1)), endDate: new Date(d(2026, 1, 10) + 3_600_000 * 15) },
    { milestoneId: "m2", startDate: new Date(d(2026, 1, 11)) },
    { milestoneId: "m3", startDate: new Date(d(2026, 2, 1)), endDate: new Date(d(2026, 1, 20)) },
    { milestoneId: "m4", startDate: new Date(d(2024, 1, 1)), endDate: new Date(d(2024, 2, 1)) },
  ]);

  it("les deux dates propres, en jours civils ; une date manquante : null, rien n'est déduit", () => {
    expect(milestoneOwnSpan(dated, "m1")).toEqual({ start: d(2026, 1, 1), end: d(2026, 1, 10) });
    expect(milestoneOwnSpan(dated, "m2")).toBeNull();
    expect(milestoneOwnSpan(dated, "absent")).toBeNull();
    expect(milestoneOwnSpan(null, "m1")).toBeNull();
  });

  it("dates inversées : remises dans l'ordre", () => {
    expect(milestoneOwnSpan(dated, "m3")).toEqual({ start: d(2026, 1, 20), end: d(2026, 2, 1) });
  });

  it("une échelle pour les jalons en cours, une pour les clos ; les jalons sans dates n'y sont pas", () => {
    const timeline = buildMilestoneTimeline(
      [
        item({ itemId: "i1", milestoneId: "m1" }),
        item({ itemId: "i2", milestoneId: "m2" }),
        item({ itemId: "i3", milestoneId: "m3" }),
        item({ itemId: "i4", milestoneId: "m4", status: "close" }),
      ],
      dated,
    );
    expect([...timeline.spans.keys()]).toEqual(["i1", "i3", "i4"]);
    expect(timeline.openRange).toEqual({ start: d(2026, 1, 1), end: d(2026, 2, 1) });
    expect(timeline.closedRange).toEqual({ start: d(2024, 1, 1), end: d(2024, 2, 1) });
  });

  it("aucun jalon daté : pas d'échelle", () => {
    const timeline = buildMilestoneTimeline([item({ itemId: "i2", milestoneId: "m2" })], dated);
    expect(timeline.spans.size).toBe(0);
    expect(timeline.openRange).toBeNull();
    expect(timeline.closedRange).toBeNull();
  });
});
