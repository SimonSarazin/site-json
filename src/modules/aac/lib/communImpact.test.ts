import { describe, it, expect } from "vitest";

import { buildCommunImpact, idsOf, validatedContributorIds } from "./communImpact";

const answer = (links: Record<string, unknown> = {}, vote: unknown = undefined) => ({ links, vote });

const valueOf = (items: ReturnType<typeof buildCommunImpact>, id: string) =>
  items.find((item) => item.id === id)?.value;

describe("idsOf", () => {
  it("rend les clés d'une map, rien pour `[]`, `{}`, `null` ou un scalaire", () => {
    expect(idsOf({ a: {}, b: { type: "citoyens" } })).toEqual(["a", "b"]);
    expect(idsOf([])).toEqual([]);
    expect(idsOf({})).toEqual([]);
    expect(idsOf(null)).toEqual([]);
    expect(idsOf("a")).toEqual([]);
  });

  it("ignore une clé vide", () => {
    expect(idsOf({ "": {}, " ": {}, a: {} })).toEqual(["a"]);
  });
});

describe("validatedContributorIds", () => {
  it("écarte les demandes à valider et les invitations, en booléen comme en chaîne", () => {
    expect(
      validatedContributorIds({
        ok: { type: "citoyens" },
        admin: { type: "citoyens", isAdmin: true },
        attente: { toBeValidated: true },
        attenteTexte: { toBeValidated: "true" },
        invite: { isInviting: true },
        inviteTexte: { isInviting: "true" },
        faux: { toBeValidated: false, isInviting: "false" },
      })
    ).toEqual(["ok", "admin", "faux"]);
  });
});

describe("buildCommunImpact", () => {
  it("ajoute les structures déclarées dans le formulaire d'usage, sans doublon avec « J'utilise »", () => {
    const items = buildCommunImpact({
      answer: answer({ tls: { org1: {} } }),
      declaredStructureIds: ["org1", "org2"],
      ownerIds: [],
      project: null,
    });

    expect(valueOf(items, "structures")).toBe(2);
    expect(valueOf(items, "people")).toBe(2);
  });

  it("rend les trois indicateurs dans l'ordre : structures, personnes, bénévoles", () => {
    const items = buildCommunImpact({
      answer: answer({ tls: { org1: {} }, contributors: { u1: {} } }),
      ownerIds: ["auteur"],
      project: null,
    });

    expect(items.map((item) => item.id)).toEqual(["structures", "people", "volunteers"]);
  });

  it("compte chaque personne une seule fois dans « Personnes impliquées »", () => {
    const items = buildCommunImpact({
      // u1 contribue ET s'intéresse ; l'auteur est aussi co-éditeur et intéressé.
      answer: answer({ tls: { org1: {}, org2: {} }, contributors: { u1: {} } }, { u1: {}, u2: {}, auteur: {} }),
      ownerIds: ["auteur", "auteur", "coediteur"],
      project: null,
    });

    // org1, org2, u1, u2, auteur, coediteur
    expect(valueOf(items, "people")).toBe(6);
    expect(valueOf(items, "structures")).toBe(2);
    expect(valueOf(items, "volunteers")).toBe(1);
  });

  it("bénévoles : contributeurs de la fiche ∪ contributeurs validés du projet, sans doublon", () => {
    const items = buildCommunImpact({
      answer: answer({ contributors: { u1: {}, u2: {} } }),
      ownerIds: [],
      project: { contributors: { u2: { isAdmin: true }, u3: {}, invite: { isInviting: true } } },
    });

    expect(valueOf(items, "volunteers")).toBe(3);
    expect(valueOf(items, "people")).toBe(3);
  });

  it("masque les indicateurs à 0", () => {
    const items = buildCommunImpact({ answer: answer({ tls: [], contributors: {} }, []), ownerIds: ["auteur"], project: null });

    expect(items).toEqual([{ id: "people", value: 1 }]);
  });

  it("rien du tout : liste vide", () => {
    expect(buildCommunImpact({ answer: {}, ownerIds: [], project: null })).toEqual([]);
    expect(buildCommunImpact({ answer: null, ownerIds: [""], project: null })).toEqual([]);
  });

  it("bénévoles mène à la section `contributeurs` seulement avec un projet lié", () => {
    const sansProjet = buildCommunImpact({ answer: answer({ contributors: { u1: {} } }), ownerIds: [], project: null });
    const avecProjet = buildCommunImpact({
      answer: answer({ contributors: { u1: {} } }),
      ownerIds: [],
      project: { contributors: undefined },
    });

    expect(sansProjet.find((item) => item.id === "volunteers")?.sectionId).toBeUndefined();
    expect(avecProjet.find((item) => item.id === "volunteers")?.sectionId).toBe("contributeurs");
  });
});
