import { describe, expect, it } from "vitest";
import {
  applyContributorChanges,
  calculateActionDiff,
  type DiffActionPrevious,
  type DiffActionNext,
} from "./actionDiffCalculator";
import { timestampToIso } from "@/modules/cagnotte/utils/actionDateHelpers";

/** Formatage des dates du calculateur, comme dans la modale. */
const formatTimestamp = timestampToIso;

/** Date locale (minuit) au format des champs de la modale. */
const isoDay = (year: number, month: number, day: number) => new Date(year, month - 1, day).toISOString();

const basePrevious: DiffActionPrevious = {
  name: "OriginalName",
  credits: 10,
  status: "todo",
  tags: ["tag1", "tag2"],
  contributors: [{ id: "user1", name: "Alice" }],
  date_start: undefined,
  date_end: undefined,
};

const baseNext: DiffActionNext = {
  name: "OriginalName",
  credits: 10,
  status: "todo",
  tags: ["tag1", "tag2"],
  contributors: [{ id: "user1", type: "citoyens", name: "Alice" }],
  startDate: "",
  endDate: "",
};

describe("calculateActionDiff", () => {
  it("retourne {} si aucun champ n'a changé", () => {
    expect(
      calculateActionDiff({
        previous: basePrevious,
        next: baseNext,
        formatTimestamp,
      }),
    ).toEqual({});
  });

  it("détecte un changement de name", () => {
    const diff = calculateActionDiff({
      previous: basePrevious,
      next: { ...baseNext, name: "NewName" },
      formatTimestamp,
    });
    expect(diff).toEqual({ name: "NewName" });
  });

  it("détecte un changement de credits", () => {
    const diff = calculateActionDiff({
      previous: basePrevious,
      next: { ...baseNext, credits: 50 },
      formatTimestamp,
    });
    expect(diff).toEqual({ credits: 50 });
  });

  it("détecte un changement de status", () => {
    const diff = calculateActionDiff({
      previous: basePrevious,
      next: { ...baseNext, status: "done" },
      formatTimestamp,
    });
    expect(diff).toEqual({ status: "done" });
  });

  it("détecte un changement de tags (ajout)", () => {
    const diff = calculateActionDiff({
      previous: basePrevious,
      next: { ...baseNext, tags: ["tag1", "tag2", "tag3"] },
      formatTimestamp,
    });
    expect(diff).toEqual({ tags: ["tag1", "tag2", "tag3"] });
  });

  it("détecte un changement de contributors (ajout) avec links.contributors construit", () => {
    const diff = calculateActionDiff({
      previous: basePrevious,
      next: {
        ...baseNext,
        contributors: [
          { id: "user1", type: "citoyens", name: "Alice" },
          { id: "user2", type: "citoyens", name: "Bob" },
        ],
      },
      formatTimestamp,
    });
    expect(diff).toEqual({
      "links.contributors": {
        user1: { type: "citoyens", isAdmin: true, name: "Alice" },
        user2: { type: "citoyens", isAdmin: true, name: "Bob" },
      },
    });
  });

  it("fallback : contributor ID utilisé comme nom si pas de name fourni ET introuvable dans previous", () => {
    const diff = calculateActionDiff({
      previous: basePrevious,
      next: {
        ...baseNext,
        contributors: [
          { id: "user1", type: "citoyens" },
          { id: "unknownUser", type: "citoyens" },
        ],
      },
      formatTimestamp,
    });
    expect(diff["links.contributors"]).toEqual({
      user1: { type: "citoyens", isAdmin: true, name: "Alice" },
      unknownUser: { type: "citoyens", isAdmin: true, name: "unknownUser" },
    });
  });

  it("supporte le type 'organizations' pour un contributeur organisation", () => {
    const diff = calculateActionDiff({
      previous: basePrevious,
      next: {
        ...baseNext,
        contributors: [
          { id: "user1", type: "citoyens", name: "Alice" },
          { id: "org1", type: "organizations", name: "OrgA" },
        ],
      },
      formatTimestamp,
    });
    expect(diff["links.contributors"]).toEqual({
      user1: { type: "citoyens", isAdmin: true, name: "Alice" },
      org1: { type: "organizations", isAdmin: true, name: "OrgA" },
    });
  });

  it("normalise les contributors (dedup + sort) avant compare", () => {
    // Doublon sur le même id → après dedup, identique au previous
    const diff = calculateActionDiff({
      previous: basePrevious,
      next: {
        ...baseNext,
        contributors: [
          { id: "user1", type: "citoyens", name: "Alice" },
          { id: "user1", type: "citoyens", name: "Alice" },
        ],
      },
      formatTimestamp,
    });
    expect(diff).toEqual({});
  });

  it("détecte un changement de startDate (ajout depuis vide)", () => {
    const diff = calculateActionDiff({
      previous: basePrevious,
      next: { ...baseNext, startDate: isoDay(2025, 3, 15) },
      formatTimestamp,
    });
    expect(diff).toEqual({ startDate: isoDay(2025, 3, 15) });
  });

  it("détecte la suppression d'une endDate (vide alors qu'il y avait un timestamp)", () => {
    const previous: DiffActionPrevious = {
      ...basePrevious,
      date_end: new Date(2025, 5, 15).getTime(), // 15 juin 2025
    };
    const diff = calculateActionDiff({
      previous,
      next: { ...baseNext, endDate: "" },
      formatTimestamp,
    });
    expect(diff).toEqual({ endDate: null });
  });

  it("combine plusieurs changements en un seul objet", () => {
    const diff = calculateActionDiff({
      previous: basePrevious,
      next: {
        ...baseNext,
        name: "Renamed",
        credits: 99,
        status: "done",
        startDate: isoDay(2025, 1, 1),
      },
      formatTimestamp,
    });
    expect(diff).toEqual({
      name: "Renamed",
      credits: 99,
      status: "done",
      startDate: isoDay(2025, 1, 1),
    });
  });
});

describe("calculateActionDiff — champs facultatifs de la fiche d'action", () => {
  it("ignore les champs absents de next (bloc non affiché)", () => {
    const diff = calculateActionDiff({
      previous: { ...basePrevious, milestoneId: "m1", importance: "urgent", max: 3, timeSpent: 30 },
      next: baseNext,
      formatTimestamp,
    });
    expect(diff).toEqual({});
  });

  it("détache l'action de son jalon (milestoneId vide → null)", () => {
    const diff = calculateActionDiff({
      previous: { ...basePrevious, milestoneId: "m1" },
      next: { ...baseNext, milestoneId: "" },
      formatTimestamp,
    });
    expect(diff).toEqual({ milestoneId: null });
  });

  it("rattache une action sans jalon", () => {
    const diff = calculateActionDiff({
      previous: { ...basePrevious, milestoneId: "" },
      next: { ...baseNext, milestoneId: "m2" },
      formatTimestamp,
    });
    expect(diff).toEqual({ milestoneId: "m2" });
  });

  it("jalon introuvable inchangé : aucune écriture", () => {
    const diff = calculateActionDiff({
      previous: { ...basePrevious, milestoneId: "disparu" },
      next: { ...baseNext, milestoneId: "disparu" },
      formatTimestamp,
    });
    expect(diff).toEqual({});
  });

  it("importance, max, temps passé et partage du temps", () => {
    const diff = calculateActionDiff({
      previous: { ...basePrevious, importance: "low", max: 2, timeSpent: 30, timeSharing: "split" },
      next: { ...baseNext, importance: "urgent", max: null, timeSpent: 45, timeSharing: "each" },
      formatTimestamp,
    });
    expect(diff).toEqual({ importance: "urgent", max: null, timeSpent: 45, timeSharing: "each" });
  });

  it("valeurs par défaut du document : rien sans changement effectif", () => {
    const diff = calculateActionDiff({
      previous: basePrevious,
      next: { ...baseNext, importance: "", max: null, timeSpent: 0, timeSharing: "split" },
      formatTimestamp,
    });
    expect(diff).toEqual({});
  });
});

describe("calculateActionDiff — keepDatesOnStatusChange", () => {
  const dated = {
    previous: { ...basePrevious, date_start: new Date(2025, 0, 1).getTime() },
    next: { ...baseNext, status: "next" as const, startDate: isoDay(2025, 1, 1) },
  };

  it("renvoie les dates non vides quand le statut change", () => {
    const diff = calculateActionDiff({ ...dated, formatTimestamp, keepDatesOnStatusChange: true });
    expect(diff).toEqual({ status: "next", startDate: isoDay(2025, 1, 1) });
  });

  it("sans l'option, seules les dates modifiées partent (comportement AAC)", () => {
    const diff = calculateActionDiff({ ...dated, formatTimestamp });
    expect(diff).toEqual({ status: "next" });
  });
});

describe("applyContributorChanges", () => {
  it("applique les ajouts et retraits du formulaire à la liste relue", () => {
    // u3 a candidaté depuis l'ouverture ; le formulaire retire u2 et ajoute u4.
    expect(applyContributorChanges(["u1", "u2", "u3"], ["u1", "u4"], ["u1", "u2"])).toEqual(["u1", "u3", "u4"]);
  });

  it("formulaire inchangé : la liste relue telle quelle", () => {
    expect(applyContributorChanges(["u1", "u3"], ["u1"], ["u1"])).toEqual(["u1", "u3"]);
  });

  it("un retrait déjà fait ailleurs ne réapparaît pas, un ajout déjà présent n'est pas doublé", () => {
    expect(applyContributorChanges(["u4"], ["u4"], ["u2"])).toEqual(["u4"]);
  });
});
