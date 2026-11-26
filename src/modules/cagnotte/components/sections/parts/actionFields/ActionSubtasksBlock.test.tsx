// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import type { ActionMutationContext } from "@/modules/cagnotte/actions/mutations";

/** Sous-tâches : ce que chaque geste demande à `useActionTasks`, et ce qu'un lecteur voit. */

const mocks = vi.hoisted(() => ({ mutate: vi.fn(), join: vi.fn(), pending: false }));

// jsdom ne fournit pas ResizeObserver, dont la case à cocher Radix a besoin.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

vi.mock("@/hooks/useT", () => ({
  useT: () => (key: string, _ns?: unknown, params?: Record<string, string>) =>
    params ? `${key} ${JSON.stringify(params)}` : key,
}));
vi.mock("@/modules/cagnotte/actions/mutations", () => ({
  useActionTasks: () => ({ mutate: mocks.mutate, isPending: mocks.pending }),
  useCandidateAction: () => ({ mutate: mocks.join, isPending: false }),
}));

const { ActionSubtasksBlock } = await import("./ActionSubtasksBlock");

const ctx = {} as ActionMutationContext;
const tasks = [
  { taskId: "a", task: "Maquette", checked: true, timeSpent: 30 },
  { taskId: "b", task: "Relecture", checked: false, timeSpent: 0 },
];

function renderBlock(
  props: { tasksValue?: unknown; canEdit?: boolean; canJoin?: boolean; actionDone?: boolean; onChanged?: () => void } = {},
) {
  return render(
    <ActionSubtasksBlock
      actionCtx={ctx}
      actionId="act-1"
      tasksValue={"tasksValue" in props ? props.tasksValue : tasks}
      userId="u1"
      canEdit={props.canEdit ?? true}
      canJoin={props.canJoin}
      actionDone={props.actionDone}
      onChanged={props.onChanged}
    />,
  );
}

const lastOperation = () => mocks.mutate.mock.lastCall?.[0];

beforeEach(() => {
  vi.clearAllMocks();
  mocks.pending = false;
});

describe("ActionSubtasksBlock — action terminée", () => {
  it("plus d'ajout, comme le legacy ; cocher reste possible", () => {
    renderBlock({ actionDone: true });

    expect(screen.getByText("ActionFields.subtasks.doneLocked")).toBeTruthy();
    expect(screen.queryByLabelText("ActionFields.subtasks.addPlaceholder")).toBeNull();
    expect(screen.getAllByRole("checkbox").every((box) => !box.hasAttribute("disabled"))).toBe(true);
  });
});

describe("ActionSubtasksBlock — lecture", () => {
  it("progression des cochées, minutes de chaque sous-tâche, sous-tâche faite barrée", () => {
    renderBlock();

    expect(screen.getByRole("progressbar", { name: "ActionFields.subtasks.progressLabel" })).toBeTruthy();
    expect(screen.getByText('ActionFields.subtasks.minutes {"count":"30"}')).toBeTruthy();
    expect(screen.getByText("Maquette").className).toContain("line-through");
  });

  it("aucune sous-tâche : invitation, pas de barre de progression", () => {
    renderBlock({ tasksValue: [] });

    expect(screen.getByText("ActionFields.subtasks.empty")).toBeTruthy();
    expect(screen.queryByRole("progressbar")).toBeNull();
  });

  it("sans droit d'édition : cases figées, ni ajout ni modification", () => {
    renderBlock({ canEdit: false });

    for (const box of screen.getAllByRole("checkbox")) expect(box.hasAttribute("disabled")).toBe(true);
    expect(screen.queryByLabelText("ActionFields.subtasks.addPlaceholder")).toBeNull();
    expect(screen.queryByLabelText(/ActionFields\.subtasks\.edit/)).toBeNull();
  });

  it("ancien format en objet : avis, aucune liste ni saisie", () => {
    renderBlock({ tasksValue: { 0: { taskId: "a" } } });

    expect(screen.getByText("ActionFields.subtasks.unsupported")).toBeTruthy();
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.queryByLabelText("ActionFields.subtasks.addPlaceholder")).toBeNull();
  });
});

describe("ActionSubtasksBlock — gestes", () => {
  it("cocher envoie la coche de cette sous-tâche", () => {
    renderBlock();

    fireEvent.click(screen.getByLabelText('ActionFields.subtasks.check {"name":"Relecture"}'));

    expect(lastOperation()).toEqual({ actionId: "act-1", userId: "u1", operation: { kind: "toggle", taskId: "b", checked: true } });
  });

  it("Entrée enchaîne libellé → minutes → ajout (libellé nettoyé), puis vide la saisie une fois enregistré", () => {
    renderBlock();
    const label = screen.getByLabelText("ActionFields.subtasks.addPlaceholder") as HTMLInputElement;
    const minutes = screen.getAllByLabelText("ActionFields.subtasks.minutesInput")[0] as HTMLInputElement;

    fireEvent.change(label, { target: { value: "  Tests  " } });
    fireEvent.keyDown(label, { key: "Enter" });
    expect(document.activeElement).toBe(minutes);
    expect(mocks.mutate).not.toHaveBeenCalled();

    fireEvent.change(minutes, { target: { value: "40" } });
    fireEvent.keyDown(minutes, { key: "Enter" });

    expect(lastOperation().operation).toEqual({ kind: "add", label: "Tests", minutes: 40 });
    act(() => mocks.mutate.mock.lastCall?.[1].onSuccess());
    expect(label.value).toBe("");
    expect(minutes.value).toBe("15");
  });

  it("minutes préremplies à 15 : l'ajout sans y toucher compte 15 min, vidées elles valent zéro", () => {
    renderBlock();
    const label = screen.getByLabelText("ActionFields.subtasks.addPlaceholder") as HTMLInputElement;
    const minutes = screen.getAllByLabelText("ActionFields.subtasks.minutesInput")[0] as HTMLInputElement;
    expect(minutes.value).toBe("15");

    fireEvent.change(label, { target: { value: "Relecture" } });
    fireEvent.click(screen.getByText("ActionFields.subtasks.add"));
    expect(lastOperation().operation).toEqual({ kind: "add", label: "Relecture", minutes: 15 });

    fireEvent.change(minutes, { target: { value: "" } });
    fireEvent.click(screen.getByText("ActionFields.subtasks.add"));
    expect(lastOperation().operation).toEqual({ kind: "add", label: "Relecture", minutes: 0 });
  });

  it("modifier n'envoie que ce qui change ; Échap abandonne", () => {
    renderBlock();

    fireEvent.click(screen.getByLabelText('ActionFields.subtasks.edit {"name":"Maquette"}'));
    const label = screen.getByLabelText("ActionFields.subtasks.labelInput");
    fireEvent.change(label, { target: { value: "Maquette v2" } });
    fireEvent.keyDown(label, { key: "Enter" });
    expect(lastOperation().operation).toEqual({ kind: "edit", taskId: "a", label: "Maquette v2" });

    mocks.mutate.mockClear();
    fireEvent.keyDown(label, { key: "Escape" });
    expect(screen.queryByLabelText("ActionFields.subtasks.labelInput")).toBeNull();
    expect(mocks.mutate).not.toHaveBeenCalled();
  });

  it("supprimer désigne la sous-tâche par son identifiant", () => {
    renderBlock();

    fireEvent.click(screen.getByLabelText('ActionFields.subtasks.remove {"name":"Relecture"}'));

    expect(lastOperation().operation).toEqual({ kind: "remove", taskId: "b" });
  });

  it("geste enregistré : signalé à la modale ; en attente, non", () => {
    const onChanged = vi.fn();
    renderBlock({ onChanged });

    fireEvent.click(screen.getByLabelText('ActionFields.subtasks.remove {"name":"Relecture"}'));
    expect(onChanged).not.toHaveBeenCalled();
    act(() => mocks.mutate.mock.lastCall?.[1].onSuccess());
    expect(onChanged).toHaveBeenCalledTimes(1);
  });

  it("pendant une écriture, tout est figé", () => {
    mocks.pending = true;
    renderBlock();

    for (const box of screen.getAllByRole("checkbox")) expect(box.hasAttribute("disabled")).toBe(true);
    expect((screen.getByLabelText("ActionFields.subtasks.addPlaceholder") as HTMLInputElement).disabled).toBe(true);
  });
});

describe("ActionSubtasksBlock — participer pour modifier", () => {
  it("sans droit mais candidature possible : « Participer » rejoint l'action, puis prévient l'hôte", () => {
    const onChanged = vi.fn();
    renderBlock({ canEdit: false, canJoin: true, onChanged });

    expect(screen.getByText("ActionFields.subtasks.joinHint")).toBeTruthy();
    expect(screen.queryByLabelText("ActionFields.subtasks.addPlaceholder")).toBeNull();
    fireEvent.click(screen.getByText("ActionFields.subtasks.join"));

    expect(mocks.join.mock.lastCall?.[0]).toEqual({ actionId: "act-1" });
    act(() => mocks.join.mock.lastCall?.[1].onSuccess());
    expect(onChanged).toHaveBeenCalled();
  });

  it("rien à proposer avec le droit de modifier, ni sans candidature possible", () => {
    const { unmount } = renderBlock({ canEdit: true, canJoin: true });
    expect(screen.queryByText("ActionFields.subtasks.join")).toBeNull();
    unmount();

    renderBlock({ canEdit: false, canJoin: false });
    expect(screen.queryByText("ActionFields.subtasks.join")).toBeNull();
  });
});
