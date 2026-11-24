// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Api, Project } from "@communecter/cocolight-api-client";
import { LocalizationProvider } from "@/contexts/LocalizationProvider";
import { useActionTasks, type ActionTaskOperation } from "./actionTasks";

vi.mock("@/lib/toastUtils", () => ({ showErrorToast: vi.fn(), showSuccessToast: vi.fn() }));
const toasts = await import("@/lib/toastUtils");

let queryClient: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <LocalizationProvider>{children}</LocalizationProvider>
    </QueryClientProvider>
  );
}

/** Action relue : ses sous-tâches et son temps tels que le backend les renvoie. */
function actionWith(serverData: Record<string, unknown>) {
  return { id: "act-1", serverData, updateField: vi.fn().mockResolvedValue({ result: true }) };
}

async function run(action: ReturnType<typeof actionWith>, operation: ActionTaskOperation) {
  const project = { action: vi.fn().mockResolvedValue(action) } as unknown as Project;
  const { result } = renderHook(() => useActionTasks({ api: {} as Api, projectId: "proj-1", project }), { wrapper });
  await act(async () => {
    await result.current.mutateAsync({ actionId: "act-1", userId: "u1", operation });
  });
  expect(project.action).toHaveBeenCalledWith({ id: "act-1" });
  return action.updateField.mock.calls;
}

const twoTasks = {
  timeSpent: 30,
  tasks: [
    { taskId: "a", task: "Maquette", checked: true, timeSpent: 30 },
    { taskId: "b", task: "Relecture", checked: false, timeSpent: 20 },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
  queryClient = new QueryClient();
});

describe("useActionTasks — ajout", () => {
  it("pousse la sous-tâche, typée, sans minutes nulles (0 typé deviendrait `true` côté PHP)", async () => {
    const calls = await run(actionWith({}), { kind: "add", label: "  Maquette  " });

    expect(calls).toHaveLength(1);
    const [path, value, options] = calls[0];
    expect(path).toBe("tasks");
    expect(value).toEqual({
      taskId: expect.stringMatching(/^[0-9a-f]{13}$/),
      task: "Maquette",
      createdAt: expect.any(String),
      userId: "u1",
      checked: false,
    });
    expect(options).toEqual({
      arrayForm: true,
      setType: [
        { path: "checked", type: "boolean" },
        { path: "createdAt", type: "isoDate" },
      ],
    });
  });

  it("des minutes positives partent typées en entier", async () => {
    const calls = await run(actionWith({}), { kind: "add", label: "Relecture", minutes: 20 });

    expect(calls[0][1]).toMatchObject({ timeSpent: 20 });
    expect(calls[0][2].setType).toContainEqual({ path: "timeSpent", type: "int" });
  });

  it("première sous-tâche sur un temps saisi à la main : le temps de l'action est effacé, après l'ajout", async () => {
    const calls = await run(actionWith({ timeSpent: 120 }), { kind: "add", label: "Maquette" });

    expect(calls.map(([path, value]) => [path, value === null ? null : typeof value])).toEqual([
      ["tasks", "object"],
      ["timeSpent", null],
    ]);
  });

  it("première sous-tâche sans temps saisi : rien d'autre n'est écrit", async () => {
    const calls = await run(actionWith({ timeSpent: 0, tasks: [] }), { kind: "add", label: "Maquette" });

    expect(calls.map(([path]) => path)).toEqual(["tasks"]);
  });

  it("sous-tâche suivante, non cochée : le temps de l'action ne bouge pas", async () => {
    const calls = await run(actionWith(twoTasks), { kind: "add", label: "Recette" });

    expect(calls.map(([path]) => path)).toEqual(["tasks"]);
  });
});

describe("useActionTasks — coche", () => {
  it("cocher : date et auteur, puis la coche en dernier, puis temps de l'action réaligné", async () => {
    const calls = await run(actionWith(twoTasks), { kind: "toggle", taskId: "b", checked: true });

    expect(calls).toEqual([
      ["tasks.1.checkedAt", expect.any(Date)],
      ["tasks.1.checkedUserId", "u1"],
      ["tasks.1.checked", true, { setType: "boolean" }],
      ["timeSpent", 50, { setType: "int" }],
    ]);
  });

  it("décocher la dernière : la coche d'abord, puis date et auteur effacés, temps de l'action effacé", async () => {
    const calls = await run(actionWith(twoTasks), { kind: "toggle", taskId: "a", checked: false });

    expect(calls).toEqual([
      ["tasks.0.checked", false, { setType: "boolean" }],
      ["tasks.0.checkedAt", null],
      ["tasks.0.checkedUserId", null],
      ["timeSpent", null],
    ]);
  });

  it("temps déjà aligné : pas de réécriture", async () => {
    const calls = await run(actionWith({ ...twoTasks, timeSpent: 50 }), { kind: "toggle", taskId: "b", checked: true });

    expect(calls.map(([path]) => path)).toEqual(["tasks.1.checkedAt", "tasks.1.checkedUserId", "tasks.1.checked"]);
  });

  it("déjà dans l'état demandé à la relecture : aucune écriture, la première coche fait foi", async () => {
    const calls = await run(actionWith(twoTasks), { kind: "toggle", taskId: "a", checked: true });

    expect(calls).toEqual([]);
  });
});

describe("useActionTasks — modification", () => {
  it("libellé et minutes ; zéro minute s'efface", async () => {
    const calls = await run(actionWith(twoTasks), { kind: "edit", taskId: "a", label: " Maquette v2 ", minutes: 0 });

    expect(calls).toEqual([
      ["tasks.0.task", "Maquette v2"],
      ["tasks.0.timeSpent", null],
      ["timeSpent", null],
    ]);
  });

  it("minutes d'une sous-tâche non cochée : le temps de l'action ne bouge pas", async () => {
    const calls = await run(actionWith(twoTasks), { kind: "edit", taskId: "b", minutes: 45 });

    expect(calls).toEqual([["tasks.1.timeSpent", 45, { setType: "int" }]]);
  });
});

describe("useActionTasks — suppression", () => {
  it("retire par index (`pull`) ; une sous-tâche cochée retire son temps", async () => {
    const calls = await run(actionWith(twoTasks), { kind: "remove", taskId: "a" });

    expect(calls).toEqual([
      ["tasks.0", null, { pull: "tasks" }],
      ["timeSpent", null],
    ]);
  });

  it("une sous-tâche non cochée garde le temps (saisi à la main peut-être)", async () => {
    const calls = await run(actionWith({ ...twoTasks, timeSpent: 90 }), { kind: "remove", taskId: "b" });

    expect(calls).toEqual([["tasks.1", null, { pull: "tasks" }]]);
  });

  it("sous-tâche déjà supprimée ailleurs : aucune écriture", async () => {
    const calls = await run(actionWith(twoTasks), { kind: "remove", taskId: "zz" });

    expect(calls).toEqual([]);
  });
});

describe("useActionTasks — garde-fous", () => {
  it("`tasks` en objet : erreur, aucune écriture", async () => {
    const action = actionWith({ tasks: { 0: { taskId: "a" } } });
    const project = { action: vi.fn().mockResolvedValue(action) } as unknown as Project;
    const { result } = renderHook(() => useActionTasks({ api: {} as Api, projectId: "proj-1", project }), { wrapper });

    await act(async () => {
      await expect(
        result.current.mutateAsync({ actionId: "act-1", userId: "u1", operation: { kind: "add", label: "x" } }),
      ).rejects.toThrow("ActionFields.subtasks.unsupported");
    });
    expect(action.updateField).not.toHaveBeenCalled();
  });

  it("pas de toast de succès ; les caches de l'hôte sont invalidés", async () => {
    const invalidate = vi.spyOn(QueryClient.prototype, "invalidateQueries");
    const action = actionWith(twoTasks);
    const project = { action: vi.fn().mockResolvedValue(action) } as unknown as Project;
    const { result } = renderHook(
      () => useActionTasks({ api: {} as Api, projectId: "proj-1", project, extraInvalidate: [["compact"]] }),
      { wrapper },
    );

    await act(async () => {
      await result.current.mutateAsync({ actionId: "act-1", userId: "u1", operation: { kind: "remove", taskId: "b" } });
    });

    expect(toasts.showSuccessToast).not.toHaveBeenCalled();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["compact"] });
    invalidate.mockRestore();
  });
});
