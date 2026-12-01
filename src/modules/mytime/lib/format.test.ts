import { describe, expect, it } from "vitest";
import { dayKey, formatDuration, greetingKey, parseDuration } from "./format";

describe("formatDuration", () => {
  it("affiche les minutes seules sous l'heure", () => {
    expect(formatDuration(0)).toBe("0m");
    expect(formatDuration(45)).toBe("45m");
  });

  it("affiche heures et minutes sur deux chiffres au-delà", () => {
    expect(formatDuration(65)).toBe("1h05");
    expect(formatDuration(600)).toBe("10h00");
  });

  it("arrondit et borne à zéro", () => {
    expect(formatDuration(29.6)).toBe("30m");
    expect(formatDuration(-5)).toBe("0m");
    expect(formatDuration(Number.NaN)).toBe("0m");
  });
});

describe("parseDuration", () => {
  it.each([
    ["1h30", 90],
    ["1h", 60],
    ["1h 30", 90],
    ["1h30m", 90],
    ["90m", 90],
    ["90min", 90],
    ["45", 45],
    ["1:30", 90],
    ["1h30min", 90],
    ["1h30mn", 90],
    ["1 h 30 min", 90],
    ["1H30", 90],
    ["1 heure 30", 90],
    ["2 heures", 120],
    ["1,5h", 90],
    ["1.25h", 75],
    ["90 minutes", 90],
    ["45 mn", 45],
    ["", 0],
  ])("« %s » → %i min", (input, minutes) => {
    expect(parseDuration(input)).toBe(minutes);
  });

  it("refuse une saisie illisible", () => {
    expect(parseDuration("abc")).toBeNull();
    expect(parseDuration("h")).toBeNull();
    // Décimal sans unité : heures ou minutes ? On ne devine pas.
    expect(parseDuration("1.5")).toBeNull();
    expect(parseDuration("1.5h30")).toBeNull();
  });
});

describe("greetingKey / dayKey", () => {
  it("salue selon l'heure", () => {
    expect(greetingKey(9)).toBe("morning");
    expect(greetingKey(14)).toBe("afternoon");
    expect(greetingKey(20)).toBe("evening");
  });

  it("formate le jour local", () => {
    expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });
});
