import { describe, expect, it } from "vitest";
import { isCompactDashboard, isOkResponse, num, okOrThrow, record, rows, str } from "./coerce";

describe("coercions", () => {
  it("lit nombres et chaînes sans planter", () => {
    expect(num("12")).toBe(12);
    expect(num("abc")).toBe(0);
    expect(num(undefined)).toBe(0);
    expect(str("a")).toBe("a");
    expect(str(42)).toBe("42");
    expect(str({ $id: "x" })).toBe("");
    expect(str(null)).toBe("");
  });

  it("ne garde que les objets d'une liste", () => {
    expect(rows([{ a: 1 }, null, "x", [1], { b: 2 }])).toEqual([{ a: 1 }, { b: 2 }]);
    expect(rows({ 0: { a: 1 } })).toEqual([]);
    expect(record(null)).toEqual({});
    expect(record([1])).toEqual({});
  });
});

describe("réponses du backend", () => {
  it("accepte seulement result === true", () => {
    expect(isOkResponse({ result: true })).toBe(true);
    expect(isOkResponse({ result: "true" })).toBe(false);
    expect(isOkResponse(null)).toBe(false);
  });

  it("lève le message du refus, à défaut le message de repli", () => {
    expect(okOrThrow({ result: true, n: 1 }, "x")).toEqual({ result: true, n: 1 });
    expect(() => okOrThrow({ result: false, msg: "Non membre" }, "x")).toThrow("Non membre");
    expect(() => okOrThrow({ result: false, error: "Refusé" }, "x")).toThrow("Refusé");
    expect(() => okOrThrow(undefined, "Indisponible")).toThrow("Indisponible");
  });

  it("reconnaît un tableau de bord compact exploitable", () => {
    expect(isCompactDashboard({ result: true, projects: [], community: { activeUsers: [], members: [] } })).toBe(true);
    expect(isCompactDashboard({ result: true, projects: [] })).toBe(false);
    expect(isCompactDashboard({ result: false, projects: [], community: { activeUsers: [], members: [] } })).toBe(false);
    // L'écran Contexte lit `members.length` : sans `members`, la réponse est refusée.
    expect(isCompactDashboard({ result: true, projects: [], community: { activeUsers: [] } })).toBe(false);
    expect(isCompactDashboard({ result: true, projects: [], community: { activeUsers: [], members: null } })).toBe(false);
  });
});
