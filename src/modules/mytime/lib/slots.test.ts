import { describe, expect, it } from "vitest";
import type { CompactSlot } from "@/modules/compact/types";
import { clampDuration, clock, dayBlocks, findOverlap, latestPlacements, monthBounds, monthCells, placementLabel, resizeDuration, slotDays, toTimestamp } from "./slots";

const at = (day: number, hour: number, minute = 0) => Math.floor(new Date(2026, 10, day, hour, minute).getTime() / 1000);

function slot(over: Partial<CompactSlot>): CompactSlot {
  return {
    actionId: "a1",
    taskId: "",
    kind: "action",
    name: "Action",
    actionName: "Action",
    projectId: "p1",
    parentType: "projects",
    projectName: "Projet",
    milestoneName: "",
    startAt: at(23, 9),
    endAt: at(23, 10),
    status: "",
    isDone: false,
    hasTasks: false,
    ...over,
  };
}

describe("clock / clampDuration", () => {
  it("écrit l'heure sans zéro devant les heures", () => {
    expect(clock(570)).toBe("9:30");
    expect(clock(845)).toBe("14:05");
  });

  it("règle la durée par 15 min, entre 15 min et 12 h", () => {
    expect(clampDuration(0)).toBe(15);
    expect(clampDuration(22)).toBe(15);
    expect(clampDuration(23)).toBe(30);
    expect(clampDuration(2000)).toBe(720);
  });

  it("étire par 15 min sans sortir de la journée", () => {
    expect(resizeDuration(60, 20, 600)).toBe(75);
    expect(resizeDuration(60, -100, 600)).toBe(15);
    expect(resizeDuration(60, 300, 120)).toBe(120);
    expect(resizeDuration(60, 300, 130)).toBe(120);
  });
});

describe("mois", () => {
  it("affiche 6 semaines qui commencent le lundi", () => {
    const cells = monthCells(new Date(2026, 10, 19));
    expect(cells).toHaveLength(42);
    // Novembre 2026 commence un dimanche : la grille part du lundi 26 octobre.
    expect(cells[0].date).toEqual(new Date(2026, 9, 26));
    expect(cells[0].inMonth).toBe(false);
    expect(cells[6].date).toEqual(new Date(2026, 10, 1));
    expect(cells[6].inMonth).toBe(true);
  });

  it("borne le mois entier, jusqu'à la dernière seconde", () => {
    const { from, to } = monthBounds(new Date(2026, 10, 19));
    expect(new Date(from * 1000)).toEqual(new Date(2026, 10, 1));
    expect(new Date((to + 1) * 1000)).toEqual(new Date(2026, 11, 1));
  });

  it("marque les jours qui portent un créneau, même à cheval sur minuit", () => {
    const days = slotDays([slot({ startAt: at(16, 23), endAt: at(17, 1) }), slot({ startAt: at(20, 9), endAt: at(20, 10) })]);
    expect([...days].sort()).toEqual(["2026-11-16", "2026-11-17", "2026-11-20"]);
  });
});

describe("journée", () => {
  it("garde le créneau le plus récent de chaque tâche", () => {
    const latest = latestPlacements([
      slot({ taskId: "t1", startAt: at(20, 9), endAt: at(20, 10) }),
      slot({ taskId: "t1", startAt: at(23, 14), endAt: at(23, 15) }),
      slot({ startAt: at(22, 8), endAt: at(22, 9) }),
    ]);
    expect(latest.get("a1:t1")?.startAt).toBe(at(23, 14));
    expect(latest.get("a1:")?.startAt).toBe(at(22, 8));
  });

  it("rogne les créneaux au jour et écarte celui de la tâche placée", () => {
    const day = new Date(2026, 10, 23);
    const blocks = dayBlocks(
      [
        slot({ name: "Veille", startAt: at(22, 23), endAt: at(23, 1) }),
        slot({ name: "Moi", taskId: "t1", startAt: at(23, 9), endAt: at(23, 10) }),
        slot({ name: "Autre jour", startAt: at(21, 9), endAt: at(21, 10) }),
        slot({ name: "Daily", actionId: "a2", startAt: at(23, 9, 30), endAt: at(23, 10) }),
      ],
      day,
      "a1:t1",
    );
    expect(blocks.map((b) => [b.name, b.start, b.end])).toEqual([
      ["Veille", 0, 60],
      ["Daily", 570, 600],
    ]);
  });

  it("repère un chevauchement, pas un créneau qui se touche", () => {
    const blocks = [{ key: "x", name: "Daily", start: 540, end: 570 }];
    expect(findOverlap(blocks, 555, 30)?.name).toBe("Daily");
    expect(findOverlap(blocks, 570, 30)).toBeNull();
    expect(findOverlap(blocks, 510, 30)).toBeNull();
  });

  it("convertit un jour et une heure en timestamp, et l'inverse en libellé", () => {
    const start = toTimestamp(new Date(2026, 10, 23, 18), 870);
    expect(new Date(start * 1000)).toEqual(new Date(2026, 10, 23, 14, 30));
    expect(placementLabel({ startAt: start }, "fr")).toBe("lun 23 · 14:30");
  });
});
