// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import type { ActionMutationContext } from "@/modules/cagnotte/actions/mutations";

/** Candidatures : noms affichés, bouton selon les droits, badge d'état. */

const mocks = vi.hoisted(() => ({ candidate: vi.fn(), leave: vi.fn() }));

vi.mock("@/hooks/useT", () => ({
  useT: () => (key: string, _ns?: unknown, params?: Record<string, string>) =>
    params ? `${key} ${JSON.stringify(params)}` : key,
}));
vi.mock("@/modules/cagnotte/actions/mutations", () => ({
  useCandidateAction: () => ({ mutate: mocks.candidate, isPending: false }),
  useLeaveAction: () => ({ mutate: mocks.leave, isPending: false }),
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
  it("candidater, avec la récompense", () => {
    renderBlock({ canCandidate: true });

    fireEvent.click(screen.getByText('ActionFields.candidatures.applyCredits {"credits":"5"}'));

    expect(mocks.candidate).toHaveBeenCalledWith({ actionId: "act-1" });
  });

  it("se retirer prime sur candidater", () => {
    renderBlock({ canCandidate: true, canLeave: true });

    fireEvent.click(screen.getByText("ActionFields.candidatures.leave"));

    expect(mocks.leave).toHaveBeenCalledWith({ actionId: "act-1" });
    expect(screen.queryByText(/applyCredits/)).toBeNull();
  });

  it("sans droit : aucun bouton", () => {
    renderBlock();

    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("CandidatureBadge", () => {
  it.each(["open", "full", "closed"] as const)("%s", (state) => {
    render(<CandidatureBadge state={state} />);

    expect(screen.getByText(`ActionFields.candidatures.${state}`)).toBeTruthy();
  });
});
