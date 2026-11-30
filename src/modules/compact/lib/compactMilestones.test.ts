import { describe, expect, it } from "vitest";
import { milestoneProgress, milestoneState } from "./compactMilestones";

const counts = (done: number, total: number) => ({
  counts: { done, total, totest: 0, tracking: 0, next: 0, discuter: 0, todo: total - done },
});

describe("milestoneState / milestoneProgress", () => {
  it("atteint, en cours, au repos", () => {
    expect(milestoneState(counts(3, 3))).toBe("reached");
    expect(milestoneState(counts(1, 3))).toBe("live");
    expect(milestoneState(counts(0, 3))).toBe("idle");
    expect(milestoneState(counts(0, 0))).toBe("idle");
  });

  it("progression arrondie, 0 sans action", () => {
    expect(milestoneProgress(counts(1, 3))).toBe(33);
    expect(milestoneProgress(counts(0, 0))).toBe(0);
  });
});
