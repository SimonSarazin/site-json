// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CompactCurrentModalContext, CompactModalContext } from "../contexts/CompactModalContext";
import type { CompactModal, CompactToTest } from "../types";
import { ToTestDialog } from "./ToTestDialog";

const mutateAsync = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/useT", () => ({ useT: () => (key: string) => key }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("../hooks/useCompactDashboard", () => ({
  CompactWriteError: class extends Error {},
  useCompleteAction: () => ({ mutateAsync }),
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

function renderQueue(items: CompactToTest[], openModal: ((modal: CompactModal | null) => void) | null, current: CompactModal | null = null) {
  return render(
    <CompactModalContext.Provider value={openModal}>
      <CompactCurrentModalContext.Provider value={current}>
        <ToTestDialog open onOpenChange={vi.fn()} toTest={{ count: items.length, days: 7, items }} />
      </CompactCurrentModalContext.Provider>
    </CompactModalContext.Provider>,
  );
}

describe("ToTestDialog — vue « Avancement »", () => {
  it("le nom d'une tâche ouvre sa vue « Avancement » ; sans temps, « Déclarer le temps » aussi", () => {
    const openModal = vi.fn();
    renderQueue([item({}), item({ actionId: "a2", name: "Sans temps", minutes: 0 })], openModal);

    fireEvent.click(screen.getAllByRole("button", { name: "totest.open" })[0]);
    expect(openModal).toHaveBeenLastCalledWith({ kind: "editAction", projectId: "p1", actionId: "a1", view: "progress", dock: "list" });

    fireEvent.click(screen.getByRole("button", { name: "totest.declareTimeOne" }));
    expect(openModal).toHaveBeenLastCalledWith({ kind: "editAction", projectId: "p1", actionId: "a2", view: "progress", dock: "list" });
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

describe("ToTestDialog — à côté de la vue « Avancement »", () => {
  it("« Terminer » valide sans rien ouvrir", () => {
    const openModal = vi.fn();
    mutateAsync.mockResolvedValue({ myShare: 0 });
    renderQueue([item({})], openModal);
    fireEvent.click(screen.getByRole("button", { name: "totest.validateOne" }));
    expect(mutateAsync).toHaveBeenCalledWith({ actionId: "a1" });
    expect(openModal).not.toHaveBeenCalled();
  });

  it("marque la tâche ouverte à côté et garde la file cliquable", () => {
    renderQueue([item({}), item({ actionId: "a2", name: "Seconde" })], vi.fn(), {
      kind: "editAction",
      projectId: "p1",
      actionId: "a1",
      view: "progress",
      dock: "list",
    });
    const [first, second] = screen.getAllByRole("button", { name: "totest.open" });
    expect(first.getAttribute("aria-current")).toBe("true");
    expect(second.getAttribute("aria-current")).toBeNull();
    expect(screen.getByRole("dialog").style.pointerEvents).toBe("auto");
  });
});
