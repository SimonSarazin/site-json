import { describe, expect, it } from "vitest";
import { dayBounds, formatMinutes, groupRendezVous, nextRendezVous, parseRvDate, toRendezVous } from "./compactHeader";

describe("parseRvDate", () => {
  it("lit dd/mm/YYYY HH:MM en heure locale", () => {
    const d = parseRvDate("05/10/2026 14:30")!;
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()]).toEqual([2026, 9, 5, 14, 30]);
  });
  it("rejette le reste", () => {
    expect(parseRvDate(null)).toBeNull();
    expect(parseRvDate("2026-10-05")).toBeNull();
  });
});

describe("toRendezVous", () => {
  it("accepte le résultat brut d'agrégation et trie par date", () => {
    const rows = toRendezVous({
      result: [
        { _id: "b", name: "RV B", startDateFormatted: "06/10/2026 09:00" },
        { _id: "a", name: "RV A", startDateFormatted: "05/10/2026 09:00" },
        { _id: "x", name: "sans date" },
      ],
      ok: 1,
    });
    expect(rows.map((r) => r.id)).toEqual(["a", "b"]);
  });
});

describe("groupRendezVous / nextRendezVous", () => {
  const now = new Date(2026, 9, 1, 10, 0);
  const rv = (id: string, d: Date) => ({ id, name: id, start: d, startLabel: "" });
  const items = [
    rv("passé", new Date(2026, 8, 30, 9)),
    rv("ce-matin", new Date(2026, 9, 1, 8)),
    rv("ce-soir", new Date(2026, 9, 1, 18)),
    rv("semaine", new Date(2026, 9, 10, 9)),
    rv("loin", new Date(2026, 10, 20, 9)),
  ];

  it("répartit aujourd'hui / 14 jours / plus tard, sans le passé", () => {
    const g = groupRendezVous(items, now);
    expect(g.today.map((r) => r.id)).toEqual(["ce-matin", "ce-soir"]);
    expect(g.soon.map((r) => r.id)).toEqual(["semaine"]);
    expect(g.later.map((r) => r.id)).toEqual(["loin"]);
  });

  it("le prochain est le premier non commencé", () => {
    expect(nextRendezVous(items, now)?.id).toBe("ce-soir");
  });
});

describe("formatMinutes / dayBounds", () => {
  it("formate les durées", () => {
    expect(formatMinutes(45)).toBe("45 min");
    expect(formatMinutes(125)).toBe("2 h 05");
    expect(formatMinutes(-3)).toBe("0 min");
  });
  it("couvre la journée locale", () => {
    const { from, to } = dayBounds(new Date(2026, 9, 1, 15, 0));
    expect(to - from).toBe(86399);
    expect(new Date(from * 1000).getHours()).toBe(0);
  });
});
