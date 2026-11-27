// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { EntityTypes, User } from "@communecter/cocolight-api-client";
import { calculateCagnottePermissions } from "@/modules/cagnotte/permissions/calculators/cagnotte";

/** Câblage de la modale de jalon autonome : projet lié à une réponse AAP, ou projet seul. */

const mocks = vi.hoisted(() => ({
  createProps: vi.fn(),
  editProps: vi.fn(),
  editMilestoneCtx: vi.fn(),
  access: { current: null as unknown },
  depenses: undefined as unknown,
}));

vi.mock("@/hooks/useT", () => ({ useT: () => (key: string) => key }));
vi.mock("@/hooks/useCocolight", () => ({ useCocolight: () => ({ api: {}, me: { id: "u1" } }) }));
vi.mock("@/modules/cagnotte/actions/mutations", () => ({
  useEditMilestone: (ctx: unknown) => {
    mocks.editMilestoneCtx(ctx);
    return { mutate: vi.fn(), isPending: false };
  },
}));
vi.mock("@/modules/cagnotte/components/sections/CreateMilestoneDialog", () => ({
  default: (props: unknown) => {
    mocks.createProps(props);
    return <span>create</span>;
  },
}));
vi.mock("@/modules/cagnotte/components/sections/parts/MilestoneEditDialog", () => ({
  MilestoneEditDialog: (props: unknown) => {
    mocks.editProps(props);
    return <span>edit</span>;
  },
}));
vi.mock("@/modules/cagnotte/hooks/useProjectActionPermissions", () => ({
  useProjectActionPermissions: () => mocks.access.current,
}));
vi.mock("@/modules/cagnotte/hooks/useAnswerDepensesDocument", () => ({
  useAnswerDepensesDocument: (answerId: string | null) => ({
    data: answerId ? mocks.depenses : undefined,
    isLoading: false,
  }),
}));

const { MilestoneEditorDialog } = await import("./MilestoneEditorDialog");

const MILESTONES = [{ milestoneId: "m1", name: "Jalon 1", description: "Côté projet", status: "open" }];

function setAccess(options: { answer?: string; admin?: boolean } = {}) {
  const entity = {
    getEntityType: () => "projects",
    isAdmin: () => options.admin ?? true,
    isContributor: () => true,
    serverData: { ...(options.answer ? { answer: options.answer } : {}), oceco: { milestones: MILESTONES } },
  } as unknown as EntityTypes;
  mocks.access.current = {
    project: entity,
    perms: calculateCagnottePermissions(entity, { id: "u1", isConnected: true } as unknown as User),
    milestones: MILESTONES,
    isLoading: false,
  };
}

const lastProps = (fn: ReturnType<typeof vi.fn>) => fn.mock.lastCall?.[0];

beforeEach(() => {
  vi.clearAllMocks();
  mocks.depenses = [{ milestone: "m1", price: 1200, description: "Côté dépense" }];
});

describe("MilestoneEditorDialog — création", () => {
  it("projet sans réponse AAP : mode projet seul", () => {
    setAccess();
    render(<MilestoneEditorDialog open onOpenChange={vi.fn()} projectId="p1" extraInvalidate={[["compact"]]} />);

    expect(lastProps(mocks.createProps)).toMatchObject({
      selectedProjectId: "p1",
      answerId: "",
      projectOnly: true,
      existingMilestoneIds: ["m1"],
      extraInvalidate: [["compact"]],
    });
  });

  it("projet lié : double écriture, dépenses de la réponse invalidées", () => {
    setAccess({ answer: "ans-1" });
    render(<MilestoneEditorDialog open onOpenChange={vi.fn()} projectId="p1" />);

    expect(lastProps(mocks.createProps)).toMatchObject({ answerId: "ans-1", projectOnly: false });
    expect(lastProps(mocks.createProps).extraInvalidate).toContainEqual(["aac-milestone-list-depenses", "ans-1"]);
  });

  it("un non-admin ne crée pas de jalon", () => {
    setAccess({ admin: false });
    render(<MilestoneEditorDialog open onOpenChange={vi.fn()} projectId="p1" />);

    expect(screen.getByText("ActionEditor.milestoneForbidden")).toBeTruthy();
    expect(mocks.createProps).not.toHaveBeenCalled();
  });
});

describe("MilestoneEditorDialog — édition", () => {
  it("projet lié : montant et description lus sur la dépense", () => {
    setAccess({ answer: "ans-1" });
    render(<MilestoneEditorDialog open onOpenChange={vi.fn()} projectId="p1" milestoneId="m1" />);

    expect(lastProps(mocks.editProps)).toMatchObject({
      milestoneId: "m1",
      showTargetAmount: true,
      initialValues: { name: "Jalon 1", description: "Côté dépense", status: "open", targetAmount: 1200 },
    });
    expect(lastProps(mocks.editMilestoneCtx)).toMatchObject({
      answerId: "ans-1",
      projectOnly: false,
      docs: { projectMilestones: MILESTONES, depenses: mocks.depenses },
    });
  });

  it("projet seul : pas de montant", () => {
    setAccess();
    render(<MilestoneEditorDialog open onOpenChange={vi.fn()} projectId="p1" milestoneId="m1" />);

    expect(lastProps(mocks.editProps)).toMatchObject({
      showTargetAmount: false,
      initialValues: { description: "Côté projet", targetAmount: 0 },
    });
    expect(lastProps(mocks.editMilestoneCtx)).toMatchObject({ projectOnly: true });
  });

  it("jalon introuvable : message", () => {
    setAccess();
    render(<MilestoneEditorDialog open onOpenChange={vi.fn()} projectId="p1" milestoneId="disparu" />);

    expect(screen.getByText("ActionEditor.milestoneMissing")).toBeTruthy();
  });
});
