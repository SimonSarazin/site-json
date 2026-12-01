import { describe, expect, it } from "vitest";
import type { MyTimeAction } from "../types";
import { withActionMinutes, withoutAction, withoutTask, withTask } from "./optimistic";

const action = (actionId: string, minutes: number, tasks: MyTimeAction["tasks"] = []): MyTimeAction => ({
  actionId,
  name: actionId,
  parentId: "p",
  parentType: "projects",
  parentName: "",
  milestoneId: "",
  milestoneName: "",
  minutes,
  tasks,
});
const task = (taskId: string, minutes: number, checked: boolean) => ({ taskId, name: taskId, minutes, checked });

describe("withActionMinutes", () => {
  it("change la durée de la seule action visée, sans toucher la liste reçue", () => {
    const list = [action("a", 10), action("b", 20)];
    expect(withActionMinutes(list, "b", 90).map((a) => a.minutes)).toEqual([10, 90]);
    expect(list[1].minutes).toBe(20);
  });
});

describe("withTask", () => {
  it("recompte l'action sur ses sous-tâches cochées", () => {
    const list = [action("a", 30, [task("t1", 30, true), task("t2", 15, false)])];
    expect(withTask(list, "a", "t2", { checked: true })[0].minutes).toBe(45);
    expect(withTask(list, "a", "t1", { minutes: 60 })[0].minutes).toBe(60);
  });

  it("garde le temps affiché quand plus rien n'est coché", () => {
    const list = [action("a", 30, [task("t1", 30, true)])];
    const next = withTask(list, "a", "t1", { checked: false })[0];
    expect(next.tasks[0].checked).toBe(false);
    expect(next.minutes).toBe(30);
  });
});

describe("withoutTask / withoutAction", () => {
  it("retire la sous-tâche et recompte", () => {
    const list = [action("a", 45, [task("t1", 30, true), task("t2", 15, true)])];
    const next = withoutTask(list, "a", "t2")[0];
    expect(next.tasks.map((t) => t.taskId)).toEqual(["t1"]);
    expect(next.minutes).toBe(30);
  });

  it("retire l'action", () => {
    expect(withoutAction([action("a", 1), action("b", 2)], "a").map((a) => a.actionId)).toEqual(["b"]);
  });
});
