// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const createProjectAction = vi.fn();
// Radix Select ne s'ouvre pas sous jsdom : un <select> natif le remplace.
vi.mock("@/components/ui/select", () => import("../../../../tests/mocks/select"));
vi.mock("@/hooks/useT", () => ({ useT: () => (key: string, _f?: string, p?: Record<string, unknown>) => (p ? `${key} ${JSON.stringify(p)}` : key) }));
vi.mock("@/hooks/useCocolight", () => ({ useCocolight: () => ({ me: { id: "u1" } }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), warning: vi.fn() } }));
vi.mock("@/modules/cagnotte/components/editors", async () => {
  const { contributorUsernames } = await vi.importActual<typeof import("@/modules/cagnotte/components/sections/parts/actionFields/ActionFormSections")>(
    "@/modules/cagnotte/components/sections/parts/actionFields/ActionFormSections",
  );
  return {
    createProjectAction: (...args: unknown[]) => createProjectAction(...args),
    generateTaskId: () => "tid",
    useProjectActionPermissions: () => ({ project: { id: "p1" } }),
    contributorUsernames,
    // Le vrai champ cherche les membres du projet : ici, un bouton qui en choisit deux.
    ActionContributorsField: ({ onChange }: { onChange: (v: unknown[]) => void }) => (
      <button
        type="button"
        onClick={() =>
          onChange([
            { id: "u2", type: "citoyens", name: "Alice", username: "alice" },
            { id: "o1", type: "organizations", name: "Asso" },
          ])
        }
      >
        assigner
      </button>
    ),
  };
});

import { MilestoneBatchDialog } from "./MilestoneBatchDialog";

const mount = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MilestoneBatchDialog target={{ projectId: "p1", milestoneId: "m1", name: "Jalon" }} onClose={() => {}} />
    </QueryClientProvider>,
  );

describe("MilestoneBatchDialog", () => {
  beforeEach(() => createProjectAction.mockReset());

  it("crée les actions une par une sur le jalon, avec statut en tag, priorité, crédits et sous-tâches", async () => {
    createProjectAction.mockResolvedValue({ actionId: "new" });
    mount();
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "- a\n    - a1\n- b" } });
    fireEvent.change(screen.getByLabelText("batch.stage"), { target: { value: "next" } });
    fireEvent.change(screen.getByLabelText("batch.credits"), { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: /batch.submitCount/ }));
    await waitFor(() => expect(screen.getByRole("status")).toBeTruthy());

    expect(createProjectAction).toHaveBeenCalledTimes(2);
    expect(createProjectAction.mock.calls[0][1]).toMatchObject({
      name: "a",
      status: "todo",
      credits: 3,
      milestoneId: "m1",
      importance: "low",
      tags: ["next"],
      subtasks: [{ taskId: "tid", task: "a1", checked: false, timeSpent: 0 }],
      userId: "u1",
    });
    expect(createProjectAction.mock.calls[1][1]).toMatchObject({ name: "b", subtasks: [], contributorUsernames: [] });
    // Tout est créé : la liste se vide, rien à relancer.
    expect((screen.getByRole("textbox") as HTMLTextAreaElement).value).toBe("");
  });

  it("ne laisse dans la liste que les actions en échec, et signale les sous-tâches manquantes", async () => {
    createProjectAction
      .mockResolvedValueOnce({ actionId: "x", subtasksNotSaved: 1 })
      .mockRejectedValueOnce(new Error("refus"))
      .mockResolvedValueOnce({ actionId: "" });
    mount();
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "- a\n    - a1\n- b\n    - b1\n- c" } });
    fireEvent.click(screen.getByRole("button", { name: /batch.submitCount/ }));
    await waitFor(() => expect(screen.getByRole("status")).toBeTruthy());

    expect(screen.getByRole("status").textContent).toContain('batch.reportCreated {"count":1,"total":3}');
    expect(screen.getByRole("status").textContent).toContain('batch.reportPartial {"name":"a"}');
    expect((screen.getByRole("textbox") as HTMLTextAreaElement).value).toBe("- b\n    - b1\n- c");
  });

  it("assigne les personnes choisies à chaque action du lot (une organisation n'a pas d'username)", async () => {
    createProjectAction.mockResolvedValue({ actionId: "new" });
    mount();
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "- a\n- b" } });
    fireEvent.click(screen.getByRole("button", { name: "assigner" }));
    fireEvent.click(screen.getByRole("button", { name: /batch.submitCount/ }));
    await waitFor(() => expect(screen.getByRole("status")).toBeTruthy());

    expect(createProjectAction).toHaveBeenCalledTimes(2);
    for (const [, params] of createProjectAction.mock.calls) expect(params).toMatchObject({ contributorUsernames: ["alice"] });
  });
});
