import { describe, expect, it } from "vitest";
import { dayItemTime, fromDateInput, scopedStats, shiftDay, toDateInput, toDay } from "./compactDay";

const day = toDay({
  totalMinutes: 150,
  actionsCount: 2,
  subtasksCount: 2,
  projects: [{ projectId: "p1", projectName: "P1", minutes: 120 }, { projectId: "p2", projectName: "P2", minutes: 30 }],
  actions: [
    { actionId: "a", name: "A", projectId: "p1", minutes: 120, doneAt: 2000, subtasks: [{ label: "s1", minutes: 60, checkedAt: 1500 }, { label: "s2", minutes: 60, checkedAt: 1200 }] },
    { actionId: "b", name: "B", projectId: "p2", minutes: 30, doneAt: null, subtasks: [] },
  ],
  rendezvous: [{ actionId: "r", name: "RV", startAt: 900, isDone: true }],
});

describe("toDay / dayItemTime", () => {
  it("normalise et date les tâches comme le legacy", () => {
    expect(day.actions[0].subtasks[1]).toEqual({ label: "s2", minutes: 60, checkedAt: 1200 });
    expect(dayItemTime(day.actions[0])).toBe(1200);
    expect(dayItemTime(day.actions[1])).toBeNull();
    expect(day.rendezvous[0]).toMatchObject({ name: "RV", startAt: 900, isDone: true, projectName: "" });
  });
});

describe("scopedStats", () => {
  it("totaux de la journée, ou restreints à un projet", () => {
    expect(scopedStats(day, null)).toEqual({ minutes: 150, actions: 2, subtasks: 2, projects: 2 });
    expect(scopedStats(day, "p2")).toEqual({ minutes: 30, actions: 1, subtasks: 0, projects: 1 });
  });
});

describe("jours", () => {
  it("décale et convertit pour l'input date, en jour local", () => {
    const d = new Date(2026, 9, 31, 15, 0);
    expect(toDateInput(shiftDay(d, 1))).toBe("2026-11-01");
    expect(fromDateInput("2026-10-15")?.getDate()).toBe(15);
    expect(fromDateInput("15/10/2026")).toBeNull();
  });
});
