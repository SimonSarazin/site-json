// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";

const useCompactActions = vi.fn();
vi.mock("@/hooks/useT", () => ({ useT: () => (key: string) => key }));
vi.mock("@/hooks/useLocalization", () => ({ useLocalization: () => ({ currentLocale: "fr" }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("../hooks/useCompactDashboard", () => ({
  useProjectFinance: () => ({
    data: {
      name: "Projet",
      financed: 0,
      budget: 0,
      received: 0,
      spent: 0,
      milestones: [milestone("m1", "Conception"), milestone("m2", "Lancement")],
      closedCount: 0,
      financeActive: true,
      identities: [],
    },
  }),
  useCompactActions: (...args: unknown[]) => useCompactActions(...args),
  usePledge: () => ({ mutateAsync: vi.fn() }),
  usePayFinancer: () => ({ mutateAsync: vi.fn() }),
}));

import { CompactCurrentModalContext, CompactModalContext } from "../contexts/CompactModalContext";
import type { CompactFinanceMilestone, CompactModal } from "../types";
import { FinanceDialog } from "./FinanceDialog";

function milestone(id: string, name: string): CompactFinanceMilestone {
  return { id, name, target: 0, raised: 0, paid: 0, spent: 0, reached: false, financers: [], answerId: "" };
}
const action = (id: string, name: string, status = "todo") => ({ id, name, status, tags: [], credits: 10, paid: status === "done" ? 10 : 0 });

const mount = (open: ((modal: CompactModal | null) => void) | null, current: CompactModal | null = null) =>
  render(
    <CompactModalContext.Provider value={open}>
      <CompactCurrentModalContext.Provider value={current}>
        <FinanceDialog project={{ id: "p1", name: "Projet" }} onClose={() => {}} rangeDays={30} />
      </CompactCurrentModalContext.Provider>
    </CompactModalContext.Provider>,
  );

describe("FinanceDialog", () => {
  beforeEach(() => {
    useCompactActions.mockReturnValue({ data: [action("a1", "Maquette", "done"), action("a2", "Prototype")] });
  });

  it("ouvrir un jalon montre ses actions à droite, le recliquer les referme", () => {
    mount(vi.fn());
    expect(screen.queryByRole("region", { name: "finance.jalonActions" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Lancement/ }));
    const card = screen.getByRole("region", { name: "finance.jalonActions" });
    expect(within(card).getByText("Lancement")).toBeTruthy();
    expect(within(card).getByText("1/2")).toBeTruthy();
    expect(useCompactActions).toHaveBeenLastCalledWith({ projectId: "p1", milestoneId: "m2", personId: null }, 30);

    fireEvent.click(screen.getByRole("button", { name: /Lancement/ }));
    expect(screen.queryByRole("region", { name: "finance.jalonActions" })).toBeNull();
  });

  it("une action cliquée s'ouvre en édition à droite du jalon", () => {
    const open = vi.fn();
    mount(open);
    fireEvent.click(screen.getByRole("button", { name: /Conception/ }));
    fireEvent.click(screen.getByRole("button", { name: "Prototype" }));
    expect(open).toHaveBeenCalledWith({ kind: "editAction", projectId: "p1", actionId: "a2", dock: "finance" });
  });

  it("Échap ferme d'abord les actions du jalon", () => {
    mount(vi.fn());
    fireEvent.click(screen.getByRole("button", { name: /Conception/ }));
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    expect(screen.queryByRole("region", { name: "finance.jalonActions" })).toBeNull();
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("reste en lecture seule sans éditeur d'action", () => {
    mount(null);
    fireEvent.click(screen.getByRole("button", { name: /Conception/ }));
    expect(screen.queryByRole("button", { name: "Prototype" })).toBeNull();
    expect(screen.getByText("Prototype")).toBeTruthy();
  });
});
