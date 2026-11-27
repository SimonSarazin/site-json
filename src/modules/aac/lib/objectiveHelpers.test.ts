import { describe, expect, it, vi } from "vitest";
import {
  actionCreatedLabel,
  actionRights,
  canManageObjectiveActions,
  normalizeActionForEdit,
  resolveCommunOwnerIds,
  fundableItemToMilestone,
  fundableItemToMilestoneRef,
  isClosedMilestone,
  splitOpenAndClosedMilestones,
  toMilestoneStatus,
  uniqueActionRows,
} from "./objectiveHelpers";
import type { CagnotteFundableItem, FundingAction } from "@/modules/cagnotte/types";
import type { MilestoneCardPermissions } from "@/modules/cagnotte/permissions/types";

describe("resolveCommunOwnerIds", () => {
  it("retient le déposant, quel que soit le visiteur", () => {
    expect(resolveCommunOwnerIds({ userId: "deposant" })).toEqual(["deposant"]);
  });

  /**
   * Porter l'appel donne le droit de sélectionner, valider et promouvoir un commun —
   * pas d'écrire dans son plan de financement à la place du déposant. L'admin de
   * l'appel obtient paliers et actions par le PROJET lié quand il l'administre,
   * jamais par sa qualité d'admin de l'appel.
   */
  it("ne retient PAS l'admin de l'appel : ce n'est pas lui qui porte le commun", () => {
    expect(resolveCommunOwnerIds({ userId: "deposant" })).not.toContain("admin-cae");
  });

  it("lit `userId` et non `user` — sur un commun porté par une orga, `user` est l'ORGA", () => {
    const communPorteParUneOrga = { userId: "deposant", user: { _id: "org-42" } };
    expect(resolveCommunOwnerIds(communPorteParUneOrga)).toEqual(["deposant"]);
  });

  it("rend une liste vide quand la réponse ne dit pas qui l'a déposée", () => {
    expect(resolveCommunOwnerIds(null)).toEqual([]);
    expect(resolveCommunOwnerIds({})).toEqual([]);
  });
});

describe("canManageObjectiveActions", () => {
  it("exige un projet — une proposition non promue n'a pas d'actions", () => {
    expect(canManageObjectiveActions("proj-1")).toBe(true);
    expect(canManageObjectiveActions("")).toBe(false);
    expect(canManageObjectiveActions("   ")).toBe(false);
    expect(canManageObjectiveActions(null)).toBe(false);
    expect(canManageObjectiveActions(undefined)).toBe(false);
  });
});

describe("normalizeActionForEdit", () => {
  it("dédoublonne les tags — le legacy les persiste en double à la création", () => {
    // Ce que `/costum/project/action/request/new` écrit pour un `tags: ["design"]` posté.
    const action = normalizeActionForEdit({ name: "Maquettes", tags: ["design", "design"] });
    expect(action.tags).toEqual(["design"]);
  });

  it("écarte les tags vides et les valeurs non-string", () => {
    const action = normalizeActionForEdit({ tags: ["ux", "", null, 42, "ux"] });
    expect(action.tags).toEqual(["ux"]);
  });

  it("expose l'auteur, `creator` d'abord puis `idUserAuthor`", () => {
    expect(normalizeActionForEdit({ creator: "u1", idUserAuthor: "u2" }).authorId).toBe("u1");
    expect(normalizeActionForEdit({ idUserAuthor: "u2" }).authorId).toBe("u2");
    // Documents anciens : personne n'est déclaré — l'action reste éditable par l'admin seul.
    expect(normalizeActionForEdit({ name: "Sans auteur" }).authorId).toBe("");
  });

  // Les gardes révisées (`canEditAction`, `canDeleteAction`, `canMarkActionDone`,
  // `canCandidateAction`) testent `status === "done"` / `status !== "todo"` en
  // égalité STRICTE : un statut recopié tel quel du backend leur échappe.
  it("ramène le statut aux deux valeurs du domaine, comme l'enveloppe — `disabled` reste cochable", () => {
    expect(normalizeActionForEdit({ status: "disabled" }).status).toBe("todo");
    expect(normalizeActionForEdit({ status: "archived" }).status).toBe("todo");
    expect(normalizeActionForEdit({}).status).toBe("todo");
  });

  it("recopie le maximum de contributeurs ; absent ou nul = sans limite", () => {
    expect(normalizeActionForEdit({ max: 3 }).max).toBe(3);
    expect(normalizeActionForEdit({ max: "2" }).max).toBe(2);
    expect(normalizeActionForEdit({ max: 0 }).max).toBeNull();
    expect(normalizeActionForEdit({}).max).toBeNull();
  });

  it("reconnaît `done` quelle que soit la casse — une action terminée ne se rouvre pas par un `Done`", () => {
    expect(normalizeActionForEdit({ status: "Done" }).status).toBe("done");
    expect(normalizeActionForEdit({ status: "DONE" }).status).toBe("done");
    expect(normalizeActionForEdit({ status: "done" }).status).toBe("done");
  });
});

/**
 * `useCagnotteAdapter` pose `depenseIndex: matchedDepense?.index ?? -1`, où `-1` est
 * la SENTINELLE « ce palier projet n'a pas de dépense associée ». Elle ne doit jamais
 * ressortir comme un index : la chaîne de mutation lui donne priorité sur l'index
 * résolu et écrirait dans `answers.<step>.depense.-1`.
 */
describe("fundableItemToMilestone — la sentinelle -1 ne sort pas", () => {
  const item = (over: Partial<CagnotteFundableItem> = {}) =>
    ({
      fromType: "depense",
      itemId: "i1",
      milestoneId: "m1",
      depenseIndex: 0,
      name: "Palier",
      price: 100,
      status: "open",
      actions: [],
      funding: [],
      currentFunding: 0,
      unpaidFunding: 0,
      userPledge: 0,
      allFunding: [],
      ...over,
    }) as CagnotteFundableItem;

  it("garde un index réel, y compris 0", () => {
    expect(fundableItemToMilestone(item({ depenseIndex: 0 })).answerDepenseIndex).toBe(0);
    expect(fundableItemToMilestoneRef(item({ depenseIndex: 3 })).answerDepenseIndex).toBe(3);
  });

  it("écarte la sentinelle -1, sur les deux formes", () => {
    expect(fundableItemToMilestone(item({ depenseIndex: -1 })).answerDepenseIndex).toBeUndefined();
    expect(fundableItemToMilestoneRef(item({ depenseIndex: -1 })).answerDepenseIndex).toBeUndefined();
  });

  it("reporte les champs du palier sans les inventer", () => {
    const m = fundableItemToMilestone(item({ name: "Serveur", price: 250, description: undefined }));
    expect(m.title).toBe("Serveur");
    expect(m.targetAmount).toBe(250);
    expect(m.description).toBe("");
  });
});

describe("toMilestoneStatus", () => {
  it("laisse passer les trois valeurs du domaine", () => {
    expect(toMilestoneStatus("open")).toBe("open");
    expect(toMilestoneStatus("done")).toBe("done");
    expect(toMilestoneStatus("close")).toBe("close");
  });

  it("traite tout statut inconnu comme ouvert — jamais figé par erreur", () => {
    expect(toMilestoneStatus(undefined)).toBe("open");
    expect(toMilestoneStatus("")).toBe("open");
    expect(toMilestoneStatus("archivé")).toBe("open");
  });
});

describe("isClosedMilestone", () => {
  it("clos ou terminé : fermé ; ouvert ou inconnu : en cours", () => {
    expect(isClosedMilestone({ status: "close" })).toBe(true);
    expect(isClosedMilestone({ status: "done" })).toBe(true);
    expect(isClosedMilestone({ status: "open" })).toBe(false);
    expect(isClosedMilestone({ status: "archivé" })).toBe(false);
  });
});

describe("splitOpenAndClosedMilestones", () => {
  const item = (itemId: string, status: string) => ({ itemId, status }) as unknown as CagnotteFundableItem;

  it("en cours puis clos, chacun dans son ordre, avec sa position dans la liste complète", () => {
    const { open, closed } = splitOpenAndClosedMilestones([
      item("a", "close"),
      item("b", "open"),
      item("c", "done"),
      item("d", "open"),
    ]);
    expect(open.map(({ item: it, index }) => `${it.itemId}:${index}`)).toEqual(["b:1", "d:3"]);
    expect(closed.map(({ item: it, index }) => `${it.itemId}:${index}`)).toEqual(["a:0", "c:2"]);
  });

  it("liste vide : deux groupes vides", () => {
    expect(splitOpenAndClosedMilestones([])).toEqual({ open: [], closed: [] });
  });
});

// La langue active, lue par `actionCreatedLabel`.
const { mockI18n } = vi.hoisted(() => ({ mockI18n: { language: "fr" } }));
vi.mock("@/i18n", () => ({ default: mockI18n }));

describe("actionCreatedLabel", () => {
  const label = (created?: string | number) =>
    actionCreatedLabel({ id: "a1", name: "Atelier", credits: 0, status: "todo", tags: [], contributors: [], created });

  // 15/11/2023 à midi UTC.
  it("lit des secondes (`time()` PHP), des millisecondes ou une chaîne", () => {
    expect(label(1700049600)).toBe("15/11/2023");
    expect(label(1700049600000)).toBe("15/11/2023");
    expect(label("1700049600")).toBe("15/11/2023");
    expect(label("2023-11-15T12:00:00Z")).toBe("15/11/2023");
  });

  it("vide si absente ou illisible", () => {
    expect(label(undefined)).toBe("");
    expect(label("")).toBe("");
    expect(label("pas une date")).toBe("");
  });

  it("suit la langue active", () => {
    mockI18n.language = "en";
    try {
      expect(label(1700049600)).toBe("11/15/2023");
    } finally {
      mockI18n.language = "fr";
    }
  });
});

describe("uniqueActionRows", () => {
  const action = (id: string): FundingAction => ({ id, name: id, credits: 0, status: "todo", tags: [], contributors: [] });
  const item = (itemId: string, actions: FundingAction[]) => ({ itemId, actions }) as unknown as CagnotteFundableItem;

  it("chaque action une seule fois, avec le premier palier qui la porte", () => {
    const rows = uniqueActionRows([item("25", [action("a1"), action("a2")]), item("30", [action("a1"), action("a3")])]);
    expect(rows.map((row) => `${row.item.itemId}:${row.action.id}`)).toEqual(["25:a1", "25:a2", "30:a3"]);
  });

  it("garde toutes les actions sans id", () => {
    expect(uniqueActionRows([item("1", [action(""), action("")])])).toHaveLength(2);
  });
});

describe("actionRights", () => {
  it("transmet le maximum au droit de candidater", () => {
    const canCandidateAction = vi.fn(() => false);
    const permissions = {
      canCandidateAction,
      canLeaveAction: () => false,
      canMarkActionDone: () => false,
      canEditAction: () => false,
      canDeleteAction: () => false,
    } as unknown as MilestoneCardPermissions;
    const action = normalizeActionForEdit({ id: "a1", status: "todo", max: 1, links: { contributors: { u2: {} } } });

    expect(actionRights(permissions, action).canCandidate).toBe(false);
    expect(canCandidateAction).toHaveBeenCalledWith({ status: "todo", contributorIds: ["u2"], authorId: "", max: 1 });
  });

  it("se retirer suit `canLeaveAction`", () => {
    const canLeaveAction = vi.fn(() => true);
    const permissions = {
      canCandidateAction: () => false,
      canLeaveAction,
      canMarkActionDone: () => false,
      canEditAction: () => false,
      canDeleteAction: () => false,
    } as unknown as MilestoneCardPermissions;
    const action = normalizeActionForEdit({ id: "a1", status: "todo", links: { contributors: { u2: {} } } });

    expect(actionRights(permissions, action).canLeave).toBe(true);
    expect(canLeaveAction).toHaveBeenCalledWith(expect.objectContaining({ status: "todo", contributorIds: ["u2"] }));
  });
});
