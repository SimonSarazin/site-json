// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CompactModalContext } from "../contexts/CompactModalContext";
import type { CompactToTest } from "../types";
import { ToTestDialog } from "./ToTestDialog";

vi.mock("@/hooks/useT", () => ({ useT: () => (key: string) => key }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("../hooks/useCompactDashboard", () => ({
  CompactWriteError: class extends Error {},
  useCompleteAction: () => ({ mutateAsync: vi.fn() }),
}));

const item = (over: Partial<CompactToTest>): CompactToTest => ({
  actionId: "a1",
  name: "Atelier",
  projectId: "p1",
  parentType: "projects",
  projectName: "Projet",
  milestoneName: "",
  minutes: 30,
  declaredBy: "",
  waitingSince: 0,
  ...over,
});

function renderQueue(items: CompactToTest[], openModal: ((modal: unknown) => void) | null) {
  return render(
    <CompactModalContext.Provider value={openModal}>
      <ToTestDialog open onOpenChange={vi.fn()} toTest={{ count: items.length, days: 7, items }} />
    </CompactModalContext.Provider>,
  );
}

describe("ToTestDialog — vue « Avancement »", () => {
  it("le nom d'une tâche ouvre sa vue « Avancement » ; sans temps, « Déclarer le temps » aussi", () => {
    const openModal = vi.fn();
    renderQueue([item({}), item({ actionId: "a2", name: "Sans temps", minutes: 0 })], openModal);

    fireEvent.click(screen.getAllByRole("button", { name: "totest.open" })[0]);
    expect(openModal).toHaveBeenLastCalledWith({ kind: "editAction", projectId: "p1", actionId: "a1", view: "progress" });

    fireEvent.click(screen.getByRole("button", { name: "totest.declareTimeOne" }));
    expect(openModal).toHaveBeenLastCalledWith({ kind: "editAction", projectId: "p1", actionId: "a2", view: "progress" });
  });

  it("action d'organisation : ni ouverture, ni bouton de déclaration", () => {
    renderQueue([item({ projectId: "o1", parentType: "organizations", minutes: 0 })], vi.fn());

    expect(screen.queryByRole("button", { name: "totest.open" })).toBeNull();
    expect(screen.queryByRole("button", { name: "totest.declareTimeOne" })).toBeNull();
    expect(screen.getByText("totest.noTime")).toBeTruthy();
  });

  it("en lecture seule : ni ouverture, ni bouton de déclaration", () => {
    renderQueue([item({ minutes: 0 })], null);

    expect(screen.queryByRole("button", { name: "totest.open" })).toBeNull();
    expect(screen.queryByRole("button", { name: "totest.declareTimeOne" })).toBeNull();
    expect(screen.getByText("totest.noTime")).toBeTruthy();
  });
});
