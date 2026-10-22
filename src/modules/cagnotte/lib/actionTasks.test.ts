import { describe, expect, it } from "vitest";
import { findTaskIndex, generateTaskId, readTasks, sumCheckedMinutes, toMinutes } from "./actionTasks";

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
