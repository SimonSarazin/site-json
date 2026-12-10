// @vitest-environment jsdom
import type { ReactNode } from "react";
import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { CompactModal } from "../types";
import { CompactCurrentModalContext, CompactModalContext, useCloseEditorOf } from "./CompactModalContext";

const closeWith = (current: CompactModal | null, dock: "day" | "calendar" = "day") => {
  const setModal = vi.fn();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <CompactModalContext.Provider value={setModal}>
      <CompactCurrentModalContext.Provider value={current}>{children}</CompactCurrentModalContext.Provider>
    </CompactModalContext.Provider>
  );
  const { result } = renderHook(() => useCloseEditorOf(dock), { wrapper });
  return { close: result.current, setModal };
};

describe("useCloseEditorOf — geste de la grille sur l'action ouverte", () => {
  it("ferme la fiche ouverte à côté si le geste porte sur son action", () => {
    const { close, setModal } = closeWith({ kind: "personalAction", actionId: "a1", dock: "day" });
    close("a1");
    expect(setModal).toHaveBeenCalledWith(null);
  });

  it("vaut aussi pour la fiche d'une action de projet", () => {
    const { close, setModal } = closeWith({ kind: "editAction", projectId: "p1", actionId: "a1", dock: "calendar", view: "progress" }, "calendar");
    close("a1");
    expect(setModal).toHaveBeenCalledWith(null);
  });

  it("laisse ouverte la fiche d'une autre action, ou posée ailleurs", () => {
    const other = closeWith({ kind: "personalAction", actionId: "a1", dock: "day" });
    other.close("a2");
    expect(other.setModal).not.toHaveBeenCalled();

    const elsewhere = closeWith({ kind: "editAction", projectId: "p1", actionId: "a1", dock: "list" });
    elsewhere.close("a1");
    expect(elsewhere.setModal).not.toHaveBeenCalled();
  });
});
