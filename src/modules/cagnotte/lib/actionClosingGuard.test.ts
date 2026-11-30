import { describe, expect, it } from "vitest";
import { closingDeclarationAt, closingGuardIssues, type ClosingGuardInput } from "./actionClosingGuard";

const base: ClosingGuardInput = {
  previousStatus: "todo",
  status: "done",
  endDate: "",
  minutes: 0,
  features: { dates: true, timeSpent: true },
};

describe("closingGuardIssues", () => {
  it("passer à « Terminé » ou « À tester » exige échéance et temps", () => {
    expect(closingGuardIssues(base)).toEqual(["endDate", "timeSpent"]);
    expect(closingGuardIssues({ ...base, status: "totest" })).toEqual(["endDate", "timeSpent"]);
    expect(closingGuardIssues({ ...base, endDate: "2026-10-26T10:00:00.000Z", minutes: 30 })).toEqual([]);
  });

  it("les autres statuts, ou un statut inchangé, passent", () => {
    expect(closingGuardIssues({ ...base, status: "next" })).toEqual([]);
    expect(closingGuardIssues({ ...base, previousStatus: "done" })).toEqual([]);
  });

  it("de « À tester » à « Terminé » : la garde s'applique encore", () => {
    expect(closingGuardIssues({ ...base, previousStatus: "totest" })).toEqual(["endDate", "timeSpent"]);
  });

  it("à la création, un statut de clôture choisi d'emblée est gardé", () => {
    expect(closingGuardIssues({ ...base, previousStatus: null, minutes: 15 })).toEqual(["endDate"]);
  });

  it("n'exige rien que la modale ne permette de remplir", () => {
    expect(closingGuardIssues({ ...base, features: {} })).toEqual([]);
    expect(closingGuardIssues({ ...base, features: { subtasks: true } })).toEqual(["timeSpent"]);
    expect(closingGuardIssues({ ...base, features: { dates: true } })).toEqual(["endDate"]);
  });
});

describe("closingDeclarationAt", () => {
  const now = Date.UTC(2026, 10, 10, 12, 0);

  it("échéance passée : sa date en secondes (ISO ou timestamp en ms)", () => {
    const yesterday = Date.UTC(2026, 10, 9, 17, 0);
    expect(closingDeclarationAt(new Date(yesterday).toISOString(), now)).toBe(yesterday / 1000);
    expect(closingDeclarationAt(yesterday, now)).toBe(yesterday / 1000);
  });

  it("échéance absente, illisible, à venir ou de plus d'un an : rien (le serveur date à maintenant)", () => {
    expect(closingDeclarationAt("", now)).toBeUndefined();
    expect(closingDeclarationAt(null, now)).toBeUndefined();
    expect(closingDeclarationAt("pas une date", now)).toBeUndefined();
    expect(closingDeclarationAt(Date.UTC(2026, 10, 11), now)).toBeUndefined();
    expect(closingDeclarationAt(Date.UTC(2025, 10, 1), now)).toBeUndefined();
  });
});
