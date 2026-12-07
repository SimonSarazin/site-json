import { describe, it, expect } from "vitest";
import { administersOtherHost, alsoListedIn, readOtherDirectoriesChoose, selectedHostIds, selectionChanges } from "./otherDirectories";

const CAE = "677e7e13bd08b2478f5f5314";
const TIERS_LIEUX = "5ec3b895690864db108b46b8";
const PROJETSRE = "6abb847deb4ce02b4c3e6b4e";

const answer = {
  answers: {
    aapStep2: {
      choose: {
        [CAE]: { value: "selected", type: "organizations", name: "Fédération des CAE" },
        [TIERS_LIEUX]: { value: "notselected", type: "organizations", name: "Tiers-lieux" },
        [PROJETSRE]: { value: "selected", type: "organizations" },
      },
    },
  },
};

describe("readOtherDirectoriesChoose", () => {
  it("lit la table choose de l'étape aapStep2", () => {
    expect(readOtherDirectoriesChoose(answer)).toBe(answer.answers.aapStep2.choose);
  });

  it("rend undefined sans étape, sans table ou sur une valeur qui n'est pas une table", () => {
    expect(readOtherDirectoriesChoose(null)).toBeUndefined();
    expect(readOtherDirectoriesChoose({ answers: {} })).toBeUndefined();
    expect(readOtherDirectoriesChoose({ answers: { aapStep2: { choose: "selected" } } })).toBeUndefined();
    expect(readOtherDirectoriesChoose({ answers: { aapStep2: { choose: [] } } })).toBeUndefined();
  });
});

describe("selectedHostIds", () => {
  it("garde les porteurs dont l'entrée vaut selected", () => {
    const choose = readOtherDirectoriesChoose(answer);
    expect(selectedHostIds(choose, [CAE, TIERS_LIEUX, PROJETSRE, "autre"])).toEqual([CAE, PROJETSRE]);
    expect(selectedHostIds(undefined, [CAE])).toEqual([]);
  });
});

describe("selectionChanges", () => {
  it("publie les cases cochées, retire les décochées, ignore les inchangées", () => {
    expect(selectionChanges(new Set([CAE, PROJETSRE]), new Set([CAE, TIERS_LIEUX]))).toEqual({
      [TIERS_LIEUX]: "selected",
      [PROJETSRE]: "notselected",
    });
    expect(selectionChanges(new Set([CAE]), new Set([CAE]))).toEqual({});
  });
});

describe("alsoListedIn", () => {
  it("nomme les autres annuaires qui publient le commun, sans le contexte courant", () => {
    expect(alsoListedIn(answer, CAE)).toEqual([PROJETSRE]);
    expect(alsoListedIn(answer, TIERS_LIEUX)).toEqual(["Fédération des CAE", PROJETSRE]);
  });

  it("rien sans table", () => {
    expect(alsoListedIn({}, CAE)).toEqual([]);
  });
});

describe("administersOtherHost", () => {
  const user = (links: unknown) => ({ links });

  it("vrai pour un admin actif d'une organisation ou d'un projet autre que le porteur courant", () => {
    expect(administersOtherHost(user({ memberOf: { o1: { isAdmin: true } } }), "ctx")).toBe(true);
    expect(administersOtherHost(user({ projects: { p1: { isAdmin: "true" } } }), "ctx")).toBe(true);
  });

  it("faux pour le seul porteur courant, un lien non actif ou sans liens", () => {
    expect(administersOtherHost(user({ memberOf: { ctx: { isAdmin: true } } }), "ctx")).toBe(false);
    expect(administersOtherHost(user({ memberOf: { o1: { isAdmin: true, isAdminPending: true } } }), "ctx")).toBe(false);
    expect(administersOtherHost(user({ memberOf: { o1: { isAdmin: true, toBeValidated: true } } }), "ctx")).toBe(false);
    expect(administersOtherHost(user({ memberOf: { o1: { isAdmin: true, isInviting: true } } }), "ctx")).toBe(false);
    expect(administersOtherHost(user({ memberOf: { o1: { type: "organizations" } } }), "ctx")).toBe(false);
    expect(administersOtherHost(user(undefined), "ctx")).toBe(false);
    expect(administersOtherHost(null, "ctx")).toBe(false);
  });
});
