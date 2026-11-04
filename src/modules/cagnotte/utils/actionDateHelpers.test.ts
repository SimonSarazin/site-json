import { describe, expect, it } from "vitest";
import { parseActionDate, timestampToIso, toIsoOrNull } from "./actionDateHelpers";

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
