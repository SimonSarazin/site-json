// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import type { CompactAction, CompactDashboardData, CompactMilestone, CompactProject } from "../types";
import type { CompactDashboardSectionProps } from "../schema";

/**
 * Branchement des modales d'action et de jalon sur le tableau de bord : OFF sans
 * `actionEditor`, ouvertures par clic, gardes de droits. Les modales cagnotte sont des stubs
 * qui exposent leurs props ; les données du tableau de bord sont simulées.
 */

const mocks = vi.hoisted(() => ({
  actionEditor: vi.fn(),
  milestoneEditor: vi.fn(),
  access: {} as Record<string, unknown>,
  data: null as unknown,
  dashboardError: null as Error | null,
  milestones: [] as unknown[],
  completeAction: vi.fn(),
  openLogin: vi.fn(),
}));

vi.mock("@/hooks/useT", () => ({ useT: () => (key: string) => key }));
vi.mock("@/hooks/useLoadNamespace", () => ({ useLoadNamespace: () => undefined }));
vi.mock("@/modules/auth/hooks/useAuthModal", () => ({ useAuthModal: () => ({ openLogin: mocks.openLogin }) }));
vi.mock("@/hooks/useLocalization", () => ({ useLocalization: () => ({ currentLocale: "fr" }) }));
vi.mock("@/hooks/useCocolight", () => ({ useCocolight: () => ({ me: { id: "u1" }, loading: false }) }));
vi.mock("./DashboardHeader", () => ({ DashboardHeader: () => null }));
vi.mock("./CommunityPanel", () => ({
  CommunityPanel: ({ onSelectPerson }: { onSelectPerson: (id: string) => void }) => (
    <button type="button" onClick={() => onSelectPerson("u2")}>
      select-u2
    </button>
  ),
}));
vi.mock("./NewsPanel", () => ({ NewsPanel: () => null }));
vi.mock("./ActivityHoursPanel", () => ({ ActivityHoursPanel: () => null }));
vi.mock("../hooks/useIsXl", () => ({ useIsXl: () => false }));
vi.mock("../hooks/useCompactHeader", () => ({ useCompactHeader: () => ({}) }));
vi.mock("../hooks/useCompactDashboard", () => ({
  CompactWriteError: class extends Error {},
  useCompactDashboard: () => ({ data: mocks.data, error: mocks.dashboardError, refetch: vi.fn() }),
  useCompactActions: () => ({ data: (mocks.data as CompactDashboardData | undefined)?.actions, isPending: false }),
  useCompactMilestones: () => ({ data: mocks.milestones, isPending: false, error: null }),
  useCompactHours: () => ({ data: undefined, isPending: false, error: null }),
  useCompactNews: () => ({ data: undefined, isPending: false, error: null }),
  useCompleteAction: () => ({ mutateAsync: mocks.completeAction }),
}));
vi.mock("@/modules/cagnotte/components/editors", () => ({
  featuresFromFields: (fields: string[]) => Object.fromEntries(fields.map((field) => [field, true])),
  useProjectActionPermissions: (projectId: string | null) =>
    mocks.access[projectId ?? ""] ?? { perms: {}, milestones: [], isLoading: false },
  ActionEditorDialog: (props: { open: boolean }) => {
    if (props.open) mocks.actionEditor(props);
    return null;
  },
  MilestoneEditorDialog: (props: { open: boolean }) => {
    if (props.open) mocks.milestoneEditor(props);
    return null;
  },
}));

const { CompactDashboard } = await import("./CompactDashboard");

function project(overrides: Partial<CompactProject>): CompactProject {
  return {
    id: "p1",
    type: "projects",
    name: "Open Atlas",
    slug: "open-atlas",
    image: null,
    progression: 0,
    avancement: null,
    lastActionDate: null,
    financed: 0,
    toPay: 0,
    contributorsCount: 0,
    activeUserIds: [],
    isAdmin: false,
    isFavorite: false,
    showcase: [],
    ...overrides,
  };
}

function action(overrides: Partial<CompactAction>): CompactAction {
  return {
    id: "a1",
    name: "États généraux",
    status: "todo",
    parentId: "p1",
    parentType: "projects",
    parentName: "Open Atlas",
    startDate: null,
    endDate: null,
    created: null,
    importance: null,
    tags: [],
    milestoneId: null,
    credits: 1,
    paid: 0,
    paymentStatus: null,
    timeSpentMinutes: 0,
    contributorIds: [],
    ...overrides,
  };
}

const MEMBER = {
  perms: { canCreateActionInProject: true, canCreateMilestone: false, canEditMilestone: () => false, canCreateAction: () => false },
  milestones: [],
  isLoading: false,
};
const ADMIN = {
  perms: {
    canCreateActionInProject: true,
    canCreateMilestone: true,
    canEditMilestone: (m?: { status?: string }) => !!m && m.status !== "close",
    canCreateAction: (m?: { status?: string }) => !!m && m.status !== "close",
  },
  milestones: [
    { milestoneId: "m1", name: "Jalon 1", status: "open" },
    { milestoneId: "m2", name: "Jalon clos", status: "close" },
  ],
  isLoading: false,
};

function milestone(overrides: Partial<CompactMilestone>): CompactMilestone {
  return {
    id: "m1",
    name: "Jalon 1",
    status: "open",
    startDate: null,
    endDate: null,
    counts: { done: 0, totest: 0, tracking: 0, next: 0, discuter: 0, todo: 0, total: 0 },
    ...overrides,
  };
}

function renderDashboard(props: CompactDashboardSectionProps = {}) {
  return render(<CompactDashboard props={{ defaultActionFilter: "all", ...props }} />);
}

/** Sélectionne le projet dans le panneau Projets (son nom figure aussi sur les actions). */
function selectProject(name: string) {
  const button = screen
    .getAllByText(name)
    .map((el) => el.closest("button"))
    .find((el) => el?.hasAttribute("aria-pressed"));
  fireEvent.click(button!);
}

const EDITOR: CompactDashboardSectionProps = {
  actionEditor: { enabled: true, milestones: true, fields: ["milestone", "dates", "status"] },
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.access = {};
  mocks.milestones = [];
  mocks.dashboardError = null;
  mocks.data = {
    context: { id: "org", type: "organizations", name: "Org", slug: "org" },
    me: { id: "u1", credits: 0 },
    community: { members: [{ id: "u1", name: "Tibor", image: null, username: "tibor" }], activeUsers: [], roles: [] },
    projects: [project({}), project({ id: "org", type: "organizations", name: "Org" })],
    projectsTotal: 2,
    projectStates: [],
    favoriteProjectIds: [],
    actions: [action({}), action({ id: "a-org", name: "Action d'organisation", parentId: "org", parentType: "organizations" })],
    rangeDays: 90,
  } satisfies CompactDashboardData;
});

describe("CompactDashboard — sans actionEditor (défaut)", () => {
  it("lecture seule : ni bouton de création, ni ligne cliquable", () => {
    renderDashboard();
    expect(screen.queryByText("actions.add")).toBeNull();
    expect(screen.queryAllByRole("button", { name: "actions.open" })).toHaveLength(0);
  });
});

describe("CompactDashboard — actionEditor actif", () => {
  it("clic sur une action de projet : modale d'édition, champs de la config", () => {
    renderDashboard(EDITOR);
    const openButtons = screen.getAllByRole("button", { name: "actions.open" });
    expect(openButtons).toHaveLength(1); // l'action d'organisation ne s'ouvre pas

    fireEvent.click(openButtons[0]);

    expect(mocks.actionEditor).toHaveBeenLastCalledWith(
      expect.objectContaining({
        projectId: "p1",
        actionId: "a1",
        features: { milestone: true, dates: true, status: true },
        closeInvalidate: [["compact"]],
        people: { u1: { name: "Tibor", image: undefined } },
      }),
    );
  });

  it("sans le champ status, « Terminer » refusé faute de temps déclaré : la vue « Avancement » s'ouvre", async () => {
    mocks.completeAction.mockRejectedValue(Object.assign(new Error("No time declared"), { code: "noTime" }));
    (mocks.data as CompactDashboardData).actions = [action({ timeSpentMinutes: 20 })];
    renderDashboard({ actionEditor: { enabled: true, fields: ["dates", "timeSpent"], closingGuard: true } });

    fireEvent.click(screen.getByRole("button", { name: "actions.completeOne" }));
    fireEvent.click(screen.getByRole("button", { name: "actions.complete" }));

    await waitFor(() =>
      expect(mocks.actionEditor).toHaveBeenLastCalledWith(
        expect.objectContaining({ actionId: "a1", initialView: "progress", closingGuard: true }),
      ),
    );
  });

  it("« Terminer » une action à échéance passée : la clôture est datée sur l'échéance", async () => {
    mocks.completeAction.mockResolvedValue({ credits: {}, myShare: 0 });
    const yesterday = Math.floor(Date.now() / 1000) - 86400;
    (mocks.data as CompactDashboardData).actions = [
      action({ timeSpentMinutes: 20, endDate: new Date(yesterday * 1000).toISOString() }),
    ];
    renderDashboard();

    fireEvent.click(screen.getByRole("button", { name: "actions.completeOne" }));
    fireEvent.click(screen.getByRole("button", { name: "actions.complete" }));

    await waitFor(() => expect(mocks.completeAction).toHaveBeenCalledWith({ actionId: "a1", at: yesterday }));
  });

  it.each([
    { minutes: 0, subtasks: 0 },
    { minutes: 20, subtasks: 2 },
    { minutes: 20, subtasks: undefined },
  ])("case d'une action de projet ($minutes min, $subtasks sous-tâches) : la vue « Avancement », sans confirmation ni appel", ({ minutes, subtasks }) => {
    (mocks.data as CompactDashboardData).actions = [action({ timeSpentMinutes: minutes, subtaskCount: subtasks })];
    renderDashboard(EDITOR);

    fireEvent.click(screen.getByRole("button", { name: "actions.completeOne" }));

    expect(mocks.completeAction).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "actions.complete" })).toBeNull();
    expect(mocks.actionEditor).toHaveBeenLastCalledWith(expect.objectContaining({ actionId: "a1", initialView: "progress" }));
  });

  it("case d'une action de projet sans sous-tâches, avec du temps : la confirmation puis la clôture", async () => {
    mocks.completeAction.mockResolvedValue({ credits: {}, myShare: 0 });
    (mocks.data as CompactDashboardData).actions = [action({ timeSpentMinutes: 20, subtaskCount: 0 })];
    renderDashboard(EDITOR);

    fireEvent.click(screen.getByRole("button", { name: "actions.completeOne" }));
    expect(screen.getByText("actions.confirmWithCredits")).toBeTruthy();
    expect(mocks.actionEditor).not.toHaveBeenCalledWith(expect.objectContaining({ initialView: "progress" }));
    fireEvent.click(screen.getByRole("button", { name: "actions.complete" }));

    await waitFor(() => expect(mocks.completeAction).toHaveBeenCalledWith(expect.objectContaining({ actionId: "a1" })));
  });

  it("case d'une action d'organisation : la confirmation, qui annonce la répartition des crédits", () => {
    (mocks.data as CompactDashboardData).actions = [
      action({ id: "a-org", name: "Action d'organisation", parentId: "org", parentType: "organizations", timeSpentMinutes: 20 }),
    ];
    renderDashboard(EDITOR);

    fireEvent.click(screen.getByRole("button", { name: "actions.completeOne" }));

    expect(screen.getByText("actions.confirmWithCredits")).toBeTruthy();
    expect(screen.getByRole("button", { name: "actions.complete" })).toBeTruthy();
    expect(mocks.actionEditor).not.toHaveBeenCalledWith(expect.objectContaining({ initialView: "progress" }));
  });

  it("le temps d'une ligne ouvre sa vue « Avancement » ; pas pour une action d'organisation", () => {
    renderDashboard(EDITOR);
    const progressButtons = screen.getAllByRole("button", { name: "actions.openProgress" });
    expect(progressButtons).toHaveLength(1);

    fireEvent.click(progressButtons[0]);

    expect(mocks.actionEditor).toHaveBeenLastCalledWith(expect.objectContaining({ projectId: "p1", actionId: "a1", initialView: "progress" }));
  });

  it("« Nouvelle action » désactivée tant qu'aucun projet n'est sélectionné", () => {
    renderDashboard(EDITOR);
    const button = screen.getByText("actions.add").closest("button")!;
    expect(button.disabled).toBe(true);
  });

  it("sans fields : jeu de base (jalon, dates, contributeurs)", () => {
    renderDashboard({ actionEditor: { enabled: true } });
    fireEvent.click(screen.getByRole("button", { name: "actions.open" }));
    expect(mocks.actionEditor.mock.lastCall?.[0].features).toEqual({ milestone: true, dates: true, contributors: true });
  });
});

describe("CreateActionButton — projet sélectionné", () => {
  it("un membre crée une action dans le projet sélectionné", async () => {
    mocks.access.p1 = MEMBER;
    const { CompactModalContext } = await import("../contexts/CompactModalContext");
    const { CreateActionButton } = await import("./CreateActionButton");
    const open = vi.fn();
    render(
      <CompactModalContext.Provider value={open}>
        <CreateActionButton projectId="p1" />
      </CompactModalContext.Provider>,
    );

    fireEvent.click(screen.getByText("actions.add"));
    expect(open).toHaveBeenCalledWith({ kind: "createAction", projectId: "p1", milestoneId: null, personId: null });
  });

  it("le jalon et la personne filtrés sont proposés à la création", () => {
    mocks.access.p1 = MEMBER;
    mocks.milestones = [milestone({})];
    (mocks.data as CompactDashboardData).community.members.push({ id: "u2", name: "Mona", image: null, username: "mona" });
    renderDashboard({ actionEditor: { enabled: true, fields: ["milestone", "contributors"] } });
    selectProject("Open Atlas");
    fireEvent.click(screen.getByRole("button", { name: /^Jalon 1/ }));
    fireEvent.click(screen.getByText("select-u2"));

    fireEvent.click(screen.getByText("actions.add"));

    expect(mocks.actionEditor).toHaveBeenLastCalledWith(
      expect.objectContaining({
        projectId: "p1",
        actionId: null,
        defaultMilestoneId: "m1",
        defaultContributors: [{ id: "u2", type: "citoyens", name: "Mona", username: "mona" }],
      }),
    );
  });

  it("un non-membre ne crée pas : bouton désactivé, raison en infobulle", async () => {
    mocks.access.p1 = { perms: { canCreateActionInProject: false }, milestones: [], isLoading: false };
    const { CompactModalContext } = await import("../contexts/CompactModalContext");
    const { CreateActionButton } = await import("./CreateActionButton");
    render(
      <CompactModalContext.Provider value={vi.fn()}>
        <CreateActionButton projectId="p1" />
      </CompactModalContext.Provider>,
    );

    const button = screen.getByText("actions.add").closest("button")!;
    expect(button.disabled).toBe(true);
    expect(button.parentElement?.getAttribute("title")).toBe("actions.addForbidden");
  });

});

describe("Panneau Jalons — édition et création", () => {
  it("l'admin édite un jalon du projet sélectionné et en crée un", () => {
    mocks.access.p1 = ADMIN;
    // m3 n'est pas dans les jalons du SDK : pas de crayon.
    mocks.milestones = [milestone({}), milestone({ id: "m3", name: "Jalon inconnu" })];
    renderDashboard(EDITOR);
    selectProject("Open Atlas");

    const editButtons = screen.getAllByRole("button", { name: "milestones.edit" });
    expect(editButtons).toHaveLength(1);
    fireEvent.click(editButtons[0]);
    expect(mocks.milestoneEditor).toHaveBeenLastCalledWith(expect.objectContaining({ projectId: "p1", milestoneId: "m1" }));

    fireEvent.click(screen.getByRole("button", { name: "milestones.add" }));
    expect(mocks.milestoneEditor).toHaveBeenLastCalledWith(expect.objectContaining({ projectId: "p1", milestoneId: null }));

    // Ajout en lot : même droit que la création à l'unité, donc pas sur m3 non plus.
    expect(screen.getAllByRole("button", { name: "batch.open" })).toHaveLength(1);
  });

  it("un membre sans droits sur les jalons : lecture seule", () => {
    mocks.access.p1 = MEMBER;
    mocks.milestones = [milestone({})];
    renderDashboard(EDITOR);
    selectProject("Open Atlas");

    expect(screen.getByText("Jalon 1")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "milestones.edit" })).toBeNull();
    expect(screen.queryByRole("button", { name: "milestones.add" })).toBeNull();
    expect(screen.queryByRole("button", { name: "batch.open" })).toBeNull();
  });

  it("sans actionEditor.milestones : pas d'édition des jalons", () => {
    mocks.access.p1 = ADMIN;
    mocks.milestones = [milestone({})];
    renderDashboard({ actionEditor: { enabled: true } });
    selectProject("Open Atlas");

    expect(screen.queryByRole("button", { name: "milestones.edit" })).toBeNull();
    expect(screen.queryByRole("button", { name: "milestones.add" })).toBeNull();
  });
});

describe("CompactDashboard — refus du backend", () => {
  // Les écrans d'accès portent un lien : il leur faut un routeur.
  const renderRouted = () =>
    render(
      <MemoryRouter>
        <CompactDashboard props={{ defaultActionFilter: "all" }} />
      </MemoryRouter>,
    );

  it("non membre : l'écran réservé aux membres, sans « Réessayer »", async () => {
    const { CompactAccessError } = await import("../lib/apiResponse");
    mocks.data = undefined;
    mocks.dashboardError = new CompactAccessError("You are not a member of this element.", "notMember");
    renderRouted();

    expect(screen.getByText("notMember.title")).toBeTruthy();
    expect(screen.getByRole("link", { name: "notMember.button" }).getAttribute("href")).toBe("/");
    expect(screen.queryByText("error.retry")).toBeNull();
  });

  it("session expirée côté serveur : l'invitation à se connecter", async () => {
    const { CompactAccessError } = await import("../lib/apiResponse");
    mocks.data = undefined;
    mocks.dashboardError = new CompactAccessError("Authentication required.", "authRequired");
    renderRouted();

    fireEvent.click(screen.getByRole("button", { name: "login.button" }));
    expect(mocks.openLogin).toHaveBeenCalled();
    expect(screen.queryByRole("link", { name: "login.button" })).toBeNull();
  });

  it("autre refus : le message du backend et « Réessayer »", () => {
    mocks.data = undefined;
    mocks.dashboardError = new Error("Invalid contextId.");
    renderDashboard();

    expect(screen.getByText("error.title")).toBeTruthy();
    expect(screen.getByText("Invalid contextId.")).toBeTruthy();
    expect(screen.getByText("error.retry")).toBeTruthy();
  });
});
