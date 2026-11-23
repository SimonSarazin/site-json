import { describe, expect, it } from "vitest";
import { historyDays, lastDays, minutesPerDay, minutesPerProject, periodBounds, splitByDay, toEntries, topActions, type PeriodAction } from "./period";

const at = (day: number, hour = 10) => Math.floor(new Date(2026, 10, day, hour).getTime() / 1000);

function action(over: Partial<PeriodAction>): PeriodAction {
  return {
    actionId: "a1",
    name: "Action",
    projectId: "p1",
    projectName: "Projet 1",
    milestoneId: "",
    milestoneName: "",
    minutes: 0,
    doneAt: null,
    subtasks: [],
    ...over,
  };
}

describe("periodBounds / lastDays", () => {
  it("couvre les N derniers jours locaux, aujourd'hui compris", () => {
    const now = new Date(2026, 10, 16, 15);
    const { from, to } = periodBounds(7, now);
    expect(new Date(from * 1000)).toEqual(new Date(2026, 10, 10));
    expect(new Date((to + 1) * 1000)).toEqual(new Date(2026, 10, 17));
    expect(lastDays(3, now).map((d) => d.getDate())).toEqual([14, 15, 16]);
  });
});

describe("splitByDay", () => {
  it("date chaque sous-tâche de sa coche", () => {
    const parts = splitByDay(
      action({
        minutes: 50,
        subtasks: [
          { label: "s1", minutes: 20, checkedAt: at(14) },
          { label: "s2", minutes: 30, checkedAt: at(15) },
        ],
      }),
    );
    expect(parts.map((p) => [p.key, p.minutes, p.done])).toEqual([
      ["2026-11-14", 20, false],
      ["2026-11-15", 30, false],
    ]);
  });

  it("date le temps global d'une action close de sa clôture", () => {
    expect(splitByDay(action({ minutes: 45, doneAt: at(16) })).map((p) => [p.key, p.minutes, p.done])).toEqual([["2026-11-16", 45, true]]);
  });

  it("compte une action close sans temps dans sa journée", () => {
    expect(splitByDay(action({ minutes: 0, doneAt: at(16) })).map((p) => [p.key, p.minutes, p.done])).toEqual([["2026-11-16", 0, true]]);
  });
});

describe("agrégats", () => {
  const entries = toEntries([
    action({ actionId: "a1", name: "Maquette", minutes: 60, doneAt: at(15) }),
    action({ actionId: "a2", name: "API", projectId: "p2", projectName: "Projet 2", minutes: 30, subtasks: [{ label: "s", minutes: 30, checkedAt: at(16) }] }),
    action({ actionId: "a3", name: "Revue", minutes: 15, doneAt: at(16) }),
  ]);

  it("répartit par jour, jours vides à zéro", () => {
    const days = minutesPerDay(entries, lastDays(3, new Date(2026, 10, 16)));
    expect(days.map((d) => d.minutes)).toEqual([0, 60, 45]);
  });

  it("totalise par projet, du plus gros au plus petit", () => {
    expect(minutesPerProject(entries)).toEqual([
      { projectId: "p1", projectName: "Projet 1", minutes: 75 },
      { projectId: "p2", projectName: "Projet 2", minutes: 30 },
    ]);
  });

  it("classe les tâches les plus longues", () => {
    expect(topActions(entries, 2).map((a) => [a.name, a.minutes, a.done])).toEqual([
      ["Maquette", 60, true],
      ["API", 30, false],
    ]);
  });

  it("reconstruit les journées, la plus récente d'abord", () => {
    const history = historyDays(entries);
    expect(history.map((d) => [d.key, d.minutes])).toEqual([
      ["2026-11-16", 45],
      ["2026-11-15", 60],
    ]);
    expect(history[0].projects.map((p) => p.projectName)).toEqual(["Projet 2", "Projet 1"]);
  });
});
