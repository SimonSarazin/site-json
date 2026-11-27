// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const getMyInProgressActions = vi.fn();
vi.mock("@/hooks/useT", () => ({ useT: () => (key: string) => key }));
vi.mock("@/hooks/useCocolight", () => ({
  useCocolight: () => ({ api: { endpointApi: { getMyInProgressActions } }, loading: false, me: { id: "u1" } }),
}));

import { AddToDayDialog } from "./AddToDayDialog";

const action = (actionId: string, name: string, parentId: string, tasks: unknown[] = [], minutes = 0) => ({
  actionId,
  name,
  parentId,
  parentName: `Projet ${parentId}`,
  milestoneName: "",
  minutes,
  tasks,
});

const mount = (onDragItem = vi.fn()) => {
  getMyInProgressActions.mockResolvedValue({
    result: true,
    actions: [
      action("a1", "Sans sous-tâche", "p1", [], 40),
      action("a2", "Avec sous-tâches", "p1", [
        { taskId: "t1", task: "Faite", checked: true, minutes: 30 },
        { taskId: "t2", task: "À faire", checked: false, minutes: 0 },
      ]),
      action("a3", "Hors tableau de bord", "ailleurs"),
    ],
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AddToDayDialog open onOpenChange={() => {}} scopeIds={["p1"]} onDragItem={onDragItem} />
    </QueryClientProvider>,
  );
  return onDragItem;
};

const dragStart = (el: Element) => fireEvent.dragStart(el, { dataTransfer: { setData: vi.fn(), effectAllowed: "" } });

describe("AddToDayDialog", () => {
  it("demande toutes mes actions et n'en garde que celles du tableau de bord", async () => {
    mount();
    await screen.findByText("Sans sous-tâche");
    expect(getMyInProgressActions).toHaveBeenCalledWith({ userId: "u1", filter: "all" });
    expect(screen.queryByText("Hors tableau de bord")).toBeNull();
  });

  it("glisse une action sans sous-tâche avec sa durée, et les sous-tâches une à une", async () => {
    const onDragItem = mount();
    dragStart((await screen.findByText("Sans sous-tâche")).closest("[draggable]")!);
    expect(onDragItem).toHaveBeenLastCalledWith(expect.objectContaining({ actionId: "a1", kind: "picker", minutes: 40 }));
    expect(onDragItem.mock.lastCall![0].taskId).toBeUndefined();

    dragStart(screen.getByText("À faire").closest("[draggable]")!);
    expect(onDragItem).toHaveBeenLastCalledWith(
      expect.objectContaining({ actionId: "a2", taskId: "t2", parentName: "Avec sous-tâches", checked: false, kind: "picker" }),
    );
  });

  it("ne rend pas glissable une action à sous-tâches : son temps vient d'elles", async () => {
    mount();
    expect((await screen.findByText("Avec sous-tâches")).closest("[draggable]")).toBeNull();
  });
});
