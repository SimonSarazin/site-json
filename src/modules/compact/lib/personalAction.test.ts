import { describe, expect, it } from "vitest";
import { personalActionUpdates, toPersonalAction } from "./personalAction";

describe("toPersonalAction", () => {
  it("lit le nom, le temps déclaré et le statut", () => {
    expect(toPersonalAction({ serverData: { name: "Lire", timeSpent: "45", status: "todo" } })).toEqual({
      name: "Lire",
      minutes: 45,
      done: false,
      fromTasks: false,
    });
  });

  it("avec des sous-tâches, le temps est la somme des cochées", () => {
    const view = toPersonalAction({
      serverData: {
        name: "Ranger",
        timeSpent: 999,
        status: "done",
        tasks: [
          { taskId: "t1", task: "a", checked: true, timeSpent: 20 },
          { taskId: "t2", task: "b", checked: false, timeSpent: 30 },
        ],
      },
    });
    expect(view).toEqual({ name: "Ranger", minutes: 20, done: true, fromTasks: true });
  });

  it("document vide : valeurs neutres", () => {
    expect(toPersonalAction(null)).toEqual({ name: "", minutes: 0, done: false, fromTasks: false });
  });
});

describe("personalActionUpdates", () => {
  const before = { name: "Lire", minutes: 45, done: false, fromTasks: false };

  it("rien de changé : rien à écrire", () => {
    expect(personalActionUpdates(before, { name: " Lire ", minutes: 45 })).toEqual({});
  });

  it("le nom et le temps changés s'écrivent", () => {
    expect(personalActionUpdates(before, { name: "Relire", minutes: 60 })).toEqual({ name: "Relire", timeSpent: 60 });
  });

  it("un nom vide garde l'ancien ; un temps négatif devient zéro", () => {
    expect(personalActionUpdates(before, { name: "  ", minutes: -5 })).toEqual({ timeSpent: 0 });
  });

  it("le temps tiré des sous-tâches ne s'écrit pas", () => {
    expect(personalActionUpdates({ ...before, fromTasks: true }, { name: "Lire", minutes: 90 })).toEqual({});
  });
});
