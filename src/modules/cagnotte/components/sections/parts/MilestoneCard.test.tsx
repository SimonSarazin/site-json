// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { LocalizationProvider } from "@/contexts/LocalizationProvider";
import type { FundingAction, FundingMilestone } from "@/modules/cagnotte/types";
import { MilestoneCard, type MilestoneCardPermissions } from "./MilestoneCard";

/**
 * Boutons d'une action ouverte : « Candidater » pour qui n'y contribue pas encore,
 * « Se retirer » pour qui y contribue — sans lui, un contributeur sans droit sur la
 * liste (ni auteur ni admin) ne pourrait plus quitter l'action.
 */

const t = (key: string) => key;

function action(over: Partial<FundingAction> = {}): FundingAction {
  return {
    id: "a1",
    name: "Atelier",
    credits: 0,
    status: "todo",
    tags: [],
    contributors: [],
    ...over,
  };
}

function milestone(actions: FundingAction[]): FundingMilestone {
  return {
    id: "m1",
    title: "Prototype",
    description: "",
    status: "open",
    targetAmount: 0,
    transactions: [],
    actions,
  };
}

function droits(
  over: Partial<MilestoneCardPermissions> = {},
): MilestoneCardPermissions {
  return {
    canCreateAction: () => false,
    canEditMilestone: () => false,
    canCloseMilestone: () => false,
    canDeleteMilestone: () => false,
    canCandidateAction: () => false,
    canLeaveAction: () => false,
    canMarkActionDone: () => false,
    canEditAction: () => false,
    canDeleteAction: () => false,
    ...over,
  };
}

function poser(
  permissions: MilestoneCardPermissions,
  actions: FundingAction[],
  leaveActionId = "",
) {
  const handlers = { onCandidateAction: vi.fn(), onLeaveAction: vi.fn() };
  render(
    <LocalizationProvider>
      <MilestoneCard
        milestone={milestone(actions)}
        t={t}
        permissions={permissions}
        fmtDate={String}
        loadingIds={{
          candidateActionId: "",
          leaveActionId,
          doneActionId: "",
          deletingActionId: "",
          deletingMilestoneId: "",
          closingMilestoneId: "",
        }}
        expandedActiveMilestoneIds={["m1"]}
        setExpandedActiveMilestoneIds={vi.fn()}
        expandedDoneMilestoneIds={[]}
        setExpandedDoneMilestoneIds={vi.fn()}
        milestoneCardRef={vi.fn()}
        actionCardRefs={{ current: {} }}
        onCreateAction={vi.fn()}
        onEditMilestone={vi.fn()}
        onCloseMilestone={vi.fn()}
        onDeleteMilestone={vi.fn()}
        onMarkActionDone={vi.fn()}
        onEditAction={vi.fn()}
        onDeleteAction={vi.fn()}
        {...handlers}
      />
    </LocalizationProvider>,
  );
  return handlers;
}

const seRetirer = () =>
  screen.queryByRole("button", {
    name: /ActionsSection\.actionsButtons\.leave/,
  });
const candidater = () =>
  screen.queryByRole("button", {
    name: /ActionsSection\.actionsButtons\.candidate/,
  });

describe("MilestoneCard — candidater et se retirer", () => {
  it("un contributeur se retire : le palier et l'action remontent au parent", () => {
    const canLeaveAction = vi.fn(() => true);
    const { onLeaveAction } = poser(droits({ canLeaveAction }), [
      action({ contributors: [{ id: "u1", name: "Moi" }] as never }),
    ]);

    expect(candidater()).toBeNull();
    fireEvent.click(seRetirer()!);
    expect(onLeaveAction).toHaveBeenCalledWith(
      "m1",
      expect.objectContaining({ id: "a1" }),
    );
    expect(canLeaveAction).toHaveBeenCalledWith(
      expect.objectContaining({ status: "todo", contributorIds: ["u1"] }),
    );
  });

  it("un non-contributeur ne voit que « Candidater »", () => {
    const { onCandidateAction } = poser(
      droits({ canCandidateAction: () => true }),
      [action()],
    );

    expect(seRetirer()).toBeNull();
    fireEvent.click(candidater()!);
    expect(onCandidateAction).toHaveBeenCalledWith(
      "m1",
      expect.objectContaining({ id: "a1" }),
    );
  });

  it("pendant le retrait, le bouton est désactivé", () => {
    poser(droits({ canLeaveAction: () => true }), [action()], "a1");

    expect((seRetirer() as HTMLButtonElement).disabled).toBe(true);
  });
});
