// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Api, Project } from "@communecter/cocolight-api-client";
import { LocalizationProvider } from "@/contexts/LocalizationProvider";
import {
  useCandidateAction,
  useCreateAction,
  useEditAction,
  useLeaveAction,
  type CreateActionParams,
  type CreateActionResult,
} from "./action";

vi.mock("@/lib/toastUtils", () => ({ showErrorToast: vi.fn(), showSuccessToast: vi.fn() }));

let queryClient: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <LocalizationProvider>{children}</LocalizationProvider>
    </QueryClientProvider>
  );
}

const LINK = { type: "citoyens", isAdmin: true, name: "" };

/** Entité `Action` du SDK simulée : journalise l'ordre des écritures. */
function actionMock() {
  const calls: string[] = [];
  const action = {
    id: "act-1",
    data: {} as Record<string, unknown>,
    updateStatus: vi.fn(async (status: string) => {
      calls.push(`status:${status}`);
    }),
    save: vi.fn(async () => {
      calls.push("save");
    }),
    updateField: vi.fn(async (path: string) => {
      calls.push(`field:${path}`);
    }),
    leaveContributor: vi.fn().mockResolvedValue(undefined),
    serverData: { links: { contributors: {} as Record<string, unknown> } },
    updateContributors: vi.fn(async (_value: { contributors?: Record<string, unknown> }): Promise<unknown> => {
      calls.push("contributors");
      return { result: true };
    }),
  };
  return { action, calls };
}

function ctxFor(action: ReturnType<typeof actionMock>["action"], extraInvalidate?: unknown[][]) {
  const project = { action: vi.fn().mockResolvedValue(action) } as unknown as Project;
  return { api: {} as Api, projectId: "proj-1", project, extraInvalidate };
}

beforeEach(() => {
  vi.clearAllMocks();
  queryClient = new QueryClient();
});

describe("useEditAction — ordre des écritures", () => {
  it("statut d'abord, puis save(), puis les champs hors schéma SDK", async () => {
    const { action, calls } = actionMock();
    const { result } = renderHook(() => useEditAction(ctxFor(action)), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        actionId: "act-1",
        updates: {
          status: "next",
          startDate: "2026-09-17T16:30:00.000Z",
          milestoneId: null,
          importance: "urgent",
          max: null,
          timeSpent: 45,
          timeSharing: "each",
        },
      });
    });

    expect(calls).toEqual(["status:next", "save", "field:max", "field:timeSpent", "field:timeSharing"]);
    expect(action.data).toEqual({
      startDate: "2026-09-17T16:30:00.000Z",
      milestone: null,
      importance: "urgent",
    });
    expect(action.updateField).toHaveBeenCalledWith("max", null);
    expect(action.updateField).toHaveBeenCalledWith("timeSpent", 45, { setType: "int" });
  });

  it("rattache à un jalon et fixe un maximum via save()", async () => {
    const { action, calls } = actionMock();
    const { result } = renderHook(() => useEditAction(ctxFor(action)), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ actionId: "act-1", updates: { milestoneId: "m2", max: 3 } });
    });

    expect(calls).toEqual(["save"]);
    expect(action.data).toEqual({ milestone: { milestoneId: "m2" }, max: 3 });
  });

  it("édition AAC (sans nouveaux champs) : ni statut dédié ni écriture par chemin", async () => {
    const { action, calls } = actionMock();
    const { result } = renderHook(() => useEditAction(ctxFor(action)), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ actionId: "act-1", updates: { name: "Nouveau", startDate: "01/01/2025" } });
    });

    expect(calls).toEqual(["save"]);
    expect(action.data.name).toBe("Nouveau");
    expect(new Date(action.data.startDate as string).getDate()).toBe(1);
  });

  it("contributeurs : les ajouts et retraits du formulaire s'appliquent à la liste relue", async () => {
    const { action, calls } = actionMock();
    // u3 a candidaté depuis l'ouverture du formulaire.
    action.serverData.links.contributors = { u1: {}, u2: {}, u3: {} };
    const { result } = renderHook(() => useEditAction(ctxFor(action)), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        actionId: "act-1",
        updates: { status: "next", "links.contributors": { u1: LINK, u4: LINK } },
        contributorIdsBefore: ["u1", "u2"],
      });
    });

    expect(calls).toEqual(["status:next", "save", "contributors"]);
    expect(Object.keys(action.updateContributors.mock.lastCall?.[0].contributors ?? {})).toEqual(["u1", "u3", "u4"]);
    expect(action.data).not.toHaveProperty("links");
  });

  it("maximum changé et contributeur ajouté : le maximum est enregistré avant `set_contributors`", async () => {
    const { action, calls } = actionMock();
    action.serverData.links.contributors = { u1: {}, u2: {} };
    const { result } = renderHook(() => useEditAction(ctxFor(action)), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        actionId: "act-1",
        updates: { max: 3, "links.contributors": { u1: LINK, u2: LINK, u3: LINK } },
        contributorIdsBefore: ["u1", "u2"],
      });
    });
    expect(calls).toEqual(["save", "contributors"]);

    calls.length = 0;
    await act(async () => {
      await result.current.mutateAsync({
        actionId: "act-1",
        updates: { max: null, "links.contributors": { u1: LINK, u2: LINK, u4: LINK } },
        contributorIdsBefore: ["u1", "u2"],
      });
    });
    expect(calls).toEqual(["save", "field:max", "contributors"]);
  });

  it("contributeurs déjà à jour : pas d'écriture", async () => {
    const { action } = actionMock();
    action.serverData.links.contributors = { u1: {}, u4: {} };
    const { result } = renderHook(() => useEditAction(ctxFor(action)), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        actionId: "act-1",
        updates: { "links.contributors": { u1: LINK, u4: LINK } },
        contributorIdsBefore: ["u1"],
      });
    });

    expect(action.updateContributors).not.toHaveBeenCalled();
  });

  it("refus de `set_contributors` (maximum) : erreur, avec le message du backend", async () => {
    const { action } = actionMock();
    action.updateContributors.mockResolvedValueOnce({ success: false, content: "Nombre maximum atteint" });
    const { result } = renderHook(() => useEditAction(ctxFor(action)), { wrapper });

    await act(async () => {
      await expect(
        result.current.mutateAsync({ actionId: "act-1", updates: { "links.contributors": { u1: LINK } } }),
      ).rejects.toThrow("Nombre maximum atteint");
    });
  });

  it("invalide aussi les caches déclarés par l'hôte", async () => {
    const { action } = actionMock();
    const spy = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useEditAction(ctxFor(action, [["compact"]])), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ actionId: "act-1", updates: { name: "X" } });
    });

    expect(spy).toHaveBeenCalledWith({ queryKey: ["funding-envelope"] });
    expect(spy).toHaveBeenCalledWith({ queryKey: ["compact"] });
  });
});

describe("useCreateAction — jalon facultatif", () => {
  function draftProject() {
    const draft = {
      id: undefined as string | undefined,
      save: vi.fn(async () => {
        draft.id = "new-act";
      }),
      updateField: vi.fn().mockResolvedValue(undefined),
    };
    const project = { action: vi.fn().mockResolvedValue(draft) } as unknown as Project & {
      action: ReturnType<typeof vi.fn>;
    };
    return { draft, project };
  }

  it("crée une action sans jalon : aucun champ milestone envoyé", async () => {
    const { project } = draftProject();
    const { result } = renderHook(
      () => useCreateAction({ api: {} as Api, projectId: "proj-1", project }),
      { wrapper },
    );

    let created: { actionId: string } | undefined;
    await act(async () => {
      created = await result.current.mutateAsync({ name: "Libre", credits: 1, status: "todo", milestoneId: "" });
    });

    expect(created).toEqual({ actionId: "new-act" });
    expect(project.action).toHaveBeenCalledWith({ name: "Libre", status: "todo", credits: 1 });
  });

  it("transmet jalon, priorité, maximum et temps passé ; partage du temps écrit après", async () => {
    const { draft, project } = draftProject();
    const { result } = renderHook(
      () => useCreateAction({ api: {} as Api, projectId: "proj-1", project }),
      { wrapper },
    );

    await act(async () => {
      await result.current.mutateAsync({
        name: "Atelier",
        credits: 2,
        status: "tracking",
        milestoneId: "m1",
        importance: "urgent",
        max: 4,
        timeSpent: 60,
        timeSharing: "each",
        startDate: "2026-09-17T16:30:00.000Z",
      });
    });

    expect(project.action).toHaveBeenCalledWith({
      name: "Atelier",
      status: "tracking",
      credits: 2,
      milestone: { milestoneId: "m1" },
      startDate: "2026-09-17T16:30:00.000Z",
      importance: "urgent",
      max: 4,
      timeSpent: 60,
    });
    expect(draft.updateField).toHaveBeenCalledWith("timeSharing", "each");
  });
});

describe("useCreateAction — sous-tâches saisies", () => {
  const subtasks = [
    { taskId: "t1", task: "Maquette", checked: true, timeSpent: 30 },
    { taskId: "t2", task: "Relecture", checked: false, timeSpent: 0 },
    { taskId: "t3", task: "Impression", checked: false, timeSpent: 10 },
  ];

  /** Action créée par `save()` ; `refuse` fait échouer l'ajout de cette sous-tâche. */
  function createdAction(refuse?: string) {
    const calls: string[] = [];
    const draft = {
      id: undefined as string | undefined,
      save: vi.fn(async () => {
        calls.push("save");
        draft.id = "new-act";
      }),
      updateField: vi.fn(async (path: string, value: unknown) => {
        const taskId = (value as { taskId?: string }).taskId;
        if (taskId && taskId === refuse) throw new Error("refusé");
        calls.push(path === "tasks" ? `push:${taskId}` : `field:${path}`);
      }),
    };
    const project = { action: vi.fn().mockResolvedValue(draft) } as unknown as Project;
    return { draft, project, calls };
  }

  async function create(project: Project, params: Partial<CreateActionParams>) {
    const { result } = renderHook(() => useCreateAction({ api: {} as Api, projectId: "proj-1", project }), { wrapper });
    let created: CreateActionResult | undefined;
    await act(async () => {
      created = await result.current.mutateAsync({ name: "Atelier", credits: 1, status: "todo", ...params });
    });
    return created;
  }

  it("ajoutées après la création et le partage du temps, dans l'ordre, avec leur auteur", async () => {
    const { draft, project, calls } = createdAction();

    const created = await create(project, { timeSharing: "each", subtasks, userId: "u1" });

    expect(created).toEqual({ actionId: "new-act" });
    expect(calls).toEqual(["save", "field:timeSharing", "push:t1", "push:t2", "push:t3"]);
    expect(draft.updateField.mock.calls[1][1]).toMatchObject({
      taskId: "t1",
      userId: "u1",
      checked: true,
      checkedUserId: "u1",
      timeSpent: 30,
    });
  });

  it("une sous-tâche refusée : l'action reste créée, les suivantes ne partent pas", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { draft, project, calls } = createdAction("t2");

    const created = await create(project, { subtasks, userId: "u1" });
    warn.mockRestore();

    expect(created).toEqual({ actionId: "new-act", subtasksNotSaved: 2 });
    expect(calls).toEqual(["save", "push:t1"]);
    expect(draft.updateField).toHaveBeenCalledTimes(2);
  });
});

describe("useLeaveAction", () => {
  it("retire l'utilisateur courant des contributeurs", async () => {
    const { action } = actionMock();
    const { result } = renderHook(() => useLeaveAction(ctxFor(action)), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ actionId: "act-1" });
    });

    expect(action.leaveContributor).toHaveBeenCalledTimes(1);
  });

  it("refus de `set_contributors` (minimum non atteint) : erreur avec le message du backend", async () => {
    const { action } = actionMock();
    action.leaveContributor.mockResolvedValue({ success: false, content: "Minimum non atteint" });
    const { result } = renderHook(() => useLeaveAction(ctxFor(action)), { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync({ actionId: "act-1" })).rejects.toThrow("Minimum non atteint");
    });
  });
});

describe("useCandidateAction", () => {
  it("maximum dépassé : `{success: false}` devient une erreur, pas un succès", async () => {
    const { action } = actionMock();
    const joinContributor = vi.fn().mockResolvedValue({ success: false, content: "Maximum atteint" });
    const ctx = ctxFor({ ...action, joinContributor } as unknown as ReturnType<typeof actionMock>["action"]);
    const { result } = renderHook(() => useCandidateAction(ctx), { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync({ actionId: "act-1" })).rejects.toThrow("Maximum atteint");
    });
  });

  it("accepté : aucune erreur", async () => {
    const { action } = actionMock();
    const joinContributor = vi.fn().mockResolvedValue({ success: true, content: [] });
    const ctx = ctxFor({ ...action, joinContributor } as unknown as ReturnType<typeof actionMock>["action"]);
    const { result } = renderHook(() => useCandidateAction(ctx), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ actionId: "act-1" });
    });
    expect(joinContributor).toHaveBeenCalledTimes(1);
  });
});
