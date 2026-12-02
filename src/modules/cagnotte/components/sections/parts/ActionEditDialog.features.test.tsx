// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Action, Project } from "@communecter/cocolight-api-client";
import type { ActionMutationContext } from "@/modules/cagnotte/actions/mutations";
import type { EditingActionContext } from "@/modules/cagnotte/types";

/**
 * Modale d'édition : sections affichées selon la liste des champs, et ce que la
 * modale envoie. Les sélecteurs Radix sont remplacés par des `<select>` natifs, les blocs
 * vivants (sous-tâches, candidatures) par des témoins.
 */

const mocks = vi.hoisted(() => ({
  mutate: vi.fn(),
  subtasks: vi.fn(),
  candidatures: vi.fn(),
  comments: vi.fn(),
  successToast: vi.fn(),
  newTag: "neuf",
}));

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
vi.mock("@/lib/toastUtils", () => ({ showSuccessToast: mocks.successToast, showErrorToast: vi.fn() }));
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
vi.mock("./actionFields/ActionDateTimeFields", () => ({
  ActionDateTimeFields: ({
    endError,
    onStartDateChange,
    onEndDateChange,
  }: {
    endError?: string;
    onStartDateChange: (value: string) => void;
    onEndDateChange: (value: string) => void;
  }) => (
    <span>
      datetime {endError}
      <input aria-label="start" onChange={(event) => onStartDateChange(event.target.value)} />
      <input aria-label="end" onChange={(event) => onEndDateChange(event.target.value)} />
    </span>
  ),
}));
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

// Témoin du fil : un bouton sans `type` (comme ceux du module comment) et un éditeur qui garde Échap.
vi.mock("./actionFields/ActionCommentsSection", () => ({
  ActionCommentsSection: (props: unknown) => {
    mocks.comments(props);
    return (
      <section aria-label="comments">
        {/* Sans `type`, comme les boutons du fil : dans le <form>, il l'enverrait. */}
        <button>répondre</button>
        <div aria-label="comment-editor" data-comment-escape="" tabIndex={0} />
      </section>
    );
  },
}));

vi.mock("./actionFields/ActionCapturesSection", () => ({
  ActionCapturesSection: ({ onChanged }: { onChanged?: () => void }) => (
    <section aria-label="captures">
      <button type="button" onClick={onChanged}>
        capture-ajoutée
      </button>
    </section>
  ),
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

  describe("action relue pendant l'édition (créneau étiré dans le calendrier)", () => {
    const opened = editingAction();
    const stretched = { ...opened.action, date_end: START + 90 * 60_000, timeSpent: 90 };
    const timeInput = () => screen.getByLabelText("ActionFields.timeSpent.label") as HTMLInputElement;
    const rerenderWith = (view: ReturnType<typeof renderDialog>, liveAction: EditingActionContext["action"]) =>
      view.rerender(
        <ActionEditDialog
          open
          onOpenChange={vi.fn()}
          actionCtx={ctx}
          editingAction={opened}
          milestoneTitle="Jalon 1"
          projectEntity={null}
          features={ALL}
          liveAction={liveAction}
        />,
      );

    it("le temps et les dates suivent l'action relue, sans être renvoyés à l'enregistrement", async () => {
      const view = renderDialog({ features: ALL, editingAction: opened, liveAction: opened.action });
      rerenderWith(view, stretched);

      expect(timeInput().value).toBe("90");
      rename("Renommée");
      submit();
      await waitFor(() => expect(mocks.mutate).toHaveBeenCalled());
      expect(mocks.mutate.mock.calls[0][0].updates).toEqual({ name: "Renommée" });
    });

    it("un champ modifié dans la modale garde la saisie, qui part à l'enregistrement", async () => {
      const view = renderDialog({ features: ALL, editingAction: opened, liveAction: opened.action });
      fireEvent.change(timeInput(), { target: { value: "45" } });
      rerenderWith(view, stretched);

      expect(timeInput().value).toBe("45");
      submit();
      await waitFor(() => expect(mocks.mutate).toHaveBeenCalled());
      expect(mocks.mutate.mock.calls[0][0].updates).toEqual({ timeSpent: 45 });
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

describe("ActionEditDialog — commentaires", () => {
  const comments = { action: {} as Action, project: {} as Project, canComment: true };

  it("sans `comments` : pas de fil", () => {
    renderDialog({ features: ALL });
    expect(mocks.comments).not.toHaveBeenCalled();
  });

  it("le fil se place hors du formulaire : ses boutons n'enregistrent pas l'action, « Enregistrer » si", async () => {
    const { container } = renderDialog({ features: ALL, comments });
    expect(container.ownerDocument.querySelector("form")?.contains(screen.getByLabelText("comments"))).toBe(false);
    expect(mocks.comments).toHaveBeenLastCalledWith({ idPrefix: "edit-action", comments });

    rename("Atelier renommé");
    fireEvent.click(screen.getByText("répondre"));
    expect(mocks.mutate).not.toHaveBeenCalled();

    submit();
    await waitFor(() => expect(mocks.mutate).toHaveBeenCalledTimes(1));
  });

  it("les captures aussi se placent hors du formulaire, avant le fil", () => {
    const { container } = renderDialog({ features: ALL, comments, captures: { action: {} as Action, canEdit: true } });
    const form = container.ownerDocument.querySelector("form");
    const captures = screen.getByLabelText("captures");
    expect(form?.contains(captures)).toBe(false);
    expect(captures.compareDocumentPosition(screen.getByLabelText("comments")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("formulaire inchangé : « Aucune modification », sauf si une capture a changé", async () => {
    const onOpenChange = vi.fn();
    renderDialog({ features: ALL, onOpenChange, captures: { action: {} as Action, canEdit: true } });
    submit();
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(mocks.successToast).toHaveBeenLastCalledWith("ActionsSection.toasts.noModification.title", expect.anything());

    fireEvent.click(screen.getByText("capture-ajoutée"));
    submit();
    await waitFor(() => expect(mocks.successToast).toHaveBeenCalledTimes(2));
    expect(mocks.successToast).toHaveBeenLastCalledWith("ActionsSection.toasts.actionUpdated.title", expect.anything());
    expect(mocks.mutate).not.toHaveBeenCalled();
  });

  it("formulaire inchangé après une sous-tâche enregistrée : « Action modifiée »", async () => {
    renderDialog({ features: ALL, subtasks: { tasksValue: [], userId: "u1", canEdit: true } });
    act(() => mocks.subtasks.mock.lastCall?.[0].onChanged());
    submit();
    await waitFor(() => expect(mocks.successToast).toHaveBeenCalledTimes(1));
    expect(mocks.successToast).toHaveBeenLastCalledWith("ActionsSection.toasts.actionUpdated.title", expect.anything());
  });

  it("formulaire inchangé après une candidature ou un retrait : « Action modifiée »", async () => {
    renderDialog({
      features: { ...ALL, candidatures: true },
      candidatures: { status: "todo", credits: 0, max: null, contributors: [], canCandidate: true, canLeave: false },
    });
    act(() => mocks.candidatures.mock.lastCall?.[0].onChanged());
    submit();
    await waitFor(() => expect(mocks.successToast).toHaveBeenCalledTimes(1));
    expect(mocks.successToast).toHaveBeenLastCalledWith("ActionsSection.toasts.actionUpdated.title", expect.anything());
    expect(mocks.mutate).not.toHaveBeenCalled();
  });

  it("Échap dans l'éditeur du fil ne ferme pas la modale", () => {
    const onOpenChange = vi.fn();
    renderDialog({ features: ALL, comments, onOpenChange });

    fireEvent.keyDown(screen.getByLabelText("comment-editor"), { key: "Escape" });
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});

describe("ActionEditDialog — clôture", () => {
  const CLOSING = { status: true, dates: true, timeSpent: true };
  const setStatus = (value: string) => fireEvent.change(screen.getByLabelText("status"), { target: { value } });

  it("garde : « Terminé » sans échéance ni temps n'enregistre rien et le dit sur les champs", async () => {
    renderDialog({ features: CLOSING, closingGuard: true, editingAction: editingAction({ timeSpent: 0 }) });
    setStatus("done");
    submit();

    expect(await screen.findByText(/ActionFields\.closingGuard\.endDate/)).toBeTruthy();
    expect(screen.getByText("ActionFields.closingGuard.timeSpent")).toBeTruthy();
    expect(mocks.mutate).not.toHaveBeenCalled();
  });

  it("garde : avec échéance et temps, ou sans garde, l'action se termine", async () => {
    renderDialog({ features: CLOSING, closingGuard: true, editingAction: editingAction({ date_end: START, timeSpent: 20 }) });
    setStatus("done");
    submit();
    await waitFor(() => expect(mocks.mutate).toHaveBeenCalledTimes(1));
  });

  it("sans champ de temps affiché, le manque de temps s'affiche en erreur générale", async () => {
    renderDialog({ features: { status: true, subtasks: true }, closingGuard: true, editingAction: editingAction({ timeSpent: 0 }) });
    setStatus("totest");
    submit();
    expect(await screen.findByText("ActionFields.closingGuard.timeSpent")).toBeTruthy();
    expect(mocks.mutate).not.toHaveBeenCalled();
  });

  it("hôte compact, clôture sur une échéance passée : sa date part avec l'enregistrement", async () => {
    const yesterday = Date.now() - 86400 * 1000;
    renderDialog({
      features: { status: true },
      actionCtx: { statusSource: "compact" } as ActionMutationContext,
      editingAction: editingAction({ date_end: yesterday }),
    });
    setStatus("totest");
    submit();
    await waitFor(() => expect(mocks.mutate).toHaveBeenCalled());
    expect(mocks.mutate.mock.calls[0][0].statusAt).toBe(Math.floor(yesterday / 1000));
  });

  it("sans hôte compact (AAC, sections), la clôture n'est pas datée", async () => {
    renderDialog({ features: { status: true }, editingAction: editingAction({ date_end: Date.now() - 86400 * 1000 }) });
    setStatus("done");
    submit();
    await waitFor(() => expect(mocks.mutate).toHaveBeenCalled());
    expect(mocks.mutate.mock.calls[0][0].statusAt).toBeUndefined();
  });

  it("la clôture de l'hôte part avec l'enregistrement", async () => {
    const completeAction = vi.fn();
    renderDialog({ features: { status: true }, completeAction });
    setStatus("done");
    submit();
    await waitFor(() => expect(mocks.mutate).toHaveBeenCalledWith(expect.objectContaining({ complete: completeAction }), expect.anything()));
  });

  it("ouverte sur « Avancement » : la section défile et le temps prend le focus", () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    renderDialog({ features: { timeSpent: true }, initialView: "progress" });

    expect(scrollIntoView).toHaveBeenCalled();
    expect(document.activeElement?.id).toBe("edit-action-time-spent");
  });
});

describe("ActionEditDialog — vue « Avancement de la tâche »", () => {
  it("statut, dates et temps seulement ; « Fiche complète » montre le reste sans rien perdre", () => {
    renderDialog({ features: ALL, initialView: "progress", onDelete: vi.fn() });

    expect(screen.getByText("ActionsSection.editActionDialog.progressTitle")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Atelier" })).toBeTruthy();
    expect(screen.getByLabelText("status")).toBeTruthy();
    expect(screen.getByText("datetime")).toBeTruthy();
    expect(screen.getByLabelText("ActionFields.timeSpent.label")).toBeTruthy();
    expect(screen.queryByLabelText("ActionFields.name.label")).toBeNull();
    expect(screen.queryByLabelText("milestone")).toBeNull();
    expect(screen.queryByLabelText("ActionFields.credits.label")).toBeNull();
    expect(screen.queryByLabelText("ActionFields.max.label")).toBeNull();
    expect(screen.queryByText("ActionsSection.actionsButtons.delete")).toBeNull();

    fireEvent.change(screen.getByLabelText("ActionFields.timeSpent.label"), { target: { value: "45" } });
    fireEvent.click(screen.getByText("ActionFields.fullView"));

    expect(screen.getByText("ActionsSection.editActionDialog.title")).toBeTruthy();
    expect((screen.getByLabelText("ActionFields.name.label") as HTMLInputElement).value).toBe("Atelier");
    expect((screen.getByLabelText("ActionFields.timeSpent.label") as HTMLInputElement).value).toBe("45");
    expect(screen.getByText("ActionsSection.actionsButtons.delete")).toBeTruthy();
  });

  it("enregistre depuis la vue réduite les seuls champs modifiés", async () => {
    renderDialog({ features: ALL, initialView: "progress" });
    fireEvent.change(screen.getByLabelText("ActionFields.timeSpent.label"), { target: { value: "45" } });
    submit();

    await waitFor(() => expect(mocks.mutate).toHaveBeenCalled());
    expect(mocks.mutate.mock.calls[0][0].updates).toEqual({ timeSpent: 45 });
  });

  it("sans section Avancement, la fiche complète s'ouvre", () => {
    renderDialog({ features: { status: true }, initialView: "progress" });
    expect(screen.getByText("ActionsSection.editActionDialog.title")).toBeTruthy();
    expect(screen.queryByText("ActionFields.fullView")).toBeNull();
  });

  it("une erreur sur un champ masqué rouvre la fiche complète", async () => {
    renderDialog({ features: ALL, initialView: "progress", editingAction: editingAction({ name: "" }) });
    submit();

    expect(await screen.findByLabelText("ActionFields.name.label")).toBeTruthy();
    expect(mocks.mutate).not.toHaveBeenCalled();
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

describe("ActionEditDialog — temps tiré des dates", () => {
  const time = () => (screen.getByLabelText("ActionFields.timeSpent.label") as HTMLInputElement).value;
  const setDates = (start: string, end: string) => {
    fireEvent.change(screen.getByLabelText("start"), { target: { value: start } });
    fireEvent.change(screen.getByLabelText("end"), { target: { value: end } });
  };

  it("sans temps saisi, la durée des dates remplit le temps et suit leurs changements", () => {
    renderDialog({ features: ALL, editingAction: editingAction({ timeSpent: 0 }) });

    setDates("2026-11-09T09:00:00.000Z", "2026-11-09T10:30:00.000Z");
    expect(time()).toBe("90");
    fireEvent.change(screen.getByLabelText("end"), { target: { value: "2026-11-09T11:00:00.000Z" } });
    expect(time()).toBe("120");
  });

  it("un temps saisi n'est jamais écrasé ; rien non plus avec des sous-tâches", () => {
    const { unmount } = renderDialog({ features: ALL });
    setDates("2026-11-09T09:00:00.000Z", "2026-11-09T10:30:00.000Z");
    expect(time()).toBe("30");
    unmount();

    renderDialog({ features: ALL, editingAction: editingAction({ timeSpent: 0 }), timeSpentFromSubtasks: true, subtasksMinutes: 15 });
    setDates("2026-11-09T09:00:00.000Z", "2026-11-09T10:30:00.000Z");
    expect(time()).toBe("15");
  });

  it("clôture sans temps saisi : la durée des dates en tient lieu et part avec l'enregistrement", async () => {
    renderDialog({
      features: ALL,
      closingGuard: true,
      editingAction: editingAction({ timeSpent: 0, date_start: Date.UTC(2026, 10, 9, 9), date_end: Date.UTC(2026, 10, 9, 10) }),
    });
    fireEvent.change(screen.getByLabelText("status"), { target: { value: "done" } });
    submit();

    await waitFor(() => expect(mocks.mutate).toHaveBeenCalled());
    expect(mocks.mutate.mock.calls[0][0].updates).toMatchObject({ status: "done", timeSpent: 60 });
  });
});

describe("ActionEditDialog — partage du temps", () => {
  it("la case ne s'affiche qu'avec au moins deux contributeurs et sans sous-tâche", () => {
    const two = editingAction({ contributors: [{ id: "u1" }, { id: "u2" }] });
    const { unmount } = renderDialog({ features: ALL, editingAction: two });
    expect(screen.getByText("ActionFields.timeSpent.sharing")).toBeTruthy();
    unmount();

    const again = renderDialog({ features: ALL, editingAction: editingAction({ contributors: [{ id: "u1" }] }) });
    expect(screen.queryByText("ActionFields.timeSpent.sharing")).toBeNull();
    again.unmount();

    renderDialog({ features: ALL, editingAction: two, timeSpentFromSubtasks: true });
    expect(screen.queryByText("ActionFields.timeSpent.sharing")).toBeNull();
  });
});
