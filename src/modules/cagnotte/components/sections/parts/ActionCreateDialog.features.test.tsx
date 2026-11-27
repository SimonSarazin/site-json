// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Project } from "@communecter/cocolight-api-client";
import type { ActionMutationContext } from "@/modules/cagnotte/actions/mutations";
import { COMMENT_QUERY_KEYS } from "@/modules/comment";

/**
 * La modale de création : mêmes sections que l'édition selon la liste des champs, et ce
 * qu'elle envoie. Les sélecteurs Radix sont remplacés par des `<select>` natifs, la section
 * des commentaires à publier par un témoin.
 */

const mocks = vi.hoisted(() => ({
  mutate: vi.fn(),
  newTag: "neuf",
  toastWarning: vi.fn(),
  draft: { text: "Penser au devis", mentions: [], images: [] },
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
vi.mock("@/lib/toastUtils", () => ({ showSuccessToast: vi.fn(), showErrorToast: vi.fn() }));
vi.mock("sonner", () => ({ toast: { warning: mocks.toastWarning } }));
vi.mock("@/modules/cagnotte/actions/mutations", () => ({
  useCreateAction: () => ({ mutate: mocks.mutate, isPending: false }),
}));
vi.mock("@/components/form/SelectMember", () => ({
  SelectMember: ({ onChange }: { onChange: (value: unknown) => void }) => (
    <button
      type="button"
      onClick={() =>
        onChange([
          { id: "u2", type: "citoyens", name: "Tibor", username: "tibor" },
          { id: "o1", type: "organizations", name: "Asso" },
        ])
      }
    >
      members
    </button>
  ),
}));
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

interface DraftsWitnessProps {
  drafts: { drafts: unknown[]; onDraftsChange: (drafts: unknown[]) => void; onPendingChange: (pending: boolean) => void };
}

vi.mock("./actionFields/ActionCommentsSection", () => ({
  ActionCommentDraftsSection: ({ drafts }: DraftsWitnessProps) => (
    <section aria-label="comment-drafts">
      {/* Sans `type`, comme les boutons du module comment : dans le <form>, il créerait l'action. */}
      <button onClick={() => drafts.onDraftsChange([...drafts.drafts, mocks.draft])}>ajouter-commentaire</button>
      <button onClick={() => drafts.onPendingChange(true)}>saisie-en-cours</button>
    </section>
  ),
}));

const { ActionCreateDialog } = await import("./ActionCreateDialog");

const ctx = {} as ActionMutationContext;
const project = { id: "p1" } as unknown as Project;
let queryClient: QueryClient;

function renderDialog(props: Partial<Parameters<typeof ActionCreateDialog>[0]> = {}) {
  return render(
    <QueryClientProvider client={queryClient}>
      <ActionCreateDialog
        open
        onOpenChange={vi.fn()}
        actionCtx={ctx}
        milestoneId="m1"
        milestoneTitle="Jalon 1"
        projectEntity={null}
        {...props}
      />
    </QueryClientProvider>,
  );
}

const submit = () => fireEvent.click(screen.getByText("ActionsSection.createActionDialog.submit"));
const typeName = (value: string) =>
  fireEvent.change(screen.getByLabelText("ActionFields.name.label"), { target: { value } });
const sectionTitles = () => screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
const sent = () => mocks.mutate.mock.lastCall?.[0];

beforeEach(() => {
  vi.clearAllMocks();
  mocks.newTag = "neuf";
  queryClient = new QueryClient();
});

describe("ActionCreateDialog — liste des champs", () => {
  it("sans liste : statut et tags, dates et récompense, contributeurs sans maximum", () => {
    renderDialog();

    expect(sectionTitles()).toEqual([
      "ActionFields.sections.tracking",
      "ActionFields.sections.schedule",
      "ActionFields.sections.contributors",
    ]);
    expect(screen.getByLabelText("status")).toBeTruthy();
    expect(screen.getByText("tags:")).toBeTruthy();
    expect(screen.getByText("members")).toBeTruthy();
    expect(screen.queryByLabelText("ActionFields.max.label")).toBeNull();
  });

  it("liste vide : seule la récompense, sous son propre titre", () => {
    renderDialog({ features: {} });

    expect(sectionTitles()).toEqual(["ActionFields.sections.reward"]);
    expect(screen.queryByText("datetime")).toBeNull();
    expect(screen.getByLabelText("ActionFields.credits.label")).toBeTruthy();
  });

  it("tous les champs : sections dans l'ordre de la fiche, sous-tâches saisissables dès la création", () => {
    renderDialog({
      features: { milestone: true, dates: true, status: true, importance: true, max: true, timeSpent: true, subtasks: true },
    });

    expect(sectionTitles()).toEqual([
      "ActionFields.sections.tracking",
      "ActionFields.sections.schedule",
      "ActionFields.sections.progress",
      "ActionFields.sections.contributors",
    ]);
    expect(screen.getByText("ActionFields.subtasks.empty")).toBeTruthy();
    expect(screen.getByLabelText("ActionFields.subtasks.addPlaceholder")).toBeTruthy();
    expect(screen.getByLabelText("ActionFields.max.label")).toBeTruthy();
    expect(screen.getByText("ActionFields.max.hint")).toBeTruthy();
    expect(screen.queryByText("members")).toBeNull();
  });
});

describe("ActionCreateDialog — envoi", () => {
  it("sans liste : nom, récompense, statut, jalon imposé, tags et usernames des seuls citoyens", async () => {
    renderDialog();
    typeName("  Atelier  ");
    fireEvent.change(screen.getByLabelText("ActionFields.credits.label"), { target: { value: "3" } });
    fireEvent.click(screen.getByText("tags:"));
    fireEvent.click(screen.getByText("members"));
    submit();

    await waitFor(() => expect(mocks.mutate).toHaveBeenCalledTimes(1));
    expect(sent()).toEqual({
      name: "Atelier",
      credits: 3,
      status: "todo",
      milestoneId: "m1",
      tags: ["neuf"],
      contributorUsernames: ["tibor"],
      startDate: "",
      endDate: "",
    });
  });

  it("champs facultatifs envoyés seulement s'ils sont configurés et remplis", async () => {
    renderDialog({ features: { milestone: true, max: true, timeSpent: true }, milestoneId: "" });
    typeName("Atelier");
    fireEvent.change(screen.getByLabelText("milestone"), { target: { value: "m1" } });
    fireEvent.change(screen.getByLabelText("ActionFields.max.label"), { target: { value: "2" } });
    submit();

    await waitFor(() => expect(mocks.mutate).toHaveBeenCalledTimes(1));
    expect(sent()).toMatchObject({ milestoneId: "m1", max: 2 });
    expect(sent()).not.toHaveProperty("timeSpent");
    expect(sent()).not.toHaveProperty("importance");
  });

  it("après création : statut ramené à à faire / terminé pour l'hôte, puis fermeture", async () => {
    const onOpenChange = vi.fn();
    const onSuccess = vi.fn();
    renderDialog({ onOpenChange, onSuccess });
    typeName("Atelier");
    fireEvent.change(screen.getByLabelText("status"), { target: { value: "totest" } });
    submit();

    await waitFor(() => expect(mocks.mutate).toHaveBeenCalledTimes(1));
    act(() => mocks.mutate.mock.lastCall?.[1].onSuccess({ actionId: "act-new" }));

    expect(onSuccess).toHaveBeenCalledWith({ actionId: "act-new", status: "todo" });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("sans nom : message sous le champ, rien n'est envoyé", async () => {
    renderDialog();
    submit();

    expect(await screen.findByText("validation.action.nameRequired")).toBeTruthy();
    expect(mocks.mutate).not.toHaveBeenCalled();
  });

  it("contributeurs proposés par l'hôte : préremplis avec le champ, ignorés sans lui", async () => {
    const mona = { id: "u2", type: "citoyens", name: "Mona", username: "mona" };
    const { unmount } = renderDialog({ features: { contributors: true }, defaultContributors: [mona] });
    typeName("Atelier");
    submit();

    await waitFor(() => expect(mocks.mutate).toHaveBeenCalledTimes(1));
    expect(sent().contributorUsernames).toEqual(["mona"]);
    unmount();

    mocks.mutate.mockClear();
    renderDialog({ features: {}, defaultContributors: [mona] });
    typeName("Atelier");
    submit();

    await waitFor(() => expect(mocks.mutate).toHaveBeenCalledTimes(1));
    expect(sent().contributorUsernames).toEqual([]);
  });

  it("plage proposée par l'hôte (compact) : dates, statut et temps passé envoyés sans leurs champs", async () => {
    renderDialog({
      features: { dates: true },
      milestoneId: "",
      defaultStartDate: "2026-11-11T08:00:00.000Z",
      defaultEndDate: "2026-11-11T09:30:00.000Z",
      defaultStatus: "totest",
      defaultTimeSpent: 90,
    });
    typeName("Atelier");
    submit();

    await waitFor(() => expect(mocks.mutate).toHaveBeenCalledTimes(1));
    expect(sent()).toMatchObject({
      status: "totest",
      timeSpent: 90,
      startDate: "2026-11-11T08:00:00.000Z",
      endDate: "2026-11-11T09:30:00.000Z",
    });
  });

  it("ni sélecteur ni jalon imposé par l'hôte (compact) : création sans jalon", async () => {
    renderDialog({ features: { dates: true }, milestoneId: "" });
    typeName("Atelier");
    submit();

    await waitFor(() => expect(mocks.mutate).toHaveBeenCalledTimes(1));
    expect(sent().milestoneId).toBe("");
  });

  it("statut et tags affichés : un tag d'état tapé comme tag libre est écarté", async () => {
    mocks.newTag = "next";
    renderDialog();
    typeName("Atelier");
    fireEvent.click(screen.getByText("tags:"));
    expect(screen.getByText("tags:")).toBeTruthy();
    submit();

    await waitFor(() => expect(mocks.mutate).toHaveBeenCalledTimes(1));
    expect(sent()).toMatchObject({ status: "todo", tags: [] });
  });
});

describe("ActionCreateDialog — garde de clôture", () => {
  const setStatus = (value: string) => fireEvent.change(screen.getByLabelText("status"), { target: { value } });

  it("créer « Terminé » sans temps déclaré est refusé ; sans garde, accepté", async () => {
    renderDialog({ features: { status: true, timeSpent: true }, closingGuard: true });
    typeName("Atelier");
    setStatus("done");
    submit();
    expect(await screen.findByText("ActionFields.closingGuard.timeSpent")).toBeTruthy();
    expect(mocks.mutate).not.toHaveBeenCalled();
  });

  it("sans garde : la création part telle quelle", async () => {
    renderDialog({ features: { status: true, timeSpent: true } });
    typeName("Atelier");
    setStatus("done");
    submit();
    await waitFor(() => expect(mocks.mutate).toHaveBeenCalledTimes(1));
  });
});

describe("ActionCreateDialog — clôture de l'hôte", () => {
  it("transmise à la création ; refusée : avertissement, « à faire » rendu à l'hôte", async () => {
    const completeAction = vi.fn();
    const onSuccess = vi.fn();
    renderDialog({ features: { status: true }, completeAction, onSuccess });
    typeName("Atelier");
    fireEvent.change(screen.getByLabelText("status"), { target: { value: "done" } });
    submit();

    await waitFor(() => expect(mocks.mutate).toHaveBeenCalledTimes(1));
    expect(sent()).toMatchObject({ status: "done", complete: completeAction });
    act(() => mocks.mutate.mock.lastCall?.[1].onSuccess({ actionId: "act-new", notCompleted: "Aucun temps" }));

    expect(mocks.toastWarning).toHaveBeenCalledWith("ActionFields.status.notCompleted", { description: "Aucun temps" });
    expect(onSuccess).toHaveBeenCalledWith({ actionId: "act-new", status: "todo" });
  });
});

describe("ActionCreateDialog — sous-tâches", () => {
  const labelInput = () => screen.getByLabelText("ActionFields.subtasks.addPlaceholder");
  const addSubtask = (label: string, minutes = "") => {
    fireEvent.change(labelInput(), { target: { value: label } });
    fireEvent.change(screen.getByLabelText("ActionFields.subtasks.minutesInput"), { target: { value: minutes } });
    // Entrée dans le libellé passe aux minutes ; Entrée dans les minutes ajoute.
    fireEvent.keyDown(labelInput(), { key: "Enter" });
    fireEvent.keyDown(screen.getByLabelText("ActionFields.subtasks.minutesInput"), { key: "Enter" });
  };
  const timeSpentInput = () => screen.getByLabelText("ActionFields.timeSpent.label") as HTMLInputElement;

  it("ajoutées, cochées, renommées et retirées sur place, puis envoyées avec la création et leur auteur", async () => {
    renderDialog({ features: { subtasks: true }, userId: "u1" });
    typeName("Atelier");
    addSubtask("  Maquette  ", "30");
    addSubtask("Relecture");
    addSubtask("Brouillon");

    fireEvent.click(screen.getByLabelText('ActionFields.subtasks.check {"name":"Maquette"}'));
    fireEvent.click(screen.getByLabelText('ActionFields.subtasks.edit {"name":"Relecture"}'));
    fireEvent.change(screen.getByLabelText("ActionFields.subtasks.labelInput"), { target: { value: "Relecture finale" } });
    fireEvent.keyDown(screen.getByLabelText("ActionFields.subtasks.labelInput"), { key: "Enter" });
    fireEvent.click(screen.getByLabelText('ActionFields.subtasks.remove {"name":"Brouillon"}'));

    // Entrée dans la liste ne soumet pas la création.
    expect(mocks.mutate).not.toHaveBeenCalled();
    expect(screen.getByText('ActionFields.progress.summary {"done":"1","total":"2","minutes":"30"}')).toBeTruthy();

    submit();
    await waitFor(() => expect(mocks.mutate).toHaveBeenCalledTimes(1));
    expect(sent()).toMatchObject({
      // Champ du temps masqué : la somme des cochées part quand même.
      timeSpent: 30,
      userId: "u1",
      subtasks: [
        { taskId: expect.stringMatching(/^[0-9a-f]{13}$/), task: "Maquette", checked: true, timeSpent: 30 },
        { taskId: expect.stringMatching(/^[0-9a-f]{13}$/), task: "Relecture finale", checked: false, timeSpent: 0 },
      ],
    });
    expect(sent().subtasks).toHaveLength(2);
  });

  it("avec des sous-tâches, le temps passé est la somme des cochées, en lecture seule", async () => {
    renderDialog({ features: { timeSpent: true, subtasks: true } });
    typeName("Atelier");
    fireEvent.change(timeSpentInput(), { target: { value: "90" } });
    expect(timeSpentInput().readOnly).toBe(false);

    addSubtask("Maquette", "45");
    expect(timeSpentInput().readOnly).toBe(true);
    expect(timeSpentInput().value).toBe("0");
    expect(screen.getByText("ActionFields.timeSpent.fromSubtasks")).toBeTruthy();

    fireEvent.click(screen.getByLabelText('ActionFields.subtasks.check {"name":"Maquette"}'));
    expect(timeSpentInput().value).toBe("45");

    submit();
    await waitFor(() => expect(mocks.mutate).toHaveBeenCalledTimes(1));
    expect(sent()).toMatchObject({ timeSpent: 45 });
  });

  it("un temps invalide saisi avant la première sous-tâche ne bloque pas la création", async () => {
    renderDialog({ features: { timeSpent: true, subtasks: true } });
    typeName("Atelier");
    fireEvent.change(timeSpentInput(), { target: { value: "1.5" } });
    addSubtask("Maquette");
    submit();

    await waitFor(() => expect(mocks.mutate).toHaveBeenCalledTimes(1));
    expect(sent()).not.toHaveProperty("timeSpent");
    expect(screen.queryByText("validation.action.timeSpentInvalid")).toBeNull();
  });

  it("sans sous-tâche : le temps saisi part tel quel, sans liste", async () => {
    renderDialog({ features: { timeSpent: true, subtasks: true } });
    typeName("Atelier");
    fireEvent.change(timeSpentInput(), { target: { value: "90" } });
    submit();

    await waitFor(() => expect(mocks.mutate).toHaveBeenCalledTimes(1));
    expect(sent()).toMatchObject({ timeSpent: 90 });
    expect(sent()).not.toHaveProperty("subtasks");
    expect(sent()).not.toHaveProperty("userId");
  });

  it("sous-tâches non enregistrées : avertissement, puis fermeture", async () => {
    const onOpenChange = vi.fn();
    const onSuccess = vi.fn();
    renderDialog({ features: { subtasks: true }, onOpenChange, onSuccess });
    typeName("Atelier");
    addSubtask("Maquette");
    submit();

    await waitFor(() => expect(mocks.mutate).toHaveBeenCalledTimes(1));
    act(() => mocks.mutate.mock.lastCall?.[1].onSuccess({ actionId: "act-new", subtasksNotSaved: 1 }));

    expect(mocks.toastWarning).toHaveBeenCalledWith('ActionFields.subtasks.toasts.notSaved {"count":1}');
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onSuccess).toHaveBeenCalledWith({ actionId: "act-new", status: "todo" });
  });

  it("Échap pendant le renommage d'une sous-tâche ne ferme pas la modale ; ailleurs, si", () => {
    const onOpenChange = vi.fn();
    renderDialog({ features: { subtasks: true }, onOpenChange });
    addSubtask("Maquette");
    fireEvent.click(screen.getByLabelText('ActionFields.subtasks.edit {"name":"Maquette"}'));

    fireEvent.keyDown(screen.getByLabelText("ActionFields.subtasks.labelInput"), { key: "Escape" });
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(screen.queryByLabelText("ActionFields.subtasks.labelInput")).toBeNull();
    expect(screen.getByText("Maquette")).toBeTruthy();

    fireEvent.keyDown(screen.getByLabelText("ActionFields.name.label"), { key: "Escape" });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

describe("ActionCreateDialog — commentaires à publier", () => {
  it("sans projet ou sans le champ : pas de section ; l'avis ne parle plus que des captures", () => {
    const { unmount } = renderDialog({ features: { comments: true, captures: true } });
    expect(screen.queryByLabelText("comment-drafts")).toBeNull();
    expect(screen.getByText("ActionFields.afterCreate.captures")).toBeTruthy();
    unmount();

    renderDialog({ features: {}, projectEntity: project });
    expect(screen.queryByLabelText("comment-drafts")).toBeNull();
    expect(screen.queryByText("ActionFields.afterCreate.captures")).toBeNull();
  });

  it("hors du formulaire : ses boutons ne créent pas l'action ; les brouillons partent avec la création", async () => {
    const { container } = renderDialog({ features: { comments: true }, projectEntity: project });
    const section = screen.getByLabelText("comment-drafts");
    expect(container.ownerDocument.querySelector("form")?.contains(section)).toBe(false);

    typeName("Atelier");
    fireEvent.click(screen.getByText("ajouter-commentaire"));
    expect(mocks.mutate).not.toHaveBeenCalled();

    submit();
    await waitFor(() => expect(mocks.mutate).toHaveBeenCalledTimes(1));
    expect(sent()).toMatchObject({ name: "Atelier", comments: [mocks.draft] });
  });

  it("sans brouillon : rien à publier", async () => {
    renderDialog({ features: { comments: true }, projectEntity: project });
    typeName("Atelier");
    submit();
    await waitFor(() => expect(mocks.mutate).toHaveBeenCalledTimes(1));
    expect(sent()).not.toHaveProperty("comments");
  });

  it("un commentaire en cours de saisie bloque la création, et le dit", async () => {
    renderDialog({ features: { comments: true }, projectEntity: project });
    typeName("Atelier");
    fireEvent.click(screen.getByText("saisie-en-cours"));
    submit();

    expect(await screen.findByText("ActionFields.comments.drafts.pending")).toBeTruthy();
    expect(mocks.mutate).not.toHaveBeenCalled();
  });

  it("commentaires non publiés : avertissement, et brouillon gardé pour le fil de l'action", async () => {
    const onOpenChange = vi.fn();
    renderDialog({ features: { comments: true }, projectEntity: project, userId: "u1", onOpenChange });
    typeName("Atelier");
    fireEvent.click(screen.getByText("ajouter-commentaire"));
    submit();

    await waitFor(() => expect(mocks.mutate).toHaveBeenCalledTimes(1));
    act(() => mocks.mutate.mock.lastCall?.[1].onSuccess({ actionId: "act-new", commentsNotPosted: [mocks.draft] }));

    expect(mocks.toastWarning).toHaveBeenCalledWith('ActionFields.comments.toasts.notPosted {"count":1}');
    const key = COMMENT_QUERY_KEYS.REFUSED_DRAFT({ type: "actions", id: "act-new", path: null }, "u1");
    await waitFor(() =>
      expect(queryClient.getQueryData(key)).toEqual({ text: "Penser au devis", mentions: [], parentId: null, images: [] }),
    );
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
