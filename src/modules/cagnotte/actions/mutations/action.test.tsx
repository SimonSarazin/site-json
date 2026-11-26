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
  useRemoveActionContributor,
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

/** Journal des écritures de l'action simulée courante (l'endpoint `set_contributors` y écrit aussi). */
let currentCalls: string[] = [];

/** `set_contributors` appelé par l'endpoint du SDK (sans la garde « admin du projet » de l'entité). */
const setContributors = vi.fn(async (_data: Record<string, unknown>): Promise<unknown> => {
  currentCalls.push("contributors");
  return { result: true };
});

/** Entité `Action` du SDK simulée : journalise l'ordre des écritures. */
function actionMock() {
  const calls: string[] = [];
  currentCalls = calls;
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
  };
  return { action, calls };
}

function ctxFor(action: ReturnType<typeof actionMock>["action"], extraInvalidate?: unknown[][]) {
  const project = { action: vi.fn().mockResolvedValue(action) } as unknown as Project;
  const api = { endpointApi: { costumProjectActionRequestSetContributors: setContributors } } as unknown as Api;
  return { api, projectId: "proj-1", project, extraInvalidate };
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

  it("« done » avec la clôture de l'hôte : pas de set_status, la clôture en dernier", async () => {
    const { action, calls } = actionMock();
    const complete = vi.fn(async () => {
      calls.push("complete");
    });
    const { result } = renderHook(() => useEditAction(ctxFor(action)), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ actionId: "act-1", updates: { status: "done", timeSpent: 30 }, complete });
    });

    expect(calls).toEqual(["save", "field:timeSpent", "complete"]);
    expect(action.updateStatus).not.toHaveBeenCalled();
    expect(complete).toHaveBeenCalledWith("act-1");
  });

  it("clôture datée : `at` et la source de l'hôte vont à set_status, `at` à la clôture d'hôte", async () => {
    const { action } = actionMock();
    const complete = vi.fn();
    const { result } = renderHook(() => useEditAction({ ...ctxFor(action), statusSource: "compact" }), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ actionId: "act-1", updates: { status: "totest" }, statusAt: 1762678800 });
    });
    expect(action.updateStatus).toHaveBeenCalledWith("totest", { at: 1762678800, source: "compact" });

    await act(async () => {
      await result.current.mutateAsync({ actionId: "act-1", updates: { status: "done" }, complete, statusAt: 1762678800 });
    });
    expect(complete).toHaveBeenCalledWith("act-1", { at: 1762678800 });
  });

  it("les autres statuts passent par set_status, même avec une clôture d'hôte", async () => {
    const { action, calls } = actionMock();
    const complete = vi.fn();
    const { result } = renderHook(() => useEditAction(ctxFor(action)), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ actionId: "act-1", updates: { status: "totest" }, complete });
    });

    expect(calls).toEqual(["status:totest", "save"]);
    expect(complete).not.toHaveBeenCalled();
  });

  it("un temps passé ramené à 0 efface le champ au lieu de l'écrire typé", async () => {
    const { action, calls } = actionMock();
    const { result } = renderHook(() => useEditAction(ctxFor(action)), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ actionId: "act-1", updates: { timeSpent: 0 } });
    });

    expect(calls).toEqual(["save", "field:timeSpent"]);
    expect(action.updateField).toHaveBeenCalledWith("timeSpent", null);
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
      await result.current.mutateAsync({
        actionId: "act-1",
        updates: { name: "Nouveau", startDate: "2025-01-01T09:30:00+03:00" },
      });
    });

    expect(calls).toEqual(["save"]);
    expect(action.data.name).toBe("Nouveau");
    expect(action.data.startDate).toBe("2025-01-01T06:30:00.000Z");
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
    expect(setContributors).toHaveBeenLastCalledWith({ action: "act-1", contributors: ["u1", "u3", "u4"] });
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

    expect(setContributors).not.toHaveBeenCalled();
  });

  it("refus de `set_contributors` (maximum) : erreur, avec le message du backend", async () => {
    const { action } = actionMock();
    setContributors.mockResolvedValueOnce({ success: false, content: "Nombre maximum atteint" });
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

  it("prévient l'hôte de l'écriture, réussie ou non (un échec peut être partiel)", async () => {
    const { action } = actionMock();
    const onWritten = vi.fn();
    const { result } = renderHook(() => useEditAction({ ...ctxFor(action), onWritten }), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ actionId: "act-1", updates: { name: "X" } });
    });
    expect(onWritten).toHaveBeenCalledTimes(1);

    action.save.mockRejectedValueOnce(new Error("refus"));
    await act(async () => {
      await result.current.mutateAsync({ actionId: "act-1", updates: { name: "Y" } }).catch(() => undefined);
    });
    expect(onWritten).toHaveBeenCalledTimes(2);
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

describe("useCreateAction — commentaires saisis", () => {
  const marie = { id: "u2", name: "Marie", slug: "marie" };
  const comments = [
    { text: "Penser au devis @marie", mentions: [marie], images: [] },
    { text: "", mentions: [], images: [{ id: "doc-1", url: "blob:1", thumbUrl: "blob:1", name: "plan.png" }] },
    { text: "Dernier mot", mentions: [], images: [] },
  ];

  /** Action créée par `save()` ; le commentaire d'indice `refuse` est refusé. */
  function createdAction(refuse?: number) {
    const calls: string[] = [];
    const payloads: Record<string, unknown>[] = [];
    const draft = {
      id: undefined as string | undefined,
      save: vi.fn(async () => {
        calls.push("save");
        draft.id = "new-act";
      }),
      updateField: vi.fn(async (_path: string, value: unknown) => {
        calls.push(`push:${(value as { taskId: string }).taskId}`);
      }),
      comment: vi.fn(async (payload: Record<string, unknown>) => {
        const index = payloads.push(payload) - 1;
        return {
          save: vi.fn(async () => {
            if (index === refuse) throw new Error("refusé");
            calls.push(`comment:${index}`);
          }),
        };
      }),
    };
    const project = { action: vi.fn().mockResolvedValue(draft) } as unknown as Project;
    return { project, calls, payloads };
  }

  async function create(project: Project, params: Partial<CreateActionParams>) {
    const { result } = renderHook(() => useCreateAction({ api: {} as Api, projectId: "proj-1", project }), { wrapper });
    let created: CreateActionResult | undefined;
    await act(async () => {
      created = await result.current.mutateAsync({ name: "Atelier", credits: 1, status: "todo", ...params });
    });
    return created;
  }

  it("publiés après les sous-tâches, dans l'ordre, en markdown avec leurs mentions et images", async () => {
    const { project, calls, payloads } = createdAction();
    const subtasks = [{ taskId: "t1", task: "Maquette", checked: false, timeSpent: 0 }];

    const created = await create(project, { subtasks, userId: "u1", comments });

    expect(created).toEqual({ actionId: "new-act" });
    expect(calls).toEqual(["save", "push:t1", "comment:0", "comment:1", "comment:2"]);
    expect(payloads[0]).toEqual({
      text: "Penser au devis @marie",
      markdownActive: true,
      mentions: [{ id: "u2", name: "Marie", slug: "marie", type: "citoyens", value: "Marie", count: 1 }],
    });
    expect(payloads[1]).toEqual({ text: "", markdownActive: true, mediaImg: { countImages: 1, images: ["doc-1"] } });
    expect(payloads[2]).toEqual({ text: "Dernier mot", markdownActive: true });
  });

  it("un commentaire refusé : l'action reste créée, lui et les suivants sont rendus", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { project, calls } = createdAction(1);

    const created = await create(project, { comments });
    warn.mockRestore();

    expect(created).toEqual({ actionId: "new-act", commentsNotPosted: comments.slice(1) });
    expect(calls).toEqual(["save", "comment:0"]);
  });
});

describe("useCreateAction — clôture de l'hôte", () => {
  /** Action créée par `save()` ; journalise ses écritures. */
  function createdAction() {
    const calls: string[] = [];
    const draft = {
      id: undefined as string | undefined,
      save: vi.fn(async () => {
        calls.push("save");
        draft.id = "new-act";
      }),
      updateField: vi.fn(async (path: string, value: unknown) => {
        calls.push(path === "tasks" ? `push:${(value as { taskId: string }).taskId}` : `field:${path}`);
      }),
    };
    const project = { action: vi.fn().mockResolvedValue(draft) } as unknown as Project;
    return { project, calls };
  }

  async function create(project: Project, params: Partial<CreateActionParams>) {
    const { result } = renderHook(() => useCreateAction({ api: {} as Api, projectId: "proj-1", project }), { wrapper });
    let created: CreateActionResult | undefined;
    await act(async () => {
      created = await result.current.mutateAsync({ name: "Atelier", credits: 1, status: "todo", ...params });
    });
    return created;
  }

  it("« done » : créée à faire, close par l'hôte après les sous-tâches", async () => {
    const { project, calls } = createdAction();
    const complete = vi.fn(async () => {
      calls.push("complete");
    });

    const created = await create(project, {
      status: "done",
      complete,
      subtasks: [{ taskId: "t1", task: "Maquette", checked: true, timeSpent: 30 }],
      userId: "u1",
    });

    expect(vi.mocked(project.action).mock.calls[0][0]).toMatchObject({ status: "todo" });
    expect(calls).toEqual(["save", "push:t1", "complete"]);
    expect(complete).toHaveBeenCalledWith("new-act");
    expect(created).toEqual({ actionId: "new-act" });
  });

  it("« done » daté : la clôture de l'hôte reçoit la date", async () => {
    const { project } = createdAction();
    const complete = vi.fn().mockResolvedValue(undefined);

    await create(project, { status: "done", complete, statusAt: 1762678800 });

    expect(complete).toHaveBeenCalledWith("new-act", { at: 1762678800 });
  });

  it("clôture refusée : l'action reste créée, le refus est rendu", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { project } = createdAction();
    const complete = vi.fn().mockRejectedValue(new Error("Aucun temps passé n'est déclaré"));

    const created = await create(project, { status: "done", complete });
    warn.mockRestore();

    expect(created).toEqual({ actionId: "new-act", notCompleted: "Aucun temps passé n'est déclaré" });
  });

  it("sans clôture d'hôte, « done » part dans la création ; un autre statut n'appelle pas la clôture", async () => {
    const first = createdAction();
    await create(first.project, { status: "done" });
    expect(vi.mocked(first.project.action).mock.calls[0][0]).toMatchObject({ status: "done" });

    const complete = vi.fn();
    const second = createdAction();
    await create(second.project, { status: "todo", complete });
    expect(complete).not.toHaveBeenCalled();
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

describe("useRemoveActionContributor", () => {
  it("retire ce contributeur par `set_contributors`, sans passer par la garde admin de l'entité", async () => {
    const { action } = actionMock();
    const { result } = renderHook(() => useRemoveActionContributor(ctxFor(action)), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ actionId: "act-1", userId: "u2" });
    });

    expect(setContributors).toHaveBeenCalledWith({ action: "act-1", contributor: "u2", participate: 0 });
    expect(action.leaveContributor).not.toHaveBeenCalled();
  });

  it("refus (minimum non atteint) : erreur avec le message du backend", async () => {
    const { action } = actionMock();
    setContributors.mockResolvedValueOnce({ success: false, content: "Minimum non atteint" });
    const { result } = renderHook(() => useRemoveActionContributor(ctxFor(action)), { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync({ actionId: "act-1", userId: "u2" })).rejects.toThrow("Minimum non atteint");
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
