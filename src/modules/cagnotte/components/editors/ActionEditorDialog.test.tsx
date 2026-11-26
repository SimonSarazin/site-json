// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render as rtlRender, screen } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { EntityTypes, User } from "@communecter/cocolight-api-client";
import { calculateCagnottePermissions } from "@/modules/cagnotte/permissions/calculators/cagnotte";

/**
 * Câblage de la modale d'action autonome : les dialogues RHF sont des stubs qui exposent
 * leurs props ; projet, action et droits viennent de hooks simulés.
 */

const mocks = vi.hoisted(() => ({
  createProps: vi.fn(),
  editProps: vi.fn(),
  deleteMutate: vi.fn(),
  access: { current: null as unknown },
  actions: {} as Record<string, unknown>,
}));

vi.mock("@/hooks/useT", () => ({ useT: () => (key: string) => key }));
vi.mock("@/hooks/useCocolight", () => ({ useCocolight: () => ({ api: {}, me: { id: "u1" } }) }));
vi.mock("@/components/shared/ConfirmDialog", () => ({
  ConfirmDialog: ({ open, onConfirm }: { open: boolean; onConfirm: () => void }) =>
    open ? <button type="button" onClick={onConfirm}>confirm-delete</button> : null,
}));
vi.mock("@/modules/cagnotte/actions/mutations", () => ({
  useDeleteAction: () => ({ mutate: mocks.deleteMutate, isPending: false }),
}));
vi.mock("@/modules/cagnotte/components/sections/parts/ActionCreateDialog", () => ({
  ActionCreateDialog: (props: { onSuccess?: (r: { actionId: string; status: string }) => void }) => {
    mocks.createProps(props);
    return (
      <button type="button" onClick={() => props.onSuccess?.({ actionId: "act-new", status: "todo" })}>
        created
      </button>
    );
  },
}));
vi.mock("@/modules/cagnotte/components/sections/parts/ActionEditDialog", () => ({
  ActionEditDialog: (props: { onDelete?: () => void }) => {
    mocks.editProps(props);
    return props.onDelete ? (
      <button type="button" onClick={props.onDelete}>
        delete
      </button>
    ) : (
      <span>edit</span>
    );
  },
}));
vi.mock("@/modules/cagnotte/hooks/useProjectActionPermissions", () => ({
  useProjectActionPermissions: () => mocks.access.current,
}));
vi.mock("@/modules/cagnotte/hooks/useActionEntity", () => ({
  useActionEntity: (_project: unknown, id: string) => ({ data: id ? mocks.actions[id] : undefined, isLoading: false }),
}));

const { ActionEditorDialog } = await import("./ActionEditorDialog");

const project = {
  getEntityType: () => "projects",
  isAdmin: () => false,
  isContributor: () => true,
  serverData: { name: "Open Atlas" },
};

function setAccess(roles: { admin?: boolean; member?: boolean } = {}) {
  const entity = {
    ...project,
    isAdmin: () => roles.admin ?? false,
    isContributor: () => roles.member ?? true,
  } as unknown as EntityTypes;
  mocks.access.current = {
    project: entity,
    perms: calculateCagnottePermissions(entity, { id: "u1", isConnected: true } as unknown as User),
    milestones: [{ milestoneId: "m1", name: "Jalon 1", status: "open" }],
    isLoading: false,
  };
}

const lastEditProps = () => mocks.editProps.mock.lastCall?.[0];

let queryClient: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);
const render = (ui: ReactElement) => rtlRender(ui, { wrapper });

beforeEach(() => {
  vi.clearAllMocks();
  queryClient = new QueryClient();
  mocks.actions = {};
  setAccess();
});

describe("ActionEditorDialog — création", () => {
  it("jalon facultatif, récompense 1 en lecture seule pour un membre, contributeurs proposés par l'hôte", () => {
    const contributors = [{ id: "u2", type: "citoyens", name: "Mona", username: "mona" }];
    render(
      <ActionEditorDialog
        open
        onOpenChange={vi.fn()}
        projectId="p1"
        features={{ milestone: true }}
        defaultContributors={contributors}
      />,
    );

    expect(mocks.createProps).toHaveBeenCalledWith(
      expect.objectContaining({
        milestoneId: "",
        defaultCredits: 1,
        creditsReadOnly: true,
        defaultContributors: contributors,
        features: { milestone: true },
        context: { projectName: "Open Atlas" },
        // Auteur des sous-tâches saisies à la création.
        userId: "u1",
      }),
    );
  });

  it("contributeurs proposés lus à l'ouverture : une nouvelle liste de l'hôte ne les remplace pas", () => {
    const atOpen = [{ id: "u2", type: "citoyens", name: "Mona", username: "mona" }];
    const { rerender } = render(<ActionEditorDialog open onOpenChange={vi.fn()} projectId="p1" defaultContributors={atOpen} />);

    rerender(<ActionEditorDialog open onOpenChange={vi.fn()} projectId="p1" defaultContributors={[]} />);

    expect(mocks.createProps.mock.lastCall?.[0].defaultContributors).toBe(atOpen);
  });

  it("après création : l'hôte est prévenu et la modale se ferme", () => {
    mocks.actions["act-new"] = { id: "act-new", serverData: { name: "Nouvelle", creator: "u1" } };
    const onCreated = vi.fn();
    const onOpenChange = vi.fn();
    render(<ActionEditorDialog open onOpenChange={onOpenChange} projectId="p1" onCreated={onCreated} />);

    fireEvent.click(screen.getByText("created"));

    expect(onCreated).toHaveBeenCalledWith({ actionId: "act-new", status: "todo" });
    expect(mocks.editProps).not.toHaveBeenCalled();
    // La modale de création se ferme elle-même, avec l'`onOpenChange` de l'hôte.
    expect(mocks.createProps.mock.lastCall?.[0].onOpenChange).toBe(onOpenChange);
  });
});

describe("ActionEditorDialog — édition", () => {
  it("action sans jalon : l'auteur l'édite et peut la supprimer", () => {
    mocks.actions.a1 = { id: "a1", serverData: { name: "Libre", status: "todo", creator: "u1" } };
    render(<ActionEditorDialog open onOpenChange={vi.fn()} projectId="p1" actionId="a1" people={{ u1: { name: "Tibor" } }} />);

    const props = lastEditProps();
    expect(props.editingAction.milestoneId).toBe("");
    expect(props.readOnly).toBe(false);
    expect(props.onDelete).toBeTypeOf("function");
    expect(props.context.createdByName).toBe("Tibor");
  });

  it("un membre qui n'est ni auteur ni contributeur consulte sans modifier", () => {
    mocks.actions.a1 = { id: "a1", serverData: { name: "Autre", status: "todo", creator: "u2" } };
    render(<ActionEditorDialog open onOpenChange={vi.fn()} projectId="p1" actionId="a1" />);

    expect(lastEditProps().readOnly).toBe(true);
    expect(lastEditProps().onDelete).toBeUndefined();
  });

  it("l'admin fixe récompense et maximum", () => {
    setAccess({ admin: true });
    mocks.actions.a1 = { id: "a1", serverData: { name: "X", creator: "u2" } };
    render(<ActionEditorDialog open onOpenChange={vi.fn()} projectId="p1" actionId="a1" />);

    expect(lastEditProps()).toMatchObject({ readOnly: false, creditsReadOnly: false, maxReadOnly: false });
  });

  it("suppression confirmée : mutation, puis fermeture", () => {
    mocks.actions.a1 = { id: "a1", serverData: { name: "Libre", creator: "u1" } };
    const onOpenChange = vi.fn();
    const onDeleted = vi.fn();
    mocks.deleteMutate.mockImplementation((_params, options) => options.onSuccess());
    render(
      <ActionEditorDialog open onOpenChange={onOpenChange} projectId="p1" actionId="a1" onDeleted={onDeleted} />,
    );

    fireEvent.click(screen.getByText("delete"));
    fireEvent.click(screen.getByText("confirm-delete"));

    expect(mocks.deleteMutate).toHaveBeenCalledWith({ actionId: "a1", name: "Libre" }, expect.any(Object));
    expect(onDeleted).toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("action introuvable : message, pas de formulaire", () => {
    render(<ActionEditorDialog open onOpenChange={vi.fn()} projectId="p1" actionId="disparue" />);

    expect(screen.getByText("ActionEditor.actionMissing")).toBeTruthy();
    expect(mocks.editProps).not.toHaveBeenCalled();
  });

  it("fermée : ne rend rien", () => {
    const { container } = render(<ActionEditorDialog open={false} onOpenChange={vi.fn()} projectId="p1" />);
    expect(container.innerHTML).toBe("");
  });
});

describe("ActionEditorDialog — caches de l'hôte relus à la fermeture", () => {
  const host = [["compact"]];

  it("les gestes ne relisent que l'action ; l'hôte, une fois, à la fermeture", () => {
    mocks.actions.a1 = { id: "a1", serverData: { name: "Libre", creator: "u1" } };
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const { rerender } = render(
      <ActionEditorDialog open onOpenChange={vi.fn()} projectId="p1" actionId="a1" closeInvalidate={host} />,
    );
    const ctx = lastEditProps().actionCtx;
    expect(ctx.extraInvalidate).toEqual([["cagnotte-action-entity", "a1"]]);

    ctx.onWritten();
    ctx.onWritten();
    expect(invalidate).not.toHaveBeenCalled();

    rerender(<ActionEditorDialog open={false} onOpenChange={vi.fn()} projectId="p1" actionId="a1" closeInvalidate={host} />);
    expect(invalidate).toHaveBeenCalledTimes(1);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["compact"] });
  });

  it("rien d'écrit : rien de relu ; une autre action ouverte à la place relit pour la précédente", () => {
    mocks.actions.a1 = { id: "a1", serverData: { name: "Libre", creator: "u1" } };
    mocks.actions.a2 = { id: "a2", serverData: { name: "Autre", creator: "u1" } };
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const { rerender } = render(
      <ActionEditorDialog open onOpenChange={vi.fn()} projectId="p1" actionId="a1" closeInvalidate={host} />,
    );

    rerender(<ActionEditorDialog open onOpenChange={vi.fn()} projectId="p1" actionId="a2" closeInvalidate={host} />);
    expect(invalidate).not.toHaveBeenCalled();

    lastEditProps().actionCtx.onWritten();
    rerender(<ActionEditorDialog open onOpenChange={vi.fn()} projectId="p1" actionId="a1" closeInvalidate={host} />);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["compact"] });
  });
});

describe("ActionEditorDialog — sous-tâches et candidatures", () => {
  const tasks = [
    { taskId: "t1", task: "Maquette", checked: true, timeSpent: 30 },
    { taskId: "t2", task: "Relecture", checked: false, timeSpent: 20 },
  ];

  it("rien sans les champs `subtasks` / `candidatures`", () => {
    mocks.actions.a1 = { id: "a1", serverData: { name: "X", status: "todo", creator: "u1", tasks } };
    render(<ActionEditorDialog open onOpenChange={vi.fn()} projectId="p1" actionId="a1" />);

    expect(lastEditProps().subtasks).toBeUndefined();
    expect(lastEditProps().candidatures).toBeUndefined();
  });

  it("le temps affiché est la somme des sous-tâches cochées ; l'auteur les modifie", () => {
    mocks.actions.a1 = { id: "a1", serverData: { name: "X", status: "todo", creator: "u1", tasks } };
    render(
      <ActionEditorDialog open onOpenChange={vi.fn()} projectId="p1" actionId="a1" features={{ subtasks: true, timeSpent: true }} />,
    );

    expect(lastEditProps()).toMatchObject({
      timeSpentFromSubtasks: true,
      subtasksMinutes: 30,
      subtasks: { tasksValue: tasks, userId: "u1", canEdit: true },
    });
  });

  it("un tiers voit les sous-tâches sans les modifier, et peut candidater tant qu'il reste de la place", () => {
    mocks.actions.a1 = {
      id: "a1",
      serverData: { name: "X", status: "todo", creator: "u2", credits: 3, max: 2, links: { contributors: { u2: {} } } },
    };
    render(
      <ActionEditorDialog
        open
        onOpenChange={vi.fn()}
        projectId="p1"
        actionId="a1"
        features={{ subtasks: true, candidatures: true }}
        people={{ u2: { name: "Tibor" } }}
      />,
    );

    expect(lastEditProps().subtasks).toMatchObject({ canEdit: false });
    expect(lastEditProps().candidatures).toEqual({
      status: "todo",
      credits: 3,
      max: 2,
      contributors: [{ id: "u2" }],
      people: { u2: { name: "Tibor" } },
      canCandidate: true,
      canLeave: false,
      canRemoveOthers: false,
      currentUserId: "u1",
    });
  });

  it("maximum atteint : plus de candidature ; un contributeur peut se retirer", () => {
    mocks.actions.a1 = {
      id: "a1",
      serverData: { name: "X", status: "todo", creator: "u2", max: 1, links: { contributors: { u1: {} } } },
    };
    render(<ActionEditorDialog open onOpenChange={vi.fn()} projectId="p1" actionId="a1" features={{ candidatures: true }} />);

    expect(lastEditProps().candidatures).toMatchObject({ canCandidate: false, canLeave: true });
  });

  it("sans `features` : les champs par défaut, en création comme en édition", () => {
    const defaults = { contributors: true, tags: true, dates: true, status: true };
    render(<ActionEditorDialog open onOpenChange={vi.fn()} projectId="p1" />);
    expect(mocks.createProps.mock.lastCall?.[0].features).toEqual(defaults);

    setAccess({ admin: true });
    mocks.actions.a1 = { id: "a1", serverData: { name: "X", status: "todo", creator: "u1" } };
    render(<ActionEditorDialog open onOpenChange={vi.fn()} projectId="p1" actionId="a1" />);
    expect(lastEditProps().features).toEqual(defaults);
  });

  it("assignation des contributeurs en édition : l'auteur ou un admin, pas un simple contributeur", () => {
    const open = () =>
      render(<ActionEditorDialog open onOpenChange={vi.fn()} projectId="p1" actionId="a1" features={{ contributors: true }} />);

    mocks.actions.a1 = { id: "a1", serverData: { name: "X", status: "todo", creator: "u1" } };
    open();
    expect(lastEditProps().features.contributors).toBe(true);

    mocks.actions.a1 = {
      id: "a1",
      serverData: { name: "X", status: "todo", creator: "u2", links: { contributors: { u1: { type: "citoyens" } } } },
    };
    open();
    expect(lastEditProps().readOnly).toBe(false);
    expect(lastEditProps().features.contributors).toBe(false);

    setAccess({ admin: true });
    open();
    expect(lastEditProps().features.contributors).toBe(true);
  });

  it("candidatures : chacun candidate ou se retire ; seuls l'auteur et l'admin retirent les autres", () => {
    const candidatures = () => lastEditProps().candidatures;
    const open = () =>
      render(<ActionEditorDialog open onOpenChange={vi.fn()} projectId="p1" actionId="a1" features={{ candidatures: true }} />);

    // Membre qui n'y contribue pas.
    mocks.actions.a1 = { id: "a1", serverData: { name: "X", status: "todo", creator: "u2", links: { contributors: { u2: {} } } } };
    open();
    expect(candidatures()).toMatchObject({ canCandidate: true, canLeave: false, canRemoveOthers: false, currentUserId: "u1" });

    // Contributeur assigné, pas auteur.
    mocks.actions.a1 = { id: "a1", serverData: { name: "X", status: "todo", creator: "u2", links: { contributors: { u1: {}, u2: {} } } } };
    open();
    expect(candidatures()).toMatchObject({ canCandidate: false, canLeave: true, canRemoveOthers: false });

    // Auteur.
    mocks.actions.a1 = { id: "a1", serverData: { name: "X", status: "todo", creator: "u1", links: { contributors: { u2: {} } } } };
    open();
    expect(candidatures().canRemoveOthers).toBe(true);
  });
});

describe("ActionEditorDialog — clôture", () => {
  it("garde, clôture d'hôte et vue « Avancement » vont aux modales ; action terminée : plus d'ajout de sous-tâche", () => {
    const completeAction = vi.fn();
    mocks.actions.a1 = { id: "a1", serverData: { name: "X", status: "done", creator: "u1" } };
    render(
      <ActionEditorDialog
        open
        onOpenChange={vi.fn()}
        projectId="p1"
        actionId="a1"
        features={{ subtasks: true }}
        closingGuard
        completeAction={completeAction}
        initialView="progress"
      />,
    );

    expect(lastEditProps()).toMatchObject({ closingGuard: true, completeAction, initialView: "progress" });
    expect(lastEditProps().subtasks.actionDone).toBe(true);
  });

  it("la création reçoit aussi la garde et la clôture d'hôte", () => {
    const completeAction = vi.fn();
    render(<ActionEditorDialog open onOpenChange={vi.fn()} projectId="p1" closingGuard completeAction={completeAction} />);
    expect(mocks.createProps.mock.lastCall?.[0]).toMatchObject({ closingGuard: true, completeAction });
  });
});

describe("ActionEditorDialog — participer pour modifier les sous-tâches", () => {
  it("proposé à qui peut candidater, seulement si l'hôte affiche les candidatures", () => {
    mocks.actions.a1 = { id: "a1", serverData: { name: "X", status: "todo", creator: "u9" } };
    setAccess({ member: false });
    render(<ActionEditorDialog open onOpenChange={vi.fn()} projectId="p1" actionId="a1" features={{ subtasks: true }} />);
    expect(lastEditProps().subtasks.canJoin).toBe(false);

    render(
      <ActionEditorDialog open onOpenChange={vi.fn()} projectId="p1" actionId="a1" features={{ subtasks: true, candidatures: true }} />,
    );
    expect(lastEditProps().subtasks).toMatchObject({ canEdit: false, canJoin: true });
  });
});

describe("ActionEditorDialog — captures", () => {
  it("rien sans le champ `captures` ; avec lui, l'action et les droits d'édition", () => {
    const action = { id: "a1", serverData: { name: "X", status: "todo", creator: "u1" } };
    mocks.actions.a1 = action;
    render(<ActionEditorDialog open onOpenChange={vi.fn()} projectId="p1" actionId="a1" />);
    expect(lastEditProps().captures).toBeUndefined();

    render(<ActionEditorDialog open onOpenChange={vi.fn()} projectId="p1" actionId="a1" features={{ captures: true }} />);
    expect(lastEditProps().captures).toEqual({ action, canEdit: true });
  });

  it("un membre qui n'est ni auteur ni contributeur voit les captures sans en ajouter", () => {
    mocks.actions.a1 = { id: "a1", serverData: { name: "X", status: "todo", creator: "u2" } };
    render(<ActionEditorDialog open onOpenChange={vi.fn()} projectId="p1" actionId="a1" features={{ captures: true }} />);
    expect(lastEditProps().captures.canEdit).toBe(false);
  });
});

describe("ActionEditorDialog — commentaires", () => {
  it("rien sans le champ `comments`", () => {
    mocks.actions.a1 = { id: "a1", serverData: { name: "X", status: "todo", creator: "u1" } };
    render(<ActionEditorDialog open onOpenChange={vi.fn()} projectId="p1" actionId="a1" />);
    expect(lastEditProps().comments).toBeUndefined();
  });

  it("le fil de l'action, mentions dans le projet : un membre y écrit même sans modifier l'action", () => {
    const action = { id: "a1", serverData: { name: "X", status: "todo", creator: "u2" } };
    mocks.actions.a1 = action;
    render(<ActionEditorDialog open onOpenChange={vi.fn()} projectId="p1" actionId="a1" features={{ comments: true }} />);

    const props = lastEditProps();
    expect(props.readOnly).toBe(true);
    expect(props.comments.action).toBe(action);
    expect(props.comments.project).toBe((mocks.access.current as { project: unknown }).project);
    expect(props.comments.canComment).toBe(true);
  });

  it("hors du projet : le fil se lit seulement", () => {
    setAccess({ member: false });
    mocks.actions.a1 = { id: "a1", serverData: { name: "X", status: "todo", creator: "u2" } };
    render(<ActionEditorDialog open onOpenChange={vi.fn()} projectId="p1" actionId="a1" features={{ comments: true }} />);
    expect(lastEditProps().comments.canComment).toBe(false);
  });
});
