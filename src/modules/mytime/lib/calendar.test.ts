import { describe, expect, it } from "vitest";
import type { CompactSlot } from "@/modules/compact/types";
import { canRetime, dayLayout, gridHours, periodSummary, plannedMinutes, slotBlockKey, slotTarget } from "./calendar";

const DAY = new Date(2026, 11, 1);
const at = (day: Date, h: number, m = 0) => Math.floor(new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m).getTime() / 1000);

function slot(over: Partial<CompactSlot> & { startAt: number; endAt: number }): CompactSlot {
  return {
    actionId: "a1",
    taskId: "",
    kind: "action",
    name: "Relire",
    actionName: "Relire",
    projectId: "p1",
    parentType: "projects",
    projectName: "Projet",
    milestoneName: "",
    status: "todo",
    isDone: false,
    hasTasks: false,
    ...over,
  };
}

describe("dayLayout", () => {
  it("place les créneaux du jour en minutes et partage la largeur des chevauchements", () => {
    const a = slot({ actionId: "a", startAt: at(DAY, 9), endAt: at(DAY, 10) });
    const b = slot({ actionId: "b", startAt: at(DAY, 9, 30), endAt: at(DAY, 11) });
    const other = slot({ actionId: "c", startAt: at(new Date(2026, 11, 2), 9), endAt: at(new Date(2026, 11, 2), 10) });
    const placed = dayLayout([a, b, other], DAY);
    expect(placed.map((p) => [p.item.actionId, p.startMin, p.endMin, p.col, p.cols])).toEqual([
      ["a", 540, 600, 0, 2],
      ["b", 570, 660, 1, 2],
    ]);
  });

  it("rogne un créneau sur minuit à chacun des deux jours", () => {
    const night = slot({ startAt: at(DAY, 23), endAt: at(new Date(2026, 11, 2), 1) });
    expect(dayLayout([night], DAY).map((p) => [p.startMin, p.endMin])).toEqual([[1380, 1440]]);
    expect(dayLayout([night], new Date(2026, 11, 2)).map((p) => [p.startMin, p.endMin])).toEqual([[0, 60]]);
  });
});

describe("gridHours", () => {
  it("garde 6 h – 22 h, élargi à l'heure près pour tout montrer", () => {
    expect(gridHours([])).toEqual({ start: 6, end: 22 });
    const early = dayLayout([slot({ startAt: at(DAY, 5, 15), endAt: at(DAY, 6) })], DAY);
    const late = dayLayout([slot({ startAt: at(DAY, 22), endAt: at(DAY, 22, 30) })], DAY);
    expect(gridHours([early, late])).toEqual({ start: 5, end: 23 });
  });
});

describe("plannedMinutes", () => {
  it("compte la part de chaque créneau qui tombe dans le jour", () => {
    const late = slot({ actionId: "late", startAt: at(DAY, 14), endAt: at(DAY, 15, 30) });
    const early = slot({ actionId: "early", startAt: at(DAY, 8), endAt: at(DAY, 8, 45) });
    const night = slot({ actionId: "night", startAt: at(DAY, 23), endAt: at(new Date(2026, 11, 2), 2) });
    expect(plannedMinutes([late, early, night], DAY)).toBe(90 + 45 + 60);
    expect(plannedMinutes([late, early, night], new Date(2026, 11, 2))).toBe(120);
  });
});

describe("periodSummary", () => {
  const NEXT = new Date(2026, 11, 2);
  const night = slot({ actionId: "night", startAt: at(DAY, 23), endAt: at(NEXT, 1) });

  it("un créneau sur minuit compte une fois sur les deux jours, avec toutes ses minutes", () => {
    expect(periodSummary([night], [DAY, NEXT])).toEqual({ count: 1, minutes: 120 });
  });

  it("le lendemain seul, il compte avec sa part du jour (vue jour)", () => {
    expect(periodSummary([night], [NEXT])).toEqual({ count: 1, minutes: 60 });
  });

  it("un créneau qui déborde du mois précédent compte dans le mois, ses seules minutes du mois", () => {
    const lastOfNov = new Date(2026, 10, 30);
    const spill = slot({ actionId: "spill", startAt: at(lastOfNov, 23), endAt: at(DAY, 0, 30) });
    expect(periodSummary([spill], [DAY, NEXT])).toEqual({ count: 1, minutes: 30 });
  });

  it("ignore un créneau hors de la période", () => {
    const before = slot({ actionId: "before", startAt: at(new Date(2026, 10, 30), 9), endAt: at(new Date(2026, 10, 30), 10) });
    expect(periodSummary([before], [DAY, NEXT])).toEqual({ count: 0, minutes: 0 });
  });
});

describe("slotBlockKey", () => {
  it("distingue deux créneaux de la même tâche le même jour", () => {
    const morning = slot({ taskId: "t1", startAt: at(DAY, 9), endAt: at(DAY, 10) });
    const evening = slot({ taskId: "t1", startAt: at(DAY, 18), endAt: at(DAY, 19) });
    expect(slotBlockKey(morning)).not.toBe(slotBlockKey(evening));
    expect(slotBlockKey(morning)).toBe(slotBlockKey({ ...morning }));
  });
});

describe("canRetime", () => {
  it("refuse un créneau terminé ou celui d'une action à sous-tâches", () => {
    const base = { startAt: at(DAY, 9), endAt: at(DAY, 10) };
    expect(canRetime(slot(base))).toBe(true);
    expect(canRetime(slot({ ...base, kind: "task", taskId: "t1", hasTasks: true }))).toBe(true);
    expect(canRetime(slot({ ...base, isDone: true }))).toBe(false);
    expect(canRetime(slot({ ...base, hasTasks: true }))).toBe(false);
  });
});

describe("slotTarget", () => {
  it("situe une sous-tâche par son action, une action par son projet, sinon « Personnel »", () => {
    const base = { startAt: at(DAY, 9), endAt: at(DAY, 10, 30) };
    expect(slotTarget(slot({ ...base, kind: "task", taskId: "t1", name: "Tâche", actionName: "Action" }), "Personnel")).toEqual({
      actionId: "a1",
      taskId: "t1",
      name: "Tâche",
      context: "Action",
      parentId: "p1",
      parentType: "projects",
      minutes: 90,
    });
    expect(slotTarget(slot(base), "Personnel")).toMatchObject({ taskId: null, context: "Projet" });
    expect(slotTarget(slot({ ...base, projectName: "", parentType: "citoyens" }), "Personnel")).toMatchObject({ context: "Personnel", parentType: "citoyens" });
  });
});
