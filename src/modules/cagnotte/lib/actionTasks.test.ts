import { describe, expect, it, vi } from "vitest";
import type { Action } from "@communecter/cocolight-api-client";
import {
  applyTaskOperationLocally,
  findTaskIndex,
  generateTaskId,
  pushTask,
  readTasks,
  sumCheckedMinutes,
  toMinutes,
  type ActionTask,
} from "./actionTasks";

describe("toMinutes", () => {
  it("arrondit et borne à zéro, virgule décimale comprise", () => {
    expect(toMinutes(14.6)).toBe(15);
    expect(toMinutes("1,5")).toBe(2);
    expect(toMinutes("30")).toBe(30);
    expect(toMinutes(-5)).toBe(0);
    expect(toMinutes("")).toBe(0);
    expect(toMinutes("abc")).toBe(0);
    expect(toMinutes(undefined)).toBe(0);
  });
});

describe("readTasks", () => {
  it("lit le format legacy : coche booléenne ou chaîne, minutes, dates, auteur", () => {
    const tasks = readTasks([
      { taskId: "a", task: "Maquette", checked: true, timeSpent: 30, checkedUserId: "u1", checkedAt: { sec: 1_760_000_000, usec: 0 } },
      { taskId: "b", task: "Relecture", checked: "false", timeSpent: "15", userId: "u2" },
      { taskId: 7, task: "Ancienne", checked: "1" },
    ]);

    expect(tasks).toEqual([
      { taskId: "a", task: "Maquette", checked: true, timeSpent: 30, createdAt: undefined, checkedAt: 1_760_000_000_000, checkedUserId: "u1" },
      { taskId: "b", task: "Relecture", checked: false, timeSpent: 15, createdAt: undefined, checkedAt: undefined, userId: "u2" },
      { taskId: "7", task: "Ancienne", checked: true, timeSpent: 0, createdAt: undefined, checkedAt: undefined },
    ]);
  });

  it("sans `tasks` : liste vide, modifiable", () => {
    expect(readTasks(undefined)).toEqual([]);
    expect(readTasks(null)).toEqual([]);
  });

  it("refuse `tasks` en objet : `null`, rien ne s'y écrit", () => {
    expect(readTasks({ 0: { taskId: "a" } })).toBeNull();
    expect(readTasks("x")).toBeNull();
  });

  it("ignore les entrées qui ne sont pas des objets", () => {
    expect(readTasks([null, "x", { taskId: "a", task: "Ok" }])?.map((task) => task.taskId)).toEqual(["a"]);
  });
});

describe("findTaskIndex", () => {
  it("donne la position dans le tableau BRUT, entrées invalides comprises", () => {
    expect(findTaskIndex([null, { taskId: "a" }, { taskId: "b" }], "b")).toBe(2);
  });

  it("-1 sans identifiant, sans tableau ou sans correspondance", () => {
    expect(findTaskIndex([{ taskId: "a" }], "")).toBe(-1);
    expect(findTaskIndex({ taskId: "a" }, "a")).toBe(-1);
    expect(findTaskIndex([{ taskId: "a" }], "z")).toBe(-1);
  });
});

describe("sumCheckedMinutes", () => {
  it("ne compte que les sous-tâches cochées", () => {
    const tasks = readTasks([
      { taskId: "a", checked: true, timeSpent: 30 },
      { taskId: "b", checked: false, timeSpent: 20 },
      { taskId: "c", checked: "true", timeSpent: "15" },
    ]);
    expect(sumCheckedMinutes(tasks ?? [])).toBe(45);
  });
});

describe("generateTaskId", () => {
  it("13 caractères hexadécimaux, comme `uniqid()`", () => {
    expect(generateTaskId()).toMatch(/^[0-9a-f]{13}$/);
  });
});

describe("applyTaskOperationLocally", () => {
  const tasks: ActionTask[] = [
    { taskId: "a", task: "Maquette", checked: false, timeSpent: 30 },
    { taskId: "b", task: "Relecture", checked: false, timeSpent: 0 },
  ];

  it("ajout : libellé nettoyé, minutes arrondies, non cochée, identifiant `uniqid()` ; la liste d'origine reste intacte", () => {
    const next = applyTaskOperationLocally(tasks, { kind: "add", label: "  Impression  ", minutes: 14.6 });

    expect(next[2]).toEqual({ taskId: expect.stringMatching(/^[0-9a-f]{13}$/), task: "Impression", checked: false, timeSpent: 15 });
    expect(tasks).toHaveLength(2);
  });

  it("ajout sans libellé : rien n'est ajouté", () => {
    expect(applyTaskOperationLocally(tasks, { kind: "add", label: "   " })).toEqual(tasks);
  });

  it("coche, modification partielle (libellé vide ignoré), retrait par identifiant", () => {
    const checked = applyTaskOperationLocally(tasks, { kind: "toggle", taskId: "b", checked: true });
    const edited = applyTaskOperationLocally(checked, { kind: "edit", taskId: "b", label: "  ", minutes: 20 });

    expect(edited[1]).toEqual({ taskId: "b", task: "Relecture", checked: true, timeSpent: 20 });
    expect(edited[0]).toBe(tasks[0]);
    expect(applyTaskOperationLocally(edited, { kind: "remove", taskId: "a" }).map((task) => task.taskId)).toEqual(["b"]);
  });
});

describe("pushTask", () => {
  it("cochée : la coche porte sa date et son auteur, typés ; minutes nulles omises", async () => {
    const action = { updateField: vi.fn().mockResolvedValue({ result: true }) };

    await pushTask(action as unknown as Action, { taskId: "t1", task: " Maquette ", checked: true, timeSpent: 0 }, "u1");

    const [path, value, options] = action.updateField.mock.calls[0];
    expect(path).toBe("tasks");
    expect(value).toEqual({
      taskId: "t1",
      task: "Maquette",
      createdAt: expect.any(String),
      userId: "u1",
      checked: true,
      checkedAt: value.createdAt,
      checkedUserId: "u1",
    });
    expect(options).toEqual({
      arrayForm: true,
      setType: [
        { path: "checked", type: "boolean" },
        { path: "createdAt", type: "isoDate" },
        { path: "checkedAt", type: "isoDate" },
      ],
    });
  });
});
