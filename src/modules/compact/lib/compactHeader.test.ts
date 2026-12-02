import { describe, expect, it } from "vitest";
import { dayBounds, formatMinutes, groupRendezVous, nextRendezVous, parseMongoDate, parseZonedDate, toRendezVous } from "./compactHeader";

describe("parseZonedDate", () => {
  it("lit l'heure murale de Paris, heure d'été comme d'hiver", () => {
    // Octobre : Paris en UTC+2 → 16:00 à Madagascar (UTC+3), pas 15:00.
    expect(parseZonedDate("09/10/2026 14:30")?.toISOString()).toBe("2026-10-09T12:30:00.000Z");
    // Janvier : Paris en UTC+1.
    expect(parseZonedDate("15/01/2027 10:00")?.toISOString()).toBe("2027-01-15T09:00:00.000Z");
  });
  it("rejette le reste", () => {
    expect(parseZonedDate(null)).toBeNull();
    expect(parseZonedDate("2026-10-05")).toBeNull();
  });
});

describe("parseMongoDate", () => {
  it("accepte les sérialisations Mongo courantes", () => {
    const iso = "2026-10-09T12:30:00.000Z";
    const ms = Date.parse(iso);
    expect(parseMongoDate({ sec: ms / 1000, usec: 0 })?.toISOString()).toBe(iso);
    expect(parseMongoDate({ $date: { $numberLong: String(ms) } })?.toISOString()).toBe(iso);
    expect(parseMongoDate({ $date: iso })?.toISOString()).toBe(iso);
    expect(parseMongoDate(ms / 1000)?.toISOString()).toBe(iso);
    expect(parseMongoDate(new Date(iso))?.toISOString()).toBe(iso);
    expect(parseMongoDate(null)).toBeNull();
  });
});

describe("toRendezVous", () => {
  it("préfère startDate, sinon convertit startDateFormatted depuis Paris, et trie", () => {
    const rows = toRendezVous({
      result: [
        { _id: "b", name: "RV B", startDateFormatted: "10/10/2026 09:00" },
        { _id: "a", name: "RV A", startDate: { sec: Date.parse("2026-10-09T13:00:00Z") / 1000 }, startDateFormatted: "09/10/2026 15:00" },
        { _id: "x", name: "sans date" },
      ],
      ok: 1,
    });
    expect(rows.map((r) => [r.id, r.start.toISOString()])).toEqual([
      ["a", "2026-10-09T13:00:00.000Z"],
      ["b", "2026-10-10T07:00:00.000Z"],
    ]);
  });
});

describe("groupRendezVous / nextRendezVous", () => {
  const now = new Date(2026, 9, 1, 10, 0);
  const rv = (id: string, d: Date) => ({ id, name: id, start: d });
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
