import { describe, expect, it } from "vitest";
import type { CompactSlot } from "@/modules/compact/types";
import { clampDuration, clock, completionAt, crossesMidnight, dayBlocks, dayRange, findOverlap, fitDuration, latestPlacements, monthBounds, monthCells, placementBounds, placementLabel, resizeDuration, slotDays, toTimestamp } from "./slots";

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

  it("ramène la durée à ce qui tient avant la fin de la journée", () => {
    // Tâche de 2 h, début 21 h 30, journée affichée jusqu'à 22 h : 30 min.
    expect(fitDuration(120, 22 * 60 - (21 * 60 + 30))).toBe(30);
    expect(fitDuration(120, 600)).toBe(120);
    expect(fitDuration(50, 600)).toBe(45);
    expect(fitDuration(120, 40)).toBe(30);
    expect(fitDuration(0, 600)).toBe(15);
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

  it("étend la journée affichée aux créneaux hors de 6 h–22 h, à l'heure pleine", () => {
    expect(dayRange([])).toEqual({ first: 360, last: 1320 });
    expect(dayRange([{ start: 540, end: 600 }])).toEqual({ first: 360, last: 1320 });
    expect(dayRange([{ start: 330, end: 420 }, { start: 1350, end: 1410 }])).toEqual({ first: 300, last: 1440 });
    // Un créneau qui déborde sur le lendemain s'arrête à minuit.
    expect(dayRange([{ start: 1380, end: 1500 }])).toEqual({ first: 360, last: 1440 });
  });

  it("refuse un créneau qui finit après minuit, pas celui qui finit à minuit", () => {
    expect(crossesMidnight(1410, 30)).toBe(false);
    expect(crossesMidnight(1410, 45)).toBe(true);
    expect(crossesMidnight(1425, 15)).toBe(false);
  });

  it("un créneau rouvert à 22 h 30 garde sa durée dans la journée étendue", () => {
    const placed = { start: 1350, end: 1410 };
    expect(fitDuration(60, dayRange([placed]).last - placed.start)).toBe(60);
  });

  it("convertit un jour et une heure en timestamp, et l'inverse en libellé", () => {
    const start = toTimestamp(new Date(2026, 10, 23, 18), 870);
    expect(new Date(start * 1000)).toEqual(new Date(2026, 10, 23, 14, 30));
    expect(placementLabel({ startAt: start }, "fr")).toBe("lun 23 · 14:30");
  });
});

describe("placementBounds", () => {
  const now = new Date(2026, 11, 2, 15, 40);
  const bounds = placementBounds(now);
  const seconds = (d: Date) => Math.floor(d.getTime() / 1000);

  it("couvre l'avenir : un horaire posé « Demain » ou dans trois mois est lu", () => {
    expect(seconds(new Date(2026, 11, 3, 9))).toBeLessThanOrEqual(bounds.to);
    expect(seconds(new Date(2027, 2, 2, 9))).toBeLessThanOrEqual(bounds.to);
  });

  it("garde les deux mois passés, du début du premier jour à la fin du dernier", () => {
    expect(bounds.from).toBe(seconds(new Date(2026, 9, 2)));
    expect(bounds.to).toBe(seconds(new Date(2027, 5, 4)) - 1);
  });

  it("ne change pas dans la journée (clé de requête stable jusqu'à minuit)", () => {
    expect(placementBounds(new Date(2026, 11, 2, 0, 1))).toEqual(bounds);
    expect(placementBounds(new Date(2026, 11, 2, 23, 59))).toEqual(bounds);
  });
});

describe("completionAt", () => {
  const now = new Date(2026, 11, 9, 15).getTime();
  const sec = (d: Date) => Math.floor(d.getTime() / 1000);

  it("créneau passé : la clôture prend la fin du créneau", () => {
    const end = sec(new Date(2026, 11, 8, 11));
    expect(completionAt({ endAt: end }, now)).toBe(end);
  });

  it("sans créneau, créneau à venir ou vieux de plus d'un an : le serveur date à maintenant", () => {
    expect(completionAt(null, now)).toBeUndefined();
    expect(completionAt({ endAt: sec(new Date(2026, 11, 10, 9)) }, now)).toBeUndefined();
    expect(completionAt({ endAt: sec(new Date(2025, 10, 1, 9)) }, now)).toBeUndefined();
  });
});
