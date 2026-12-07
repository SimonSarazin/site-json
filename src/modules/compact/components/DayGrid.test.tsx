// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { CompactSlot } from "../types";
import { toast } from "sonner";
import { DayGrid } from "./DayGrid";

vi.mock("@/hooks/useT", () => ({ useT: () => (key: string) => key }));
vi.mock("@/hooks/useLocalization", () => ({ useLocalization: () => ({ currentLocale: "fr" }) }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

const day = new Date(2026, 10, 10);
const at = (hour: number) => Math.floor(new Date(2026, 10, 10, hour).getTime() / 1000);

const slot: CompactSlot = {
  actionId: "a1",
  taskId: "",
  kind: "action",
  name: "Atelier",
  actionName: "Atelier",
  projectId: "p1",
  parentType: "projects",
  projectName: "Projet",
  milestoneName: "",
  startAt: at(9),
  endAt: at(10),
  status: "todo",
  isDone: false,
  hasTasks: false,
};

const block = () => screen.getByTitle(/^Atelier/);

beforeAll(() => {
  HTMLElement.prototype.setPointerCapture ??= () => {};
});

describe("DayGrid — ouvrir un créneau", () => {
  it("un appui sans geste ouvre le créneau, sans rien enregistrer", () => {
    const onMove = vi.fn().mockResolvedValue(undefined);
    const onOpenSlot = vi.fn();
    render(<DayGrid days={[day]} slots={[slot]} onMove={onMove} onOpenSlot={onOpenSlot} />);

    fireEvent.pointerDown(block(), { button: 0, clientX: 10, clientY: 100, pointerId: 1 });
    fireEvent.pointerUp(block(), { clientX: 11, clientY: 101, pointerId: 1 });

    expect(onOpenSlot).toHaveBeenCalledWith(slot);
    expect(onMove).not.toHaveBeenCalled();
  });

  it("un glisser déplace le créneau sans l'ouvrir", () => {
    const onMove = vi.fn().mockResolvedValue(undefined);
    const onOpenSlot = vi.fn();
    render(<DayGrid days={[day]} slots={[slot]} onMove={onMove} onOpenSlot={onOpenSlot} />);

    fireEvent.pointerDown(block(), { button: 0, clientX: 10, clientY: 100, pointerId: 1 });
    fireEvent.pointerMove(block(), { clientX: 10, clientY: 148, pointerId: 1 });
    fireEvent.pointerUp(block(), { clientX: 10, clientY: 148, pointerId: 1 });

    expect(onMove).toHaveBeenCalledWith(slot, at(10), at(11));
    expect(onOpenSlot).not.toHaveBeenCalled();
  });

  it("Entrée ouvre le créneau ; en lecture seule, un clic suffit", () => {
    const onOpenSlot = vi.fn();
    const { unmount } = render(
      <DayGrid days={[day]} slots={[slot]} onMove={vi.fn().mockResolvedValue(undefined)} onOpenSlot={onOpenSlot} />,
    );
    fireEvent.keyDown(block(), { key: "Enter" });
    expect(onOpenSlot).toHaveBeenCalledTimes(1);
    unmount();

    render(<DayGrid days={[day]} slots={[slot]} onOpenSlot={onOpenSlot} />);
    fireEvent.click(block());
    expect(onOpenSlot).toHaveBeenCalledTimes(2);
  });

  it("une action personnelle s'ouvre (sa fiche dédiée), sans avis", () => {
    const personal: CompactSlot = { ...slot, projectId: "u1", parentType: "citoyens", projectName: "" };
    const onOpenSlot = vi.fn();
    vi.mocked(toast.info).mockClear();
    render(<DayGrid days={[day]} slots={[personal]} onMove={vi.fn().mockResolvedValue(undefined)} onOpenSlot={onOpenSlot} />);

    expect(block().getAttribute("title")).not.toContain("grid.notOpenable");
    fireEvent.pointerDown(block(), { button: 0, clientX: 10, clientY: 100, pointerId: 1 });
    fireEvent.pointerUp(block(), { clientX: 10, clientY: 100, pointerId: 1 });

    expect(onOpenSlot).toHaveBeenCalledWith(personal);
    expect(toast.info).not.toHaveBeenCalled();
  });

  it("une action d'organisation ne s'ouvre pas : le bloc le dit, l'appui l'annonce", () => {
    const orgSlot: CompactSlot = { ...slot, projectId: "o1", parentType: "organizations" };
    const onOpenSlot = vi.fn();
    vi.mocked(toast.info).mockClear();
    render(<DayGrid days={[day]} slots={[orgSlot]} onMove={vi.fn().mockResolvedValue(undefined)} onOpenSlot={onOpenSlot} />);

    expect(block().getAttribute("title")).toContain("grid.notOpenable");
    fireEvent.pointerDown(block(), { button: 0, clientX: 10, clientY: 100, pointerId: 1 });
    fireEvent.pointerUp(block(), { clientX: 10, clientY: 100, pointerId: 1 });
    fireEvent.keyDown(block(), { key: "Enter" });

    expect(onOpenSlot).not.toHaveBeenCalled();
    expect(toast.info).toHaveBeenCalledTimes(2);
  });

  it("une action d'organisation en lecture seule : même avis, sans pointeur de lien", () => {
    const orgSlot: CompactSlot = { ...slot, projectId: "o1", parentType: "organizations" };
    const onOpenSlot = vi.fn();
    vi.mocked(toast.info).mockClear();
    render(<DayGrid days={[day]} slots={[orgSlot]} onOpenSlot={onOpenSlot} />);

    expect(block().className).not.toContain("cursor-pointer");
    fireEvent.click(block());

    expect(onOpenSlot).not.toHaveBeenCalled();
    expect(toast.info).toHaveBeenCalledWith("grid.notOpenable");
  });

  it("sans `onOpenSlot`, un appui ne fait rien", () => {
    const onMove = vi.fn().mockResolvedValue(undefined);
    render(<DayGrid days={[day]} slots={[slot]} onMove={onMove} />);

    fireEvent.pointerDown(block(), { button: 0, clientX: 10, clientY: 100, pointerId: 1 });
    fireEvent.pointerUp(block(), { clientX: 10, clientY: 100, pointerId: 1 });

    expect(onMove).not.toHaveBeenCalled();
  });
});

describe("DayGrid — retirer un créneau", () => {
  it("le bouton et la touche Suppr retirent le créneau ; un refus le rend avec un message", async () => {
    const onRemove = vi.fn().mockRejectedValueOnce(new Error("refus")).mockResolvedValue(undefined);
    const { toast } = await import("sonner");
    render(<DayGrid days={[day]} slots={[slot]} onMove={vi.fn().mockResolvedValue(undefined)} onRemove={onRemove} />);

    fireEvent.click(screen.getByRole("button", { name: "grid.remove" }));
    expect(onRemove).toHaveBeenCalledWith(slot);
    expect(await screen.findByTitle(/^Atelier/)).toBeTruthy();
    expect(toast.error).toHaveBeenCalledWith("grid.removeFailed", { description: "refus" });

    fireEvent.keyDown(block(), { key: "Delete" });
    expect(onRemove).toHaveBeenCalledTimes(2);
    expect(screen.queryByTitle(/^Atelier/)).toBeNull();
  });

  it("en lecture seule, rien à retirer", () => {
    render(<DayGrid days={[day]} slots={[slot]} onRemove={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "grid.remove" })).toBeNull();
  });
});

describe("DayGrid — tracer une plage", () => {
  // Une colonne du jour : le vide de la grille, sous les blocs.
  const column = () => block().parentElement!.firstElementChild!;
  const trace = (from: number, to: number) => {
    fireEvent.pointerDown(column(), { button: 0, pointerId: 2, pointerType: "mouse", clientX: 5, clientY: from });
    fireEvent.pointerMove(column(), { pointerId: 2, pointerType: "mouse", clientX: 5, clientY: to });
    fireEvent.pointerUp(column(), { pointerId: 2, pointerType: "mouse", clientX: 5, clientY: to });
  };

  it("une plage tracée ouvre son menu, aimantée au quart d'heure", () => {
    const renderSelection = vi.fn((range: { startAt: number; endAt: number }) => <p>menu {range.endAt - range.startAt}</p>);
    render(<DayGrid days={[day]} slots={[slot]} onMove={vi.fn()} renderSelection={renderSelection} />);
    // 48 px par heure : de 0 à 90 px (1 h 52), le bas arrondi au quart d'heure suivant, 2 h.
    trace(0, 90);
    expect(screen.getByText(`menu ${2 * 3600}`)).toBeTruthy();
    const [range] = renderSelection.mock.calls[renderSelection.mock.calls.length - 1];
    expect(range.startAt % 900).toBe(0);
  });

  it("un simple clic ne trace rien", () => {
    const renderSelection = vi.fn(() => <p>menu</p>);
    render(<DayGrid days={[day]} slots={[slot]} onMove={vi.fn()} renderSelection={renderSelection} />);
    trace(10, 11);
    expect(screen.queryByText("menu")).toBeNull();
  });

  it("un appui sur un bloc le déplace, sans tracer de plage", () => {
    const renderSelection = vi.fn(() => null);
    render(<DayGrid days={[day]} slots={[slot]} onMove={vi.fn().mockResolvedValue(undefined)} renderSelection={renderSelection} />);
    fireEvent.pointerDown(block(), { button: 0, clientX: 10, clientY: 100, pointerId: 1 });
    fireEvent.pointerMove(block(), { clientX: 10, clientY: 148, pointerId: 1 });
    fireEvent.pointerUp(block(), { clientX: 10, clientY: 148, pointerId: 1 });
    expect(renderSelection).not.toHaveBeenCalled();
  });
});
