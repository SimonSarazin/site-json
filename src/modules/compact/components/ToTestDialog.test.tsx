// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

const mutateAsync = vi.fn();
vi.mock("@/hooks/useT", () => ({ useT: () => (key: string) => key }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("../hooks/useCompactDashboard", () => ({
  CompactWriteError: class extends Error {},
  useCompleteAction: () => ({ mutateAsync }),
}));

import { CompactCurrentModalContext, CompactModalContext } from "../contexts/CompactModalContext";
import type { CompactModal, CompactToTest } from "../types";
import { ToTestDialog } from "./ToTestDialog";

const item = (actionId: string, name: string): CompactToTest => ({
  actionId,
  name,
  projectId: "p1",
  projectName: "Projet",
  milestoneName: "Jalon",
  minutes: 30,
  declaredBy: "Alice",
  waitingSince: 0,
});
const toTest = { count: 2, days: 30, items: [item("a1", "Première"), item("a2", "Seconde")] };

const mount = (open: ((modal: CompactModal) => void) | null, current: CompactModal | null = null) =>
  render(
    <CompactModalContext.Provider value={open}>
      <CompactCurrentModalContext.Provider value={current}>
        <ToTestDialog open onOpenChange={() => {}} toTest={toTest} />
      </CompactCurrentModalContext.Provider>
    </CompactModalContext.Provider>,
  );

describe("ToTestDialog", () => {
  it("ouvre la tâche cliquée en édition, à côté de la liste", () => {
    const open = vi.fn();
    mount(open);
    fireEvent.click(screen.getByRole("button", { name: "Seconde" }));
    expect(open).toHaveBeenCalledWith({ kind: "editAction", projectId: "p1", actionId: "a2", dock: "list" });
  });

  it("« Terminer » valide sans ouvrir l'éditeur", () => {
    const open = vi.fn();
    mutateAsync.mockResolvedValue({ myShare: 0 });
    mount(open);
    fireEvent.click(screen.getAllByRole("button", { name: "totest.validateOne" })[0]);
    expect(mutateAsync).toHaveBeenCalledWith("a1");
    expect(open).not.toHaveBeenCalled();
  });

  it("marque la tâche en cours d'édition et garde la liste cliquable", () => {
    mount(vi.fn(), { kind: "editAction", projectId: "p1", actionId: "a1", dock: "list" });
    expect(screen.getByRole("button", { name: "Première" }).getAttribute("aria-current")).toBe("true");
    expect(screen.getByRole("dialog").style.pointerEvents).toBe("auto");
  });

  it("reste en lecture seule sans éditeur d'action", () => {
    mount(null);
    expect(screen.queryByRole("button", { name: "Première" })).toBeNull();
    expect(screen.getByText("Première")).toBeTruthy();
  });
});
