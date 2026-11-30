import { describe, expect, it } from "vitest";
import type { CompactNewsAction } from "../types";
import { dayLabel, forProject, groupByDay, timeAgo } from "./compactNews";

const action = (id: string, lastActivity: string | null, parentId = "p"): CompactNewsAction => ({
  id, name: id, status: "todo", parentId, parentName: null, creator: null, contributorsCount: 0, lastActivity,
});

describe("groupByDay", () => {
  it("regroupe par jour, du plus récent au plus ancien, sans-date en dernier", () => {
    const groups = groupByDay([
      action("a", new Date(2026, 9, 1, 9).toISOString()),
      action("b", new Date(2026, 9, 2, 8).toISOString()),
      action("c", new Date(2026, 9, 2, 18).toISOString()),
      action("d", null),
    ]);
    expect(groups.map((g) => g.items.map((i) => i.id))).toEqual([["c", "b"], ["a"], ["d"]]);
  });
});

describe("dayLabel", () => {
  const labels = { today: "Aujourd'hui", yesterday: "Hier", undated: "Sans date" };
  const now = new Date(2026, 9, 14, 12);
  it("aujourd'hui, hier, date, sans date", () => {
    expect(dayLabel(new Date(2026, 9, 14).getTime(), now, "fr", labels)).toBe("Aujourd'hui");
    expect(dayLabel(new Date(2026, 9, 13).getTime(), now, "fr", labels)).toBe("Hier");
    expect(dayLabel(new Date(2026, 9, 1).getTime(), now, "fr", labels)).toBe("jeudi 1 octobre");
    expect(dayLabel(0, now, "fr", labels)).toBe("Sans date");
  });
});

describe("timeAgo", () => {
  const now = new Date(2026, 9, 14, 12);
  it("formate l'écart dans la langue donnée", () => {
    expect(timeAgo(new Date(2026, 9, 14, 9).toISOString(), now, "fr")).toBe("il y a 3 heures");
    expect(timeAgo(new Date(2026, 9, 12, 12).toISOString(), now, "fr")).toBe("avant-hier");
    expect(timeAgo(null, now, "fr")).toBe("");
  });
});

describe("forProject", () => {
  it("filtre seulement quand un projet est sélectionné", () => {
    const items = [action("a", null, "p1"), action("b", null, "p2")];
    expect(forProject(items, "p2", (i) => i.parentId).map((i) => i.id)).toEqual(["b"]);
    expect(forProject(items, null, (i) => i.parentId)).toHaveLength(2);
  });
});
