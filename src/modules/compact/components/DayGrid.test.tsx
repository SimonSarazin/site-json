// @vitest-environment jsdom
import { beforeAll, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { CompactSlot } from "../types";

vi.mock("@/hooks/useT", () => ({ useT: () => (key: string) => key }));
vi.mock("@/hooks/useLocalization", () => ({ useLocalization: () => ({ currentLocale: "fr" }) }));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

import { DayGrid } from "./DayGrid";

const day = new Date(2026, 10, 10);
const at = (h: number) => Math.round(new Date(2026, 10, 10, h).getTime() / 1000);
const slot: CompactSlot = {
  actionId: "a1",
  taskId: "",
  kind: "action",
  name: "Rédiger",
  actionName: "",
  projectId: "p1",
  projectName: "Projet",
  milestoneName: "",
  startAt: at(9),
  endAt: at(10),
  status: "todo",
  isDone: false,
  hasTasks: false,
};

beforeAll(() => {
  // jsdom n'implémente pas la capture du pointeur.
  HTMLElement.prototype.setPointerCapture = () => {};
});

const block = () => screen.getByRole("button", { name: /Rédiger/ });
const press = (x: number, y: number) => fireEvent.pointerDown(block(), { button: 0, pointerId: 1, clientX: x, clientY: y });

describe("DayGrid — ouvrir un créneau", () => {
  it("ouvre l'action sur un clic, sans rien déplacer", () => {
    const onOpen = vi.fn();
    const onMove = vi.fn().mockResolvedValue(undefined);
    render(<DayGrid days={[day]} slots={[slot]} onMove={onMove} onOpen={onOpen} />);
    press(10, 10);
    fireEvent.pointerUp(block(), { pointerId: 1, clientX: 11, clientY: 12 });
    expect(onOpen).toHaveBeenCalledWith(slot);
    expect(onMove).not.toHaveBeenCalled();
  });

  it("déplace sans ouvrir quand le bloc a été glissé", () => {
    const onOpen = vi.fn();
    const onMove = vi.fn().mockResolvedValue(undefined);
    render(<DayGrid days={[day]} slots={[slot]} onMove={onMove} onOpen={onOpen} />);
    press(10, 10);
    fireEvent.pointerMove(block(), { pointerId: 1, clientX: 10, clientY: 58 });
    fireEvent.pointerUp(block(), { pointerId: 1, clientX: 10, clientY: 58 });
    expect(onOpen).not.toHaveBeenCalled();
    expect(onMove).toHaveBeenCalledWith(slot, at(10), at(11));
  });

  it("un appui sur un bloc ne trace pas de plage", () => {
    const renderSelection = vi.fn(() => null);
    render(<DayGrid days={[day]} slots={[slot]} onMove={vi.fn().mockResolvedValue(undefined)} renderSelection={renderSelection} />);
    press(10, 10);
    fireEvent.pointerMove(block(), { pointerId: 1, clientX: 10, clientY: 58 });
    fireEvent.pointerUp(block(), { pointerId: 1, clientX: 10, clientY: 58 });
    expect(renderSelection).not.toHaveBeenCalled();
  });

  it("ouvre au clavier (Entrée), et au clic en lecture seule", () => {
    const onOpen = vi.fn();
    const { unmount } = render(<DayGrid days={[day]} slots={[slot]} onMove={vi.fn()} onOpen={onOpen} />);
    fireEvent.keyDown(block(), { key: "Enter" });
    expect(onOpen).toHaveBeenCalledTimes(1);
    unmount();
    render(<DayGrid days={[day]} slots={[slot]} onOpen={onOpen} />);
    fireEvent.click(block());
    expect(onOpen).toHaveBeenCalledTimes(2);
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
});
