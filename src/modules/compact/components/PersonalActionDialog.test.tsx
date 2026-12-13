// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PersonalActionDialog } from "./PersonalActionDialog";

const mutate = vi.fn();
const useEditAction = vi.fn((_ctx: unknown) => ({ mutate, isPending: false }));
let entity: { data: unknown; isLoading: boolean };
const me = { id: "u1" };

vi.mock("@/hooks/useT", () => ({ useT: () => (key: string) => key }));
vi.mock("@/hooks/useCocolight", () => ({ useCocolight: () => ({ api: {}, me }) }));
vi.mock("@/modules/cagnotte/hooks/useActionEntity", () => ({ useActionEntity: () => entity }));
vi.mock("@/modules/cagnotte/actions/mutations", () => ({ useEditAction: (ctx: unknown) => useEditAction(ctx) }));

const complete = vi.fn().mockResolvedValue(undefined);
const open = () => render(<PersonalActionDialog actionId="a1" onClose={vi.fn()} completeAction={complete} />);

beforeEach(() => {
  mutate.mockClear();
  useEditAction.mockClear();
  entity = { data: { serverData: { name: "Lire", timeSpent: 45, status: "todo" } }, isLoading: false };
});

describe("PersonalActionDialog", () => {
  it("écrit par `me` : la fiche ne passe pas par un projet", () => {
    open();
    expect(useEditAction).toHaveBeenCalledWith(expect.objectContaining({ project: me, projectId: "u1", statusSource: "compact" }));
  });

  it("n'enregistre que ce qui change", async () => {
    open();
    const save = screen.getByRole("button", { name: "ActionsSection.editActionDialog.submit" });
    expect(save).toHaveProperty("disabled", true);

    fireEvent.change(screen.getByLabelText("ActionFields.timeSpent.label"), { target: { value: "60" } });
    fireEvent.click(save);

    // `handleSubmit` valide avant d'appeler : l'envoi part au tour suivant.
    await waitFor(() => expect(mutate).toHaveBeenCalledWith({ actionId: "a1", name: "Lire", updates: { timeSpent: 60 } }, expect.anything()));
  });

  it("« Terminer » enregistre la saisie puis clôt dans le contexte personnel", () => {
    open();
    fireEvent.change(screen.getByLabelText("ActionFields.name.label"), { target: { value: "Relire" } });
    fireEvent.click(screen.getByRole("button", { name: "personal.complete" }));

    expect(mutate).toHaveBeenCalledWith(
      { actionId: "a1", name: "Relire", updates: { name: "Relire", status: "done" }, complete },
      expect.anything(),
    );
  });

  it("une action terminée ne propose plus « Terminer » ; le temps des sous-tâches ne se saisit pas", () => {
    entity = {
      data: { serverData: { name: "Ranger", status: "done", tasks: [{ taskId: "t1", task: "a", checked: true, timeSpent: 20 }] } },
      isLoading: false,
    };
    open();
    expect(screen.queryByRole("button", { name: "personal.complete" })).toBeNull();
    expect(screen.getByLabelText("ActionFields.timeSpent.label")).toHaveProperty("readOnly", true);
  });

  it("introuvable : le dit", () => {
    entity = { data: undefined, isLoading: false };
    open();
    expect(screen.getByText("personal.notFound")).toBeTruthy();
  });
});
