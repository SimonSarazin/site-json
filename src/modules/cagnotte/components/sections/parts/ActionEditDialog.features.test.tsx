// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ActionMutationContext } from "@/modules/cagnotte/actions/mutations";
import type { EditingActionContext } from "@/modules/cagnotte/types";

/**
 * Modale d'édition : sections affichées selon la liste des champs, et ce que la
 * modale envoie. Les sélecteurs Radix sont remplacés par des `<select>` natifs, les blocs
 * vivants (sous-tâches, candidatures) par des témoins.
 */

const mocks = vi.hoisted(() => ({ mutate: vi.fn(), subtasks: vi.fn(), candidatures: vi.fn(), newTag: "neuf" }));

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
vi.mock("@/lib/toastUtils", () => ({ showSuccessToast: vi.fn(), showErrorToast: vi.fn() }));
vi.mock("@/modules/cagnotte/actions/mutations", () => ({
  useEditAction: () => ({ mutate: mocks.mutate, isPending: false }),
}));
vi.mock("@/components/form/SelectMember", () => ({ SelectMember: () => <span>members</span> }));
vi.mock("@/components/form/TagsInput", () => ({
  TagsInput: ({ tags, onTagsChange }: { tags: string[]; onTagsChange: (tags: string[]) => void }) => (
    <button type="button" onClick={() => onTagsChange([...tags, mocks.newTag])}>
      tags:{tags.join(",")}
    </button>
  ),
}));
vi.mock("./actionFields/ActionDateTimeFields", () => ({ ActionDateTimeFields: () => <span>datetime</span> }));
vi.mock("./actionFields/ActionMilestoneSelect", () => ({
  ActionMilestoneSelect: ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
    <select aria-label="milestone" value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">none</option>
      <option value="m1">m1</option>
      <option value="disparu">disparu</option>
    </select>
  ),
}));
vi.mock("./actionFields/ActionStatusSelect", () => ({
  ActionStatusSelect: ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
    <select aria-label="status" value={value} onChange={(event) => onChange(event.target.value)}>
      {["todo", "totest", "tracking", "next", "discuter", "done"].map((status) => (
        <option key={status} value={status}>
          {status}
        </option>
      ))}
    </select>
  ),
}));
vi.mock("./actionFields/ActionSubtasksBlock", () => ({
  ActionSubtasksBlock: (props: unknown) => {
    mocks.subtasks(props);
    return <input aria-label="inline" data-inline-edit="" />;
  },
}));
vi.mock("./actionFields/ActionCandidaturesBlock", () => ({
  ActionCandidaturesBlock: (props: unknown) => {
    mocks.candidatures(props);
    return <span>candidatures</span>;
  },
  CandidatureBadge: ({ state }: { state: string }) => <span>badge:{state}</span>,
}));

const { ActionEditDialog } = await import("./ActionEditDialog");

const START = Date.UTC(2026, 8, 17, 16, 30);

function editingAction(overrides: Partial<EditingActionContext["action"]> = {}, milestoneId = "m1"): EditingActionContext {
  return {
    milestoneId,
    actionEntityId: "a1",
    action: {
      name: "Atelier",
      credits: 1,
      status: "todo",
      tags: [],
      contributors: [],
      date_start: START,
      importance: "low",
      max: null,
      timeSpent: 30,
      timeSharing: "split",
      ...overrides,
    },
  };
}

const ALL = { milestone: true, dates: true, status: true, max: true, timeSpent: true };
const ctx = {} as ActionMutationContext;

function renderDialog(props: Partial<Parameters<typeof ActionEditDialog>[0]> = {}) {
  return render(
    <ActionEditDialog
      open
      onOpenChange={vi.fn()}
      actionCtx={ctx}
      editingAction={editingAction()}
      milestoneTitle="Jalon 1"
      projectEntity={null}
      {...props}
    />,
  );
}

const submit = () => fireEvent.click(screen.getByText("ActionsSection.editActionDialog.submit"));
const rename = (value: string) =>
  fireEvent.change(screen.getByLabelText("ActionFields.name.label"), { target: { value } });
const sectionTitles = () => screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.newTag = "neuf";
});

describe("ActionEditDialog — liste des champs", () => {
  it("sans liste : les champs de l'ancienne modale (statut, tags, dates, contributeurs)", () => {
    renderDialog();

    expect(screen.getByLabelText("status")).toBeTruthy();
    expect(screen.getByText("tags:")).toBeTruthy();
    expect(screen.getByText("datetime")).toBeTruthy();
    expect(screen.getByText("members")).toBeTruthy();
    expect(screen.queryByLabelText("milestone")).toBeNull();
    expect(screen.queryByLabelText("ActionFields.max.label")).toBeNull();
    expect(sectionTitles()).toEqual([
      "ActionFields.sections.tracking",
      "ActionFields.sections.schedule",
      "ActionFields.sections.contributors",
    ]);
  });

  it("liste vide : titre et récompense seulement", () => {
    renderDialog({ features: {} });

    expect(sectionTitles()).toEqual(["ActionFields.sections.reward"]);
    expect(screen.getByLabelText("ActionFields.credits.label")).toBeTruthy();
  });

  it("toutes les sections, dans l'ordre de la fiche d'origine", () => {
    renderDialog({
      features: { ...ALL, subtasks: true, candidatures: true },
      subtasks: { tasksValue: [{ taskId: "t1", task: "Maquette", checked: true, timeSpent: 30 }, { taskId: "t2" }], userId: "u1", canEdit: true },
      candidatures: {
        status: "todo",
        credits: 3,
        max: 2,
        contributors: [{ id: "u2" }, { id: "u3" }],
        canCandidate: false,
        canLeave: true,
      },
    });

    expect(sectionTitles()).toEqual([
      "ActionFields.sections.tracking",
      "ActionFields.sections.schedule",
      "ActionFields.sections.progress",
      'ActionFields.candidatures.countMax {"count":"2","max":"2"}',
    ]);
    expect(screen.getByText('ActionFields.progress.summary {"done":"1","total":"2","minutes":"30"}')).toBeTruthy();
    expect(screen.getByText("badge:full")).toBeTruthy();
    expect(mocks.subtasks).toHaveBeenLastCalledWith(expect.objectContaining({ actionId: "a1", userId: "u1", canEdit: true }));
    expect(mocks.candidatures).toHaveBeenLastCalledWith(expect.objectContaining({ actionId: "a1", credits: 3, canLeave: true }));
  });
});

describe("ActionEditDialog — enregistrement", () => {
  it("détacher l'action de son jalon", async () => {
    renderDialog({ features: ALL });
    fireEvent.change(screen.getByLabelText("milestone"), { target: { value: "" } });
    submit();

    await waitFor(() => expect(mocks.mutate).toHaveBeenCalled());
    expect(mocks.mutate.mock.calls[0][0]).toEqual({
      actionId: "a1",
      updates: { milestoneId: null },
      name: "Atelier",
      contributorIdsBefore: [],
    });
  });

  it("jalon introuvable inchangé : pas d'écriture du jalon", async () => {
    renderDialog({ features: ALL, editingAction: editingAction({}, "disparu") });
    rename("Renommée");
    submit();

    await waitFor(() => expect(mocks.mutate).toHaveBeenCalled());
    expect(mocks.mutate.mock.calls[0][0].updates).toEqual({ name: "Renommée" });
  });

  it("changer de statut renvoie les dates, effacées sinon par set_status", async () => {
    renderDialog({ features: ALL });
    fireEvent.change(screen.getByLabelText("status"), { target: { value: "next" } });
    submit();

    await waitFor(() => expect(mocks.mutate).toHaveBeenCalled());
    expect(mocks.mutate.mock.calls[0][0].updates).toEqual({
      status: "next",
      startDate: new Date(START).toISOString(),
    });
  });

  it("max vidé : retiré", async () => {
    renderDialog({ features: ALL, editingAction: editingAction({ max: 3 }) });
    fireEvent.change(screen.getByLabelText("ActionFields.max.label"), { target: { value: "" } });
    submit();

    await waitFor(() => expect(mocks.mutate).toHaveBeenCalled());
    expect(mocks.mutate.mock.calls[0][0].updates).toEqual({ max: null });
  });

  it("temps passé issu des sous-tâches : lecture seule, somme à jour, jamais envoyé", async () => {
    renderDialog({ features: ALL, timeSpentFromSubtasks: true, subtasksMinutes: 45 });
    const minutes = screen.getByLabelText("ActionFields.timeSpent.label") as HTMLInputElement;
    expect(minutes.readOnly).toBe(true);
    expect(minutes.value).toBe("45");

    rename("Autre");
    submit();
    await waitFor(() => expect(mocks.mutate).toHaveBeenCalled());
    expect(mocks.mutate.mock.calls[0][0].updates).toEqual({ name: "Autre" });
  });
});

describe("ActionEditDialog — contributeurs", () => {
  it("transmet les contributeurs à l'ouverture, pour n'appliquer que les ajouts et retraits", async () => {
    renderDialog({
      features: { contributors: true },
      editingAction: editingAction({ contributors: [{ id: "u1", name: "Lien" }, { id: "u2" }] }),
    });
    rename("Autre");
    submit();

    await waitFor(() => expect(mocks.mutate).toHaveBeenCalled());
    expect(mocks.mutate.mock.calls[0][0].contributorIdsBefore).toEqual(["u1", "u2"]);
  });
});

describe("ActionEditDialog — tags d'état", () => {
  const withStatusTag = () => editingAction({ status: "next", tags: ["urgent", "next"] });

  it("le champ tags ne montre pas le tag d'état, et ne le réécrit pas sans changement", async () => {
    renderDialog({ features: { status: true, tags: true }, editingAction: withStatusTag() });
    expect(screen.getByText("tags:urgent")).toBeTruthy();

    rename("Autre");
    submit();
    await waitFor(() => expect(mocks.mutate).toHaveBeenCalled());
    expect(mocks.mutate.mock.calls[0][0].updates).toEqual({ name: "Autre" });
  });

  it("un tag ajouté garde le tag du statut", async () => {
    renderDialog({ features: { status: true, tags: true }, editingAction: withStatusTag() });
    fireEvent.click(screen.getByText("tags:urgent"));
    submit();

    await waitFor(() => expect(mocks.mutate).toHaveBeenCalled());
    expect(mocks.mutate.mock.calls[0][0].updates.tags).toEqual(["urgent", "neuf", "next"]);
  });

  it("un tag d'état tapé comme tag libre est écarté : le statut reste celui du sélecteur", async () => {
    mocks.newTag = "totest";
    renderDialog({ features: { status: true, tags: true }, editingAction: withStatusTag() });
    fireEvent.click(screen.getByText("tags:urgent"));
    expect(screen.getByText("tags:urgent")).toBeTruthy();

    rename("Autre");
    submit();
    await waitFor(() => expect(mocks.mutate).toHaveBeenCalled());
    expect(mocks.mutate.mock.calls[0][0].updates).toEqual({ name: "Autre" });
  });

  it("changer de statut remplace le tag d'état", async () => {
    renderDialog({ features: { status: true, tags: true }, editingAction: withStatusTag() });
    fireEvent.change(screen.getByLabelText("status"), { target: { value: "discuter" } });
    submit();

    await waitFor(() => expect(mocks.mutate).toHaveBeenCalled());
    expect(mocks.mutate.mock.calls[0][0].updates).toMatchObject({ status: "discuter", tags: ["urgent", "discuter"] });
  });
});

describe("ActionEditDialog — consultation et suppression", () => {
  it("lecture seule : avis affiché, aucun bouton d'enregistrement", () => {
    renderDialog({ features: ALL, readOnly: true });
    expect(screen.getByText("ActionFields.readOnly")).toBeTruthy();
    expect(screen.queryByText("ActionsSection.editActionDialog.submit")).toBeNull();
  });

  it("supprimer : délégué à l'hôte", () => {
    const onDelete = vi.fn();
    renderDialog({ features: ALL, onDelete });
    fireEvent.click(screen.getByText("ActionsSection.actionsButtons.delete"));
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it("Échap dans une saisie en ligne ne ferme pas la modale ; ailleurs, si", () => {
    const onOpenChange = vi.fn();
    renderDialog({
      features: { subtasks: true },
      onOpenChange,
      subtasks: { tasksValue: [], userId: "u1", canEdit: true },
    });

    fireEvent.keyDown(screen.getByLabelText("inline"), { key: "Escape" });
    expect(onOpenChange).not.toHaveBeenCalled();

    fireEvent.keyDown(screen.getByLabelText("ActionFields.name.label"), { key: "Escape" });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
