import { describe, expect, it } from "vitest";
import { formatHours, toHoursRows } from "./compactHours";

describe("formatHours", () => {
  it("reprend le format du legacy", () => {
    expect(formatHours(0)).toBe("0min");
    expect(formatHours(0.5)).toBe("30min");
    expect(formatHours(2.25)).toBe("2h 15min");
    expect(formatHours(26)).toBe("1j 2h");
    expect(formatHours(365 * 24 + 1)).toBe("1a 1h");
  });
});

describe("toHoursRows", () => {
  it("normalise les personnes et trie par heures décroissantes", () => {
    const rows = toHoursRows(
      [
        { userId: "a", name: "A", totalHours: 1, actionsCount: 2 },
        { userId: "b", name: "B", profilThumbImageUrl: "/b.png", totalHours: 3.5, actionsCount: 1 },
      ],
      "users",
    );
    expect(rows.map((r) => r.id)).toEqual(["b", "a"]);
    expect(rows[0]).toEqual({ id: "b", name: "B", image: "/b.png", totalHours: 3.5, actionsCount: 1 });
  });

  it("normalise les projets, tolère une réponse vide", () => {
    expect(toHoursRows([{ projectId: "p", projectName: "P", projectImage: null, totalHours: 2, actionsCount: 4 }], "projects")[0].name).toBe("P");
    expect(toHoursRows(undefined, "projects")).toEqual([]);
  });
});
