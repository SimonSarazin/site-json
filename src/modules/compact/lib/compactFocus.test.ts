import { describe, expect, it } from "vitest";
import { actionsCriteria, isEmptyFocus, NO_FOCUS, toggleMilestone, togglePerson, toggleProject } from "./compactFocus";

describe("pile de filtres", () => {
  it("projet et personne se cumulent", () => {
    const f = togglePerson(toggleProject(NO_FOCUS, "p1"), "u1");
    expect(f).toEqual({ projectId: "p1", milestoneId: null, personId: "u1" });
    expect(isEmptyFocus(f)).toBe(false);
  });

  it("changer ou retirer le projet oublie le jalon, garde la personne", () => {
    const f = toggleMilestone(togglePerson(toggleProject(NO_FOCUS, "p1"), "u1"), "m1");
    expect(toggleProject(f, "p2")).toEqual({ projectId: "p2", milestoneId: null, personId: "u1" });
    expect(toggleProject(f, "p1")).toEqual({ projectId: null, milestoneId: null, personId: "u1" });
  });

  it("un jalon exige un projet", () => {
    expect(toggleMilestone(NO_FOCUS, "m1")).toBe(NO_FOCUS);
    expect(toggleMilestone(toggleMilestone(toggleProject(NO_FOCUS, "p1"), "m1"), "m1").milestoneId).toBeNull();
  });

  it("critères envoyés : seulement ceux qui sont posés", () => {
    expect(actionsCriteria({ projectId: "p1", milestoneId: "m1", personId: "u1" })).toEqual({ parentId: "p1", milestoneId: "m1", userId: "u1" });
    expect(actionsCriteria({ projectId: null, milestoneId: null, personId: "u1" })).toEqual({ userId: "u1" });
    expect(isEmptyFocus(NO_FOCUS)).toBe(true);
  });
});
