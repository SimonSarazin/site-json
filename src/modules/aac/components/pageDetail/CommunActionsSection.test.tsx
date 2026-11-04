// @vitest-environment jsdom
import { describe, it, expect, vi, beforeAll, beforeEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import type { ReactNode } from "react";
import i18n from "@/i18n";
import "@/modules/aac/i18n";
import "@/modules/cagnotte/i18n";
import { LocalizationProvider } from "@/contexts/LocalizationProvider";
import type { CagnotteFundableItem, FundingAction } from "@/modules/cagnotte/types";
import type { CommunObjectivesController } from "./CommunMilestoneDialogs";

/**
 * Ce que le bloc « Suivi des actions » et ses dialogues décident, au-delà du contrôleur reçu :
 *  1. ce que la fiche passe à la modale d'action (`CommunActionDialogs`) : ouverture,
 *     action et projet ciblés, palier par défaut, champs de la config, fermeture ;
 *  2. QUI voit la barre de gestion d'un palier, et en particulier « Restaurer »,
 *     qui suit `canRestoreMilestone` — ni le droit d'édition, ni celui de suppression.
 */

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const mocks = vi.hoisted(() => ({ editor: vi.fn(), features: { status: true, tags: true }, closingGuard: false }));

// La modale (pilotée par identifiants, chargée par elle-même) est un stub qui expose ses props.
vi.mock("@/modules/cagnotte/components/editors", () => ({
  ActionEditorDialog: (props: unknown) => {
    mocks.editor(props);
    return null;
  },
}));
vi.mock("@/modules/cagnotte/hooks/useActionEditorFields", () => ({
  useActionEditorFields: () => mocks.features,
  useActionClosingGuard: () => mocks.closingGuard,
}));

const { CommunActionsSection } = await import("./CommunActionsSection");
const { CommunActionDialogs } = await import("./CommunActionDialogs");

function action(over: Partial<FundingAction> = {}): FundingAction {
  return { id: "a1", name: "Atelier", credits: 500, status: "todo", tags: [], contributors: [], ...over };
}

function palier(over: Partial<CagnotteFundableItem> = {}): CagnotteFundableItem {
  return {
    fromType: "milestone",
    itemId: "it1",
    milestoneId: "m1",
    depenseIndex: 0,
    name: "Prototype",
    price: 2000,
    status: "open",
    actions: [action()],
    funding: [],
    currentFunding: 0,
    unpaidFunding: 0,
    userPledge: 0,
    allFunding: [],
    ...over,
  };
}

/** Les droits tels que le calculateur cagnotte les rend à un admin du projet. */
const DROITS_ADMIN = {
  canCreateMilestone: true,
  canEditMilestone: ({ status }: { status: string }) => status !== "close",
  canCloseMilestone: ({ status }: { status: string }) => status === "open",
  canRestoreMilestone: ({ status }: { status: string }) => status === "close",
  canDeleteMilestone: ({ hasTransactions }: { hasTransactions?: boolean }) => hasTransactions !== true,
  canCreateAction: ({ status }: { status: string }) => status !== "close",
  canEditAction: () => true,
  canDeleteAction: () => true,
  canMarkActionDone: () => true,
  canCandidateAction: () => false,
  isConnected: true,
  isAdmin: true,
  currentUserId: "u1",
};

const AUCUN_CHARGEMENT = {
  candidateActionId: "",
  doneActionId: "",
  deletingActionId: "",
  deletingItemId: "",
  closingItemId: "",
  restoringItemId: "",
};

function controleur(over: Record<string, unknown> = {}): CommunObjectivesController {
  return {
    cagnottePerms: DROITS_ADMIN,
    canManageActions: true,
    isConnected: true,
    currentUserId: "u1",
    resolvedProjectId: "p1",
    resolvedAnswerId: "ans1",
    projectEntity: null,
    actionCtx: { api: null, projectId: "p1", project: null },
    loadingIds: AUCUN_CHARGEMENT,
    isCreateActionOpen: false,
    setIsCreateActionOpen: vi.fn(),
    isEditActionOpen: false,
    setIsEditActionOpen: vi.fn(),
    selectedMilestoneId: "",
    selectedAction: null,
    pendingDeleteAction: null,
    cancelDeleteAction: vi.fn(),
    confirmDeleteAction: vi.fn(),
    openCreateMilestoneModal: vi.fn(),
    openEditMilestoneModal: vi.fn(),
    handleCloseMilestone: vi.fn(),
    handleDeleteMilestone: vi.fn(),
    handleRestoreMilestone: vi.fn(),
    handleCreateAction: vi.fn(),
    handleActionCandidate: vi.fn(),
    handleActionDone: vi.fn(),
    handleActionDelete: vi.fn(),
    handleActionEdit: vi.fn(),
    refetchFundingEnvelope: vi.fn(),
    ...over,
  } as unknown as CommunObjectivesController;
}

function envelopper(node: ReactNode) {
  return <LocalizationProvider>{node}</LocalizationProvider>;
}

function poser(ctrl: CommunObjectivesController, items: CagnotteFundableItem[]) {
  const section = (c: CommunObjectivesController) =>
    envelopper(
      <CommunActionsSection
        formData={{} as never}
        aacConfig={null}
        funding={{ items } as never}
        ctrl={c}
      />,
    );
  const utils = render(section(ctrl));
  return { ...utils, rerender: (c: CommunObjectivesController) => utils.rerender(section(c)) };
}

function poserDialogues(ctrl: CommunObjectivesController) {
  const dialogues = (c: CommunObjectivesController) => envelopper(<CommunActionDialogs ctrl={c} />);
  const utils = render(dialogues(ctrl));
  return { ...utils, rerender: (c: CommunObjectivesController) => utils.rerender(dialogues(c)) };
}

beforeAll(async () => {
  await i18n.changeLanguage("fr");
});

describe("CommunActionDialogs — modale d'action unique", () => {
  type EditorProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    projectId: string | null;
    actionId: string | null;
    defaultMilestoneId?: string;
    features?: unknown;
    onCreated?: (result: { actionId: string; status: string }) => void;
    onDeleted?: () => void;
  };
  const props = () => mocks.editor.mock.lastCall?.[0] as EditorProps;

  beforeEach(() => mocks.editor.mockClear());

  it("fermée par défaut, avec les champs de la config", () => {
    poserDialogues(controleur());

    expect(props()).toMatchObject({ open: false, actionId: null, projectId: "p1", features: mocks.features });
  });

  it("transmet la garde de clôture de la config", () => {
    mocks.closingGuard = true;
    poserDialogues(controleur());
    expect(props()).toMatchObject({ closingGuard: true });
    mocks.closingGuard = false;
  });

  it("édition : l'action sélectionnée, dans le projet résolu, avec son palier", () => {
    poserDialogues(
      controleur({ isEditActionOpen: true, selectedMilestoneId: "m1", selectedAction: action({ id: "act-9" }) }),
    );

    expect(props()).toMatchObject({ open: true, actionId: "act-9", projectId: "p1", defaultMilestoneId: "m1" });
  });

  it("création : pas d'action ciblée, le palier choisi par défaut", () => {
    poserDialogues(controleur({ isCreateActionOpen: true, selectedMilestoneId: "m1" }));

    expect(props()).toMatchObject({ open: true, actionId: null, defaultMilestoneId: "m1" });
  });

  it("édition demandée sans action sélectionnée : rien ne s'ouvre", () => {
    poserDialogues(controleur({ isEditActionOpen: true, selectedAction: null }));

    expect(props().open).toBe(false);
  });

  it("fermer remet les deux drapeaux à faux ; créer ou supprimer recharge l'enveloppe", () => {
    const ctrl = controleur({ isCreateActionOpen: true });
    poserDialogues(ctrl);

    act(() => props().onOpenChange(false));
    expect(ctrl.setIsCreateActionOpen).toHaveBeenCalledWith(false);
    expect(ctrl.setIsEditActionOpen).toHaveBeenCalledWith(false);

    props().onCreated?.({ actionId: "act-new", status: "todo" });
    props().onDeleted?.();
    expect(ctrl.refetchFundingEnvelope).toHaveBeenCalledTimes(2);
  });

  it("sans droit de gérer les actions : aucune modale", () => {
    poserDialogues(controleur({ canManageActions: false }));

    expect(mocks.editor).not.toHaveBeenCalled();
  });
});

describe("CommunActionsSection — restauration d'un palier clos", () => {
  const restaurer = () => screen.queryByRole("button", { name: "Restaurer" });

  it("un palier clos ET financé garde son bouton « Restaurer » — le parcours nominal de clôture", () => {
    // Ni éditable (clos), ni supprimable (financé) : seul le droit de restauration reste.
    const ctrl = controleur();
    poser(ctrl, [palier({ status: "close", currentFunding: 2000, actions: [action({ status: "done" })] })]);

    expect(restaurer()).toBeTruthy();
    fireEvent.click(restaurer()!);
    expect(ctrl.handleRestoreMilestone).toHaveBeenCalledWith(
      "it1",
      expect.objectContaining({ id: "m1", title: "Prototype" }),
    );
  });

  it("« Restaurer » suit `canRestoreMilestone`, pas le droit de suppression", () => {
    // Clos SANS financement : supprimable, donc la barre s'affiche — mais sans droit
    // de restauration, le bouton n'a pas à y être.
    poser(
      controleur({ cagnottePerms: { ...DROITS_ADMIN, canRestoreMilestone: () => false } }),
      [palier({ status: "close", currentFunding: 0 })],
    );

    expect(restaurer()).toBeNull();
  });

  it("un palier ouvert ne propose pas de restauration", () => {
    poser(controleur(), [palier({ status: "open" })]);
    expect(restaurer()).toBeNull();
    expect(screen.getByRole("button", { name: "Clôturer" })).toBeTruthy();
  });
});
