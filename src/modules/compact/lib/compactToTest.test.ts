import { describe, expect, it } from "vitest";
import type { CompactToTest } from "../types";
import { toTestProjects, waitedDays } from "./compactToTest";

const item = (projectId: string): CompactToTest => ({
  actionId: projectId, name: "T", projectId, parentType: "projects", projectName: `P${projectId}`, milestoneName: "", minutes: 0, declaredBy: "", waitingSince: 0,
});

describe("toTestProjects / waitedDays", () => {
  it("compte les tâches par projet, ordre d'apparition", () => {
    expect(toTestProjects([item("1"), item("2"), item("1")])).toEqual([
      { projectId: "1", projectName: "P1", count: 2 },
      { projectId: "2", projectName: "P2", count: 1 },
    ]);
  });
  it("jours d'attente", () => {
    const now = new Date("2026-10-15T12:00:00Z");
    expect(waitedDays(now.getTime() / 1000 - 3600, now)).toBe(0);
    expect(waitedDays(now.getTime() / 1000 - 3 * 86400, now)).toBe(3);
    expect(waitedDays(0, now)).toBeNull();
  });
});
