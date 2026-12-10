import { describe, expect, it } from "vitest";
import { applyGesture, canResize, dropMinutes, dropRequest, hourRange, minutesOfDay, packColumns, secondsAt, toSlots } from "./dayGrid";

const day = new Date(2026, 9, 15);
const at = (h: number, m = 0) => secondsAt(h * 60 + m, day);

describe("toSlots / canResize", () => {
  it("garde les créneaux valides et normalise", () => {
    const slots = toSlots([
      { actionId: "a", taskId: "", kind: "action", name: "A", startAt: at(9), endAt: at(10), hasTasks: true },
      { actionId: "b", taskId: "t1", kind: "task", name: "B", startAt: at(10), endAt: at(9) },
    ]);
    expect(slots).toHaveLength(1);
    expect(canResize(slots[0])).toBe(false);
    expect(canResize({ kind: "task", hasTasks: false })).toBe(true);
  });

  it("garde le parent de l'action (projet par défaut), pour ouvrir sa vue « Avancement »", () => {
    const [own, org] = toSlots([
      { actionId: "a", projectId: "p1", startAt: at(9), endAt: at(10) },
      { actionId: "b", projectId: "o1", parentType: "organizations", startAt: at(9), endAt: at(10) },
    ]);
    expect(own).toMatchObject({ projectId: "p1", parentType: "projects" });
    expect(org).toMatchObject({ projectId: "o1", parentType: "organizations" });
  });
});

describe("minutes / plage", () => {
  it("convertit dans le jour local et élargit la plage", () => {
    expect(minutesOfDay(at(9, 30), day)).toBe(570);
    expect(hourRange([], day)).toEqual({ start: 6, end: 22 });
    const early = toSlots([{ actionId: "a", startAt: at(5, 30), endAt: at(23, 15) }]);
    expect(hourRange(early, day)).toEqual({ start: 5, end: 24 });
  });
});

describe("packColumns", () => {
  it("répartit les chevauchements en colonnes", () => {
    const placed = packColumns([
      { item: "a", startMin: 540, endMin: 600 },
      { item: "b", startMin: 570, endMin: 630 },
      { item: "c", startMin: 700, endMin: 720 },
    ]);
    expect(placed.map((p) => [p.item, p.col, p.cols])).toEqual([["a", 0, 2], ["b", 1, 2], ["c", 0, 1]]);
  });
});

describe("applyGesture", () => {
  it("déplace en gardant la durée, aimanté au quart d'heure", () => {
    expect(applyGesture("move", 540, 600, 37)).toEqual({ start: 570, end: 630 });
  });
  it("étire un bord sans passer l'autre, ni sortir de la journée", () => {
    expect(applyGesture("end", 540, 600, -200)).toEqual({ start: 540, end: 555 });
    expect(applyGesture("start", 540, 600, -1000)).toEqual({ start: 0, end: 600 });
    expect(applyGesture("move", 1380, 1440, 120)).toEqual({ start: 1380, end: 1440 });
  });
});

describe("dropMinutes", () => {
  it("prend la durée de l'élément, au quart d'heure supérieur, un quart d'heure au moins, 8 h au plus", () => {
    expect(dropMinutes()).toBe(15);
    expect(dropMinutes(0)).toBe(15);
    expect(dropMinutes(20)).toBe(30);
    expect(dropMinutes(60)).toBe(60);
    expect(dropMinutes(20 * 60)).toBe(8 * 60);
  });
});

describe("dropRequest", () => {
  const item = { actionId: "a1", name: "Atelier", parentName: "Projet", status: "tracking", kind: "queue" as const };

  it("une action se pose : dates seulement (`place`)", () => {
    expect(dropRequest(item, 100, 1000)).toEqual({ slot: { actionId: "a1", taskId: "" }, startAt: 100, endAt: 1000, place: true });
  });

  it("une action personnelle garde son parent : elle s'écrira dans le contexte personnel", () => {
    expect(dropRequest({ ...item, parentType: "citoyens" }, 100, 1000).slot).toEqual({ actionId: "a1", taskId: "", parentType: "citoyens" });
  });

  it("une sous-tâche prend la durée du créneau et se déclare (`declare`)", () => {
    const subtask = { ...item, taskId: "t1" };
    expect(dropRequest(subtask, 100, 1000)).toEqual({ slot: { actionId: "a1", taskId: "t1" }, startAt: 100, endAt: 1000, declare: true });
  });
});
