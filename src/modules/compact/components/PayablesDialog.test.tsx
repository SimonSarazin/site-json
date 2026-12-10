// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";

vi.mock("@/hooks/useT", () => ({ useT: () => (key: string) => key }));
vi.mock("@/hooks/useLocalization", () => ({ useLocalization: () => ({ currentLocale: "fr" }) }));
vi.mock("./MilestonePayoutDialog", () => ({ MilestonePayoutDialog: () => null }));

import { CompactCurrentModalContext, CompactModalContext } from "../contexts/CompactModalContext";
import type { CompactModal, CompactPayable } from "../types";
import { PayablesDialog } from "./PayablesDialog";

const item = (actionId: string, actionName: string): CompactPayable => ({
  actionId,
  actionName,
  projectId: "p1",
  projectName: "Projet",
  milestoneId: "m1",
  milestoneName: "Jalon",
  doneAt: null,
  credits: 10,
  paid: 0,
  pending: 0,
  remaining: 10,
  contributors: [],
});
const payables = { totalRemaining: 20, totalCredits: 20, totalPaid: 0, count: 2, days: 120, items: [item("a1", "Première"), item("a2", "Seconde")] };

const mount = (open: ((modal: CompactModal | null) => void) | null, current: CompactModal | null = null, extra?: ReactNode) =>
  render(
    <CompactModalContext.Provider value={open}>
      <CompactCurrentModalContext.Provider value={current}>
        <PayablesDialog open onOpenChange={() => {}} payables={payables} />
        {extra}
      </CompactCurrentModalContext.Provider>
    </CompactModalContext.Provider>,
  );

describe("PayablesDialog", () => {
  it("ouvre l'action cliquée en édition, à côté de la liste", () => {
    const open = vi.fn();
    mount(open);
    fireEvent.click(screen.getByRole("button", { name: "Seconde" }));
    expect(open).toHaveBeenCalledWith({ kind: "editAction", projectId: "p1", actionId: "a2", dock: "list" });
  });

  it("marque l'action en cours d'édition et garde la liste cliquable", () => {
    mount(vi.fn(), { kind: "editAction", projectId: "p1", actionId: "a1", dock: "list" });
    expect(screen.getByRole("button", { name: "Première" }).getAttribute("aria-current")).toBe("true");
    expect(screen.getByRole("button", { name: "Seconde" }).getAttribute("aria-current")).toBeNull();
    expect(screen.getByRole("dialog").style.pointerEvents).toBe("auto");
  });

  it("reste en lecture seule sans éditeur d'action", () => {
    mount(null);
    expect(screen.queryByRole("button", { name: "Première" })).toBeNull();
    expect(screen.getByText("Première")).toBeTruthy();
  });
});
