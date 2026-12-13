// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CompactQueueAction } from "../types";
import { DayQueues } from "./DayQueues";

const mocks = vi.hoisted(() => ({
  tracking: [] as CompactQueueAction[],
  tasks: [] as unknown[],
  actionMissing: false,
}));

vi.mock("@/hooks/useT", () => ({ useT: () => (key: string) => key }));
vi.mock("../hooks/useCompactHeader", () => ({
  useDayQueues: () => ({
    tracking: { data: mocks.tracking, error: null },
    next: { data: [], error: null },
  }),
}));
vi.mock("@/modules/cagnotte/hooks/useProjectEntity", () => ({
  useProjectEntity: (id: string) => ({ data: { id }, isLoading: false }),
}));
vi.mock("@/modules/cagnotte/hooks/useActionEntity", () => ({
  useActionEntity: () => ({
    data: mocks.actionMissing ? null : { serverData: { tasks: mocks.tasks } },
    isLoading: false,
    isError: false,
  }),
}));

const action: CompactQueueAction = {
  actionId: "a1",
  name: "Atelier",
  parentId: "p1",
  parentType: "projects",
  parentName: "Projet",
  milestoneName: "",
  minutes: 30,
  subtasksTotal: 3,
  subtasksDone: 1,
};

describe("DayQueues — sous-tâches à poser", () => {
  beforeEach(() => {
    mocks.actionMissing = false;
  });

  it("la ligne se déplie sur ses sous-tâches non cochées, qui se glissent avec leur taskId", () => {
    mocks.tracking = [action];
    mocks.tasks = [
      { taskId: "t1", task: "Maquette", checked: true, timeSpent: 30 },
      { taskId: "t2", task: "Relecture", checked: false, timeSpent: 0 },
      { taskId: "t3", task: "Envoi", checked: false, timeSpent: 15 },
    ];
    const onDragItem = vi.fn();
    render(<DayQueues onDragItem={onDragItem} />);

    fireEvent.click(screen.getByRole("button", { name: "queues.subtasks" }));
    expect(screen.queryByText("Maquette")).toBeNull();
    fireEvent.dragStart(screen.getByText("Relecture").closest("li")!, { dataTransfer: { setData: vi.fn() } });

    expect(onDragItem).toHaveBeenCalledWith({ actionId: "a1", taskId: "t2", name: "Relecture", parentName: "Atelier", parentType: "projects", status: "tracking", kind: "queue" });
    expect(screen.getByText("Envoi")).toBeTruthy();
  });

  it("toutes cochées : on le dit ; pas de dépliage pour une action d'organisation", () => {
    mocks.tracking = [action, { ...action, actionId: "a2", name: "Org", parentType: "organizations" }];
    mocks.tasks = [{ taskId: "t1", task: "Maquette", checked: true, timeSpent: 30 }];
    render(<DayQueues onDragItem={vi.fn()} />);

    const toggles = screen.getAllByRole("button", { name: "queues.subtasks" });
    expect(toggles).toHaveLength(1);
    fireEvent.click(toggles[0]);
    expect(screen.getByText("queues.subtasksAllDone")).toBeTruthy();
  });

  it("action introuvable : « Sous-tâches indisponibles », pas « toutes cochées »", () => {
    mocks.tracking = [action];
    mocks.actionMissing = true;
    render(<DayQueues onDragItem={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "queues.subtasks" }));
    expect(screen.getByText("queues.subtasksError")).toBeTruthy();
    expect(screen.queryByText("queues.subtasksAllDone")).toBeNull();
  });
});
