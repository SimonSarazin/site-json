import { describe, expect, it } from "vitest";
import { minutesBetween, parseActionDate, timeFromDates, timestampToIso, toIsoOrNull } from "./actionDateHelpers";

describe("parseActionDate / toIsoOrNull", () => {
  it("garde l'heure d'une date ISO (mode date + heure)", () => {
    expect(toIsoOrNull("2026-09-17T16:30:00.000Z")).toBe("2026-09-17T16:30:00.000Z");
    expect(toIsoOrNull("2026-09-17T19:30:00+03:00")).toBe("2026-09-17T16:30:00.000Z");
    expect(toIsoOrNull("2026-09-17T16:30")).not.toBeNull();
  });

  it("rend null pour une valeur vide ou invalide", () => {
    expect(toIsoOrNull("")).toBeNull();
    expect(toIsoOrNull("   ")).toBeNull();
    expect(toIsoOrNull(undefined)).toBeNull();
    expect(toIsoOrNull("2026-13-45T10:00:00Z")).toBeNull();
    expect(parseActionDate("demain")).toBeNull();
  });

  it("ne lit plus le format JJ/MM/AAAA", () => {
    expect(parseActionDate("17/09/2026")).toBeNull();
    expect(toIsoOrNull("17/09/2026")).toBeNull();
  });
});

describe("timestampToIso", () => {
  it("convertit un timestamp ms en ISO", () => {
    expect(timestampToIso(Date.UTC(2026, 8, 17, 16, 30))).toBe("2026-09-17T16:30:00.000Z");
  });

  it("rend '' sans timestamp ou pour un timestamp invalide", () => {
    expect(timestampToIso(undefined)).toBe("");
    expect(timestampToIso(null)).toBe("");
    expect(timestampToIso(0)).toBe("");
    expect(timestampToIso(NaN)).toBe("");
  });
});

describe("minutesBetween", () => {
  it("durée en minutes entre deux dates ISO", () => {
    expect(minutesBetween("2026-11-09T09:00:00.000Z", "2026-11-09T10:30:00.000Z")).toBe(90);
  });

  it("0 si une date manque, est invalide, ou si la fin ne suit pas le début", () => {
    expect(minutesBetween("", "2026-11-09T10:30:00.000Z")).toBe(0);
    expect(minutesBetween("2026-11-09T09:00:00.000Z", "pas une date")).toBe(0);
    expect(minutesBetween("2026-11-09T10:00:00.000Z", "2026-11-09T09:00:00.000Z")).toBe(0);
  });
});

describe("timeFromDates", () => {
  const nine = "2026-11-09T09:00:00.000Z";
  const range = (end: string) => ({ start: nine, end });

  it("temps vide : la durée des nouvelles dates", () => {
    expect(timeFromDates(0, { start: "", end: "" }, range("2026-11-09T10:30:00.000Z"))).toBe(90);
  });

  it("temps égal à la durée des dates précédentes (déduit) : recalculé", () => {
    expect(timeFromDates(90, range("2026-11-09T10:30:00.000Z"), range("2026-11-09T11:00:00.000Z"))).toBe(120);
  });

  it("temps saisi, ou dates sans durée : rien", () => {
    expect(timeFromDates(30, range("2026-11-09T10:30:00.000Z"), range("2026-11-09T11:00:00.000Z"))).toBeNull();
    expect(timeFromDates(0, { start: "", end: "" }, range(""))).toBeNull();
  });
});
