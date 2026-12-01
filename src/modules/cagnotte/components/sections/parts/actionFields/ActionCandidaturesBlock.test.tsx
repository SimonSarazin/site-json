// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import type { ActionMutationContext } from "@/modules/cagnotte/actions/mutations";

/** Candidatures : noms affichés, bouton selon les droits, badge d'état. */

const mocks = vi.hoisted(() => ({ candidate: vi.fn(), leave: vi.fn(), remove: vi.fn() }));

vi.mock("@/hooks/useT", () => ({
  useT: () => (key: string, _ns?: unknown, params?: Record<string, string>) =>
    params ? `${key} ${JSON.stringify(params)}` : key,
}));
vi.mock("@/modules/cagnotte/actions/mutations", () => ({
  useCandidateAction: () => ({ mutate: mocks.candidate, isPending: false }),
  useLeaveAction: () => ({ mutate: mocks.leave, isPending: false }),
  useRemoveActionContributor: () => ({ mutate: mocks.remove, isPending: false }),
}));

const { ActionCandidaturesBlock, CandidatureBadge } = await import("./ActionCandidaturesBlock");

type Props = ComponentProps<typeof ActionCandidaturesBlock>;

function renderBlock(overrides: Partial<Props> = {}) {
  return render(
    <ActionCandidaturesBlock
      actionCtx={{} as ActionMutationContext}
      actionId="act-1"
      credits={5}
      contributors={[{ id: "u2", name: "Lien" }, { id: "u3" }]}
      people={{ u2: { name: "Tibor", image: null } }}
      canCandidate={false}
      canLeave={false}
      {...overrides}
    />,
  );
}

beforeEach(() => vi.clearAllMocks());

describe("ActionCandidaturesBlock — contributeurs", () => {
  it("noms de l'hôte d'abord, sinon celui du lien, sinon générique", () => {
    renderBlock();

    expect(screen.getByText("Tibor")).toBeTruthy();
    expect(screen.getByText("ActionFields.candidatures.unknown")).toBeTruthy();
  });

  it("personne : invitation", () => {
    renderBlock({ contributors: [] });

    expect(screen.getByText("ActionFields.candidatures.empty")).toBeTruthy();
  });
});

describe("ActionCandidaturesBlock — bouton", () => {
  const succes = (_params: unknown, options?: { onSuccess?: () => void }) => options?.onSuccess?.();

  it("candidater, avec la récompense ; la modale apprend que l'action a changé", () => {
    const onChanged = vi.fn();
    mocks.candidate.mockImplementationOnce(succes);
    renderBlock({ canCandidate: true, onChanged });

    fireEvent.click(screen.getByText('ActionFields.candidatures.applyCredits {"credits":"5"}'));

    expect(mocks.candidate).toHaveBeenCalledWith({ actionId: "act-1" }, expect.anything());
    expect(onChanged).toHaveBeenCalledOnce();
  });

  it("se retirer prime sur candidater ; la modale apprend que l'action a changé", () => {
    const onChanged = vi.fn();
    mocks.leave.mockImplementationOnce(succes);
    renderBlock({ canCandidate: true, canLeave: true, onChanged });

    fireEvent.click(screen.getByText("ActionFields.candidatures.leave"));

    expect(mocks.leave).toHaveBeenCalledWith({ actionId: "act-1" }, expect.anything());
    expect(onChanged).toHaveBeenCalledOnce();
    expect(screen.queryByText(/applyCredits/)).toBeNull();
  });

  it("sans droit : aucun bouton", () => {
    renderBlock();

    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("ActionCandidaturesBlock — retirer un contributeur", () => {
  const retirer = (name: string) =>
    screen.queryByRole("button", { name: `ActionFields.candidatures.remove ${JSON.stringify({ name })}` });

  it("l'auteur ou un admin retire les autres, pas lui-même ; le parent l'apprend au succès", () => {
    const onRemoved = vi.fn();
    const onChanged = vi.fn();
    mocks.remove.mockImplementation((_params, options?: { onSuccess?: () => void }) => options?.onSuccess?.());
    renderBlock({
      contributors: [{ id: "u1", name: "Moi" }, { id: "u2", name: "Lien" }],
      people: {},
      canRemoveOthers: true,
      currentUserId: "u1",
      onRemoved,
      onChanged,
    });

    expect(retirer("Moi")).toBeNull();
    fireEvent.click(retirer("Lien")!);

    expect(mocks.remove).toHaveBeenCalledWith({ actionId: "act-1", userId: "u2" }, expect.anything());
    expect(onRemoved).toHaveBeenCalledWith("u2");
    expect(onChanged).toHaveBeenCalledOnce();
  });

  it("sans ce droit : pas de bouton de retrait", () => {
    renderBlock({ currentUserId: "u1" });

    expect(retirer("Tibor")).toBeNull();
  });
});

describe("CandidatureBadge", () => {
  it.each(["open", "full", "closed"] as const)("%s", (state) => {
    render(<CandidatureBadge state={state} />);

    expect(screen.getByText(`ActionFields.candidatures.${state}`)).toBeTruthy();
  });
});
