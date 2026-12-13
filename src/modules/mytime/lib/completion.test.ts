import { describe, expect, it } from "vitest";
import { completionBlocker } from "./completion";

const task = (checked: boolean, minutes = 0) => ({ taskId: "t", name: "t", checked, minutes });

describe("completionBlocker", () => {
  it("laisse passer une action qui a du temps", () => {
    expect(completionBlocker({ minutes: 30, tasks: [] })).toBeNull();
    expect(completionBlocker({ minutes: 30, tasks: [task(true, 30)] })).toBeNull();
  });

  it("arrête une action dont une sous-tâche n'est pas cochée, même avec du temps", () => {
    expect(completionBlocker({ minutes: 30, tasks: [task(true, 30), task(false)] })).toBe("uncheckedTasks");
  });

  it("arrête une action sans temps, et dit où le mettre", () => {
    expect(completionBlocker({ minutes: 0, tasks: [] })).toBe("noTime");
    expect(completionBlocker({ minutes: 0, tasks: [task(true, 0)] })).toBe("noTaskTime");
  });
});
