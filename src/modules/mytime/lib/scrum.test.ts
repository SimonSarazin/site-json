import { describe, expect, it } from "vitest";
import type { PeriodAction } from "./period";
import { doneText, nextText, scrumMessage } from "./scrum";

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

describe("scrum", () => {
  it("numérote le « Fait » du jour, sous-tâches cochées ce jour-là en retrait", () => {
    const actions = [
      action({ actionId: "a1", name: "Maquette", minutes: 60, doneAt: at(15) }),
      action({
        actionId: "a2",
        name: "API",
        projectId: "p2",
        projectName: "Projet 2",
        minutes: 50,
        subtasks: [
          { label: "Routes", minutes: 30, checkedAt: at(16) },
          { label: "Hier", minutes: 20, checkedAt: at(15) },
          { label: "À faire", minutes: 0, checkedAt: null },
        ],
      }),
      action({ actionId: "a3", name: "Revue", minutes: 15, doneAt: at(16) }),
      action({ actionId: "a4", name: "Ticket", doneAt: at(16) }),
    ];
    expect(doneText(actions, "2026-11-16")).toBe(
      "1. API (Projet 2) — 30m\n    - Routes — 30m\n2. Revue (Projet 1) ✓ — 15m\n3. Ticket (Projet 1) ✓",
    );
    expect(doneText(actions, "2026-11-14")).toBe("");
  });

  it("numérote la file Next avec ses sous-tâches restantes", () => {
    const next = [
      { name: "Déployer", parentName: "Atlas", tasks: [{ name: "Build", checked: true }, { name: "Migrer\nla base", checked: false }] },
      { name: "Relire", parentName: "" },
    ];
    expect(nextText(next)).toBe("1. Déployer (Atlas)\n    - Migrer la base\n2. Relire");
  });

  it("remplace les sections vides par un tiret", () => {
    const message = scrumMessage({ title: "Scrum 16/11", done: "Fait", next: "Demain", blockers: "Blocages" }, { done: "• A", next: "", blockers: " " });
    expect(message).toBe("📅 Scrum 16/11\n\n✅ Fait\n• A\n\n➡️ Demain\n—\n\n🚧 Blocages\n—");
  });
});
