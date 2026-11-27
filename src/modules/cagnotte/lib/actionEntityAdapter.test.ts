import { describe, expect, it } from "vitest";
import { actionEntityToEditingContext } from "./actionEntityAdapter";

const START = new Date("2026-09-17T16:30:00.000Z");

function actionEntity(serverData: Record<string, unknown>) {
  return { id: "act-1", serverData };
}

describe("actionEntityToEditingContext", () => {
  it("lit l'action complète du SDK", () => {
    const ctx = actionEntityToEditingContext(
      actionEntity({
        name: "États généraux",
        credits: "3",
        status: "todo",
        tracking: true,
        tags: ["front"],
        startDate: START,
        milestone: { milestoneId: "m1" },
        importance: "urgent",
        max: 2,
        timeSpent: 90,
        timeSharing: "each",
        creator: "u-author",
        created: 1789000000,
        links: { contributors: { u1: { type: "citoyens", name: "Tibor" }, u2: { type: "citoyens" } } },
      }),
    );

    expect(ctx).toEqual({
      milestoneId: "m1",
      actionEntityId: "act-1",
      action: {
        name: "États généraux",
        credits: 3,
        status: "tracking",
        tags: ["front"],
        contributors: [{ id: "u1", name: "Tibor" }, { id: "u2" }],
        date_start: START.getTime(),
        date_end: undefined,
        importance: "urgent",
        max: 2,
        timeSpent: 90,
        timeSharing: "each",
        authorId: "u-author",
        createdAt: 1789000000 * 1000,
      },
    });
  });

  it("action sans jalon : milestoneId vide", () => {
    expect(actionEntityToEditingContext(actionEntity({ name: "Libre" })).milestoneId).toBe("");
  });

  it("jalon introuvable : l'id est conservé tel quel", () => {
    const ctx = actionEntityToEditingContext(actionEntity({ milestone: { milestoneId: "disparu" } }));
    expect(ctx.milestoneId).toBe("disparu");
  });

  it("max vide (legacy) ou nul : sans limite", () => {
    expect(actionEntityToEditingContext(actionEntity({ max: "" })).action.max).toBeNull();
    expect(actionEntityToEditingContext(actionEntity({ max: 0 })).action.max).toBeNull();
    expect(actionEntityToEditingContext(actionEntity({ max: "4" })).action.max).toBe(4);
  });

  it("valeurs par défaut : partage du temps divisé, temps passé nul", () => {
    const { action } = actionEntityToEditingContext(actionEntity({}));
    expect(action.timeSharing).toBe("split");
    expect(action.timeSpent).toBe(0);
    expect(action.status).toBe("todo");
    expect(action.importance).toBeUndefined();
  });
});
